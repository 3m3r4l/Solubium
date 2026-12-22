"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  Globe,
  LayoutDashboard,
  Radar,
  ShieldCheck,
  Sparkles,
  Volume2,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { useLang } from "@/lib/i18n";

export default function HomePage() {
  const { t } = useLang();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [stats, setStats] = useState({ total: 0, avgScore: 0, critical: 0 });

  const pillars = [
    {
      icon: ShieldCheck,
      title: t("Análisis On-Chain (Helius)", "On-Chain Analysis (Helius)"),
      desc: t(
        "Inspección directa vía JSON-RPC de mintAuthority, freezeAuthority, extensiones Token-2022 y concentración real excluyendo pools.",
        "Direct JSON-RPC inspection of mintAuthority, freezeAuthority, Token-2022 extensions, and real holder concentration excluding pools."
      ),
      accent: "text-sky-400",
    },
    {
      icon: Cpu,
      title: t("Liquidez y Mercado", "Liquidity & Market"),
      desc: t(
        "Evaluación en tiempo real de pares en DexScreener: profundidad de liquidez USD, antigüedad del par y presencia verificable.",
        "Real-time DexScreener pair evaluation: USD liquidity depth, pair age, and verifiable official links."
      ),
      accent: "text-emerald-400",
    },
    {
      icon: Globe,
      title: t("Inspección Web (Firecrawl)", "Web Inspection (Firecrawl)"),
      desc: t(
        "Scraping rápido del sitio oficial para detectar promesas agresivas, falta de documentación o ausencia de canales sociales.",
        "Fast official website scraping to detect aggressive promotional claims, missing docs, or lack of social channels."
      ),
      accent: "text-amber-400",
    },
    {
      icon: Volume2,
      title: t("Veredicto Hablado (ElevenLabs)", "Spoken Verdict (ElevenLabs)"),
      desc: t(
        "Resumen determinista con voz natural y caché SHA-256 en Supabase Storage, acompañado de transcripción legible.",
        "Deterministic natural-voice summary with SHA-256 caching in Supabase Storage and readable transcript."
      ),
      accent: "text-purple-400",
    },
  ];

  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) return;

    sb.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });

    sb.from("audits")
      .select("score, level")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        const total = data.length;
        const sum = data.reduce((acc, row) => acc + (row.score ?? 0), 0);
        const critical = data.filter((r) => r.level === "CRITICAL" || r.level === "HIGH").length;
        setStats({
          total,
          avgScore: Math.round(sum / total),
          critical,
        });
      });
  }, []);

  return (
    <main className="mx-auto max-w-7xl space-y-14 px-4 py-12 sm:px-6 lg:px-8">
      <section className="relative overflow-hidden rounded-3xl border border-radar-border bg-gradient-to-br from-[#0d1522] via-[#090d14] to-[#06080c] p-8 shadow-2xl shadow-black/40 sm:p-12">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3.5 py-1 font-mono text-xs text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              {t("Solubium IA · Inteligencia de Riesgo en Solana", "Solubium IA · Solana Risk Intelligence")}
            </div>

            <h1 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
              {t("Evalúa cualquier token de Solana antes de interactuar, en ", "Evaluate any Solana token before interacting, in ")}
              <span className="text-sky-400">{t("menos de 10 segundos", "under 10 seconds")}</span>
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
              {t(
                "Motor determinista en Rust conectado a Helius RPC, DexScreener, Firecrawl y ElevenLabs. Obtén un puntaje objetivo de 0 a 100, señales explicadas y veredicto por voz sin conjeturas.",
                "Deterministic Rust engine connected to Helius RPC, DexScreener, Firecrawl, and ElevenLabs. Get an objective 0–100 risk score, explained signals, and a spoken verdict."
              )}
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/escaner"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-6 py-3.5 font-mono text-sm font-bold text-slate-950 transition hover:bg-sky-400"
              >
                <Radar className="h-4 w-4" />
                {t("Abrir Escáner Público", "Open Public Scanner")}
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href={userEmail ? "/dashboard" : "/login"}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-radar-panel px-6 py-3.5 font-mono text-sm font-semibold text-slate-100 transition hover:border-sky-400 hover:text-sky-300"
              >
                <LayoutDashboard className="h-4 w-4" />
                {userEmail
                  ? t("Ir a mi Dashboard", "Go to my Dashboard")
                  : t("Iniciar sesión / Dashboard", "Sign in / Dashboard")}
              </Link>
            </div>
          </div>

          <div className="w-full max-w-md rounded-2xl border border-slate-800/90 bg-black/55 p-6 shadow-2xl shadow-sky-950/20 backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <img
                  src="/logo.png"
                  alt="Solubium IA"
                  className="h-10 w-10 object-contain drop-shadow-[0_0_10px_rgba(56,189,248,0.45)]"
                />
                <div>
                  <p className="font-mono text-sm font-bold text-white">
                    {t("Telemetría Global", "Global Telemetry")}
                  </p>
                  <p className="font-mono text-[11px] text-emerald-400">
                    {t("● Red Solana Mainnet", "● Solana Mainnet")}
                  </p>
                </div>
              </div>
              <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-300">
                RUST AXUM
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-800/80 bg-radar-panel p-3 text-center">
                <p className="font-mono text-[10px] uppercase text-slate-400">
                  {t("Auditorías", "Audits")}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-white">{stats.total}</p>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-radar-panel p-3 text-center">
                <p className="font-mono text-[10px] uppercase text-slate-400">
                  {t("Promedio", "Average")}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-sky-400">{stats.avgScore}</p>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-radar-panel p-3 text-center">
                <p className="font-mono text-[10px] uppercase text-slate-400">
                  {t("Alto/Crít.", "High/Crit")}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-rose-400">{stats.critical}</p>
              </div>
            </div>

            <p className="mt-4 font-mono text-[11px] leading-relaxed text-slate-400">
              {t(
                "Cada auditoría es determinista, reproducible y se registra en tiempo real en Supabase.",
                "Every audit is deterministic, reproducible, and logged in real time on Supabase."
              )}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-sky-400">
              {t("Arquitectura de Auditoría", "Audit Architecture")}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">
              {t("Cuatro capas de verificación en paralelo", "Four parallel verification layers")}
            </h2>
          </div>
          <Link
            href="/docs"
            className="font-mono text-xs text-slate-300 underline decoration-slate-700 underline-offset-4 transition hover:text-sky-300"
          >
            {t("Leer metodología completa →", "Read full methodology →")}
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="rounded-2xl border border-radar-border bg-radar-panel p-5 transition hover:border-slate-700"
              >
                <Icon className={`h-6 w-6 ${p.accent}`} />
                <h3 className="mt-4 text-sm font-bold text-white">{p.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{p.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-radar-border bg-radar-panel p-6">
          <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300">
            {t("ACCESO PÚBLICO", "PUBLIC ACCESS")}
          </span>
          <h3 className="mt-3 text-lg font-bold text-white">
            {t("Escáner Público Instantáneo", "Instant Public Scanner")}
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            {t(
              "Cualquier visitante puede pegar una dirección mint de Solana, visualizar la telemetría SSE en vivo, revisar el puntaje 0–100 y escuchar el veredicto de ElevenLabs sin registro.",
              "Any visitor can paste a Solana mint address, watch live SSE telemetry, inspect the 0–100 score, and listen to the ElevenLabs verdict without signing up."
            )}
          </p>
          <Link
            href="/escaner"
            className="mt-5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-sky-400 hover:text-sky-300"
          >
            {t("Ir al Escáner Público", "Go to Public Scanner")} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="rounded-2xl border border-sky-500/30 bg-gradient-to-br from-sky-500/10 via-radar-panel to-radar-panel p-6">
          <span className="rounded-md border border-sky-500/30 bg-sky-500/15 px-2.5 py-1 font-mono text-[11px] text-sky-300">
            {t("CUENTA AUTENTICADA", "AUTHENTICATED ACCOUNT")}
          </span>
          <h3 className="mt-3 text-lg font-bold text-white">
            {t("Dashboard General de Analista", "Analyst General Dashboard")}
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            {t(
              "Al iniciar sesión con Supabase Auth accedes a tu centro de control completo: métricas globales, historial filtrable por nivel de riesgo e inspección instantánea de auditorías.",
              "Sign in with Supabase Auth to unlock the full control center: global KPIs, risk-level filtering, and one-click audit inspection."
            )}
          </p>
          <Link
            href={userEmail ? "/dashboard" : "/login"}
            className="mt-5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-sky-300 hover:text-white"
          >
            {userEmail
              ? t("Abrir Dashboard General", "Open General Dashboard")
              : t("Iniciar sesión para acceder", "Sign in to access")}{" "}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </main>
  );
}
