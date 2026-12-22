use std::time::Duration;

use reqwest::Client;
use serde_json::{json, Value};

use crate::types::WebData;

const RED_FLAG_PHRASES: &[(&str, &str)] = &[
    ("guaranteed", "Guaranteed return claims"),
    ("100x", "100x profit hype"),
    ("1000x", "1000x profit hype"),
    ("risk-free", "Risk-free investment claims"),
    ("risk free", "Risk-free investment claims"),
    ("no risk", "No-risk claims"),
    ("presale", "Unverified presale urgency"),
    ("double your", "Doubling return claims"),
    ("retorno garantizado", "Promesas de retorno garantizado"),
    ("sin riesgo", "Promesas sin riesgo"),
];

const SOCIAL_DOMAINS: &[&str] = &[
    "x.com/",
    "twitter.com/",
    "t.me/",
    "telegram.me/",
    "github.com/",
    "discord.gg/",
    "discord.com/invite",
];

const DOC_INDICATORS: &[&str] = &[
    "docs.",
    "gitbook",
    "whitepaper",
    "documentation",
    "/docs",
    "litepaper",
];

/// Scrapes the official website using Firecrawl (with an 8s timeout).
/// Never panics on unreachable sites; returns `reachable: false` cleanly.
pub async fn analyze_website(
    client: &Client,
    firecrawl_api_key: Option<&str>,
    website_url: Option<&str>,
) -> Result<WebData, String> {
    let url = match website_url {
        Some(u) if !u.trim().is_empty() => u.trim(),
        _ => {
            return Ok(WebData {
                reachable: false,
                flags: Vec::new(),
                has_socials: false,
                has_docs: false,
            });
        }
    };

    let markdown = if let Some(api_key) = firecrawl_api_key {
        scrape_with_firecrawl(client, api_key, url).await
    } else {
        scrape_fallback_http(client, url).await
    };

    match markdown {
        Ok(content) if !content.trim().is_empty() => Ok(evaluate_content(&content)),
        Ok(_) => Ok(WebData {
            reachable: false,
            flags: Vec::new(),
            has_socials: false,
            has_docs: false,
        }),
        Err(_) => Ok(WebData {
            reachable: false,
            flags: Vec::new(),
            has_socials: false,
            has_docs: false,
        }),
    }
}

async fn scrape_with_firecrawl(
    client: &Client,
    api_key: &str,
    url: &str,
) -> Result<String, String> {
    let resp = client
        .post("https://api.firecrawl.dev/v1/scrape")
        .timeout(Duration::from_secs(8))
        .bearer_auth(api_key)
        .json(&json!({
            "url": url,
            "formats": ["markdown"],
            "timeout": 7000
        }))
        .send()
        .await
        .map_err(|e| format!("Firecrawl request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Firecrawl returned HTTP {}", resp.status()));
    }

    let body: Value = resp
        .json()
        .await
        .map_err(|e| format!("Invalid Firecrawl JSON: {e}"))?;

    let success = body.get("success").and_then(|v| v.as_bool()).unwrap_or(false);
    if !success {
        return Err("Firecrawl scrape unsuccessful".to_string());
    }

    Ok(body
        .pointer("/data/markdown")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string())
}

async fn scrape_fallback_http(client: &Client, url: &str) -> Result<String, String> {
    let resp = client
        .get(url)
        .timeout(Duration::from_secs(8))
        .send()
        .await
        .map_err(|e| format!("HTTP fallback failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("HTTP fallback status {}", resp.status()));
    }

    resp.text()
        .await
        .map_err(|e| format!("Failed reading response text: {e}"))
}

pub fn evaluate_content(content: &str) -> WebData {
    let lower = content.to_lowercase();

    let mut flags = Vec::new();
    for (needle, label) in RED_FLAG_PHRASES {
        if lower.contains(needle) && !flags.iter().any(|f| f == label) {
            flags.push((*label).to_string());
        }
    }

    let has_socials = SOCIAL_DOMAINS.iter().any(|d| lower.contains(d));
    let has_docs = DOC_INDICATORS.iter().any(|d| lower.contains(d));

    WebData {
        reachable: true,
        flags,
        has_socials,
        has_docs,
    }
}
