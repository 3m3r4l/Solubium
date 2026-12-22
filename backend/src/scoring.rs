use crate::solana::MintAnalysis;
use crate::types::{Finding, Language, MarketData, RiskLevel, Severity, WebData};

pub struct ScoringInput<'a> {
    pub onchain: Option<&'a MintAnalysis>,
    pub market: Option<&'a MarketData>,
    pub market_unavailable: bool,
    pub web: Option<&'a WebData>,
    pub web_unavailable: bool,
    pub lang: Language,
}

pub struct ScoringOutput {
    pub score: u8,
    pub level: RiskLevel,
    pub findings: Vec<Finding>,
    pub verdict_text: String,
}

/// Pure deterministic scoring engine.
/// Never labels tokens as "scam" or "fraud"; always communicates "risk signals"
/// and "issuer trust risk".
pub fn compute_score(input: &ScoringInput<'_>) -> ScoringOutput {
    let mut findings: Vec<Finding> = Vec::new();
    let lang = input.lang;

    if let Some(oc) = input.onchain {
        if oc.data.mint_authority.is_some() {
            findings.push(Finding {
                id: "MINT_AUTH_ACTIVE".to_string(),
                severity: Severity::High,
                title: t(lang, "Active mint authority", "Autoridad de emisión activa"),
                detail: t(
                    lang,
                    "Issuer trust risk: the mint authority can create additional tokens at any time.",
                    "Riesgo de confianza en el emisor: la autoridad puede emitir más tokens en cualquier momento.",
                ),
                points: 30,
            });
        }

        if oc.data.freeze_authority.is_some() {
            findings.push(Finding {
                id: "FREEZE_AUTH_ACTIVE".to_string(),
                severity: Severity::High,
                title: t(lang, "Active freeze authority", "Autoridad de congelación activa"),
                detail: t(
                    lang,
                    "Issuer trust risk: the freeze authority can pause transfers on holder accounts.",
                    "Riesgo de confianza en el emisor: la autoridad puede congelar transferencias en cuentas.",
                ),
                points: 20,
            });
        }

        if !oc.dangerous_t22_extensions.is_empty() {
            let exts = oc.dangerous_t22_extensions.join(", ");
            findings.push(Finding {
                id: "T22_DANGEROUS_EXT".to_string(),
                severity: Severity::High,
                title: t(
                    lang,
                    "High-impact Token-2022 extensions",
                    "Extensiones Token-2022 de alto impacto",
                ),
                detail: match lang {
                    Language::En => format!(
                        "Issuer trust risk: Token-2022 extensions detected ({exts}) that alter transfer behavior."
                    ),
                    Language::Es => format!(
                        "Riesgo de confianza en el emisor: extensiones Token-2022 detectadas ({exts}) que alteran transferencias."
                    ),
                },
                points: 20,
            });
        }

        if oc.data.top10_pct > 50.0 {
            let pts: u8 = if oc.data.top10_pct > 80.0 {
                25
            } else if oc.data.top10_pct > 65.0 {
                18
            } else {
                10
            };
            let sev = if pts >= 20 {
                Severity::High
            } else {
                Severity::Medium
            };
            findings.push(Finding {
                id: "TOP10_CONCENTRATION".to_string(),
                severity: sev,
                title: t(
                    lang,
                    "High top-10 holder concentration",
                    "Alta concentración en top 10 tenedores",
                ),
                detail: match lang {
                    Language::En => format!(
                        "Top 10 non-pool wallets hold {:.1}% of total supply, increasing sell-pressure risk.",
                        oc.data.top10_pct
                    ),
                    Language::Es => format!(
                        "Las 10 mayores billeteras (sin pools) concentran {:.1}% del suministro total.",
                        oc.data.top10_pct
                    ),
                },
                points: pts,
            });
        }
    } else {
        findings.push(info_unavailable(
            "ONCHAIN_UNAVAILABLE",
            lang,
            "On-chain data unavailable",
            "Datos on-chain no disponibles",
            "Could not retrieve mint metadata from Solana RPC.",
            "No se pudieron obtener los datos on-chain desde el RPC de Solana.",
        ));
    }

    if input.market_unavailable {
        findings.push(info_unavailable(
            "MARKET_UNAVAILABLE",
            lang,
            "Market data unavailable",
            "Datos de mercado no disponibles",
            "DexScreener did not respond; liquidity metrics could not be verified.",
            "DexScreener no respondió; no se pudo verificar la liquidez.",
        ));
    } else if let Some(mkt) = input.market {
        if mkt.liquidity_usd < 10_000.0 {
            findings.push(Finding {
                id: "LOW_LIQUIDITY".to_string(),
                severity: Severity::Medium,
                title: t(lang, "Low market liquidity", "Liquidez de mercado baja"),
                detail: match lang {
                    Language::En => format!(
                        "Primary pool liquidity is ${:.0}, below the $10,000 threshold.",
                        mkt.liquidity_usd
                    ),
                    Language::Es => format!(
                        "La liquidez principal es de ${:.0}, por debajo del umbral de $10,000.",
                        mkt.liquidity_usd
                    ),
                },
                points: 15,
            });
        }

        if let Some(age) = mkt.pair_age_hours {
            if age < 24.0 {
                findings.push(Finding {
                    id: "NEW_PAIR".to_string(),
                    severity: Severity::Medium,
                    title: t(lang, "Newly created trading pair", "Par de mercado reciente"),
                    detail: match lang {
                        Language::En => format!(
                            "The main trading pair is only {:.1} hours old.",
                            age
                        ),
                        Language::Es => format!(
                            "El par principal tiene apenas {:.1} horas de antigüedad.",
                            age
                        ),
                    },
                    points: 10,
                });
            }
        }
    } else {
        findings.push(Finding {
            id: "NO_LIQUIDITY_PAIR".to_string(),
            severity: Severity::Medium,
            title: t(lang, "No active liquidity pair", "Sin par de liquidez activo"),
            detail: t(
                lang,
                "No trading pairs were found on DexScreener for this mint.",
                "No se encontraron pares de intercambio activos en DexScreener.",
            ),
            points: 15,
        });
    }

    if input.web_unavailable {
        findings.push(info_unavailable(
            "WEB_UNAVAILABLE",
            lang,
            "Website analysis unavailable",
            "Análisis web no disponible",
            "Web scraping timed out or failed; official site could not be inspected.",
            "El análisis web falló o excedió el tiempo límite.",
        ));
    } else if let Some(web) = input.web {
        let has_website = input
            .market
            .and_then(|m| m.website.as_deref())
            .map(|w| !w.trim().is_empty())
            .unwrap_or(false);

        if !has_website || !web.reachable {
            findings.push(Finding {
                id: "WEB_MISSING".to_string(),
                severity: Severity::Low,
                title: t(
                    lang,
                    "Missing or unreachable website",
                    "Sitio web ausente o inaccesible",
                ),
                detail: t(
                    lang,
                    "No reachable official website was found for project verification.",
                    "No se encontró un sitio web oficial accesible para verificar el proyecto.",
                ),
                points: 10,
            });
        } else if !web.flags.is_empty() && !web.has_docs && !web.has_socials {
            let flag_list = web.flags.join(", ");
            findings.push(Finding {
                id: "WEB_RED_FLAGS".to_string(),
                severity: Severity::Medium,
                title: t(lang, "Promotional red-flag language", "Señales de alerta en la web"),
                detail: match lang {
                    Language::En => format!(
                        "Website uses high-risk promotional phrases ({flag_list}) without docs or social links."
                    ),
                    Language::Es => format!(
                        "El sitio usa frases promocionales de riesgo ({flag_list}) sin documentación ni redes."
                    ),
                },
                points: 10,
            });
        }

        let market_has_socials = input
            .market
            .map(|m| !m.socials.is_empty())
            .unwrap_or(false);

        if !web.has_socials && !market_has_socials {
            findings.push(Finding {
                id: "NO_SOCIALS".to_string(),
                severity: Severity::Low,
                title: t(lang, "No verified social channels", "Sin canales sociales verificados"),
                detail: t(
                    lang,
                    "No X, Telegram, or GitHub links were detected in market or web metadata.",
                    "No se detectaron enlaces a X, Telegram o GitHub en mercado ni web.",
                ),
                points: 5,
            });
        }
    }

    // Sort findings by points descending, then by id for deterministic output
    findings.sort_by(|a, b| b.points.cmp(&a.points).then_with(|| a.id.cmp(&b.id)));

    let total: u16 = findings.iter().map(|f| f.points as u16).sum();
    let score: u8 = total.min(100) as u8;
    let level = RiskLevel::from_score(score);
    let verdict_text = build_verdict_text(score, level, &findings, lang);

    ScoringOutput {
        score,
        level,
        findings,
        verdict_text,
    }
}

