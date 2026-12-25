-- =============================================================================
-- CUBE ELO — Migration 001: Schema, Constraints, Indexes, and RLS Policies
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. PROFILES (Linked to Supabase Auth users; only ADMIN role supported)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'ADMIN' check (role in ('ADMIN')),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. PLAYERS (Elo CAN be negative; no lower-bound check on elo)
-- -----------------------------------------------------------------------------
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  nickname text not null check (char_length(btrim(nickname)) between 2 and 40),
  elo double precision not null default 1000,
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  draws integer not null default 0 check (draws >= 0),
  matches_played integer not null default 0 check (matches_played >= 0),
  created_at timestamptz not null default now(),
  constraint players_matches_sum_check check (matches_played = wins + losses + draws)
);

-- Case-insensitive unique nickname
create unique index if not exists players_nickname_unique_idx
  on public.players (lower(btrim(nickname)));

create index if not exists players_elo_rank_idx
  on public.players (elo desc, nickname asc);

-- -----------------------------------------------------------------------------
-- 3. MATCHES (Custom BO3 head-to-head 3x3 Rubik's Cube format — NOT WCA)
-- -----------------------------------------------------------------------------
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  player_a_id uuid not null references public.players(id) on delete restrict,
  player_b_id uuid not null references public.players(id) on delete restrict,
  winner_id uuid null references public.players(id) on delete restrict,
  score_a integer not null,
  score_b integer not null,
  status text not null default 'COMPLETED' check (status in ('COMPLETED')),
  played_at timestamptz not null,
  created_by uuid null references auth.users(id) on delete set null,
  idempotency_key uuid null unique,
  created_at timestamptz not null default now(),
  constraint matches_distinct_players_check check (player_a_id <> player_b_id),
  constraint matches_bo3_result_check check (
    (score_a = 2 and score_b in (0, 1) and winner_id = player_a_id)
    or (score_b = 2 and score_a in (0, 1) and winner_id = player_b_id)
    or (score_a between 0 and 1 and score_b between 0 and 1 and winner_id is null)
  )
);

create index if not exists matches_chronological_idx
  on public.matches (played_at desc, created_at desc, id desc);
create index if not exists matches_player_a_idx on public.matches (player_a_id);
create index if not exists matches_player_b_idx on public.matches (player_b_id);
create index if not exists matches_winner_idx on public.matches (winner_id);

-- -----------------------------------------------------------------------------
-- 4. MATCH_ROUNDS (Stores each round's scramble and explicit OK/DNF status)
-- -----------------------------------------------------------------------------
create table if not exists public.match_rounds (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  round_number integer not null check (round_number between 1 and 3),
  scramble text not null check (char_length(btrim(scramble)) between 1 and 500),
  time_a numeric(10, 2) null,
  time_b numeric(10, 2) null,
  status_a text not null check (status_a in ('OK', 'DNF')),
  status_b text not null check (status_b in ('OK', 'DNF')),
  result text not null check (result in ('A_WIN', 'B_WIN', 'DRAW')),
  constraint match_rounds_unique_number unique (match_id, round_number),
  constraint match_rounds_status_time_a_check check (
    (status_a = 'DNF' and time_a is null)
    or (status_a = 'OK' and time_a is not null and time_a > 0)
  ),
  constraint match_rounds_status_time_b_check check (
    (status_b = 'DNF' and time_b is null)
    or (status_b = 'OK' and time_b is not null and time_b > 0)
  ),
  constraint match_rounds_result_consistency_check check (
    (status_a = 'DNF' and status_b = 'DNF' and result = 'DRAW')
    or (status_a = 'OK' and status_b = 'DNF' and result = 'A_WIN')
    or (status_a = 'DNF' and status_b = 'OK' and result = 'B_WIN')
    or (status_a = 'OK' and status_b = 'OK' and time_a < time_b and result = 'A_WIN')
    or (status_a = 'OK' and status_b = 'OK' and time_b < time_a and result = 'B_WIN')
    or (status_a = 'OK' and status_b = 'OK' and time_a = time_b and result = 'DRAW')
  )
);

create index if not exists match_rounds_match_idx
  on public.match_rounds (match_id, round_number);

-- -----------------------------------------------------------------------------
-- 5. ELO_HISTORY (Full decimal precision; exactly 2 rows per completed match)
-- -----------------------------------------------------------------------------
create table if not exists public.elo_history (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  elo_before double precision not null,
  elo_change double precision not null,
  elo_after double precision not null,
  created_at timestamptz not null default now(),
  constraint elo_history_unique_match_player unique (match_id, player_id)
);

create index if not exists elo_history_player_idx
  on public.elo_history (player_id, created_at desc);
create index if not exists elo_history_match_idx
  on public.elo_history (match_id);

-- -----------------------------------------------------------------------------
-- 6. ADMIN CHECK HELPER (SECURITY DEFINER to avoid RLS recursion)
-- -----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'ADMIN'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (Public READ-ONLY; mutations strictly via secure RPCs)
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.players enable row level security;
alter table public.matches enable row level security;
alter table public.match_rounds enable row level security;
alter table public.elo_history enable row level security;

-- Lock down direct table write privileges completely for anon & authenticated
revoke insert, update, delete, truncate on table public.profiles from anon, authenticated;
revoke insert, update, delete, truncate on table public.players from anon, authenticated;
revoke insert, update, delete, truncate on table public.matches from anon, authenticated;
revoke insert, update, delete, truncate on table public.match_rounds from anon, authenticated;
revoke insert, update, delete, truncate on table public.elo_history from anon, authenticated;

-- Ensure read grants exist for RLS-filtered public queries
grant select on table public.players to anon, authenticated;
grant select on table public.matches to anon, authenticated;
grant select on table public.match_rounds to anon, authenticated;
grant select on table public.elo_history to anon, authenticated;
grant select on table public.profiles to authenticated;

-- Profiles: user can only see their own profile row
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

-- Players: public read-only
drop policy if exists "players_public_read" on public.players;
create policy "players_public_read"
  on public.players for select
  to anon, authenticated
  using (true);

-- Matches: public read-only for completed matches
drop policy if exists "matches_public_read_completed" on public.matches;
create policy "matches_public_read_completed"
  on public.matches for select
  to anon, authenticated
  using (status = 'COMPLETED' or public.is_admin());

-- Match rounds: public read-only when parent match is completed
drop policy if exists "match_rounds_public_read" on public.match_rounds;
create policy "match_rounds_public_read"
  on public.match_rounds for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.id = match_rounds.match_id
        and (m.status = 'COMPLETED' or public.is_admin())
    )
  );

-- Elo history: public read-only when parent match is completed
drop policy if exists "elo_history_public_read" on public.elo_history;
create policy "elo_history_public_read"
  on public.elo_history for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.id = elo_history.match_id
        and (m.status = 'COMPLETED' or public.is_admin())
    )
  );
