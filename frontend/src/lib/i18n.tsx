"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { Language } from "@/lib/types";

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (es: string, en: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: (_es, en) => en,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("solubium_lang");
      if (saved === "en" || saved === "es") {
        setLangState(saved);
      }
    } catch {
      // ignore if localStorage is unavailable
    }
  }, []);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem("solubium_lang", next);
    } catch {
      // ignore
    }
  };

  const t = (es: string, en: string) => (lang === "en" ? en : es);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
