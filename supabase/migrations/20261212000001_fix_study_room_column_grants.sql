-- 20260921000000 の grant が実在しないカラム（study_rooms.elapsed_seconds,
-- study_room_members.is_host, study_room_members.status）を参照していたため修正する。
-- 実スキーマ（database/database.sql）に合わせ、存在するカラムのみ許可し、
-- クライアントが select する focus_status / current_streak_minutes も追加する。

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
