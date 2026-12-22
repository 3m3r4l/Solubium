"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, LogOut, Menu, User, X } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { useLang } from "@/lib/i18n";

export function Navbar() {
  const pathname = usePathname();
  const currentPath = (pathname || "/").replace(/\/+$/, "") || "/";
  const { lang, setLang, t } = useLang();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const navLinks = [
    { href: "/", label: t("Inicio", "Home") },
    { href: "/escaner", label: t("Escáner", "Scanner") },
    { href: "/dashboard", label: "Dashboard" },
    { href: "/docs", label: t("Documentación", "Docs") },
    { href: "/api", label: "API" },
  ];

  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) return;

    sb.auth.getSession().then(({ data }) => {
      setUserEmail(data.session?.user?.email ?? null);
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb.auth.signOut();
    setUserEmail(null);
    setMobileOpen(false);
  };

  const LangToggle = () => (
    <div className="inline-flex rounded-lg border border-radar-border bg-radar-panel p-0.5 font-mono text-[11px]">
      <button
        type="button"
        onClick={() => setLang("en")}
        className={`rounded-md px-2 py-1 transition ${
          lang === "en"
            ? "bg-sky-500 font-bold text-slate-950"
            : "text-slate-400 hover:text-white"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("es")}
        className={`rounded-md px-2 py-1 transition ${
          lang === "es"
            ? "bg-sky-500 font-bold text-slate-950"
            : "text-slate-400 hover:text-white"
        }`}
      >
        ES
      </button>
    </div>
  );

  return (
    <nav className="sticky top-0 z-40 border-b border-radar-border/90 bg-radar-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Solubium IA"
            className="h-9 w-9 object-contain drop-shadow-[0_0_8px_rgba(56,189,248,0.4)] transition group-hover:scale-105 group-hover:drop-shadow-[0_0_12px_rgba(56,189,248,0.7)]"
          />
          <div className="leading-tight">
            <span className="font-mono text-base font-bold tracking-tight text-white">
              SOLUBIUM <span className="text-sky-400">IA</span>
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-widest text-slate-400 sm:block">
              {t("Inteligencia de Riesgo · Solana", "Solana Risk Intelligence")}
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <div className="hidden md:flex md:items-center md:gap-1">
          {navLinks.map((item) => {
            const active = currentPath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3.5 py-2 font-mono text-xs font-medium transition ${
                  active
                    ? "bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30"
                    : "text-slate-300 hover:bg-slate-800/60 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Desktop Lang + Auth */}
        <div className="hidden md:flex md:items-center md:gap-3">
          <LangToggle />
          {userEmail ? (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-radar-panel px-3 py-1.5 font-mono text-xs text-slate-200 transition hover:border-sky-400/50"
              >
                <User className="h-3.5 w-3.5 text-sky-400" />
                <span className="max-w-[130px] truncate">{userEmail}</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 font-mono text-xs text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t("Salir", "Sign out")}
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 font-mono text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              <LogIn className="h-3.5 w-3.5" />
              {t("Iniciar sesión", "Sign in")}
            </Link>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 md:hidden">
          <LangToggle />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={t("Abrir menú de navegación", "Toggle navigation menu")}
            className="inline-flex items-center justify-center rounded-lg border border-radar-border bg-radar-panel p-2 text-slate-300 transition hover:border-slate-600 hover:text-white"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-radar-border bg-radar-bg px-4 py-4 md:hidden">
          <div className="flex flex-col space-y-2">
            {navLinks.map((item) => {
              const active = currentPath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3 py-2.5 font-mono text-xs font-medium ${
                    active
                      ? "bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30"
                      : "text-slate-300 hover:bg-slate-800/60"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="border-t border-slate-800 pt-3">
              {userEmail ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 px-2 font-mono text-xs text-slate-300">
                    <User className="h-3.5 w-3.5 text-sky-400" />
                    <span className="truncate">{userEmail}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 font-mono text-xs text-rose-300"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    {t("Cerrar sesión", "Sign out")}
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2.5 font-mono text-xs font-semibold text-slate-950"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {t("Iniciar sesión / Cuenta", "Sign in / Account")}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
