-- Solubium IA — Supabase schema, security & Realtime permissions
-- Run this file in the Supabase SQL Editor (https://supabase.com/dashboard)
-- or via the Supabase migration CLI (`supabase db push`).
--
-- SECURITY NOTES:
--   - RLS is ENABLED on public.audits (default deny for any role without an explicit policy).
--   - Public READ access for the live audit feed: anon + authenticated (SELECT only).
--     No INSERT/UPDATE/DELETE policies exist for anon/authenticated, so clients can
--     never write audits; the backend writes exclusively via the service_role key.
--   - Backend writes (Rust Axum -> PostgREST) use the service_role key, granted `all`.

create table if not exists public.audits (
  id uuid primary key default gen_random_uuid(),
  mint text not null,
  score int not null check (score between 0 and 100),
  level text not null,
  findings jsonb not null,
  onchain jsonb,
  market jsonb,
  web jsonb,
  verdict_text text,
  audio_url text,
  created_at timestamptz not null default now()
);

create index if not exists audits_created_at_idx on public.audits (created_at desc);

-- Required grants for PostgREST (anon, authenticated, service_role)
grant usage on schema public to anon, authenticated, service_role;
grant select on table public.audits to anon, authenticated;
grant all on table public.audits to service_role;

alter table public.audits enable row level security;

-- Public read access for anon/authenticated (LiveFeed & Dashboard)
-- Intentional: public risk-telemetry feed. Read-only via grants + RLS, no write policies.
drop policy if exists "lectura publica" on public.audits;
create policy "lectura publica" on public.audits
  for select
  to anon, authenticated
  using (true);

-- Service role full access for backend writes
drop policy if exists "escritura backend" on public.audits;
create policy "escritura backend" on public.audits
  for all
  to service_role
  using (true)
  with check (true);

-- Enable Realtime on audits table (safe if already added)
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'audits'
  ) then
    alter publication supabase_realtime add table public.audits;
  end if;
end $$;

-- Public storage bucket 'verdicts' for cached ElevenLabs MP3s
insert into storage.buckets (id, name, public)
values ('verdicts', 'verdicts', true)
on conflict (id) do nothing;

-- Public read access to the verdicts audio cache
drop policy if exists "public read verdicts" on storage.objects;
create policy "public read verdicts" on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'verdicts');

-- Backend service-role uploads cached ElevenLabs MP3s to the verdicts bucket
drop policy if exists "backend upload verdicts" on storage.objects;
create policy "backend upload verdicts" on storage.objects
  for insert
  to service_role
  with check (bucket_id = 'verdicts');
