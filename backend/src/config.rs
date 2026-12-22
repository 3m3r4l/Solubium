use std::env;

#[derive(Clone, Debug)]
pub struct AppConfig {
    pub port: u16,
    pub solana_rpc_url: String,
    pub firecrawl_api_key: Option<String>,
    pub elevenlabs_api_key: Option<String>,
    pub elevenlabs_voice_id: String,
    pub supabase_url: Option<String>,
    pub supabase_service_role_key: Option<String>,
    pub allowed_origin: String,
}

impl AppConfig {
    pub fn from_env() -> Self {
        let port = env::var("PORT")
            .ok()
            .and_then(|v| v.parse::<u16>().ok())
            .unwrap_or(8080);

        let solana_rpc_url = non_empty_env("SOLANA_RPC_URL")
            .or_else(|| {
                non_empty_env("HELIUS_API_KEY")
                    .map(|k| format!("https://mainnet.helius-rpc.com/?api-key={k}"))
            })
            .unwrap_or_else(|| "https://api.mainnet-beta.solana.com".to_string());

        let firecrawl_api_key = non_empty_env("FIRECRAWL_API_KEY");
        let elevenlabs_api_key = non_empty_env("ELEVENLABS_API_KEY");
        let elevenlabs_voice_id = env::var("ELEVENLABS_VOICE_ID")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "21m00Tcm4TlvDq8ikWAM".to_string());

        let supabase_url = non_empty_env("SUPABASE_URL")
            .map(|u| u.trim_end_matches('/').to_string());
        let supabase_service_role_key = non_empty_env("SUPABASE_SERVICE_ROLE_KEY");

        let allowed_origin = env::var("ALLOWED_ORIGIN")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| "http://localhost:3000".to_string());

        Self {
            port,
            solana_rpc_url,
            firecrawl_api_key,
            elevenlabs_api_key,
            elevenlabs_voice_id,
            supabase_url,
            supabase_service_role_key,
            allowed_origin,
        }
    }
}

fn non_empty_env(key: &str) -> Option<String> {
    env::var(key).ok().filter(|s| !s.trim().is_empty())
}
