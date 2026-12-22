mod config;
mod error;
mod market;
mod scoring;
mod solana;
mod supabase;
mod types;
mod voice;
mod web;

use std::convert::Infallible;
use std::net::SocketAddr;
use std::sync::Arc;

use axum::{
    extract::{DefaultBodyLimit, Query, State},
    http::{header, HeaderValue, Method},
    response::sse::{Event, KeepAlive, Sse},
    routing::{get, post},
    Json, Router,
};
use futures::stream::Stream;
use reqwest::Client;
use serde_json::json;
use tokio::sync::mpsc;
use tokio_stream::wrappers::ReceiverStream;
use tokio_stream::StreamExt;
use tower_http::cors::{Any, CorsLayer};
use tracing::{info, warn};
use uuid::Uuid;

use crate::config::AppConfig;
use crate::error::ApiError;
use crate::scoring::{compute_score, ScoringInput};
use crate::types::{validate_mint, Language, ScanLogEvent, ScanRequest, ScanResponse, StreamQuery};

#[derive(Clone)]
struct AppState {
    config: Arc<AppConfig>,
    http: Client,
}

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();

    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "rugradar_backend=info,tower_http=info".into()),
        )
        .init();

    let config = Arc::new(AppConfig::from_env());
    let http = Client::builder()
        .user_agent("SolubiumIA/0.1")
        .build()
        .expect("Failed to build HTTP client");

    let cors = build_cors_layer(&config.allowed_origin);
    let port = config.port;

    let state = AppState { config, http };

    let app = Router::new()
        .route("/health", get(health_handler))
        .route("/api/scan", post(scan_handler))
        .route("/api/scan/stream", get(scan_stream_handler))
        .layer(DefaultBodyLimit::max(4096))
        .layer(cors)
        .with_state(state);

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    info!("Solubium IA backend escuchando en http://{addr}");
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind TCP listener");
    axum::serve(listener, app).await.expect("Server error");
}

fn build_cors_layer(allowed_origin: &str) -> CorsLayer {
    let base = CorsLayer::new()
        .allow_methods([Method::GET, Method::POST, Method::OPTIONS])
        .allow_headers([header::CONTENT_TYPE, header::AUTHORIZATION]);

    if allowed_origin.trim() == "*" {
        return base.allow_origin(Any);
    }

    let origins: Vec<HeaderValue> = allowed_origin
        .split(',')
        .filter_map(|s| s.trim().parse::<HeaderValue>().ok())
        .collect();

    if origins.is_empty() {
        warn!("ALLOWED_ORIGIN had no valid origins; restricting CORS to http://localhost:3000");
        base.allow_origin(HeaderValue::from_static("http://localhost:3000"))
    } else {
        base.allow_origin(origins)
    }
}

async fn health_handler() -> Json<serde_json::Value> {
    Json(json!({
        "status": "ok",
        "service": "solubium-ia"
    }))
}

async fn scan_handler(
    State(state): State<AppState>,
    Json(payload): Json<ScanRequest>,
) -> Result<Json<ScanResponse>, ApiError> {
    let mint = validate_mint(&payload.mint).map_err(ApiError::InvalidMint)?;
    let response = execute_scan(&state, &mint, payload.lang, None).await?;
    Ok(Json(response))
}

async fn scan_stream_handler(
    State(state): State<AppState>,
    Query(query): Query<StreamQuery>,
) -> Sse<impl Stream<Item = Result<Event, Infallible>>> {
    let (tx, rx) = mpsc::channel::<Result<Event, Infallible>>(32);

    tokio::spawn(async move {
        let mint = match validate_mint(&query.mint) {
            Ok(m) => m,
            Err(err_msg) => {
                let _ = tx
                    .send(Ok(Event::default()
                        .event("error")
                        .data(json!({ "error": err_msg }).to_string())))
                    .await;
                return;
            }
        };

        match execute_scan(&state, &mint, query.lang, Some(&tx)).await {
            Ok(result) => {
                let data = serde_json::to_string(&result).unwrap_or_else(|_| "{}".to_string());
                let _ = tx
                    .send(Ok(Event::default().event("complete").data(data)))
                    .await;
            }
            Err(e) => {
                let _ = tx
                    .send(Ok(Event::default()
                        .event("error")
                        .data(json!({ "error": e.to_string() }).to_string())))
                    .await;
            }
        }
    });

    let stream = ReceiverStream::new(rx).map(|item| item);
    Sse::new(stream).keep_alive(KeepAlive::default())
}

async fn emit_log(
    tx: Option<&mpsc::Sender<Result<Event, Infallible>>>,
    step: &str,
    message: impl Into<String>,
    status: &str,
) {
    if let Some(sender) = tx {
        let payload = ScanLogEvent {
            step: step.to_string(),
            message: message.into(),
            status: status.to_string(),
        };
        if let Ok(json_str) = serde_json::to_string(&payload) {
            let _ = sender
                .send(Ok(Event::default().event("log").data(json_str)))
                .await;
        }
    }
}

