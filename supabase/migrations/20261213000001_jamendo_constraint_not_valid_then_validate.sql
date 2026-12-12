-- ==============================================================================
-- Migration: 20261213000001_jamendo_constraint_not_valid_then_validate.sql
-- Description: music_track_id の CHECK 拘束を「既存 jamendo: 行で失敗しない」安全な手順に是正する
--   20261212000003 は既存行を検証する ADD CONSTRAINT をそのまま実行していたため、
--   履歴に jamendo: が残る環境ではマイグレーション全体が中断する恐れがあった。
--   ここでは NOT VALID で追加し、jamendo: の既存行を null 化（読み取り互換は維持しつつ
--   新規 jamendo: は不可）してから VALIDATE する。
--   また 20261212000003 は誤った拘束名（*_check）を drop していたため、正しい
--   *_format_check を drop してから新しい厳格な拘束を張る。
-- ==============================================================================

begin;

-- 既存の jamendo: 参照は履歴として保持できないため null 化する（新規作成では不可 anyway）
update public.messages
set music_track_id = null
where music_track_id ~ '^jamendo:';

update public.post_replies
set music_track_id = null
where music_track_id ~ '^jamendo:';

update public.bulletin_posts
set music_track_id = null
where music_track_id ~ '^jamendo:';

-- 正しい既存拘束名を drop する（20261212000003 は *_check と誤った名前を drop していた）
alter table if exists public.messages
  drop constraint if exists messages_music_track_id_format_check;
alter table if exists public.post_replies
  drop constraint if exists post_replies_music_track_id_format_check;
alter table if exists public.bulletin_posts
  drop constraint if exists bulletin_posts_music_track_id_format_check;

-- 20261212000003 が（もし成功していれば）追加した緩い/重複拘束も掃除する
drop constraint if exists messages_music_track_id_check on public.messages;
drop constraint if exists post_replies_music_track_id_check on public.post_replies;
drop constraint if exists bulletin_posts_music_track_id_check on public.bulletin_posts;

-- NOT VALID で追加（既存行の検証で失敗させない）→ jamendo 行は上で null 化済みなので VALIDATE は通る
alter table if exists public.messages
  add constraint messages_music_track_id_format_check
  not valid
  check (music_track_id is null or music_track_id ~ '^(?:omoide:)?[0-9]{1,12}$|^soundcloud:[0-9]{1,20}$');

alter table if exists public.post_replies
  add constraint post_replies_music_track_id_format_check
  not valid
  check (music_track_id is null or music_track_id ~ '^(?:omoide:)?[0-9]{1,12}$|^soundcloud:[0-9]{1,20}$');

alter table if exists public.bulletin_posts
  add constraint bulletin_posts_music_track_id_format_check
  not valid
  check (music_track_id is null or music_track_id ~ '^(?:omoide:)?[0-9]{1,12}$|^soundcloud:[0-9]{1,20}$');

alter table if exists public.messages
  validate constraint messages_music_track_id_format_check;
alter table if exists public.post_replies
  validate constraint post_replies_music_track_id_format_check;
alter table if exists public.bulletin_posts
  validate constraint bulletin_posts_music_track_id_format_check;

commit;
