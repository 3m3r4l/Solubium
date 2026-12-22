use std::time::Duration;

use reqwest::Client;
use serde_json::json;
use tracing::warn;

use crate::config::AppConfig;
use crate::types::ScanResponse;

/// Persists a completed audit row into Supabase `audits` table via REST API
/// using the `service_role` key. Never panics if Supabase is unconfigured or fails.
///
/// IMPORTANT: If this returns a 403, it means the SQL grants in
/// supabase/migrations/001_create_audits.sql have NOT been applied.
/// Run the migration in Supabase Dashboard > SQL Editor.
pub async fn save_audit(client: &Client, config: &AppConfig, scan: &ScanResponse) {
    let (Some(sb_url), Some(sb_key)) = (
        config.supabase_url.as_deref(),
        config.supabase_service_role_key.as_deref(),
    ) else {
        return;
    };

    let url = format!("{sb_url}/rest/v1/audits");
    let payload = json!({
        "id": scan.scan_id,
        "mint": scan.mint,
        "score": scan.score,
        "level": scan.level,
        "findings": scan.findings,
        "onchain": scan.onchain,
        "market": scan.market,
        "web": scan.web,
        "verdict_text": scan.verdict_text,
        "audio_url": scan.audio_url
    });

    let res = client
        .post(&url)
        .timeout(Duration::from_secs(4))
        .header("apikey", sb_key)
        .header("Authorization", format!("Bearer {sb_key}"))
        .header("Content-Type", "application/json")
        .header("Prefer", "return=minimal,resolution=merge-duplicates")
        .json(&payload)
        .send()
        .await;

    match res {
        Ok(r) if r.status().is_success() => {
            // Audit saved successfully to Supabase
        }
        Ok(r) => {
            let status = r.status();
            let body = r.text().await.unwrap_or_default();
            if status.as_u16() == 403 {
                warn!(
                    "Supabase insert FORBIDDEN (403). The SQL grants have NOT been applied. \
                     Run supabase/migrations/001_create_audits.sql in Supabase Dashboard > SQL Editor. \
                     Response body: {}",
                    body
                );
            } else {
                warn!("Supabase insert failed with HTTP {} — body: {}", status, body);
            }
        }
        Err(e) => {
            warn!("Supabase insert error: {e}");
        }
    }
}
