-- =============================================================================
-- CUBE ELO — Migration 002: Transactional BO3 Validation, Elo Engine & Admin RPCs
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Internal helper: Validate BO3 rounds JSON and compute official result
-- Never trusts client-provided round results or match scores.
-- -----------------------------------------------------------------------------
create or replace function public._validate_and_compute_bo3(p_rounds jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare
  v_len integer;
  v_idx integer;
  v_round jsonb;
  v_round_number integer;
  v_scramble text;
  v_status_a text;
  v_status_b text;
  v_time_a numeric(10, 2);
  v_time_b numeric(10, 2);
  v_raw_time_a numeric;
  v_raw_time_b numeric;
  v_result text;
  v_score_a integer := 0;
  v_score_b integer := 0;
  v_winner_side text := 'DRAW';
  v_out_rounds jsonb := '[]'::jsonb;
begin
  if p_rounds is null or jsonb_typeof(p_rounds) <> 'array' then
    raise exception 'Danh sách hiệp đấu không hợp lệ.' using errcode = '22023';
  end if;

  v_len := jsonb_array_length(p_rounds);
  if v_len < 2 or v_len > 3 then
    raise exception 'Trận đấu BO3 phải có từ 2 đến 3 hiệp.' using errcode = '22023';
  end if;

  for v_idx in 1..v_len loop
    -- Prevent continuing after a player already won 2 rounds
    if v_score_a = 2 or v_score_b = 2 then
      raise exception 'Không được phép thêm hiệp sau khi đã có người chơi thắng 2 hiệp.' using errcode = '22023';
    end if;

    v_round := p_rounds -> (v_idx - 1);
    if v_round is null or jsonb_typeof(v_round) <> 'object' then
      raise exception 'Dữ liệu hiệp % không hợp lệ.', v_idx using errcode = '22023';
    end if;

    v_round_number := (v_round ->> 'round_number')::integer;
    if v_round_number is distinct from v_idx then
      raise exception 'Thứ tự hiệp đấu không hợp lệ (kỳ vọng hiệp %).', v_idx using errcode = '22023';
    end if;

    v_scramble := btrim(coalesce(v_round ->> 'scramble', ''));
    if char_length(v_scramble) < 1 or char_length(v_scramble) > 500 then
      raise exception 'Scramble hiệp % không được để trống.', v_idx using errcode = '22023';
    end if;

    v_status_a := upper(btrim(coalesce(v_round ->> 'status_a', '')));
    v_status_b := upper(btrim(coalesce(v_round ->> 'status_b', '')));
    if v_status_a not in ('OK', 'DNF') or v_status_b not in ('OK', 'DNF') then
      raise exception 'Trạng thái thời gian hiệp % phải là OK hoặc DNF.', v_idx using errcode = '22023';
    end if;

    -- Validate Player A time
    if v_status_a = 'DNF' then
      if (v_round ? 'time_a') and jsonb_typeof(v_round -> 'time_a') <> 'null' then
        raise exception 'Hiệp %: Người chơi A ở trạng thái DNF thì không được có thời gian.', v_idx using errcode = '22023';
      end if;
      v_time_a := null;
    else
      if not (v_round ? 'time_a') or jsonb_typeof(v_round -> 'time_a') = 'null' then
        raise exception 'Hiệp %: Thiếu thời gian hợp lệ của Người chơi A.', v_idx using errcode = '22023';
      end if;
      v_raw_time_a := (v_round ->> 'time_a')::numeric;
      if v_raw_time_a <= 0 or v_raw_time_a > 3600 then
        raise exception 'Hiệp %: Thời gian của Người chơi A phải lớn hơn 0 và nhỏ hơn 3600 giây.', v_idx using errcode = '22023';
      end if;
      if round(v_raw_time_a, 2) <> v_raw_time_a then
        raise exception 'Hiệp %: Thời gian của Người chơi A chỉ được tối đa 2 chữ số thập phân.', v_idx using errcode = '22023';
      end if;
      v_time_a := v_raw_time_a::numeric(10, 2);
    end if;

    -- Validate Player B time
    if v_status_b = 'DNF' then
      if (v_round ? 'time_b') and jsonb_typeof(v_round -> 'time_b') <> 'null' then
        raise exception 'Hiệp %: Người chơi B ở trạng thái DNF thì không được có thời gian.', v_idx using errcode = '22023';
      end if;
      v_time_b := null;
    else
      if not (v_round ? 'time_b') or jsonb_typeof(v_round -> 'time_b') = 'null' then
        raise exception 'Hiệp %: Thiếu thời gian hợp lệ của Người chơi B.', v_idx using errcode = '22023';
      end if;
      v_raw_time_b := (v_round ->> 'time_b')::numeric;
      if v_raw_time_b <= 0 or v_raw_time_b > 3600 then
        raise exception 'Hiệp %: Thời gian của Người chơi B phải lớn hơn 0 và nhỏ hơn 3600 giây.', v_idx using errcode = '22023';
      end if;
      if round(v_raw_time_b, 2) <> v_raw_time_b then
        raise exception 'Hiệp %: Thời gian của Người chơi B chỉ được tối đa 2 chữ số thập phân.', v_idx using errcode = '22023';
      end if;
      v_time_b := v_raw_time_b::numeric(10, 2);
    end if;

    -- Determine round result
    if v_status_a = 'DNF' and v_status_b = 'DNF' then
      v_result := 'DRAW';
    elsif v_status_a = 'OK' and v_status_b = 'DNF' then
      v_result := 'A_WIN';
    elsif v_status_a = 'DNF' and v_status_b = 'OK' then
      v_result := 'B_WIN';
    elsif v_time_a < v_time_b then
      v_result := 'A_WIN';
    elsif v_time_b < v_time_a then
      v_result := 'B_WIN';
    else
      v_result := 'DRAW';
    end if;

    if v_result = 'A_WIN' then
      v_score_a := v_score_a + 1;
    elsif v_result = 'B_WIN' then
      v_score_b := v_score_b + 1;
    end if;

    v_out_rounds := v_out_rounds || jsonb_build_array(
      jsonb_build_object(
        'round_number', v_round_number,
        'scramble', v_scramble,
        'time_a', v_time_a,
        'time_b', v_time_b,
        'status_a', v_status_a,
        'status_b', v_status_b,
        'result', v_result
      )
    );
  end loop;

  -- Check match completion rule
  if v_score_a < 2 and v_score_b < 2 and v_len < 3 then
    raise exception 'Trận đấu BO3 chưa kết thúc. Phải tiếp tục hiệp 3 vì chưa ai đạt 2 hiệp thắng.' using errcode = '22023';
  end if;

  if v_score_a = 2 then
    v_winner_side := 'A';
  elsif v_score_b = 2 then
    v_winner_side := 'B';
  else
    v_winner_side := 'DRAW';
  end if;

  return jsonb_build_object(
    'score_a', v_score_a,
    'score_b', v_score_b,
    'winner_side', v_winner_side,
    'rounds', v_out_rounds
  );
end;
$$;

revoke all on function public._validate_and_compute_bo3(jsonb) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Internal helper: Full deterministic Elo & stats rebuild inside caller's txn.
-- Caller MUST hold pg_advisory_xact_lock(hashtext('cube_elo_rating_engine')).
-- -----------------------------------------------------------------------------
create or replace function public._recalculate_all_ratings()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base_elo constant double precision := 1000.0;
  v_k_factor constant double precision := 32.0;
  v_match record;
  v_elo_a double precision;
  v_elo_b double precision;
  v_expected_a double precision;
  v_score_val_a double precision;
  v_delta_a double precision;
  v_delta_b double precision;
  v_new_elo_a double precision;
  v_new_elo_b double precision;
begin
  -- Reset all players to baseline (WHERE true satisfies Supabase pg_safeupdate)
  update public.players
  set elo = v_base_elo,
      wins = 0,
      losses = 0,
      draws = 0,
      matches_played = 0
  where true;

  -- Rebuild elo_history from scratch
  delete from public.elo_history where true;

  -- Process every completed match in strict chronological order
  for v_match in
    select id, player_a_id, player_b_id, winner_id, played_at
    from public.matches
    where status = 'COMPLETED'
    order by played_at asc, created_at asc, id asc
  loop
    select elo into v_elo_a from public.players where id = v_match.player_a_id;
    select elo into v_elo_b from public.players where id = v_match.player_b_id;

    v_expected_a := 1.0::double precision / (
      1.0::double precision + power(10.0::double precision, (v_elo_b - v_elo_a) / 400.0::double precision)
    );

    if v_match.winner_id is null then
      v_score_val_a := 0.5;
    elsif v_match.winner_id = v_match.player_a_id then
      v_score_val_a := 1.0;
    else
      v_score_val_a := 0.0;
    end if;

    v_delta_a := v_k_factor * (v_score_val_a - v_expected_a);
    -- Exact opposite guarantees zero-sum changes in IEEE-754 floating point
    v_delta_b := -v_delta_a;

    v_new_elo_a := v_elo_a + v_delta_a;
    v_new_elo_b := v_elo_b + v_delta_b;

    insert into public.elo_history (match_id, player_id, elo_before, elo_change, elo_after, created_at)
    values
      (v_match.id, v_match.player_a_id, v_elo_a, v_delta_a, v_new_elo_a, v_match.played_at),
      (v_match.id, v_match.player_b_id, v_elo_b, v_delta_b, v_new_elo_b, v_match.played_at);

    update public.players
    set elo = v_new_elo_a,
        wins = wins + case when v_match.winner_id = v_match.player_a_id then 1 else 0 end,
        losses = losses + case when v_match.winner_id = v_match.player_b_id then 1 else 0 end,
        draws = draws + case when v_match.winner_id is null then 1 else 0 end,
        matches_played = matches_played + 1
    where id = v_match.player_a_id;

    update public.players
    set elo = v_new_elo_b,
        wins = wins + case when v_match.winner_id = v_match.player_b_id then 1 else 0 end,
        losses = losses + case when v_match.winner_id = v_match.player_a_id then 1 else 0 end,
        draws = draws + case when v_match.winner_id is null then 1 else 0 end,
        matches_played = matches_played + 1
    where id = v_match.player_b_id;
  end loop;
end;
$$;

revoke all on function public._recalculate_all_ratings() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- ADMIN RPC: Create player
-- -----------------------------------------------------------------------------
create or replace function public.admin_create_player(p_nickname text)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text;
  v_player public.players;
begin
  if not public.is_admin() then
    raise exception 'Bạn không có quyền quản trị viên.' using errcode = '42501';
  end if;

  v_clean := btrim(coalesce(p_nickname, ''));
  if char_length(v_clean) < 2 or char_length(v_clean) > 40 then
    raise exception 'Tên người chơi phải từ 2 đến 40 ký tự.' using errcode = '22023';
  end if;

  if exists (select 1 from public.players where lower(btrim(nickname)) = lower(v_clean)) then
    raise exception 'Tên người chơi "%" đã tồn tại.', v_clean using errcode = '23505';
  end if;

  insert into public.players (nickname, elo, wins, losses, draws, matches_played)
  values (v_clean, 1000.0, 0, 0, 0, 0)
  returning * into v_player;

  return v_player;
end;
$$;

-- -----------------------------------------------------------------------------
-- ADMIN RPC: Update player nickname ONLY (never directly mutates Elo/stats)
-- -----------------------------------------------------------------------------
create or replace function public.admin_update_player_nickname(
  p_player_id uuid,
  p_nickname text
)
returns public.players
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text;
  v_player public.players;
begin
  if not public.is_admin() then
    raise exception 'Bạn không có quyền quản trị viên.' using errcode = '42501';
  end if;

  v_clean := btrim(coalesce(p_nickname, ''));
  if char_length(v_clean) < 2 or char_length(v_clean) > 40 then
    raise exception 'Tên người chơi phải từ 2 đến 40 ký tự.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.players
    where lower(btrim(nickname)) = lower(v_clean)
      and id <> p_player_id
  ) then
    raise exception 'Tên người chơi "%" đã được sử dụng.', v_clean using errcode = '23505';
  end if;

  update public.players
  set nickname = v_clean
  where id = p_player_id
  returning * into v_player;

  if v_player.id is null then
    raise exception 'Không tìm thấy người chơi.' using errcode = 'P0002';
  end if;

  return v_player;
