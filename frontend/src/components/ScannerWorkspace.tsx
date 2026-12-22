"use client";

import { useEffect, useRef, useState } from "react";
import {
  Search,
  Shield,
  Globe,
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";
import { RiskThermometer } from "@/components/RiskThermometer";
import { VoiceOrb } from "@/components/VoiceOrb";
import { TerminalLogs } from "@/components/TerminalLogs";
import { FindingCards } from "@/components/FindingCards";
import { LiveFeed } from "@/components/LiveFeed";
import { useLang } from "@/lib/i18n";
import { broadcastLocalAudit } from "@/lib/useLiveAudits";
import type { AuditRow, ScanLogEvent, ScanResponse } from "@/lib/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";

function safeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

const QUICK_MINTS = [
  { label: "BONK", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { label: "JUP", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { label: "USDC", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" },
];

interface ScannerWorkspaceProps {
  showLiveFeed?: boolean;
  initialAudit?: AuditRow | null;
}

function mapAuditToResponse(audit: AuditRow): ScanResponse {
  return {
    mint: audit.mint,
    score: audit.score,
    level: audit.level,
    findings: audit.findings ?? [],
    onchain: audit.onchain,
    market: audit.market,
    web: audit.web,
    verdict_text: audit.verdict_text ?? "",
    audio_url: audit.audio_url,
    scan_id: audit.id,
    created_at: audit.created_at,
  };
}

export function ScannerWorkspace({ showLiveFeed = true, initialAudit = null }: ScannerWorkspaceProps) {
  const { lang, setLang, t } = useLang();
  const [mintInput, setMintInput] = useState(initialAudit?.mint ?? "");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<ScanLogEvent[]>([]);
  const [copiedMint, setCopiedMint] = useState(false);
  const [result, setResult] = useState<ScanResponse | null>(
    initialAudit ? mapAuditToResponse(initialAudit) : null
  );
  const [latestAudit, setLatestAudit] = useState<AuditRow | null>(null);
  const [activeStage, setActiveStage] = useState<string | null>(initialAudit ? "LISTO" : null);
  const [loadedFromHistory, setLoadedFromHistory] = useState(Boolean(initialAudit));

  const publishLiveAudit = (data: ScanResponse) => {
    const row: AuditRow = {
      id: data.scan_id,
      mint: data.mint,
      score: data.score,
      level: data.level,
      findings: data.findings ?? [],
      onchain: data.onchain,
      market: data.market,
      web: data.web,
      verdict_text: data.verdict_text,
      audio_url: data.audio_url,
      created_at: data.created_at ?? new Date().toISOString(),
    };
    setLatestAudit(row);
    broadcastLocalAudit(row);
  };

  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (initialAudit) {
      setMintInput(initialAudit.mint);
      setResult(mapAuditToResponse(initialAudit));
      setActiveStage("LISTO");
      setLoadedFromHistory(true);
      setError(null);
    }
  }, [initialAudit]);

  const stages = [
    { id: "ONCHAIN", label: "On-Chain" },
    { id: "MERCADO", label: t("Mercado", "Market") },
    { id: "WEB", label: "Web" },
    { id: "PUNTAJE", label: t("Puntaje", "Score") },
    { id: "VOZ", label: t("Voz", "Voice") },
  ];

  const appendLog = (step: string, message: string, status: ScanLogEvent["status"]) => {
    const ts = new Date().toLocaleTimeString(lang === "en" ? "en-US" : "es-ES", { hour12: false });
    setLogs((prev) => [...prev, { step, message, status, ts }]);
  };

  const handleCopyMint = async (mint: string) => {
    try {
      await navigator.clipboard.writeText(mint);
      setCopiedMint(true);
      setTimeout(() => setCopiedMint(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleScan = async (targetMint?: string) => {
    const mint = (targetMint ?? mintInput).trim();
    if (!mint) {
      setError(
        t(
          "Pega una dirección mint de Solana válida (base58, 32 bytes).",
          "Paste a valid Solana mint address (base58, 32 bytes)."
        )
      );
      return;
    }
    if (targetMint) setMintInput(targetMint);

    eventSourceRef.current?.close();
    setError(null);
    setLoadedFromHistory(false);
    setScanning(true);
    setActiveStage("ONCHAIN");
    setLogs([]);
    appendLog(t("CLIENTE", "CLIENT"), `${t("Mint objetivo", "Target mint")}: ${mint} (${lang})`, "info");

    // Prevent browser Mixed Content / localhost failures on HTTPS previews (e.g. Netlify/Vercel)
    if (
      typeof window !== "undefined" &&
      window.location.protocol === "https:" &&
      API_URL.startsWith("http://")
    ) {
      const previewMsg = t(
        "Vista previa del frontend activa: el motor de escaneo aún no está conectado a un backend HTTPS público.",
        "Frontend preview active: the scan engine is not connected to a public HTTPS backend yet."
      );
      appendLog(t("AVISO", "INFO"), previewMsg, "warn");
      setError(previewMsg);
      setScanning(false);
      setActiveStage(null);
      return;
    }

    const streamUrl = `${API_URL}/api/scan/stream?mint=${encodeURIComponent(mint)}&lang=${lang}`;

    try {
      const es = new EventSource(streamUrl);
      eventSourceRef.current = es;

      es.addEventListener("log", (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as Omit<ScanLogEvent, "ts">;
          appendLog(parsed.step, parsed.message, parsed.status);
          if (stages.some((s) => s.id === parsed.step)) {
            setActiveStage(parsed.step);
          }
        } catch {
          // ignore
        }
      });

      es.addEventListener("complete", (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data) as ScanResponse;
          setResult(data);
          publishLiveAudit(data);
          setActiveStage("LISTO");
        } catch {
          setError(t("No se pudo interpretar la respuesta del escaneo.", "Failed to parse scan response."));
        } finally {
          setScanning(false);
          es.close();
        }
      });

      es.addEventListener("error", (ev) => {
        const msgEvent = ev as MessageEvent;
        if (msgEvent.data) {
          try {
            const parsed = JSON.parse(msgEvent.data) as { error?: string };
            const errText = parsed.error ?? t("Error durante el escaneo.", "Scan failed.");
            setError(errText);
            appendLog("ERROR", errText, "error");
            setScanning(false);
            setActiveStage(null);
            es.close();
            return;
          } catch {
            // fallback
          }
        }

        es.close();
        fallbackPostScan(mint);
      });
    } catch {
      await fallbackPostScan(mint);
    }
  };

  const fallbackPostScan = async (mint: string) => {
    appendLog(
      t("CLIENTE", "CLIENT"),
      t("Conectando vía POST /api/scan...", "Connecting via POST /api/scan..."),
      "warn"
    );
    try {
      const resp = await fetch(`${API_URL}/api/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mint, lang }),
      });
      const json = await resp.json();
      if (!resp.ok) {
        const msg = json.error || `HTTP ${resp.status}`;
        setError(msg);
        appendLog("ERROR", msg, "error");
        setActiveStage(null);
      } else {
        setResult(json as ScanResponse);
        publishLiveAudit(json as ScanResponse);
        setActiveStage("LISTO");
        appendLog(t("LISTO", "DONE"), t("Auditoría completada", "Audit complete"), "ok");
      }
    } catch (e) {
      const msg =
        e instanceof Error
          ? t(`No se pudo conectar con el backend (${e.message}).`, `Could not reach backend (${e.message}).`)
          : t("Error de red al conectar con el backend.", "Network error reaching backend.");
      setError(msg);
      appendLog("ERROR", msg, "error");
      setActiveStage(null);
    } finally {
      setScanning(false);
    }
  };

  const handleSelectAudit = (audit: AuditRow) => {
    setMintInput(audit.mint);
    setError(null);
    setLoadedFromHistory(true);
    setActiveStage("LISTO");
    setResult(mapAuditToResponse(audit));
    appendLog(
      t("HISTORIAL", "HISTORY"),
      t(
        `Auditoría cargada desde el historial (${audit.mint.slice(0, 6)}...)`,
        `Audit loaded from history (${audit.mint.slice(0, 6)}...)`
      ),
      "ok"
    );
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-radar-border bg-radar-panel/90 p-4 shadow-xl shadow-black/30 backdrop-blur sm:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleScan();
          }}
          className="flex flex-col gap-3 md:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={mintInput}
              onChange={(e) => setMintInput(e.target.value)}
              placeholder={t(
                "Pega la dirección mint de Solana (base58, 32 bytes)...",
                "Paste Solana token mint address (base58, 32 bytes)..."
              )}
              className="w-full rounded-xl border border-slate-700/80 bg-[#05070b] py-3.5 pl-10 pr-4 font-mono text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:border-sky-400 sm:text-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-700/80 bg-[#05070b] p-1 font-mono text-xs">
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`rounded-lg px-2.5 py-2 transition ${
                  lang === "en"
                    ? "bg-sky-500 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang("es")}
                className={`rounded-lg px-2.5 py-2 transition ${
                  lang === "es"
                    ? "bg-sky-500 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                ES
              </button>
            </div>

            <button
              type="submit"
              disabled={scanning}
              className="inline-flex flex-1 items-center justify-center rounded-xl bg-sky-500 px-5 py-3.5 font-mono text-xs font-bold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50 sm:px-6 sm:text-sm md:flex-none"
            >
              {scanning ? t("ESCANEANDO...", "SCANNING...") : t("ESCANEAR MINT", "SCAN MINT")}
            </button>
          </div>
        </form>

        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="text-slate-400">{t("Prueba rápida:", "Quick test:")}</span>
            {QUICK_MINTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleScan(item.mint)}
                disabled={scanning}
                className="rounded-lg border border-slate-800 bg-black/40 px-2.5 py-1 text-slate-300 transition hover:border-sky-400 hover:text-sky-300 disabled:opacity-50"
              >
                {item.label}
              </button>
            ))}

            {result && (
              <div className="flex flex-wrap items-center gap-1.5 border-l border-slate-800 pl-2">
                <button
                  type="button"
                  onClick={() => handleCopyMint(result.mint)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-black/40 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-sky-400 hover:text-sky-300"
                >
                  {copiedMint ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedMint ? t("Copiado", "Copied") : t("Copiar Mint", "Copy Mint")}
                </button>
                <a
                  href={`https://solscan.io/token/${result.mint}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-black/40 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-sky-400 hover:text-sky-300"
                >
                  Solscan <ExternalLink className="h-2.5 w-2.5" />
                </a>
                <a
                  href={`https://dexscreener.com/solana/${result.mint}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-black/40 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-emerald-400 hover:text-emerald-300"
                >
                  DexScreener <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
            {stages.map((stage) => {
              const isCurrent = scanning && activeStage === stage.id;
              const isDone = activeStage === "LISTO";
              return (
                <span
                  key={stage.id}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 transition ${
                    isCurrent
                      ? "border-sky-400/60 bg-sky-500/20 text-sky-300 shadow-sm shadow-sky-500/20"
                      : isDone
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-slate-800 bg-black/30 text-slate-500"
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <Clock className={`h-3 w-3 ${isCurrent ? "animate-spin" : ""}`} />
                  )}
                  {stage.label}
                </span>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 font-mono text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loadedFromHistory && result && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 font-mono text-xs text-sky-200">
            <span>
              {t(
                `Mostrando auditoría guardada desde el historial (${result.mint.slice(0, 8)}...).`,
                `Showing saved audit from history (${result.mint.slice(0, 8)}...).`
              )}
            </span>
            <button
              type="button"
              onClick={() => handleScan(result.mint)}
              className="shrink-0 font-semibold underline underline-offset-4 hover:text-white"
            >
              {t("Re-escanear ahora", "Re-scan now")}
            </button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7 xl:col-span-8">
          <RiskThermometer
            score={result?.score ?? null}
            level={result?.level ?? null}
            scanning={scanning}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-radar-border bg-radar-panel/90 p-4 backdrop-blur">
              <div className="flex items-center justify-between text-slate-300">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-sky-400" />
                  <span className="font-mono text-[11px] uppercase tracking-wider">On-Chain</span>
                </div>
                {result?.onchain && (
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    {result.onchain.decimals} dec
                  </span>
                )}
              </div>
              {result?.onchain ? (
                <div className="mt-3 space-y-1.5 font-mono text-xs">
                  <p className="font-semibold text-slate-100">{result.onchain.program}</p>
                  <p className="text-slate-400">
                    Top 10: <span className="text-white">{result.onchain.top10_pct}%</span>
                  </p>
                  <p className="text-slate-400">
                    MintAuth:{" "}
                    <span
                      className={
                        result.onchain.mint_authority ? "text-rose-400" : "text-emerald-400"
                      }
                    >
                      {result.onchain.mint_authority
                        ? t("ACTIVA", "ACTIVE")
                        : t("REVOCADA", "REVOKED")}
                    </span>
                  </p>
                  <p className="text-slate-400">
                    Freeze:{" "}
                    <span
                      className={
                        result.onchain.freeze_authority ? "text-rose-400" : "text-emerald-400"
                      }
                    >
                      {result.onchain.freeze_authority
                        ? t("ACTIVA", "ACTIVE")
                        : t("REVOCADA", "REVOKED")}
                    </span>
                  </p>
                </div>
              ) : (
                <p className="mt-3 font-mono text-xs text-slate-500">
                  {t("Sin datos aún", "No data yet")}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-radar-border bg-radar-panel/90 p-4 backdrop-blur">
              <div className="flex items-center gap-2 text-slate-300">
                <Activity className="h-4 w-4 text-emerald-400" />
                <span className="font-mono text-[11px] uppercase tracking-wider">
                  {t("Mercado", "Market")}
                </span>
              </div>
              {result?.market ? (
                <div className="mt-3 space-y-1.5 font-mono text-xs">
                  <p className="font-semibold uppercase text-slate-100">{result.market.dex}</p>
                  <p className="text-slate-400">
                    {t("Liquidez:", "Liquidity:")}{" "}
                    <span className="text-white">
                      $
                      {Math.round(result.market.liquidity_usd).toLocaleString(
                        lang === "en" ? "en-US" : "es-ES"
                      )}
                    </span>
                  </p>
                  <p className="text-slate-400">
                    {t("Antigüedad:", "Age:")}{" "}
                    <span className="text-white">
                      {result.market.pair_age_hours !== null
                        ? `${result.market.pair_age_hours} h`
                        : "N/A"}
                    </span>
                  </p>
                  {(() => {
                    const safeWebsite = safeHttpUrl(result.market.website);
                    return safeWebsite ? (
                      <a
                        href={safeWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 truncate text-sky-400 hover:underline"
                      >
                        {t("Sitio oficial", "Official site")} <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null;
                  })()}
                </div>
              ) : (
                <p className="mt-3 font-mono text-xs text-slate-500">
                  {t("Sin par / N/D", "No pair / N/A")}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-radar-border bg-radar-panel/90 p-4 backdrop-blur">
              <div className="flex items-center gap-2 text-slate-300">
                <Globe className="h-4 w-4 text-amber-400" />
                <span className="font-mono text-[11px] uppercase tracking-wider">
                  {t("Señal Web", "Web Signal")}
                </span>
              </div>
              {result?.web ? (
                <div className="mt-3 space-y-1.5 font-mono text-xs">
                  <p
                    className={`font-semibold ${
                      result.web.reachable ? "text-emerald-400" : "text-amber-400"
                    }`}
                  >
                    {result.web.reachable
                      ? t("ACCESIBLE", "REACHABLE")
                      : t("INACCESIBLE", "UNREACHABLE")}
                  </p>
                  <p className="text-slate-400">
                    {t("Alertas:", "Flags:")}{" "}
                    <span className="text-white">{result.web.flags.length}</span>
                  </p>
                  <p className="text-slate-400">
                    {t("Redes:", "Socials:")}{" "}
                    <span className="text-white">
                      {result.web.has_socials ? t("SÍ", "YES") : "NO"}
                    </span>
                  </p>
                  <p className="text-slate-400">
                    Docs:{" "}
                    <span className="text-white">
                      {result.web.has_docs ? t("SÍ", "YES") : "NO"}
                    </span>
                  </p>
                </div>
              ) : (
                <p className="mt-3 font-mono text-xs text-slate-500">
                  {t("Sin datos aún", "No data yet")}
                </p>
              )}
            </div>
          </div>

          <TerminalLogs logs={logs} />

          <div>
            <h2 className="mb-3 font-mono text-xs uppercase tracking-widest text-slate-300">
              {t("Desglose de Hallazgos y Señales de Riesgo", "Findings & Risk Signals Breakdown")}
            </h2>
            <FindingCards findings={result?.findings ?? []} hasScanned={result !== null} />
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5 xl:col-span-4">
          <VoiceOrb
            audioUrl={result?.audio_url ?? null}
            verdictText={result?.verdict_text ?? null}
            level={result?.level ?? null}
            scanning={scanning}
          />
          {showLiveFeed && (
            <LiveFeed
              onSelectAudit={handleSelectAudit}
              selectedId={result?.scan_id}
              latestAudit={latestAudit}
            />
          )}
        </div>
      </div>
    </div>
  );
}
