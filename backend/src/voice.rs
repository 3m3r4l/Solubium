use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use base64::{engine::general_purpose::STANDARD, Engine};
use reqwest::Client;
use serde_json::json;
use sha2::{Digest, Sha256};
use tracing::warn;

use crate::config::AppConfig;

const STORAGE_BUCKET: &str = "verdicts";

/// Once a 402 Payment Required is received from ElevenLabs, skip all future TTS calls
/// for the lifetime of this process to avoid spamming the quota-exhausted endpoint.
static ELEVENLABS_QUOTA_EXHAUSTED: AtomicBool = AtomicBool::new(false);

/// Generates (or fetches from cache) an ElevenLabs MP3 for `verdict_text`.
/// Returns a public Supabase Storage URL, a base64 data URI, or `None` on failure.
pub async fn synthesize_verdict_audio(
    client: &Client,
    config: &AppConfig,
    verdict_text: &str,
    lang_tag: &str,
) -> Option<String> {
    // Skip ElevenLabs entirely if quota was already exhausted this session
    if ELEVENLABS_QUOTA_EXHAUSTED.load(Ordering::Relaxed) {
        return None;
    }

    let api_key = config.elevenlabs_api_key.as_deref()?;

    let hash = hash_verdict(lang_tag, verdict_text);
    let object_path = format!("{hash}.mp3");

    // 1. Check Supabase Storage cache first
    if let (Some(sb_url), Some(sb_key)) = (
        config.supabase_url.as_deref(),
        config.supabase_service_role_key.as_deref(),
    ) {
        let public_url = format!("{sb_url}/storage/v1/object/public/{STORAGE_BUCKET}/{object_path}");
        if let Ok(head_resp) = client
            .head(&public_url)
            .timeout(Duration::from_secs(2))
            .send()
            .await
        {
            if head_resp.status().is_success() {
                return Some(public_url);
            }
        }

        // 2. Cache miss -> call ElevenLabs TTS
        let audio_bytes = call_elevenlabs(client, api_key, &config.elevenlabs_voice_id, verdict_text).await?;

        // 3. Upload to Supabase Storage
        let upload_url = format!("{sb_url}/storage/v1/object/{STORAGE_BUCKET}/{object_path}");
        let upload_res = client
            .post(&upload_url)
            .timeout(Duration::from_secs(5))
            .header("Authorization", format!("Bearer {sb_key}"))
            .header("apikey", sb_key)
            .header("Content-Type", "audio/mpeg")
            .header("x-upsert", "true")
            .body(audio_bytes.clone())
            .send()
            .await;

        match upload_res {
            Ok(resp) if resp.status().is_success() => return Some(public_url),
            Ok(resp) => {
                warn!("Supabase Storage upload failed with HTTP {}", resp.status());
            }
            Err(e) => {
                warn!("Supabase Storage upload error: {e}");
            }
        }

        // Fallback to base64 data URL if <= 512 KB
        if audio_bytes.len() <= 512 * 1024 {
            return Some(format!("data:audio/mpeg;base64,{}", STANDARD.encode(&audio_bytes)));
        }
        return None;
    }

    // No Supabase configured -> call ElevenLabs and return base64 data URI
    let audio_bytes = call_elevenlabs(client, api_key, &config.elevenlabs_voice_id, verdict_text).await?;
    if audio_bytes.len() <= 512 * 1024 {
        Some(format!("data:audio/mpeg;base64,{}", STANDARD.encode(&audio_bytes)))
    } else {
        None
    }
}

async fn call_elevenlabs(
    client: &Client,
    api_key: &str,
    voice_id: &str,
    text: &str,
) -> Option<Vec<u8>> {
    // Guard: skip if quota already known exhausted
    if ELEVENLABS_QUOTA_EXHAUSTED.load(Ordering::Relaxed) {
        return None;
    }

    let url = format!("https://api.elevenlabs.io/v1/text-to-speech/{voice_id}");
    let resp = client
        .post(&url)
        .timeout(Duration::from_secs(8))
        .header("xi-api-key", api_key)
        .header("Accept", "audio/mpeg")
        .json(&json!({
            "text": text,
            "model_id": "eleven_flash_v2_5",
            "voice_settings": {
                "stability": 0.55,
                "similarity_boost": 0.75
            }
        }))
        .send()
        .await;

    match resp {
        Ok(r) if r.status().is_success() => r.bytes().await.ok().map(|b| b.to_vec()),
        Ok(r) if r.status().as_u16() == 402 => {
            // Payment Required — disable TTS for the rest of this process lifetime
            ELEVENLABS_QUOTA_EXHAUSTED.store(true, Ordering::Relaxed);
            warn!("ElevenLabs quota exhausted (402 Payment Required). TTS disabled for this session. Add credits at https://elevenlabs.io/");
            None
        }
        Ok(r) => {
            warn!("ElevenLabs returned HTTP {}", r.status());
            None
        }
        Err(e) => {
            warn!("ElevenLabs request error: {e}");
            None
        }
    }
}

pub fn hash_verdict(lang_tag: &str, text: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(lang_tag.as_bytes());
    hasher.update(b":");
    hasher.update(text.as_bytes());
    let digest = hasher.finalize();
    digest.iter().map(|b| format!("{b:02x}")).collect()
}
