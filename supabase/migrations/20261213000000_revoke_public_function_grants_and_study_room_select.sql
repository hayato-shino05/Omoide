-- ==============================================================================
-- Migration: 20261213000000_revoke_public_function_grants_and_study_room_select.sql
-- Description: 以前のマイグレーションで残った PUBLIC 権限とテーブルレベル SELECT を確実に剥奪する
--   1) cleanup_stale_study_rooms は PUBLIC のデフォルト EXECUTE が残るため public からも revoke する
--   2) study_rooms / study_room_members はテーブルレベル SELECT を先に revoke してから列単位で再付与する
--      （passcode_hash / host_token_hash / member_token_hash が anon から読まれるのを防ぐ）
--   3) 20261212000003 が作成した存在しないカラムを参照する壊れた RPC オーバーロードを削除する
-- すべて冪等（if exists / or replace）なので再実行しても安全
-- ==============================================================================

begin;

-- 1. クリーンアップ RPC: PUBLIC の暗黙の EXECUTE も剥奪し、service_role のみにする
revoke execute on function public.cleanup_stale_study_rooms() from public, anon, authenticated;
grant execute on function public.cleanup_stale_study_rooms() to service_role;

-- 2. study_rooms / study_room_members: テーブルレベル SELECT を先に revoke してから列単位で付与し直す
revoke select on public.study_rooms from anon, authenticated;
revoke select on public.study_room_members from anon, authenticated;

grant select (
  id, name, description, host_id, current_track_id, theme_override,
  playback_state, epoch_started_at, queue,
  current_track_index, is_shuffle, repeat_mode, is_private,
  max_members, song_requests, created_at, updated_at
) on public.study_rooms to anon, authenticated;

grant select (
  id, room_id, user_identifier, display_name, avatar_url,
  focus_status, current_streak_minutes, joined_at, last_heartbeat_at
) on public.study_room_members to anon, authenticated;

-- 3. 20261212000003 が誤って作成した壊れた RPC オーバーロードを削除する
--    （実スキーマの create_community_submission は 11 引数、create_birthday_reply は 4 引数）
drop function if exists public.create_community_submission(text, text, text, text, uuid[], uuid);
drop function if exists public.create_birthday_reply(uuid, text, text, text, uuid[]);

-- 正規のオーバーロードも PUBLIC EXECUTE を確実に剥奪して service_role のみにする
revoke execute on function public.create_community_submission(text, text, text, text, text, text, text, text, text, bigint, text) from public, anon, authenticated;
grant execute on function public.create_community_submission(text, text, text, text, text, text, text, text, text, bigint, text) to service_role;
revoke execute on function public.create_birthday_reply(bigint, text, text, text) from public, anon, authenticated;
grant execute on function public.create_birthday_reply(bigint, text, text, text) to service_role;

commit;
