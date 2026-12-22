import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Solubium IA \u2014 Solana Risk Intelligence Center",
  description:
    "Deterministic SPL & Token-2022 risk audit in under 10 seconds: on-chain telemetry, liquidity depth, web inspection, and spoken verdict.",
  icons: {
    icon: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col overflow-x-hidden bg-[#05070c] text-slate-100 antialiased"
      >
        <LanguageProvider>
          <Navbar />
          <div className="flex-1">{children}</div>
          <Footer />
        </LanguageProvider>
      </body>
    </html>
  );
}
