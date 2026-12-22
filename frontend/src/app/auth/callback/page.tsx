"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck, AlertCircle } from "lucide-react";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase";
import { useLang } from "@/lib/i18n";

export default function AuthCallbackPage() {
  const router = useRouter();
  const { t } = useLang();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) {
      setError(t("Supabase no está configurado.", "Supabase is not configured."));
      return;
    }

    const run = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get("code");
        const errorDesc = params.get("error_description");

        if (errorDesc) {
          setError(errorDesc);
          return;
        }

        if (code) {
          const { error: exchErr } = await sb.auth.exchangeCodeForSession(code);
          if (exchErr) {
            setError(exchErr.message);
            return;
          }
        } else {
          await sb.auth.getSession();
        }

        router.replace("/dashboard");
      } catch (err) {
        setError(err instanceof Error ? err.message : t("Error al autenticar.", "Authentication failed."));
      }
    };

    run();
  }, [router, t]);

  return (
    <main className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-24 text-center">
      <div className="w-full rounded-2xl border border-radar-border bg-radar-panel p-8 shadow-xl">
        {error ? (
          <>
            <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
            <h1 className="mt-4 font-mono text-base font-bold text-white">
              {t("Error de verificación", "Verification error")}
            </h1>
            <p className="mt-2 font-mono text-xs text-rose-300">{error}</p>
            <Link
              href="/login"
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-sky-500 px-5 py-2.5 font-mono text-xs font-bold text-slate-950 transition hover:bg-sky-400"
            >
              {t("Volver a Iniciar Sesión", "Back to Sign In")}
            </Link>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-500/30 bg-sky-500/10">
              <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
            </div>
            <h1 className="mt-4 flex items-center justify-center gap-2 font-mono text-base font-bold text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              {t("Completando inicio de sesión...", "Completing sign in...")}
            </h1>
            <p className="mt-2 font-mono text-xs text-slate-400">
              {t("Redirigiendo al Dashboard General.", "Redirecting to General Dashboard.")}
            </p>
          </>
        )}
      </div>
    </main>
  );
}