async fn execute_scan(
    state: &AppState,
    mint: &str,
    lang: Language,
    log_tx: Option<&mpsc::Sender<Result<Event, Infallible>>>,
) -> Result<ScanResponse, ApiError> {
    emit_log(
        log_tx,
        "INICIO",
        format!("Iniciando auditoría Solubium IA para el mint {mint}"),
        "info",
    )
    .await;

    emit_log(
        log_tx,
        "PARALELO",
        "Consultando Solana RPC (Helius) y DexScreener en paralelo...",
        "running",
    )
    .await;

    let (onchain_res, market_res) = tokio::join!(
        solana::analyze_mint(&state.http, &state.config.solana_rpc_url, mint),
        market::fetch_market_data(&state.http, mint)
    );

    let onchain_analysis = match onchain_res {
        Ok(data) => {
            emit_log(
                log_tx,
                "ONCHAIN",
                format!(
                    "Programa: {} | Top10: {:.1}% | MintAuth: {} | FreezeAuth: {}",
                    data.data.program,
                    data.data.top10_pct,
                    if data.data.mint_authority.is_some() { "ACTIVA" } else { "REVOCADA" },
                    if data.data.freeze_authority.is_some() { "ACTIVA" } else { "REVOCADA" }
                ),
                "ok",
            )
            .await;
            Some(data)
        }
        Err(ApiError::InvalidMint(msg)) => return Err(ApiError::InvalidMint(msg)),
        Err(e) => {
            warn!("Error RPC on-chain para {mint}: {e}");
            emit_log(log_tx, "ONCHAIN", format!("RPC degradado: {e}"), "warn").await;
            None
        }
    };

    let (market_data, market_unavailable) = match market_res {
        Ok(Some(mkt)) => {
            emit_log(
                log_tx,
                "MERCADO",
                format!(
                    "DEX: {} | Liquidez: ${:.0}",
                    mkt.dex, mkt.liquidity_usd
                ),
                "ok",
            )
            .await;
            (Some(mkt), false)
        }
        Ok(None) => {
            emit_log(log_tx, "MERCADO", "Sin pares activos en DexScreener", "warn").await;
            (None, false)
        }
        Err(e) => {
            warn!("Error DexScreener para {mint}: {e}");
            emit_log(log_tx, "MERCADO", format!("API de mercado degradada: {e}"), "warn").await;
            (None, true)
        }
    };

    let website_url = market_data.as_ref().and_then(|m| m.website.as_deref());
    if website_url.is_some() {
        emit_log(log_tx, "WEB", "Inspeccionando sitio web oficial...", "running").await;
    } else {
        emit_log(log_tx, "WEB", "Sin sitio web oficial listado en DexScreener", "warn").await;
    }

    let (web_data, web_unavailable) = match web::analyze_website(
        &state.http,
        state.config.firecrawl_api_key.as_deref(),
        website_url,
    )
    .await
    {
        Ok(w) => {
            emit_log(
                log_tx,
                "WEB",
                format!(
                    "Accesible: {} | Alertas: {}",
                    if w.reachable { "SÍ" } else { "NO" },
                    w.flags.len()
                ),
                if w.reachable { "ok" } else { "warn" },
            )
            .await;
            (Some(w), false)
        }
        Err(e) => {
            warn!("Error Firecrawl para {mint}: {e}");
            emit_log(log_tx, "WEB", format!("Análisis web degradado: {e}"), "warn").await;
            (None, true)
        }
    };

    emit_log(log_tx, "PUNTAJE", "Calculando índice de riesgo determinista...", "running").await;

    let scoring = compute_score(&ScoringInput {
        onchain: onchain_analysis.as_ref(),
        market: market_data.as_ref(),
        market_unavailable,
        web: web_data.as_ref(),
        web_unavailable,
        lang,
    });

    emit_log(
        log_tx,
        "PUNTAJE",
        format!("Puntaje: {}/100 ({})", scoring.score, scoring.level.label(lang)),
        "ok",
    )
    .await;

    emit_log(log_tx, "VOZ", "Sintetizando veredicto de voz con ElevenLabs...", "running").await;
    let lang_tag = match lang {
        Language::En => "en",
        Language::Es => "es",
    };
    let audio_url = voice::synthesize_verdict_audio(
        &state.http,
        &state.config,
        &scoring.verdict_text,
        lang_tag,
    )
    .await;

    if audio_url.is_some() {
        emit_log(log_tx, "VOZ", "Audio de veredicto listo", "ok").await;
    } else {
        emit_log(log_tx, "VOZ", "Audio no disponible (usando respaldo en texto)", "warn").await;
    }

    let response = ScanResponse {
        mint: mint.to_string(),
        score: scoring.score,
        level: scoring.level,
        findings: scoring.findings,
        onchain: onchain_analysis.map(|a| a.data),
        market: market_data,
        web: web_data,
        verdict_text: scoring.verdict_text,
        audio_url,
        scan_id: Uuid::new_v4().to_string(),
    };

    emit_log(log_tx, "SUPABASE", "Guardando auditoría en el feed en vivo...", "running").await;
    supabase::save_audit(&state.http, &state.config, &response).await;
    emit_log(log_tx, "LISTO", "Auditoría completada", "ok").await;

    Ok(response)
}