end;
$$;

-- -----------------------------------------------------------------------------
-- ADMIN RPC: Delete player (only allowed if they have zero matches)
-- -----------------------------------------------------------------------------
create or replace function public.admin_delete_player(p_player_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Bạn không có quyền quản trị viên.' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.matches
    where player_a_id = p_player_id or player_b_id = p_player_id
  ) then
    raise exception 'Không thể xóa người chơi đã có lịch sử trận đấu. Hãy xóa các trận đấu của họ trước.' using errcode = '23503';
  end if;

  delete from public.players where id = p_player_id;
  if not found then
    raise exception 'Không tìm thấy người chơi.' using errcode = 'P0002';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- ADMIN RPC: Create match atomically with advisory lock + idempotency key
-- -----------------------------------------------------------------------------
create or replace function public.admin_create_match(
  p_player_a_id uuid,
  p_player_b_id uuid,
  p_played_at timestamptz,
  p_rounds jsonb,
  p_idempotency_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing_id uuid;
  v_computed jsonb;
  v_score_a integer;
  v_score_b integer;
  v_winner_side text;
  v_winner_id uuid;
  v_match_id uuid;
  v_round jsonb;
  v_elo_rows jsonb;
begin
  if not public.is_admin() then
    raise exception 'Bạn không có quyền quản trị viên.' using errcode = '42501';
  end if;

  -- Serialize all Elo-changing transactions
  perform pg_advisory_xact_lock(hashtext('cube_elo_rating_engine'));

  -- Idempotency guard against duplicate submissions / double-clicks
  if p_idempotency_key is not null then
    select id into v_existing_id
    from public.matches
    where idempotency_key = p_idempotency_key;

    if v_existing_id is not null then
      select jsonb_agg(to_jsonb(eh)) into v_elo_rows
      from public.elo_history eh
      where eh.match_id = v_existing_id;

      return jsonb_build_object(
        'match_id', v_existing_id,
        'duplicate', true,
        'elo_history', coalesce(v_elo_rows, '[]'::jsonb)
      );
    end if;
  end if;

  if p_player_a_id is null or p_player_b_id is null then
    raise exception 'Phải chọn đủ cả hai người chơi.' using errcode = '22023';
  end if;

  if p_player_a_id = p_player_b_id then
    raise exception 'Người chơi không thể tự đấu với chính mình.' using errcode = '22023';
  end if;

  if p_played_at is null then
    raise exception 'Vui lòng chọn ngày giờ thi đấu.' using errcode = '22023';
  end if;

  if not exists (select 1 from public.players where id = p_player_a_id)
     or not exists (select 1 from public.players where id = p_player_b_id) then
    raise exception 'Một hoặc cả hai người chơi không tồn tại.' using errcode = 'P0002';
  end if;

  v_computed := public._validate_and_compute_bo3(p_rounds);
  v_score_a := (v_computed ->> 'score_a')::integer;
  v_score_b := (v_computed ->> 'score_b')::integer;
  v_winner_side := v_computed ->> 'winner_side';

  if v_winner_side = 'A' then
    v_winner_id := p_player_a_id;
  elsif v_winner_side = 'B' then
    v_winner_id := p_player_b_id;
  else
    v_winner_id := null;
  end if;

  insert into public.matches (
    player_a_id, player_b_id, winner_id,
    score_a, score_b, status, played_at, created_by, idempotency_key
  )
  values (
    p_player_a_id, p_player_b_id, v_winner_id,
    v_score_a, v_score_b, 'COMPLETED', p_played_at, auth.uid(), p_idempotency_key
  )
  returning id into v_match_id;

  for v_round in select * from jsonb_array_elements(v_computed -> 'rounds')
  loop
    insert into public.match_rounds (
      match_id, round_number, scramble,
      time_a, time_b, status_a, status_b, result
    )
    values (
      v_match_id,
      (v_round ->> 'round_number')::integer,
      v_round ->> 'scramble',
      case when jsonb_typeof(v_round -> 'time_a') = 'null' then null else (v_round ->> 'time_a')::numeric(10, 2) end,
      case when jsonb_typeof(v_round -> 'time_b') = 'null' then null else (v_round ->> 'time_b')::numeric(10, 2) end,
      v_round ->> 'status_a',
      v_round ->> 'status_b',
      v_round ->> 'result'
    );
  end loop;

  -- Full chronological rebuild guarantees accuracy even for backdated matches
  perform public._recalculate_all_ratings();

  select jsonb_agg(to_jsonb(eh)) into v_elo_rows
  from public.elo_history eh
  where eh.match_id = v_match_id;

  return jsonb_build_object(
    'match_id', v_match_id,
    'score_a', v_score_a,
    'score_b', v_score_b,
    'winner_id', v_winner_id,
    'duplicate', false,
    'elo_history', coalesce(v_elo_rows, '[]'::jsonb)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- ADMIN RPC: Edit historical match & atomically rebuild all subsequent Elo
-- -----------------------------------------------------------------------------
create or replace function public.admin_update_match(
  p_match_id uuid,
  p_player_a_id uuid,
  p_player_b_id uuid,
  p_played_at timestamptz,
  p_rounds jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_computed jsonb;
  v_score_a integer;
  v_score_b integer;
  v_winner_side text;
  v_winner_id uuid;
  v_round jsonb;
  v_elo_rows jsonb;
begin
  if not public.is_admin() then
    raise exception 'Bạn không có quyền quản trị viên.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('cube_elo_rating_engine'));

  if not exists (select 1 from public.matches where id = p_match_id) then
    raise exception 'Không tìm thấy trận đấu cần chỉnh sửa.' using errcode = 'P0002';
  end if;

  if p_player_a_id is null or p_player_b_id is null then
    raise exception 'Phải chọn đủ cả hai người chơi.' using errcode = '22023';
  end if;

  if p_player_a_id = p_player_b_id then
    raise exception 'Người chơi không thể tự đấu với chính mình.' using errcode = '22023';
  end if;

  if p_played_at is null then
    raise exception 'Vui lòng chọn ngày giờ thi đấu.' using errcode = '22023';
  end if;

  if not exists (select 1 from public.players where id = p_player_a_id)
     or not exists (select 1 from public.players where id = p_player_b_id) then
    raise exception 'Một hoặc cả hai người chơi không tồn tại.' using errcode = 'P0002';
  end if;

  v_computed := public._validate_and_compute_bo3(p_rounds);
  v_score_a := (v_computed ->> 'score_a')::integer;
  v_score_b := (v_computed ->> 'score_b')::integer;
  v_winner_side := v_computed ->> 'winner_side';

  if v_winner_side = 'A' then
    v_winner_id := p_player_a_id;
  elsif v_winner_side = 'B' then
    v_winner_id := p_player_b_id;
  else
    v_winner_id := null;
  end if;

  update public.matches
  set player_a_id = p_player_a_id,
      player_b_id = p_player_b_id,
      winner_id = v_winner_id,
      score_a = v_score_a,
      score_b = v_score_b,
      played_at = p_played_at
  where id = p_match_id;

  delete from public.match_rounds where match_id = p_match_id;

  for v_round in select * from jsonb_array_elements(v_computed -> 'rounds')
  loop
    insert into public.match_rounds (
      match_id, round_number, scramble,
      time_a, time_b, status_a, status_b, result
    )
    values (
      p_match_id,
      (v_round ->> 'round_number')::integer,
      v_round ->> 'scramble',
      case when jsonb_typeof(v_round -> 'time_a') = 'null' then null else (v_round ->> 'time_a')::numeric(10, 2) end,
      case when jsonb_typeof(v_round -> 'time_b') = 'null' then null else (v_round ->> 'time_b')::numeric(10, 2) end,
      v_round ->> 'status_a',
      v_round ->> 'status_b',
      v_round ->> 'result'
    );
  end loop;

  perform public._recalculate_all_ratings();

  select jsonb_agg(to_jsonb(eh)) into v_elo_rows
  from public.elo_history eh
  where eh.match_id = p_match_id;

  return jsonb_build_object(
    'match_id', p_match_id,
    'score_a', v_score_a,
    'score_b', v_score_b,
    'winner_id', v_winner_id,
    'elo_history', coalesce(v_elo_rows, '[]'::jsonb)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- ADMIN RPC: Delete historical match & atomically rebuild all subsequent Elo
-- -----------------------------------------------------------------------------
create or replace function public.admin_delete_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_remaining integer;
begin
  if not public.is_admin() then
    raise exception 'Bạn không có quyền quản trị viên.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('cube_elo_rating_engine'));

  delete from public.matches where id = p_match_id;
  if not found then
    raise exception 'Không tìm thấy trận đấu cần xóa.' using errcode = 'P0002';
  end if;

  perform public._recalculate_all_ratings();

  select count(*)::integer into v_remaining from public.matches where status = 'COMPLETED';

  return jsonb_build_object(
    'deleted_match_id', p_match_id,
    'remaining_matches', v_remaining
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- ADMIN RPC: Manual full rating rebuild (consistency repair utility)
-- -----------------------------------------------------------------------------
create or replace function public.admin_rebuild_all_ratings()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_players integer;
  v_matches integer;
begin
  if not public.is_admin() then
    raise exception 'Bạn không có quyền quản trị viên.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('cube_elo_rating_engine'));
  perform public._recalculate_all_ratings();

  select count(*)::integer into v_players from public.players;
  select count(*)::integer into v_matches from public.matches where status = 'COMPLETED';

  return jsonb_build_object(
    'rebuilt', true,
    'players_count', v_players,
    'matches_count', v_matches
  );
end;
$$;

-- Grant execute ONLY to authenticated (every function enforces public.is_admin())
revoke all on function public.admin_create_player(text) from public, anon;
revoke all on function public.admin_update_player_nickname(uuid, text) from public, anon;
revoke all on function public.admin_delete_player(uuid) from public, anon;
revoke all on function public.admin_create_match(uuid, uuid, timestamptz, jsonb, uuid) from public, anon;
revoke all on function public.admin_update_match(uuid, uuid, uuid, timestamptz, jsonb) from public, anon;
revoke all on function public.admin_delete_match(uuid) from public, anon;
revoke all on function public.admin_rebuild_all_ratings() from public, anon;

grant execute on function public.admin_create_player(text) to authenticated;
grant execute on function public.admin_update_player_nickname(uuid, text) to authenticated;
grant execute on function public.admin_delete_player(uuid) to authenticated;
grant execute on function public.admin_create_match(uuid, uuid, timestamptz, jsonb, uuid) to authenticated;
grant execute on function public.admin_update_match(uuid, uuid, uuid, timestamptz, jsonb) to authenticated;
grant execute on function public.admin_delete_match(uuid) to authenticated;
grant execute on function public.admin_rebuild_all_ratings() to authenticated;
