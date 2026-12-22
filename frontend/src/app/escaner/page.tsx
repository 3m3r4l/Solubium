"use client";

import Link from "next/link";
import { LayoutDashboard, Radar } from "lucide-react";
import { ScannerWorkspace } from "@/components/ScannerWorkspace";
import { useLang } from "@/lib/i18n";

export default function EscanerPublicoPage() {
  const { t } = useLang();

  return (
    <main className="mx-auto max-w-[1440px] space-y-6 px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-radar-border bg-radar-panel/90 p-5 shadow-lg shadow-black/20 backdrop-blur sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10">
            <Radar className="h-5 w-5 text-sky-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-base font-bold text-white sm:text-lg">
                {t("Escáner Público de Tokens", "Public Token Scanner")}
              </h1>
              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                {t("SIN REGISTRO", "NO SIGN-UP")}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {t(
                "Audita cualquier mint de Solana al instante. Inicia sesión para gestionar historial, filtros avanzados y métricas en el Dashboard General.",
                "Audit any Solana mint instantly. Sign in to manage history, advanced filters, and metrics in the General Dashboard."
              )}
            </p>
          </div>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-black/40 px-4 py-2.5 font-mono text-xs font-semibold text-slate-200 transition hover:border-sky-400 hover:text-sky-300"
        >
          <LayoutDashboard className="h-4 w-4" />
          {t("Ir al Dashboard", "Go to Dashboard")}
        </Link>
      </div>

      <ScannerWorkspace showLiveFeed={true} />
    </main>
  );
}
