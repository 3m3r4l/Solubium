"use client";

import Link from "next/link";
import { BookOpen, Shield, Cpu, Scale, AlertTriangle } from "lucide-react";
import { useLang } from "@/lib/i18n";

export default function DocsPage() {
  const { lang, t } = useLang();

  const sections = [
    { id: "vision", label: t("Qué es Solubium IA", "What is Solubium IA") },
    { id: "pipeline", label: t("Análisis On-Chain, Mercado y Web", "On-Chain, Market & Web") },
    { id: "scoring", label: t("Reglas y Puntaje (0–100)", "Rules & Scoring (0–100)") },
    { id: "niveles", label: t("Niveles de Alerta", "Alert Levels") },
    { id: "seguridad", label: t("Seguridad y Arquitectura", "Security & Architecture") },
    { id: "privacidad", label: t("Privacidad y Términos", "Privacy & Terms") },
    { id: "dyor", label: t("Aviso de Riesgo (DYOR)", "Risk Disclaimer (DYOR)") },
  ];

  const rules = [
    {
      id: "MINT_AUTH_ACTIVE",
      pts: "30",
      es: "mintAuthority activa: el emisor puede acuñar más tokens.",
      en: "Active mintAuthority: the issuer can mint additional tokens.",
    },
    {
      id: "FREEZE_AUTH_ACTIVE",
      pts: "20",
      es: "freezeAuthority activa: el emisor puede congelar cuentas.",
      en: "Active freezeAuthority: the issuer can freeze holder accounts.",
    },
    {
      id: "T22_DANGEROUS_EXT",
      pts: "20",
      es: "Extensiones Token-2022 de alto impacto (permanentDelegate, transferHook o transferFee > 1%).",
      en: "High-impact Token-2022 extensions (permanentDelegate, transferHook, or transferFee > 1%).",
    },
    {
      id: "TOP10_CONCENTRATION",
      pts: "10–25",
      es: "Top 10 billeteras (excluyendo pools y quema) concentran >50% (>80% = 25 pts).",
      en: "Top 10 wallets (excluding pools & burn) hold >50% (>80% = 25 pts).",
    },
    {
      id: "LOW_LIQUIDITY",
      pts: "15",
      es: "Liquidez principal en DexScreener menor a $10,000 USD.",
      en: "Primary DexScreener pool liquidity below $10,000 USD.",
    },
    {
      id: "NO_LIQUIDITY_PAIR",
      pts: "15",
      es: "Sin pares activos en DexScreener.",
      en: "No active trading pairs found on DexScreener.",
    },
    {
      id: "NEW_PAIR",
      pts: "10",
      es: "Par de mercado creado hace menos de 24 horas.",
      en: "Trading pair created less than 24 hours ago.",
    },
    {
      id: "WEB_MISSING",
      pts: "10",
      es: "Sitio web oficial ausente o inaccesible.",
      en: "Official website missing or unreachable.",
    },
    {
      id: "WEB_RED_FLAGS",
      pts: "10",
      es: "Lenguaje promocional agresivo (100x, garantizado, sin riesgo) sin docs ni redes.",
      en: "Aggressive promotional claims (100x, guaranteed, risk-free) without docs or socials.",
    },
    {
      id: "NO_SOCIALS",
      pts: "5",
      es: "Sin canales verificados en X, Telegram o GitHub.",
      en: "No verified X, Telegram, or GitHub links found.",
    },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="sticky top-24 rounded-2xl border border-radar-border bg-radar-panel p-4">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <BookOpen className="h-4 w-4 text-sky-400" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                {t("Documentación", "Documentation")}
              </span>
            </div>
            <nav className="mt-3 flex flex-col space-y-1">
              {sections.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="rounded-lg px-2.5 py-2 text-xs text-slate-300 transition hover:bg-slate-800/70 hover:text-sky-300"
                >
                  {s.label}
                </a>
              ))}
            </nav>
            <div className="mt-4 border-t border-slate-800 pt-3">
              <Link
                href="/api"
                className="block rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-center font-mono text-xs text-sky-300 transition hover:bg-sky-500/20"
              >
                {t("Ir a Referencia API →", "Go to API Reference →")}
              </Link>
            </div>
          </div>
        </aside>

        <div className="space-y-8 lg:col-span-9">
          <section id="vision" className="rounded-2xl border border-radar-border bg-radar-panel p-6 sm:p-8">
            <h1 className="text-2xl font-bold text-white sm:text-3xl">
              {t("Documentación Técnica de Solubium IA", "Solubium IA Technical Documentation")}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {t(
                "Solubium IA es un sistema de auditoría determinista para tokens de Solana (SPL y Token-2022). Su objetivo es entregar en menos de 10 segundos una lectura objetiva de señales de riesgo técnicas, de liquidez y de presencia web, acompañada de un veredicto hablado con ElevenLabs.",
                "Solubium IA is a deterministic audit engine for Solana tokens (SPL and Token-2022). It delivers an objective readout of technical, liquidity, and web risk signals in under 10 seconds, paired with an ElevenLabs spoken verdict."
              )}
            </p>
          </section>

          <section id="pipeline" className="rounded-2xl border border-radar-border bg-radar-panel p-6 sm:p-8">
            <div className="flex items-center gap-2 text-sky-400">
              <Cpu className="h-5 w-5" />
              <h2 className="text-xl font-bold text-white">
                {t("Análisis On-Chain, Mercado y Web", "On-Chain, Market & Web Analysis")}
              </h2>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-black/35 p-4">
                <h3 className="font-mono text-xs font-semibold uppercase text-sky-300">
                  1. On-Chain (Helius RPC)
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {t(
                    "Consulta directa vía JSON-RPC (jsonParsed). Verifica mintAuthority, freezeAuthority, extensiones Token-2022 y resuelve el dueño real con getMultipleAccounts para excluir pools y direcciones de quema.",
                    "Direct JSON-RPC query (jsonParsed). Checks mintAuthority, freezeAuthority, Token-2022 extensions, and resolves real owners via getMultipleAccounts to exclude pools and burn addresses."
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-black/35 p-4">
                <h3 className="font-mono text-xs font-semibold uppercase text-emerald-300">
                  2. {t("Mercado (DexScreener)", "Market (DexScreener)")}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {t(
                    "Evalúa la liquidez USD en el par principal de Solana, la antigüedad del par y los enlaces oficiales declarados. Si no hay pares activos, degrada limpiamente sin romper la auditoría.",
                    "Evaluates USD liquidity on the primary Solana pair, pair age, and official links. If no pairs exist, it degrades gracefully without breaking the audit."
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-black/35 p-4">
                <h3 className="font-mono text-xs font-semibold uppercase text-amber-300">
                  3. Web (Firecrawl)
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {t(
                    "Extrae el contenido del sitio oficial en markdown (timeout estricto de 8 s) para detectar promesas promocionales agresivas, ausencia de documentación o falta de canales verificables.",
                    "Extracts the official website in markdown (strict 8s timeout) to detect aggressive promotional claims, missing docs, or lack of verifiable social channels."
                  )}
                </p>
              </div>
            </div>
          </section>

          <section id="scoring" className="rounded-2xl border border-radar-border bg-radar-panel p-6 sm:p-8">
            <div className="flex items-center gap-2 text-sky-400">
              <Scale className="h-5 w-5" />
              <h2 className="text-xl font-bold text-white">
                {t("Reglas Deterministas y Puntaje (0–100)", "Deterministic Rules & Scoring (0–100)")}
              </h2>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {t(
                "El puntaje se calcula sumando los pesos de cada regla activada (tope 100), sin cajas negras.",
                "The score sums the weights of triggered rules (capped at 100) with zero black-box models."
              )}
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 pr-4">{t("Regla", "Rule")}</th>
                    <th className="py-2.5 pr-4">{t("Peso", "Weight")}</th>
                    <th className="py-2.5">{t("Criterio", "Criteria")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {rules.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-4 font-semibold text-sky-300">{r.id}</td>
                      <td className="py-2.5 pr-4 text-white">{r.pts} pts</td>
                      <td className="py-2.5 font-sans text-slate-300">
                        {lang === "en" ? r.en : r.es}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section id="niveles" className="rounded-2xl border border-radar-border bg-radar-panel p-6 sm:p-8">
            <h2 className="text-xl font-bold text-white">{t("Niveles de Alerta", "Alert Levels")}</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                <p className="font-mono text-xs font-bold text-emerald-300">0–24 · {t("BAJO", "LOW")}</p>
                <p className="mt-1 text-xs text-slate-300">
                  {t("Señales mínimas de riesgo técnico.", "Minimal technical risk signals.")}
                </p>
              </div>
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
                <p className="font-mono text-xs font-bold text-amber-300">25–49 · {t("MEDIO", "MEDIUM")}</p>
                <p className="mt-1 text-xs text-slate-300">
                  {t("Requiere revisión manual de permisos o liquidez.", "Requires manual review of permissions or liquidity.")}
                </p>
              </div>
              <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-3.5">
                <p className="font-mono text-xs font-bold text-orange-300">50–74 · {t("ALTO", "HIGH")}</p>
                <p className="mt-1 text-xs text-slate-300">
                  {t("Múltiples señales de confianza en el emisor.", "Multiple issuer trust risk signals.")}
                </p>
              </div>
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5">
                <p className="font-mono text-xs font-bold text-rose-300">75–100 · {t("CRÍTICO", "CRITICAL")}</p>
                <p className="mt-1 text-xs text-slate-300">
                  {t("Extrema precaución; señales severas acumuladas.", "Extreme caution; severe accumulated signals.")}
                </p>
              </div>
            </div>
          </section>

          <section id="seguridad" className="rounded-2xl border border-radar-border bg-radar-panel p-6 sm:p-8">
            <div className="flex items-center gap-2 text-sky-400">
              <Shield className="h-5 w-5" />
              <h2 className="text-xl font-bold text-white">
                {t("Seguridad y Arquitectura", "Security & Architecture")}
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {t(
                "Todas las claves privadas (SUPABASE_SERVICE_ROLE_KEY, SOLANA_RPC_URL / Helius, FIRECRAWL_API_KEY y ELEVENLABS_API_KEY) viven exclusivamente en el backend Rust. El frontend únicamente utiliza la clave pública anon de Supabase con RLS de solo lectura sobre audits.",
                "All private keys (SUPABASE_SERVICE_ROLE_KEY, SOLANA_RPC_URL / Helius, FIRECRAWL_API_KEY, and ELEVENLABS_API_KEY) live exclusively on the Rust backend. The frontend only uses the public Supabase anon key with read-only RLS on audits."
              )}
            </p>
          </section>

          <section id="privacidad" className="rounded-2xl border border-radar-border bg-radar-panel p-6 sm:p-8">
            <h2 id="terminos" className="text-xl font-bold text-white">
              {t("Privacidad y Términos de Uso", "Privacy & Terms of Use")}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {t(
                "Solubium IA no solicita conexión de billeteras ni custodia activos. Los escaneos consultan información pública de la blockchain de Solana y se registran en audits para el feed en tiempo real.",
                "Solubium IA never requests wallet connections or asset custody. Scans query public Solana blockchain data and are logged in audits for the real-time feed."
              )}
            </p>
          </section>

          <section id="dyor" className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6 sm:p-8">
            <div className="flex items-center gap-2 text-amber-300">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="text-xl font-bold text-white">
                {t("Aviso de Riesgo (DYOR)", "Risk Disclaimer (DYOR)")}
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {t(
                "Los resultados muestran señales de riesgo y riesgo de confianza en el emisor. Tokens legítimos o regulados pueden conservar autoridades activas. Solubium IA no emite asesoría financiera. Realiza siempre tu propia investigación (DYOR).",
                "Results report risk signals and issuer trust risk. Legitimate or regulated tokens may retain active authorities. Solubium IA does not provide financial advice. Always do your own research (DYOR)."
              )}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
