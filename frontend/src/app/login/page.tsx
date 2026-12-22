"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  UserPlus,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { useLang } from "@/lib/i18n";

type AuthMode = "login" | "register" | "magic";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLang();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeUser, setActiveUser] = useState<{ email: string; id: string } | null>(null);

  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) return;

    sb.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setActiveUser({
          email: data.session.user.email ?? t("Usuario", "User"),
          id: data.session.user.id,
        });
      }
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setActiveUser({
          email: session.user.email ?? t("Usuario", "User"),
          id: session.user.id,
        });
      } else {
        setActiveUser(null);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [t]);

  const formatAuthError = (raw: string) => {
    const lower = raw.toLowerCase();
    if (lower.includes("email not confirmed")) {
      setNeedsConfirmation(true);
      return t(
        "Tu correo aún no está confirmado. Revisa tu bandeja o reenvía el enlace de confirmación.",
        "Your email is not confirmed yet. Check your inbox or resend the confirmation link."
      );
    }
    if (lower.includes("invalid login credentials")) {
      return t(
        "Correo o contraseña incorrectos.",
        "Invalid email or password."
      );
    }
    if (lower.includes("rate limit")) {
      return t(
        "Límite de envíos alcanzado. Espera un minuto e inténtalo de nuevo.",
        "Email rate limit reached. Wait a minute and try again."
      );
    }
    return raw;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setNeedsConfirmation(false);

    const sb = getSupabaseClient();
    if (!sb) {
      setError(
        t(
          "Supabase no está configurado en las variables de entorno del frontend.",
          "Supabase is not configured in frontend environment variables."
        )
      );
      return;
    }

    const redirectUrl =
      typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined;

    setLoading(true);
    try {
      if (mode === "magic") {
        const { error: otpErr } = await sb.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: redirectUrl },
        });
        if (otpErr) throw otpErr;
        setMessage(
          t(
            "Te enviamos un enlace mágico a tu correo. Haz clic en él para entrar al Dashboard.",
            "We sent a magic link to your email. Click it to open your Dashboard."
          )
        );
      } else if (mode === "register") {
        const { data: signUpData, error: signUpErr } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: redirectUrl },
        });
        if (signUpErr) throw signUpErr;

        if (signUpData.session) {
          setMessage(
            t(
              "Cuenta creada e iniciada correctamente. Redirigiendo...",
              "Account created and signed in. Redirecting..."
            )
          );
          router.push("/dashboard");
          return;
        }

        setNeedsConfirmation(true);
        setMessage(
          t(
            "Cuenta creada. Revisa tu bandeja de entrada (o spam) para confirmar tu correo antes de iniciar sesión.",
            "Account created. Check your inbox (or spam) to confirm your email before signing in."
          )
        );
      } else {
        const { error: signInErr } = await sb.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        setMessage(
          t(
            "Sesión iniciada correctamente. Redirigiendo al Dashboard...",
            "Signed in successfully. Redirecting to Dashboard..."
          )
        );
        router.push("/dashboard");
      }
    } catch (err) {
      const rawMsg =
        err instanceof Error
          ? err.message
          : t("No se pudo completar la autenticación.", "Authentication failed.");
      setError(formatAuthError(rawMsg));
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const sb = getSupabaseClient();
    if (!sb || !email.trim()) return;
    setResending(true);
    setError(null);
    try {
      const { error: resendErr } = await sb.auth.resend({
        type: "signup",
        email: email.trim(),
        options: {
          emailRedirectTo:
            typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : undefined,
        },
      });
      if (resendErr) throw resendErr;
      setMessage(
        t(
          "Enlace de confirmación reenviado. Revisa tu correo.",
          "Confirmation link resent. Check your email."
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? formatAuthError(err.message)
          : t("No se pudo reenviar el correo.", "Could not resend confirmation email.")
      );
    } finally {
      setResending(false);
    }
  };

  const handleSignOut = async () => {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb.auth.signOut();
    setActiveUser(null);
    setMessage(t("Sesión cerrada correctamente.", "Signed out successfully."));
  };

  return (
    <main className="mx-auto flex max-w-md flex-col px-4 py-12 sm:px-6">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 font-mono text-xs text-slate-400 transition hover:text-sky-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t("Volver al inicio", "Back to home")}
      </Link>

      <div className="rounded-2xl border border-radar-border bg-radar-panel/90 p-6 shadow-2xl shadow-black/40 backdrop-blur sm:p-8">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Solubium IA"
            className="h-10 w-10 shrink-0 object-contain drop-shadow-[0_0_10px_rgba(56,189,248,0.45)]"
          />
          <div>
            <h1 className="font-mono text-lg font-bold text-white">
              {t("Cuenta Solubium IA", "Solubium IA Account")}
            </h1>
            <p className="text-xs text-slate-400">
              {t("Acceso autenticado con Supabase Auth", "Authenticated access with Supabase Auth")}
            </p>
          </div>
        </div>

        {activeUser ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-emerald-300">
                  {t("Sesión activa", "Active session")}
                </p>
                <p className="truncate font-mono text-[11px] text-slate-400">{activeUser.email}</p>
              </div>
            </div>
            <Link
              href="/dashboard"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-3 font-mono text-xs font-bold text-slate-950 transition hover:bg-sky-400"
            >
              {t("IR AL DASHBOARD GENERAL", "GO TO GENERAL DASHBOARD")}
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 py-2.5 font-mono text-xs text-rose-300 transition hover:border-rose-500/70"
            >
              <LogOut className="h-4 w-4" />
              {t("CERRAR SESIÓN", "SIGN OUT")}
            </button>
            {message && (
              <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 font-mono text-xs text-emerald-300">
                {message}
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-3 gap-1 rounded-xl border border-slate-700/80 bg-slate-900/50 p-1 font-mono text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setMessage(null);
                }}
                className={`rounded-lg py-2 transition ${
                  mode === "login"
                    ? "bg-sky-500 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t("Ingresar", "Sign in")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                  setMessage(null);
                }}
                className={`rounded-lg py-2 transition ${
                  mode === "register"
                    ? "bg-sky-500 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t("Registro", "Sign up")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("magic");
                  setError(null);
                  setMessage(null);
                }}
                className={`rounded-lg py-2 transition ${
                  mode === "magic"
                    ? "bg-sky-500 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t("Enlace mágico", "Magic link")}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block font-mono text-xs text-slate-300">
                  {t("Correo electrónico", "Email address")}
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="analyst@solubium.ai"
                    className="w-full rounded-xl border border-slate-700/80 bg-[#05070b] py-2.5 pl-10 pr-3 font-mono text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {mode !== "magic" && (
                <div>
                  <label className="mb-1.5 block font-mono text-xs text-slate-300">
                    {t("Contraseña", "Password")}
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t("Mínimo 6 caracteres", "Minimum 6 characters")}
                      className="w-full rounded-xl border border-slate-700/80 bg-[#05070b] py-2.5 pl-10 pr-3 font-mono text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400"
                    />
                  </div>
                </div>
              )}

              {error && (
                <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 font-mono text-xs text-rose-300">
                  {error}
                </p>
              )}

              {message && (
                <p className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 font-mono text-xs text-emerald-300">
                  {message}
                </p>
              )}

              {needsConfirmation && email.trim() && (
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resending}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/10 py-2.5 font-mono text-xs text-sky-300 transition hover:bg-sky-500/20 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
                  {resending
                    ? t("REENVIANDO...", "RESENDING...")
                    : t("REENVIAR CORREO DE CONFIRMACIÓN", "RESEND CONFIRMATION EMAIL")}
                </button>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-3 font-mono text-xs font-bold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
              >
                {mode === "register" ? (
                  <UserPlus className="h-4 w-4" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                {loading
                  ? t("PROCESANDO...", "PROCESSING...")
                  : mode === "magic"
                  ? t("ENVIAR ENLACE MÁGICO", "SEND MAGIC LINK")
                  : mode === "register"
                  ? t("CREAR CUENTA", "CREATE ACCOUNT")
                  : t("INICIAR SESIÓN", "SIGN IN")}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
