"use client";

import { motion } from "framer-motion";
import { useLang } from "@/lib/i18n";
import type { RiskLevel } from "@/lib/types";

interface RiskThermometerProps {
  score: number | null;
  level: RiskLevel | null;
  scanning: boolean;
}

const LEVEL_STYLES: Record<
  RiskLevel,
  { es: string; en: string; text: string; bg: string; border: string; bar: string }
> = {
  LOW: {
    es: "BAJO",
    en: "LOW",
    text: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/40",
    bar: "from-emerald-400 to-emerald-500",
  },
  MEDIUM: {
    es: "MEDIO",
    en: "MEDIUM",
    text: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/40",
    bar: "from-emerald-400 via-amber-400 to-amber-500",
  },
  HIGH: {
    es: "ALTO",
    en: "HIGH",
    text: "text-orange-400",
    bg: "bg-orange-500/10",
    border: "border-orange-500/40",
    bar: "from-amber-400 via-orange-500 to-rose-500",
  },
  CRITICAL: {
    es: "CRÍTICO",
    en: "CRITICAL",
    text: "text-rose-400",
    bg: "bg-rose-500/15",
    border: "border-rose-500/50",
    bar: "from-amber-400 via-rose-500 to-red-600",
  },
};

export function RiskThermometer({ score, level, scanning }: RiskThermometerProps) {
  const { lang, t } = useLang();
  const displayScore = score ?? 0;
  const meta = level ? LEVEL_STYLES[level] : LEVEL_STYLES.LOW;

  return (
    <div className="rounded-2xl border border-radar-border bg-radar-panel p-5 shadow-lg shadow-black/20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-slate-400">
            {t("Puntuación de Riesgo Determinista", "Deterministic Risk Score")}
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <motion.span
              key={displayScore}
              initial={{ opacity: 0.4, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
              className={`font-mono text-5xl font-bold tracking-tight ${
                score === null ? "text-slate-600" : meta.text
              }`}
            >
              {score === null ? "--" : displayScore}
            </motion.span>
            <span className="font-mono text-sm text-slate-500">/ 100</span>
          </div>
        </div>

        <div className="text-right">
          {scanning ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-500/40 bg-sky-500/10 px-3.5 py-1.5 font-mono text-xs text-sky-300">
              <span className="h-2 w-2 animate-ping rounded-full bg-sky-400" />
              {t("ESCANEANDO", "SCANNING")}
            </span>
          ) : level ? (
            <span
              className={`inline-flex items-center rounded-full border px-4 py-1.5 font-mono text-xs font-semibold tracking-wider ${meta.bg} ${meta.border} ${meta.text}`}
            >
              {t("NIVEL", "LEVEL")} {lang === "en" ? meta.en : meta.es}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-slate-700 bg-slate-800/40 px-3.5 py-1.5 font-mono text-xs text-slate-400">
              {t("EN ESPERA", "STANDBY")}
            </span>
          )}
        </div>
      </div>

      <div className="mt-5">
        <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-inset ring-slate-800">
          <motion.div
            className={`h-full rounded-full bg-gradient-to-r ${meta.bar}`}
            initial={{ width: "0%" }}
            animate={{ width: `${score === null ? 0 : Math.max(displayScore, 3)}%` }}
            transition={{ type: "spring", stiffness: 90, damping: 16 }}
          />
        </div>
        <div className="mt-2 flex justify-between font-mono text-[10px] text-slate-500">
          <span>0 {t("BAJO", "LOW")}</span>
          <span>25 {t("MEDIO", "MED")}</span>
          <span>50 {t("ALTO", "HIGH")}</span>
          <span>75 {t("CRÍTICO", "CRIT")}</span>
          <span>100</span>
        </div>
      </div>
    </div>
  );
}
