"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";

export function Footer() {
  const { t } = useLang();

  return (
    <footer className="mt-16 border-t border-radar-border bg-[#05070b]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <img
                src="/logo.png"
                alt="Solubium IA"
                className="h-9 w-9 object-contain drop-shadow-[0_0_8px_rgba(56,189,248,0.4)]"
              />
              <div>
                <span className="font-mono text-base font-bold text-white">
                  SOLUBIUM <span className="text-sky-400">IA</span>
                </span>
                <p className="font-mono text-[11px] text-slate-500">
                  {t("Auditoría Determinista Web3 · Solana", "Deterministic Web3 Audit · Solana")}
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-sm text-xs leading-relaxed text-slate-400">
              {t(
                "Motor institucional de análisis de riesgo para tokens SPL y Token-2022 en Solana. Combina telemetría on-chain (Helius), liquidez en tiempo real, inspección web (Firecrawl) y veredicto hablado con ElevenLabs.",
                "Institutional risk analysis engine for SPL and Token-2022 tokens on Solana. Combines on-chain telemetry (Helius), real-time liquidity, web inspection (Firecrawl), and ElevenLabs spoken verdicts."
              )}
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {t(
                "Sistema operativo · Solana Mainnet & API Rust",
                "Operational · Solana Mainnet & Rust API"
              )}
            </div>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-200">
              {t("Producto", "Product")}
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs text-slate-400">
              <li>
                <Link href="/" className="transition hover:text-sky-400">
                  {t("Inicio", "Home")}
                </Link>
              </li>
              <li>
                <Link href="/escaner" className="transition hover:text-sky-400">
                  {t("Escáner Público", "Public Scanner")}
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="transition hover:text-sky-400">
                  {t("Dashboard General", "General Dashboard")}
                </Link>
              </li>
              <li>
                <Link href="/docs" className="transition hover:text-sky-400">
                  {t("Documentación", "Documentation")}
                </Link>
              </li>
              <li>
                <Link href="/api" className="transition hover:text-sky-400">
                  {t("Referencia API", "API Reference")}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-200">
              {t("Información y Legal", "Information & Legal")}
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs text-slate-400">
              <li>
                <Link href="/docs#seguridad" className="transition hover:text-sky-400">
                  {t("Seguridad y Arquitectura", "Security & Architecture")}
                </Link>
              </li>
              <li>
                <Link href="/docs#privacidad" className="transition hover:text-sky-400">
                  {t("Privacidad de Datos", "Data Privacy")}
                </Link>
              </li>
              <li>
                <Link href="/docs#terminos" className="transition hover:text-sky-400">
                  {t("Términos de Uso", "Terms of Use")}
                </Link>
              </li>
              <li>
                <Link href="/docs#dyor" className="transition hover:text-sky-400">
                  {t("Aviso de Riesgo (DYOR)", "Risk Disclaimer (DYOR)")}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-200">
              {t("Equipo y Autoría", "Team & Authorship")}
            </h3>
            <div className="mt-3 rounded-xl border border-radar-border bg-radar-panel p-3">
              <p className="text-xs font-semibold text-white">Jamar Masias</p>
              <p className="mt-0.5 font-mono text-[11px] text-sky-400">
                {t("Arquitecto & Creador", "Architect & Creator")}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2 font-mono text-[11px] text-slate-400">
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-slate-700 underline-offset-4 transition hover:text-white"
                >
                  GitHub
                </a>
                <span>·</span>
                <a
                  href="https://x.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-slate-700 underline-offset-4 transition hover:text-white"
                >
                  {t("X / Comunidad", "X / Community")}
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800/80 pt-6 font-mono text-[11px] text-slate-500 sm:flex-row">
          <p>© 2026 Solubium IA. {t("Todos los derechos reservados.", "All rights reserved.")}</p>
          <p>
            {t(
              "Herramienta informativa determinista · No constituye asesoría financiera (DYOR).",
              "Deterministic informational tool · Not financial advice (DYOR)."
            )}
          </p>
        </div>
      </div>
    </footer>
  );
}
