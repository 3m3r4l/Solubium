export type Language = "en" | "es";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type Severity = "info" | "low" | "medium" | "high";

export interface Finding {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
  points: number;
}

export interface OnchainData {
  supply: string;
  decimals: number;
  mint_authority: string | null;
  freeze_authority: string | null;
  program: string;
  top10_pct: number;
  extensions: string[];
}

export interface MarketData {
  liquidity_usd: number;
  pair_age_hours: number | null;
  dex: string;
  website: string | null;
  socials?: string[];
}

export interface WebData {
  reachable: boolean;
  flags: string[];
  has_socials: boolean;
  has_docs?: boolean;
}

export interface ScanResponse {
  mint: string;
  score: number;
  level: RiskLevel;
  findings: Finding[];
  onchain: OnchainData | null;
  market: MarketData | null;
  web: WebData | null;
  verdict_text: string;
  audio_url: string | null;
  scan_id: string;
  created_at?: string;
}

export interface ScanLogEvent {
  step: string;
  message: string;
  status: "info" | "running" | "ok" | "warn" | "error";
  ts: string;
}

export interface AuditRow {
  id: string;
  mint: string;
  score: number;
  level: RiskLevel;
  findings: Finding[];
  onchain: OnchainData | null;
  market: MarketData | null;
  web: WebData | null;
  verdict_text: string | null;
  audio_url: string | null;
  created_at: string;
}
