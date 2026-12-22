use std::time::{Duration, SystemTime, UNIX_EPOCH};

use reqwest::Client;
use serde_json::Value;

use crate::types::MarketData;

/// Fetches market data for a Solana mint from DexScreener.
/// Returns `Ok(None)` cleanly if no trading pairs exist.
pub async fn fetch_market_data(client: &Client, mint: &str) -> Result<Option<MarketData>, String> {
    let url = format!("https://api.dexscreener.com/latest/dex/tokens/{mint}");
    let resp = client
        .get(&url)
        .timeout(Duration::from_secs(5))
        .send()
        .await
        .map_err(|e| format!("DexScreener request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("DexScreener returned HTTP {}", resp.status()));
    }

    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("Invalid DexScreener JSON: {e}"))?;

    let pairs = match json.get("pairs").and_then(|v| v.as_array()) {
        Some(p) if !p.is_empty() => p,
        _ => return Ok(None),
    };

    // Prefer Solana pairs and pick the one with highest USD liquidity
    let best_pair = pairs
        .iter()
        .filter(|p| {
            p.get("chainId")
                .and_then(|c| c.as_str())
                .map(|c| c.eq_ignore_ascii_case("solana"))
                .unwrap_or(true)
        })
        .max_by(|a, b| {
            let liq_a = a.pointer("/liquidity/usd").and_then(|v| v.as_f64()).unwrap_or(0.0);
            let liq_b = b.pointer("/liquidity/usd").and_then(|v| v.as_f64()).unwrap_or(0.0);
            liq_a.partial_cmp(&liq_b).unwrap_or(std::cmp::Ordering::Equal)
        });

    let pair = match best_pair {
        Some(p) => p,
        None => return Ok(None),
    };

    let liquidity_usd = pair
        .pointer("/liquidity/usd")
        .and_then(|v| v.as_f64())
        .unwrap_or(0.0);

    let dex = pair
        .get("dexId")
        .and_then(|v| v.as_str())
        .unwrap_or("unknown")
        .to_string();

    let pair_age_hours = pair.get("pairCreatedAt").and_then(|v| v.as_u64()).map(|created_ms| {
        let now_ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(created_ms);
        let diff_ms = now_ms.saturating_sub(created_ms);
        ((diff_ms as f64 / 3_600_000.0) * 10.0).round() / 10.0
    });

    let website = pair
        .pointer("/info/websites")
        .and_then(|v| v.as_array())
        .and_then(|arr| arr.first())
        .and_then(|w| w.get("url"))
        .and_then(|u| u.as_str())
        .map(|s| s.to_string());

    let mut socials = Vec::new();
    if let Some(social_arr) = pair.pointer("/info/socials").and_then(|v| v.as_array()) {
        for item in social_arr {
            if let Some(url) = item.get("url").and_then(|v| v.as_str()) {
                socials.push(url.to_string());
            } else if let Some(kind) = item.get("type").and_then(|v| v.as_str()) {
                socials.push(kind.to_string());
            }
        }
    }

    Ok(Some(MarketData {
        liquidity_usd,
        pair_age_hours,
        dex,
        website,
        socials,
    }))
}
