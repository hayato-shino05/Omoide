-- ==============================================================================
-- Migration: 20261213000002_strip_hashes_from_study_room_rpc_responses.sql
-- Description: create_study_room / join_study_room が passcode_hash・host_token_hash・
--   member_token_hash を含む行全体をクライアントへ返していた問題を是正する。
--   bcrypt ハッシュは DB 外へ出さない。返却はハッシュ列を除いた明示的な projection にする。
-- ==============================================================================

begin;

-- 1. create_study_room: ハッシュ列を除外した projection を返す
create or replace function public.create_study_room(
  p_name text,
  p_description text default null,
  p_host_id text default null,
  p_host_token_hash text default null,
  p_is_private boolean default false,
  p_passcode text default null,
  p_current_track_id text default null,
  p_theme_override text default null,
  p_queue jsonb default '[]'::jsonb,
  p_current_track_index integer default 0,
  p_is_shuffle boolean default false,
  p_repeat_mode text default 'off'
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_room public.study_rooms;
begin
  if p_name is null or char_length(btrim(p_name)) not between 1 and 100
     or p_host_id is null or char_length(btrim(p_host_id)) not between 1 and 100 then
    raise exception using errcode = '22023', message = 'INVALID_INPUT';
  end if;

  insert into public.study_rooms (
    name, description, host_id, host_token_hash, is_private,
    passcode, passcode_hash, current_track_id, theme_override,
    playback_state, epoch_started_at, queue, current_track_index,
    is_shuffle, repeat_mode, created_at, updated_at
  ) values (
    btrim(p_name),
    nullif(btrim(p_description), ''),
    btrim(p_host_id),
    nullif(btrim(p_host_token_hash), ''),
    coalesce(p_is_private, false),
    null,
    case
      when coalesce(p_is_private, false) and nullif(btrim(p_passcode), '') is not null
        then extensions.crypt(btrim(p_passcode), extensions.gen_salt('bf'))
      else null
    end,
    nullif(btrim(p_current_track_id), ''),
    nullif(btrim(p_theme_override), ''),
    'playing',
    now(),
    coalesce(p_queue, '[]'::jsonb),
    coalesce(p_current_track_index, 0),
    coalesce(p_is_shuffle, false),
    coalesce(p_repeat_mode, 'off'),
    now(),
    now()
  )
  returning * into v_room;

  -- ハッシュ列はクライアントへ返さない
  return to_jsonb(v_room)
         - 'passcode_hash'
         - 'host_token_hash'
         - 'passcode';
end;
$$;

-- 2. join_study_room: member_token_hash を除外した projection を返す
create or replace function public.join_study_room(
  p_room_id uuid,
  p_user_identifier text,
  p_display_name text,
  p_avatar_url text default null,
  p_passcode text default null,
  p_member_token_hash text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_room public.study_rooms;
  v_active_count integer;
  v_existing_member public.study_room_members;
  v_member public.study_room_members;
begin
  if p_room_id is null or p_user_identifier is null or char_length(btrim(p_user_identifier)) not between 1 and 100
     or p_display_name is null or char_length(btrim(p_display_name)) not between 1 and 50 then
    raise exception using errcode = '22023', message = 'INVALID_INPUT';
  end if;

  select * into v_room from public.study_rooms where id = p_room_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'ROOM_NOT_FOUND';
  end if;

  if v_room.is_private then
    if p_passcode is null or v_room.passcode_hash is null
       or extensions.crypt(btrim(p_passcode), v_room.passcode_hash) <> v_room.passcode_hash then
      raise exception using errcode = '42501', message = 'INVALID_PASSCODE';
    end if;
  end if;

  select * into v_existing_member
  from public.study_room_members
  where room_id = p_room_id and user_identifier = btrim(p_user_identifier);

  if found then
    if v_existing_member.member_token_hash is not null then
      if p_member_token_hash is null or btrim(p_member_token_hash) <> v_existing_member.member_token_hash then
        raise exception using errcode = '42501', message = 'INVALID_MEMBER_TOKEN';
      end if;
    end if;
  else
    select count(*) into v_active_count
    from public.study_room_members
    where room_id = p_room_id
      and last_heartbeat_at >= now() - interval '2 minutes';

    if v_active_count >= v_room.max_members then
      raise exception using errcode = '23514', message = 'ROOM_FULL';
    end if;
  end if;

  insert into public.study_room_members (
    room_id, user_identifier, display_name, avatar_url,
    focus_status, member_token_hash, last_heartbeat_at
  ) values (
    p_room_id,
    btrim(p_user_identifier),
    btrim(p_display_name),
    nullif(btrim(p_avatar_url), ''),
    'focusing',
    nullif(btrim(p_member_token_hash), ''),
    now()
  )
  on conflict (room_id, user_identifier) do update set
    display_name = excluded.display_name,
    avatar_url = excluded.avatar_url,
    focus_status = 'focusing',
    member_token_hash = coalesce(excluded.member_token_hash, public.study_room_members.member_token_hash),
    last_heartbeat_at = now()
  returning * into v_member;

  -- member_token_hash はクライアントへ返さない
  return to_jsonb(v_member) - 'member_token_hash';
end;
$$;

-- 権限は既存のものを維持（念のため冪等に再設定）
revoke execute on function public.create_study_room(text, text, text, text, boolean, text, text, text, jsonb, integer, boolean, text) from public, anon, authenticated;
grant execute on function public.create_study_room(text, text, text, text, boolean, text, text, text, jsonb, integer, boolean, text) to service_role;
revoke execute on function public.join_study_room(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.join_study_room(uuid, text, text, text, text, text) to service_role;

commit;
