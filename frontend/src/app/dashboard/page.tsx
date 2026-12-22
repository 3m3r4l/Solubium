"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Filter,
  LayoutDashboard,
  Lock,
  LogIn,
  Radar,
  Search,
  ShieldAlert,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { useLiveAudits } from "@/lib/useLiveAudits";
import { useLang } from "@/lib/i18n";
import { ScannerWorkspace } from "@/components/ScannerWorkspace";
import type { AuditRow, RiskLevel } from "@/lib/types";

const LEVEL_BADGE: Record<RiskLevel, { es: string; en: string; cls: string }> = {
  LOW: { es: "BAJO", en: "LOW", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" },
  MEDIUM: { es: "MEDIO", en: "MEDIUM", cls: "border-amber-500/40 bg-amber-500/10 text-amber-300" },
  HIGH: { es: "ALTO", en: "HIGH", cls: "border-orange-500/40 bg-orange-500/10 text-orange-300" },
  CRITICAL: { es: "CRÍTICO", en: "CRITICAL", cls: "border-rose-500/40 bg-rose-500/10 text-rose-300" },
};

export default function DashboardPage() {
  const { lang, t } = useLang();
  const [authChecked, setAuthChecked] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const { audits, dbPermissionError } = useLiveAudits("dashboard-audits");
  const [searchMint, setSearchMint] = useState("");
  const [levelFilter, setLevelFilter] = useState<RiskLevel | "ALL">("ALL");
  const [tab, setTab] = useState<"general" | "escaner">("general");
  const [selectedAudit, setSelectedAudit] = useState<AuditRow | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) {
      setAuthChecked(true);
      return;
    }

    sb.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
      setAuthChecked(true);
    });

    const { data: sub } = sb.auth.onAuthStateChange((_ev, session) => {
      setUserEmail(session?.user?.email ?? null);
      setAuthChecked(true);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const metrics = useMemo(() => {
    const total = audits.length;
    const avg = total
      ? Math.round(audits.reduce((acc, a) => acc + (a.score ?? 0), 0) / total)
      : 0;
    const high = audits.filter((a) => a.level === "HIGH").length;
    const critical = audits.filter((a) => a.level === "CRITICAL").length;
    const medium = audits.filter((a) => a.level === "MEDIUM").length;
    const low = audits.filter((a) => a.level === "LOW").length;
    return {
      total,
      avg,
      highCrit: high + critical,
      low,
      medium,
      high,
      critical,
    };
  }, [audits]);

  const filteredAudits = useMemo(() => {
    return audits.filter((a) => {
      const matchesLevel = levelFilter === "ALL" || a.level === levelFilter;
      const matchesMint =
        !searchMint.trim() || a.mint.toLowerCase().includes(searchMint.trim().toLowerCase());
      return matchesLevel && matchesMint;
    });
  }, [audits, levelFilter, searchMint]);

  const handleCopyMint = async (id: string, mint: string) => {
    try {
      await navigator.clipboard.writeText(mint);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  if (!authChecked) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-20 text-center font-mono text-xs text-slate-400">
        {t("Verificando sesión con Supabase Auth...", "Verifying session with Supabase Auth...")}
      </main>
    );
  }

  if (!userEmail) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-radar-border bg-radar-panel/90 p-8 text-center shadow-2xl backdrop-blur">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-500/30 bg-sky-500/10">
            <Lock className="h-6 w-6 text-sky-400" />
          </div>
          <h1 className="mt-4 font-mono text-xl font-bold text-white">
            {t("Dashboard General Protegido", "Protected General Dashboard")}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            {t(
              "Inicia sesión con tu cuenta de Solubium IA para acceder al panel general de métricas, historial completo y filtros por nivel de riesgo. Si solo deseas analizar un token ahora, puedes usar el escáner público.",
              "Sign in with your Solubium IA account to access global metrics, full audit history, and risk-level filters. If you just want to scan a token now, use the public scanner."
            )}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 font-mono text-xs font-bold text-slate-950 transition hover:bg-sky-400"
            >
              <LogIn className="h-4 w-4" />
              {t("Iniciar sesión", "Sign in")}
            </Link>
            <Link
              href="/escaner"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-black/40 px-4 py-3 font-mono text-xs font-semibold text-slate-200 transition hover:border-sky-400"
            >
              <Radar className="h-4 w-4" />
              {t("Escáner Público", "Public Scanner")}
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const pct = (n: number) => (metrics.total > 0 ? Math.round((n / metrics.total) * 100) : 0);

  return (
    <main className="mx-auto max-w-[1440px] space-y-6 px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-radar-border bg-radar-panel/90 p-5 shadow-lg shadow-black/25 backdrop-blur sm:p-6 md:flex-row md:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10">
            <LayoutDashboard className="h-5 w-5 text-sky-400" />
          </div>
          <div className="min-w-0">
            <h1 className="font-mono text-lg font-bold text-white sm:text-xl">
              {t("Dashboard General", "General Dashboard")}
            </h1>
            <p className="truncate font-mono text-xs text-slate-400">
              {t("Sesión activa:", "Active session:")}{" "}
              <span className="text-sky-300">{userEmail}</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 rounded-xl border border-slate-800 bg-[#05070b] p-1 font-mono text-xs sm:inline-flex">
          <button
            type="button"
            onClick={() => setTab("general")}
            className={`rounded-lg px-3 py-2 text-center transition sm:px-4 ${
              tab === "general"
                ? "bg-sky-500 font-bold text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {t("Resumen e Historial", "Overview & History")}
          </button>
          <button
            type="button"
            onClick={() => setTab("escaner")}
            className={`rounded-lg px-3 py-2 text-center transition sm:px-4 ${
              tab === "escaner"
                ? "bg-sky-500 font-bold text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {t("Escáner Avanzado", "Advanced Scanner")}
          </button>
        </div>
      </header>

      {tab === "escaner" ? (
        <ScannerWorkspace showLiveFeed={true} initialAudit={selectedAudit} />
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-radar-border bg-radar-panel/90 p-5 backdrop-blur">
              <div className="flex items-center justify-between text-slate-400">
                <span className="font-mono text-[11px] uppercase">
                  {t("Auditorías Totales", "Total Audits")}
                </span>
                <Activity className="h-4 w-4 text-sky-400" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-white">{metrics.total}</p>
              <p className="mt-1 font-mono text-[11px] text-slate-500">
                {t("Últimos 50 registros en tiempo real", "Latest 50 real-time records")}
              </p>
            </div>

            <div className="rounded-2xl border border-radar-border bg-radar-panel/90 p-5 backdrop-blur">
              <div className="flex items-center justify-between text-slate-400">
                <span className="font-mono text-[11px] uppercase">
                  {t("Riesgo Promedio", "Average Risk")}
                </span>
                <AlertTriangle className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-sky-400">
                {metrics.avg} <span className="text-sm font-normal text-slate-500">/ 100</span>
              </p>
              <p className="mt-1 font-mono text-[11px] text-slate-500">
                {t("Índice determinista global", "Global deterministic index")}
              </p>
            </div>

            <div className="rounded-2xl border border-radar-border bg-radar-panel/90 p-5 backdrop-blur">
              <div className="flex items-center justify-between text-slate-400">
                <span className="font-mono text-[11px] uppercase">
                  {t("Alto / Crítico", "High / Critical")}
                </span>
                <ShieldAlert className="h-4 w-4 text-rose-400" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-rose-400">{metrics.highCrit}</p>
              <p className="mt-1 font-mono text-[11px] text-slate-500">
                {pct(metrics.highCrit)}% {t("del total auditado", "of total audited")}
              </p>
            </div>

            <div className="rounded-2xl border border-radar-border bg-radar-panel/90 p-5 backdrop-blur">
              <div className="flex items-center justify-between text-slate-400">
                <span className="font-mono text-[11px] uppercase">
                  {t("Riesgo Bajo", "Low Risk")}
                </span>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold text-emerald-400">{metrics.low}</p>
              <p className="mt-1 font-mono text-[11px] text-slate-500">
                {pct(metrics.low)}% {t("con señales mínimas", "with minimal signals")}
              </p>
            </div>
          </section>

          {metrics.total > 0 && (
            <section className="rounded-2xl border border-radar-border bg-radar-panel/90 p-5 backdrop-blur">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                <span className="uppercase tracking-wider text-slate-300">
                  {t("Distribución de Riesgo", "Risk Distribution")}
                </span>
                <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
                  <span className="text-emerald-400">
                    {t("Bajo", "Low")}: {metrics.low} ({pct(metrics.low)}%)
                  </span>
                  <span className="text-amber-400">
                    {t("Medio", "Med")}: {metrics.medium} ({pct(metrics.medium)}%)
                  </span>
                  <span className="text-orange-400">
                    {t("Alto", "High")}: {metrics.high} ({pct(metrics.high)}%)
                  </span>
                  <span className="text-rose-400">
                    {t("Crítico", "Crit")}: {metrics.critical} ({pct(metrics.critical)}%)
                  </span>
                </div>
              </div>
              <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-900">
                <div style={{ width: `${pct(metrics.low)}%` }} className="bg-emerald-500 transition-all" />
                <div style={{ width: `${pct(metrics.medium)}%` }} className="bg-amber-500 transition-all" />
                <div style={{ width: `${pct(metrics.high)}%` }} className="bg-orange-500 transition-all" />
                <div style={{ width: `${pct(metrics.critical)}%` }} className="bg-rose-500 transition-all" />
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-radar-border bg-radar-panel/90 p-4 backdrop-blur sm:p-6">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
              <h2 className="font-mono text-sm font-bold uppercase tracking-wider text-white">
                {t("Historial de Auditorías en Tiempo Real", "Real-Time Audit History")}
              </h2>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1 sm:flex-none">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    value={searchMint}
                    onChange={(e) => setSearchMint(e.target.value)}
                    placeholder={t("Filtrar por mint...", "Filter by mint...")}
                    className="w-full rounded-xl border border-slate-700/80 bg-[#05070b] py-2 pl-8 pr-3 font-mono text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400 sm:w-56"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <Filter className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <select
                    value={levelFilter}
                    onChange={(e) => setLevelFilter(e.target.value as RiskLevel | "ALL")}
                    className="w-full rounded-xl border border-slate-700/80 bg-[#05070b] px-3 py-2 font-mono text-xs text-slate-200 outline-none focus:border-sky-400 sm:w-auto"
                  >
                    <option value="ALL">{t("Todos los niveles", "All levels")}</option>
                    <option value="LOW">{t("Bajo", "Low")}</option>
                    <option value="MEDIUM">{t("Medio", "Medium")}</option>
                    <option value="HIGH">{t("Alto", "High")}</option>
                    <option value="CRITICAL">{t("Crítico", "Critical")}</option>
                  </select>
                </div>
              </div>
            </div>

            {dbPermissionError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-2.5 font-mono text-[11px] text-amber-200">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>
                  {t(
                    "Error de permisos de Supabase. No se pudo sincronizar el feed de auditorías en tiempo real. Verifica que la tabla `audits` y la publicación de Realtime estén configuradas correctamente.",
                    "Supabase permission error. The real-time audit feed could not be synced. Make sure the `audits` table and the Realtime publication are set up correctly."
                  )}
                </span>
              </div>
            )}

            {/* Mobile Card View (< 768px) */}
            <div className="mt-4 space-y-3 md:hidden">
              {filteredAudits.length === 0 ? (
                <p className="py-8 text-center font-mono text-xs text-slate-500">
                  {t(
                    "No hay auditorías que coincidan con el filtro actual.",
                    "No audits match the current filter."
                  )}
                </p>
              ) : (
                filteredAudits.map((row) => {
                  const badge = LEVEL_BADGE[row.level] ?? LEVEL_BADGE.LOW;
                  return (
                    <div
                      key={row.id}
                      className="rounded-xl border border-slate-800 bg-black/35 p-4 font-mono text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyMint(row.id, row.mint)}
                          className="inline-flex items-center gap-1.5 text-slate-200 hover:text-sky-300"
                        >
                          <span>
                            {row.mint.slice(0, 6)}...{row.mint.slice(-6)}
                          </span>
                          {copiedId === row.id ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3 text-slate-500" />
                          )}
                        </button>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                        >
                          {lang === "en" ? badge.en : badge.es}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                        <span>
                          {t("Puntaje:", "Score:")}{" "}
                          <strong className="text-white">{row.score} / 100</strong>
                        </span>
                        <span>
                          {Array.isArray(row.findings) ? row.findings.length : 0}{" "}
                          {t("señales", "signals")}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-3">
                        <span className="text-[10px] text-slate-500">
                          {new Date(row.created_at).toLocaleString(
                            lang === "en" ? "en-US" : "es-ES",
                            {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAudit(row);
                            setTab("escaner");
                          }}
                          className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-[11px] font-semibold text-sky-300 transition hover:bg-sky-500/20"
                        >
                          {t("Inspeccionar", "Inspect")}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Tablet & Desktop Table View (>= 768px) */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-3 pr-4">Mint</th>
                    <th className="py-3 pr-4">{t("Puntaje", "Score")}</th>
                    <th className="py-3 pr-4">{t("Nivel", "Level")}</th>
                    <th className="py-3 pr-4">{t("Hallazgos", "Findings")}</th>
                    <th className="py-3 pr-4">{t("Fecha", "Date")}</th>
                    <th className="py-3 text-right">{t("Acción", "Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredAudits.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        {t(
                          "No hay auditorías que coincidan con el filtro actual.",
                          "No audits match the current filter."
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredAudits.map((row) => {
                      const badge = LEVEL_BADGE[row.level] ?? LEVEL_BADGE.LOW;
                      return (
                        <tr key={row.id} className="transition hover:bg-black/30">
                          <td className="py-3 pr-4 text-slate-200">
                            <button
                              type="button"
                              onClick={() => handleCopyMint(row.id, row.mint)}
                              title={row.mint}
                              className="inline-flex items-center gap-1.5 hover:text-sky-300"
                            >
                              <span>
                                {row.mint.slice(0, 8)}...{row.mint.slice(-6)}
                              </span>
                              {copiedId === row.id ? (
                                <Check className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3 text-slate-500" />
                              )}
                            </button>
                          </td>
                          <td className="py-3 pr-4 font-bold text-white">{row.score} / 100</td>
                          <td className="py-3 pr-4">
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                            >
                              {lang === "en" ? badge.en : badge.es}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-slate-400">
                            {Array.isArray(row.findings) ? row.findings.length : 0}{" "}
                            {t("señales", "signals")}
                          </td>
                          <td className="py-3 pr-4 text-slate-400">
                            {new Date(row.created_at).toLocaleString(
                              lang === "en" ? "en-US" : "es-ES",
                              {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAudit(row);
                                setTab("escaner");
                              }}
                              className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-[11px] font-semibold text-sky-300 transition hover:bg-sky-500/20"
                            >
                              {t("Inspeccionar", "Inspect")}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