/// Generates a deterministic, ~60-word max spoken verdict without an LLM.
pub fn build_verdict_text(
    score: u8,
    level: RiskLevel,
    findings: &[Finding],
    lang: Language,
) -> String {
    let top_titles: Vec<&str> = findings
        .iter()
        .filter(|f| f.points > 0)
        .take(3)
        .map(|f| f.title.as_str())
        .collect();

    let level_label = level.label(lang);

    match lang {
        Language::En => {
            if top_titles.is_empty() {
                format!(
                    "Solubium IA scan complete. Risk score is {score} out of 100, level {level_label}. No major on-chain or market risk signals were detected. Always verify liquidity and issuer permissions before interacting."
                )
            } else {
                let joined = top_titles.join(", ");
                let advice = match level {
                    RiskLevel::Low => "Risk signals are minimal; proceed with standard verification.",
                    RiskLevel::Medium => "Moderate risk signals detected; review details carefully.",
                    RiskLevel::High | RiskLevel::Critical => {
                        "Significant risk signals detected; exercise extreme caution before interacting."
                    }
                };
                format!(
                    "Solubium IA alert. Risk score is {score} out of 100, level {level_label}. Key risk signals: {joined}. {advice}"
                )
            }
        }
        Language::Es => {
            if top_titles.is_empty() {
                format!(
                    "Escaneo Solubium IA completo. Puntaje de riesgo {score} sobre 100, nivel {level_label}. No se detectaron señales de riesgo relevantes. Verifica siempre la liquidez y permisos antes de operar."
                )
            } else {
                let joined = top_titles.join(", ");
                let advice = match level {
                    RiskLevel::Low => "Señales mínimas de riesgo; procede con verificación estándar.",
                    RiskLevel::Medium => "Señales moderadas de riesgo; revisa los detalles con atención.",
                    RiskLevel::High | RiskLevel::Critical => {
                        "Señales de riesgo significativas; extrema precaución antes de interactuar."
                    }
                };
                format!(
                    "Alerta Solubium IA. Puntaje de riesgo {score} sobre 100, nivel {level_label}. Señales principales: {joined}. {advice}"
                )
            }
        }
    }
}

