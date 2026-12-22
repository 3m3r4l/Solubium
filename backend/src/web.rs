use std::net::IpAddr;
use std::time::Duration;

use reqwest::{Client, Url};
use serde_json::{json, Value};

use crate::types::WebData;

const MAX_FALLBACK_BYTES: usize = 512 * 1024;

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

    // SSRF guard: only allow public http(s) URLs
    if validate_public_http_url(url).is_err() {
        return Ok(WebData {
            reachable: false,
            flags: Vec::new(),
            has_socials: false,
            has_docs: false,
        });
    }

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
        .map_err(|_| "HTTP fallback request failed".to_string())?;

    if !resp.status().is_success() {
        return Err(format!("HTTP fallback status {}", resp.status()));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|_| "Failed reading response body".to_string())?;

    let slice = if bytes.len() > MAX_FALLBACK_BYTES {
        &bytes[..MAX_FALLBACK_BYTES]
    } else {
        &bytes[..]
    };

    Ok(String::from_utf8_lossy(slice).into_owned())
}

fn validate_public_http_url(raw: &str) -> Result<(), String> {
    let parsed = Url::parse(raw).map_err(|_| "Invalid URL".to_string())?;
    match parsed.scheme() {
        "http" | "https" => {}
        _ => return Err("Unsupported URL scheme".to_string()),
    }
    let host = parsed
        .host_str()
        .ok_or_else(|| "Missing host".to_string())?
        .to_lowercase();

    if host == "localhost"
        || host.ends_with(".localhost")
        || host.ends_with(".local")
        || host.ends_with(".internal")
        || host == "metadata.google.internal"
    {
        return Err("Disallowed host".to_string());
    }

    if let Ok(ip) = host.trim_matches(|c| c == '[' || c == ']').parse::<IpAddr>() {
        let is_blocked = match ip {
            IpAddr::V4(v4) => {
                v4.is_private()
                    || v4.is_loopback()
                    || v4.is_link_local()
                    || v4.is_broadcast()
                    || v4.is_unspecified()
                    || v4.is_multicast()
            }
            IpAddr::V6(v6) => {
                v6.is_loopback()
                    || v6.is_unspecified()
                    || v6.is_multicast()
                    || v6.segments()[0] & 0xfe00 == 0xfc00
                    || v6.segments()[0] & 0xffc0 == 0xfe80
            }
        };
        if is_blocked {
            return Err("Disallowed IP range".to_string());
        }
    }

    Ok(())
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
