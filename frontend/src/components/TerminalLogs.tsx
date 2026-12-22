"use client";

import { useEffect, useRef } from "react";
import { Terminal } from "lucide-react";
import { useLang } from "@/lib/i18n";
import type { ScanLogEvent } from "@/lib/types";

interface TerminalLogsProps {
  logs: ScanLogEvent[];
}

const STATUS_COLORS: Record<ScanLogEvent["status"], string> = {
  info: "text-slate-400",
  running: "text-sky-400",
  ok: "text-emerald-400",
  warn: "text-amber-400",
  error: "text-rose-400",
};

export function TerminalLogs({ logs }: TerminalLogsProps) {
  const { t } = useLang();
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  return (
    <div className="rounded-2xl border border-radar-border bg-[#05070b] p-4 shadow-lg shadow-black/20">
      <div className="mb-2.5 flex items-center justify-between border-b border-slate-800/80 pb-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-sky-400" />
          <span className="font-mono text-xs uppercase tracking-widest text-slate-300">
            {t("Flujo de Telemetría en Vivo (SSE)", "Live Telemetry Stream (SSE)")}
          </span>
        </div>
        <span className="font-mono text-[11px] text-slate-500">
          {logs.length} {t("eventos", "events")}
        </span>
      </div>

      <div className="h-44 overflow-y-auto font-mono text-xs leading-relaxed">
        {logs.length === 0 ? (
          <p className="text-slate-500">
            {t("Esperando dirección mint objetivo...", "Awaiting target mint address...")}
          </p>
        ) : (
          logs.map((log, i) => (
            <div key={i} className="flex gap-2 py-0.5">
              <span className="shrink-0 text-slate-600">[{log.ts}]</span>
              <span className={`shrink-0 font-semibold ${STATUS_COLORS[log.status]}`}>
                [{log.step}]
              </span>
              <span className="break-words text-slate-300">{log.message}</span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
