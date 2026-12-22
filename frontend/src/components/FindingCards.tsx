"use client";

import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { useLang } from "@/lib/i18n";
import type { Finding, Severity } from "@/lib/types";

interface FindingCardsProps {
  findings: Finding[];
  hasScanned: boolean;
}

const SEVERITY_STYLE: Record<
  Severity,
  { es: string; en: string; border: string; badge: string; icon: typeof AlertTriangle }
> = {
  high: {
    es: "ALTO",
    en: "HIGH",
    border: "border-rose-500/35 bg-rose-500/5",
    badge: "bg-rose-500/20 text-rose-300 border-rose-500/40",
    icon: ShieldAlert,
  },
  medium: {
    es: "MEDIO",
    en: "MEDIUM",
    border: "border-amber-500/35 bg-amber-500/5",
    badge: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    icon: AlertTriangle,
  },
  low: {
    es: "BAJO",
    en: "LOW",
    border: "border-sky-500/30 bg-sky-500/5",
    badge: "bg-sky-500/20 text-sky-300 border-sky-500/40",
    icon: Info,
  },
  info: {
    es: "INFO",
    en: "INFO",
    border: "border-slate-700 bg-slate-800/30",
    badge: "bg-slate-700/40 text-slate-300 border-slate-600",
    icon: Info,
  },
};

export function FindingCards({ findings, hasScanned }: FindingCardsProps) {
  const { lang, t } = useLang();

  if (!hasScanned) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-800 bg-radar-panel/50 p-6 text-center font-mono text-xs text-slate-400">
        {t(
          "Los hallazgos y su impacto en el puntaje aparecerán aquí tras escanear un mint de Solana.",
          "Risk findings and their score impact will appear here after scanning a Solana mint."
        )}
      </div>
    );
  }

  if (findings.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
        <div>
          <p className="font-mono text-sm font-semibold text-emerald-300">
            {t("Sin señales de riesgo activadas", "No risk signals triggered")}
          </p>
          <p className="text-xs text-slate-300">
            {t(
              "Los permisos on-chain, liquidez en mercado e inspección web superaron todas las reglas deterministas.",
              "On-chain permissions, market liquidity, and web inspection passed all deterministic rules."
            )}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {findings.map((f) => {
        const style = SEVERITY_STYLE[f.severity] ?? SEVERITY_STYLE.info;
        const Icon = style.icon;
        return (
          <div key={f.id} className={`rounded-2xl border p-4 transition hover:border-slate-600 ${style.border}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-200" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-semibold text-slate-100">{f.title}</h4>
                    <span className="font-mono text-[10px] text-slate-500">{f.id}</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">{f.detail}</p>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${style.badge}`}
              >
                {f.points > 0 ? `+${f.points} pts` : lang === "en" ? style.en : style.es}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
