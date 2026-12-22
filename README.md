# Solubium IA

**Pega una dirección mint de token en Solana → en <10 s obtienes un puntaje determinista de riesgo 0–100, señales explicadas (on-chain + mercado + web) y un veredicto hablado con voz natural.**

## Architecture

```
[Next.js (Vercel)] ── POST /api/scan & GET /api/scan/stream (SSE) ──> [Rust Axum Backend]
        ^                                                                   ├── Solana JSON-RPC (jsonParsed)
        │                                                                   ├── DexScreener API (liquidity / pair age / links)
        │                                                                   ├── Firecrawl (official site scrape, 8s timeout)
Supabase Realtime <──── insert audits (service_role) ───────────────────────┤
        │                                                                   └── ElevenLabs TTS (SHA-256 cached in Storage)
        └────────────── audio_url / base64 + live feed (anon key) ──────────┘
```

## Project Structure

- `backend/` — Rust + Axum API (`/health`, `POST /api/scan`, `GET /api/scan/stream`), pure deterministic `scoring.rs` with unit tests, raw Solana JSON-RPC (`jsonParsed`), DexScreener, Firecrawl, ElevenLabs, and Supabase REST.
- `frontend/` — Next.js App Router + Tailwind CSS + Framer Motion + Web Audio `AnalyserNode` animated orb + Supabase Realtime feed.
- `supabase/migrations/001_create_audits.sql` — `audits` table, RLS policies, Realtime publication, and `verdicts` public storage bucket.

## Quick Start

### 1. Supabase Setup
Run the full migration `supabase/migrations/001_create_audits.sql` in your Supabase SQL Editor (https://supabase.com/dashboard). It creates the `audits` table, applies the required grants, enables RLS with public read-only access, adds the Realtime publication and creates the public `verdicts` storage bucket for cached MP3s. No manual `GRANT SELECT` step is needed — the migration is self-contained.

### 2. Backend (Rust)
```bash
cd backend
cp ../.env.example .env
# Fill in SOLANA_RPC_URL, FIRECRAWL_API_KEY, ELEVENLABS_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
cargo test
cargo run
```

### 3. Frontend (Next.js)
```bash
cd frontend
cp ../.env.example .env.local
# Fill in NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
```

## Sponsors & Technologies Used
- **Solana** — Raw JSON-RPC (`getAccountInfo`, `getTokenLargestAccounts`, `getMultipleAccounts`) with `jsonParsed` & Token-2022 extension inspection.
- **ElevenLabs** — Fast multilingual spoken risk verdict with SHA-256 caching.
- **Firecrawl** — Official website markdown scraping for promotional red-flag detection.
- **Supabase** — Postgres + RLS + Realtime live audit feed + Storage audio cache.
- **DexScreener** — Live liquidity, DEX, and pair age telemetry.