fn t(lang: Language, en: &str, es: &str) -> String {
    match lang {
        Language::En => en.to_string(),
        Language::Es => es.to_string(),
    }
}

fn info_unavailable(
    id: &str,
    lang: Language,
    title_en: &str,
    title_es: &str,
    detail_en: &str,
    detail_es: &str,
) -> Finding {
    Finding {
        id: id.to_string(),
        severity: Severity::Info,
        title: t(lang, title_en, title_es),
        detail: t(lang, detail_en, detail_es),
        points: 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::OnchainData;

    fn base_onchain() -> MintAnalysis {
        MintAnalysis {
            data: OnchainData {
                supply: "1000000".to_string(),
                decimals: 6,
                mint_authority: None,
                freeze_authority: None,
                program: "spl-token".to_string(),
                top10_pct: 12.0,
                extensions: vec![],
            },
            dangerous_t22_extensions: vec![],
        }
    }

    fn base_market() -> MarketData {
        MarketData {
            liquidity_usd: 50_000.0,
            pair_age_hours: Some(120.0),
            dex: "raydium".to_string(),
            website: Some("https://example.org".to_string()),
            socials: vec!["https://x.com/example".to_string()],
        }
    }

    fn base_web() -> WebData {
        WebData {
            reachable: true,
            flags: vec![],
            has_socials: true,
            has_docs: true,
        }
    }

    #[test]
    fn clean_token_scores_zero_low() {
        let oc = base_onchain();
        let mkt = base_market();
        let web = base_web();
        let out = compute_score(&ScoringInput {
            onchain: Some(&oc),
            market: Some(&mkt),
            market_unavailable: false,
            web: Some(&web),
            web_unavailable: false,
            lang: Language::En,
        });
        assert_eq!(out.score, 0);
        assert_eq!(out.level, RiskLevel::Low);
        assert!(out.findings.is_empty());
    }

    #[test]
    fn mint_and_freeze_authorities_trigger_50_high() {
        let mut oc = base_onchain();
        oc.data.mint_authority = Some("Auth111".to_string());
        oc.data.freeze_authority = Some("Auth222".to_string());
        let mkt = base_market();
        let web = base_web();
        let out = compute_score(&ScoringInput {
            onchain: Some(&oc),
            market: Some(&mkt),
            market_unavailable: false,
            web: Some(&web),
            web_unavailable: false,
            lang: Language::En,
        });
        assert_eq!(out.score, 50);
        assert_eq!(out.level, RiskLevel::High);
        assert!(out.findings.iter().any(|f| f.id == "MINT_AUTH_ACTIVE" && f.points == 30));
        assert!(out.findings.iter().any(|f| f.id == "FREEZE_AUTH_ACTIVE" && f.points == 20));
    }

    #[test]
    fn token_2022_dangerous_extension_adds_20() {
        let mut oc = base_onchain();
        oc.data.program = "token-2022".to_string();
        oc.dangerous_t22_extensions = vec!["permanentDelegate".to_string()];
        let mkt = base_market();
        let web = base_web();
        let out = compute_score(&ScoringInput {
            onchain: Some(&oc),
            market: Some(&mkt),
            market_unavailable: false,
            web: Some(&web),
            web_unavailable: false,
            lang: Language::En,
        });
        assert_eq!(out.score, 20);
        assert!(out.findings.iter().any(|f| f.id == "T22_DANGEROUS_EXT" && f.points == 20));
    }

    #[test]
    fn top10_concentration_scales_from_10_to_25() {
        let mut oc = base_onchain();
        oc.data.top10_pct = 55.0;
        let mkt = base_market();
        let web = base_web();
        let out_mid = compute_score(&ScoringInput {
            onchain: Some(&oc),
            market: Some(&mkt),
            market_unavailable: false,
            web: Some(&web),
            web_unavailable: false,
            lang: Language::En,
        });
        assert_eq!(out_mid.score, 10);

        oc.data.top10_pct = 85.0;
        let out_high = compute_score(&ScoringInput {
            onchain: Some(&oc),
            market: Some(&mkt),
            market_unavailable: false,
            web: Some(&web),
            web_unavailable: false,
            lang: Language::En,
        });
        assert_eq!(out_high.score, 25);
    }

    #[test]
    fn low_liquidity_and_new_pair_add_25() {
        let oc = base_onchain();
        let mut mkt = base_market();
        mkt.liquidity_usd = 1200.0;
        mkt.pair_age_hours = Some(4.0);
        let web = base_web();
        let out = compute_score(&ScoringInput {
            onchain: Some(&oc),
            market: Some(&mkt),
            market_unavailable: false,
            web: Some(&web),
            web_unavailable: false,
            lang: Language::En,
        });
        assert_eq!(out.score, 25);
        assert_eq!(out.level, RiskLevel::Medium);
        assert!(out.findings.iter().any(|f| f.id == "LOW_LIQUIDITY"));
        assert!(out.findings.iter().any(|f| f.id == "NEW_PAIR"));
    }

    #[test]
    fn no_liquidity_pair_adds_15() {
        let oc = base_onchain();
        let web = base_web();
        let out = compute_score(&ScoringInput {
            onchain: Some(&oc),
            market: None,
            market_unavailable: false,
            web: Some(&web),
            web_unavailable: false,
            lang: Language::En,
        });
        assert!(out.findings.iter().any(|f| f.id == "NO_LIQUIDITY_PAIR" && f.points == 15));
    }

    #[test]
    fn web_missing_and_no_socials() {
        let oc = base_onchain();
        let mut mkt = base_market();
        mkt.website = None;
        mkt.socials = vec![];
        let web = WebData {
            reachable: false,
            flags: vec![],
            has_socials: false,
            has_docs: false,
        };
        let out = compute_score(&ScoringInput {
            onchain: Some(&oc),
            market: Some(&mkt),
            market_unavailable: false,
            web: Some(&web),
            web_unavailable: false,
            lang: Language::En,
        });
        assert_eq!(out.score, 15);
        assert!(out.findings.iter().any(|f| f.id == "WEB_MISSING" && f.points == 10));
        assert!(out.findings.iter().any(|f| f.id == "NO_SOCIALS" && f.points == 5));
    }

    #[test]
    fn web_red_flags_without_docs_or_socials() {
        let oc = base_onchain();
        let mut mkt = base_market();
        mkt.socials = vec![];
        let web = WebData {
            reachable: true,
            flags: vec!["100x profit hype".to_string()],
            has_socials: false,
            has_docs: false,
        };
        let out = compute_score(&ScoringInput {
            onchain: Some(&oc),
            market: Some(&mkt),
            market_unavailable: false,
            web: Some(&web),
            web_unavailable: false,
            lang: Language::En,
        });
        assert_eq!(out.score, 15);
        assert!(out.findings.iter().any(|f| f.id == "WEB_RED_FLAGS" && f.points == 10));
    }

    #[test]
    fn score_caps_at_100_and_verdict_is_concise() {
        let mut oc = base_onchain();
        oc.data.mint_authority = Some("A".to_string());
        oc.data.freeze_authority = Some("B".to_string());
        oc.dangerous_t22_extensions = vec!["permanentDelegate".to_string()];
        oc.data.top10_pct = 92.0;

        let mut mkt = base_market();
        mkt.liquidity_usd = 500.0;
        mkt.pair_age_hours = Some(1.0);
        mkt.socials = vec![];

        let web = WebData {
            reachable: true,
            flags: vec!["Guaranteed return claims".to_string()],
            has_socials: false,
            has_docs: false,
        };

        let out = compute_score(&ScoringInput {
            onchain: Some(&oc),
            market: Some(&mkt),
            market_unavailable: false,
            web: Some(&web),
            web_unavailable: false,
            lang: Language::Es,
        });
        assert_eq!(out.score, 100);
        assert_eq!(out.level, RiskLevel::Critical);
        assert!(out.verdict_text.split_whitespace().count() <= 65);
        assert!(!out.verdict_text.to_lowercase().contains("estafa"));
    }
}
