"use client";

import { useEffect } from "react";
import { ArrowUpRight, AlertTriangle, Radio } from "lucide-react";
import { useLiveAudits } from "@/lib/useLiveAudits";
import { useLang } from "@/lib/i18n";
import type { AuditRow, RiskLevel } from "@/lib/types";

interface LiveFeedProps {
  onSelectAudit: (audit: AuditRow) => void;
  selectedId?: string | null;
  latestAudit?: AuditRow | null;
}

const LEVEL_BADGE: Record<RiskLevel, { es: string; en: string; cls: string }> = {
  LOW: { es: "BAJO", en: "LOW", cls: "text-emerald-400 border-emerald-500/40 bg-emerald-500/10" },
  MEDIUM: { es: "MEDIO", en: "MEDIUM", cls: "text-amber-400 border-amber-500/40 bg-amber-500/10" },
  HIGH: { es: "ALTO", en: "HIGH", cls: "text-orange-400 border-orange-500/40 bg-orange-500/10" },
  CRITICAL: { es: "CRÍTICO", en: "CRITICAL", cls: "text-rose-400 border-rose-500/40 bg-rose-500/10" },
};

export function LiveFeed({ onSelectAudit, selectedId, latestAudit }: LiveFeedProps) {
  const { lang, t } = useLang();
  const { audits, connected, dbPermissionError, publishAudit } = useLiveAudits();

  // Merge newly completed local scan immediately and broadcast to other tabs
  useEffect(() => {
    if (!latestAudit) return;
    publishAudit(latestAudit);
  }, [latestAudit, publishAudit]);

  return (
    <div
      id="auditorias"
      className="rounded-2xl border border-radar-border bg-radar-panel/90 p-4 shadow-xl shadow-black/25 backdrop-blur"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Radio className={`h-4 w-4 ${connected ? "animate-pulse text-emerald-400" : "text-sky-400"}`} />
          <span className="font-mono text-xs uppercase tracking-widest text-slate-200">
            {t("Auditorías en Vivo", "Live Audits")}
          </span>
          <span className="rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
            {audits.length}
          </span>
        </div>
        <span
          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
            connected
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-sky-500/30 bg-sky-500/10 text-sky-300"
          }`}
        >
          {connected ? t("TIEMPO REAL", "REALTIME") : t("SINCRONIZADO", "LIVE SYNC")}
        </span>
      </div>

      {dbPermissionError && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 font-mono text-[11px] text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>
            {t(
              "Error de permisos de Supabase. No se pudo sincronizar el feed de auditorías en tiempo real. Verifica que la tabla `audits` y la publicación de Realtime estén configuradas correctamente.",
              "Supabase permission error. The real-time audit feed could not be synced. Make sure the `audits` table and the Realtime publication are set up correctly."
            )}
          </span>
        </div>
      )}

      {audits.length === 0 ? (
        <p className="py-6 text-center font-mono text-xs text-slate-500">
          {t(
            "Aún no hay auditorías registradas. Cada nuevo escaneo aparecerá aquí al instante.",
            "No audits recorded yet. Each new scan appears here in real time."
          )}
        </p>
      ) : (
        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {audits.map((item) => {
            const meta = LEVEL_BADGE[item.level] ?? LEVEL_BADGE.LOW;
            const isSelected = selectedId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectAudit(item)}
                className={`group flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                  isSelected
                    ? "border-sky-400/60 bg-sky-500/15"
                    : "border-slate-800/80 bg-black/35 hover:border-slate-600"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate font-mono text-xs text-slate-200">
                      {item.mint.slice(0, 6)}...{item.mint.slice(-6)}
                    </p>
                    <ArrowUpRight className="h-3 w-3 text-slate-500 opacity-0 transition group-hover:opacity-100" />
                  </div>
                  <p className="font-mono text-[10px] text-slate-500">
                    {new Date(item.created_at).toLocaleString(lang === "en" ? "en-US" : "es-ES", {
                      hour: "2-digit",
                      minute: "2-digit",
                      day: "2-digit",
                      month: "short",
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-white">{item.score}</span>
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${meta.cls}`}
                  >
                    {lang === "en" ? meta.en : meta.es}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
