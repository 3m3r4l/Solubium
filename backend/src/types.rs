use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    En,
    Es,
}

impl Default for Language {
    fn default() -> Self {
        Self::En
    }
}

#[derive(Debug, Deserialize)]
pub struct ScanRequest {
    pub mint: String,
    #[serde(default)]
    pub lang: Language,
}

#[derive(Debug, Deserialize)]
pub struct StreamQuery {
    pub mint: String,
    #[serde(default)]
    pub lang: Language,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum RiskLevel {
    Low,
    Medium,
    High,
    Critical,
}

impl RiskLevel {
    pub fn from_score(score: u8) -> Self {
        match score {
            0..=24 => Self::Low,
            25..=49 => Self::Medium,
            50..=74 => Self::High,
            _ => Self::Critical,
        }
    }

    pub fn label(&self, lang: Language) -> &'static str {
        match (self, lang) {
            (Self::Low, Language::En) => "LOW",
            (Self::Medium, Language::En) => "MEDIUM",
            (Self::High, Language::En) => "HIGH",
            (Self::Critical, Language::En) => "CRITICAL",
            (Self::Low, Language::Es) => "BAJO",
            (Self::Medium, Language::Es) => "MEDIO",
            (Self::High, Language::Es) => "ALTO",
            (Self::Critical, Language::Es) => "CRÍTICO",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Severity {
    Info,
    Low,
    Medium,
    High,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Finding {
    pub id: String,
    pub severity: Severity,
    pub title: String,
    pub detail: String,
    pub points: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OnchainData {
    pub supply: String,
    pub decimals: u8,
    pub mint_authority: Option<String>,
    pub freeze_authority: Option<String>,
    pub program: String,
    pub top10_pct: f64,
    pub extensions: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MarketData {
    pub liquidity_usd: f64,
    pub pair_age_hours: Option<f64>,
    pub dex: String,
    pub website: Option<String>,
    #[serde(default)]
    pub socials: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WebData {
    pub reachable: bool,
    pub flags: Vec<String>,
    pub has_socials: bool,
    #[serde(default)]
    pub has_docs: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanResponse {
    pub mint: String,
    pub score: u8,
    pub level: RiskLevel,
    pub findings: Vec<Finding>,
    pub onchain: Option<OnchainData>,
    pub market: Option<MarketData>,
    pub web: Option<WebData>,
    pub verdict_text: String,
    pub audio_url: Option<String>,
    pub scan_id: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ScanLogEvent {
    pub step: String,
    pub message: String,
    pub status: String,
}

/// Validates that a mint string is valid base58 and decodes to exactly 32 bytes.
pub fn validate_mint(mint: &str) -> Result<String, String> {
    let trimmed = mint.trim();
    if trimmed.is_empty() {
        return Err("Mint address cannot be empty".to_string());
    }
    let decoded = bs58::decode(trimmed)
        .into_vec()
        .map_err(|_| "Invalid base58 encoding".to_string())?;
    if decoded.len() != 32 {
        return Err(format!(
            "Expected 32-byte public key, got {} bytes",
            decoded.len()
        ));
    }
    Ok(trimmed.to_string())
}
