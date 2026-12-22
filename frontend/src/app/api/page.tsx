"use client";

import { useState } from "react";
import { Check, Copy, Server, Terminal } from "lucide-react";
import { useLang } from "@/lib/i18n";

function CodeBlock({ title, code }: { title: string; code: string }) {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#05070b]">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
          {title}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-200 transition hover:border-sky-400 hover:text-sky-300"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? t("Copiado", "Copied") : t("Copiar", "Copy")}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";

const CURL_EXAMPLE = `curl -X POST ${API_BASE}/api/scan \\
  -H "Content-Type: application/json" \\
  -d '{"mint":"DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263","lang":"es"}'`;

const TS_EXAMPLE = `const resp = await fetch("${API_BASE}/api/scan", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    lang: "en",
  }),
});

if (!resp.ok) {
  const err = await resp.json();
  throw new Error(err.error);
}

const data = await resp.json();
console.log(data.score, data.level, data.verdict_text);`;

const RUST_EXAMPLE = `use reqwest::Client;
use serde_json::json;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = Client::new();
    let res = client
        .post("${API_BASE}/api/scan")
        .json(&json!({
            "mint": "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
            "lang": "en"
        }))
        .send()
        .await?
        .json::<serde_json::Value>()
        .await?;

    println!("{}", serde_json::to_string_pretty(&res)?);
    Ok(())
}`;

const RESPONSE_EXAMPLE = `{
  "mint": "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  "score": 10,
  "level": "LOW",
  "findings": [],
  "onchain": {
    "supply": "93526170019115830000",
    "decimals": 5,
    "mint_authority": null,
    "freeze_authority": null,
    "program": "spl-token",
    "top10_pct": 14.2,
    "extensions": []
  },
  "market": {
    "liquidity_usd": 1245000.0,
    "pair_age_hours": 18200.0,
    "dex": "raydium",
    "website": "https://bonkcoin.com",
    "socials": ["https://x.com/bonk_inu"]
  },
  "web": {
    "reachable": true,
    "flags": [],
    "has_socials": true,
    "has_docs": false
  },
  "verdict_text": "Solubium IA scan complete...",
  "audio_url": "https://.../verdicts/hash.mp3",
  "scan_id": "550e8400-e29b-41d4-a716-446655440000"
}`;

export default function ApiPage() {
  const { t } = useLang();

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="rounded-2xl border border-radar-border bg-radar-panel p-6 sm:p-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 font-mono text-xs text-sky-300">
          <Server className="h-3.5 w-3.5" />
          Backend Rust (Axum) · Base URL: {API_BASE}
        </div>
        <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
          {t("Referencia de la API de Solubium IA", "Solubium IA API Reference")}
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          {t(
            "Integra el motor determinista de auditoría de Solana en tus bots, paneles internos o extensiones mediante REST o Server-Sent Events (SSE).",
            "Integrate the deterministic Solana audit engine into your bots, internal dashboards, or extensions via REST or Server-Sent Events (SSE)."
          )}
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="font-mono text-xs uppercase tracking-widest text-slate-300">
          {t("Endpoints Principales", "Core Endpoints")}
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-radar-border bg-radar-panel p-5">
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-bold text-emerald-300">
              GET
            </span>
            <p className="mt-2 font-mono text-sm font-semibold text-white">/health</p>
            <p className="mt-1 text-xs text-slate-400">
              {t(
                "Verifica el estado del servidor Rust Axum. Devuelve HTTP 200.",
                "Checks the Rust Axum server status. Returns HTTP 200."
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-radar-border bg-radar-panel p-5">
            <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-xs font-bold text-sky-300">
              POST
            </span>
            <p className="mt-2 font-mono text-sm font-semibold text-white">/api/scan</p>
            <p className="mt-1 text-xs text-slate-400">
              {t(
                "Ejecuta la auditoría completa en paralelo y devuelve el reporte JSON completo.",
                "Runs the full audit in parallel and returns the complete JSON report."
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-radar-border bg-radar-panel p-5">
            <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
              GET (SSE)
            </span>
            <p className="mt-2 font-mono text-sm font-semibold text-white">/api/scan/stream</p>
            <p className="mt-1 text-xs text-slate-400">
              {t(
                "Transmite eventos log por etapa y finaliza con complete.",
                "Streams stage log events and finishes with complete."
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-radar-border bg-radar-panel p-6">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-sky-400" />
          <h2 className="text-lg font-bold text-white">
            {t("Estructura de Respuesta (200 OK)", "Response Structure (200 OK)")}
          </h2>
        </div>
        <p className="text-xs text-slate-400">
          {t(
            "Si un mint es inválido (no es base58 de 32 bytes), el servidor responde 400 Bad Request con { error }. Si falla una fuente externa, degrada la sección a null sin interrumpir el escaneo.",
            "If a mint is invalid (not 32-byte base58), the server returns 400 Bad Request with { error }. If an external source fails, that section degrades to null without breaking the scan."
          )}
        </p>
        <CodeBlock title="JSON Response 200" code={RESPONSE_EXAMPLE} />
      </section>

      <section className="space-y-4">
        <h2 className="font-mono text-xs uppercase tracking-widest text-slate-300">
          {t("Ejemplos listos para copiar", "Ready-to-copy Examples")}
        </h2>
        <CodeBlock title="cURL" code={CURL_EXAMPLE} />
        <CodeBlock title="TypeScript (fetch)" code={TS_EXAMPLE} />
        <CodeBlock title="Rust (reqwest)" code={RUST_EXAMPLE} />
      </section>
    </main>
  );
}
