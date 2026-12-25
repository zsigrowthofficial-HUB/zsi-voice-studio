-- ZSI Voice Studio — Supabase schema (history tables with own-row RLS).
-- The owner's existing project already has these tables; run this only
-- for a fresh project: Supabase Dashboard > SQL Editor > paste > Run.

create table if not exists public.voice_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null,
  emotion text not null default '',
  voice_name text not null default '',
  language text not null default '',
  engine text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.voice_transcripts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null,
  language text not null default '',
  engine text not null default '',
  created_at timestamptz not null default now()
);

alter table public.voice_generations enable row level security;
alter table public.voice_transcripts enable row level security;

drop policy if exists "own generations" on public.voice_generations;
create policy "own generations" on public.voice_generations
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "own transcripts" on public.voice_transcripts;
create policy "own transcripts" on public.voice_transcripts
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.voice_generations from anon;
revoke all on public.voice_transcripts from anon;
grant select, insert, delete on public.voice_generations to authenticated;
grant select, insert, delete on public.voice_transcripts to authenticated;
