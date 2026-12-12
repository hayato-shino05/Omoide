-- Jamendo プロバイダ廃止に伴う music_track_id 形式の検証強化
-- これまでの履歴データに jamendo: は残りうるため、読み取り互換としては残すが、
-- 新規作成では omoide: / soundcloud: / 裸の数値 のみを許可する
alter table if exists public.messages
  drop constraint if exists messages_music_track_id_check;
alter table if exists public.messages
  add constraint messages_music_track_id_check
  check (music_track_id is null or music_track_id ~ '^(?:omoide:)?[0-9]{1,12}$|^soundcloud:[0-9]{1,20}$');

alter table if exists public.post_replies
  drop constraint if exists post_replies_music_track_id_check;
alter table if exists public.post_replies
  add constraint post_replies_music_track_id_check
  check (music_track_id is null or music_track_id ~ '^(?:omoide:)?[0-9]{1,12}$|^soundcloud:[0-9]{1,20}$');

alter table if exists public.bulletin_posts
  drop constraint if exists bulletin_posts_music_track_id_check;
alter table if exists public.bulletin_posts
  add constraint bulletin_posts_music_track_id_check
  check (music_track_id is null or music_track_id ~ '^(?:omoide:)?[0-9]{1,12}$|^soundcloud:[0-9]{1,20}$');

create or replace function public.create_community_submission(
  p_kind text,
  p_body text,
  p_author_name text default null,
  p_music_track_id text default null,
  p_media_ids uuid[] default null,
  p_target_post_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_post public.bulletin_posts;
  v_reply public.post_replies;
begin
  if p_music_track_id is not null and p_music_track_id !~ '^(?:omoide:)?[0-9]{1,12}$|^soundcloud:[0-9]{1,20}$' then
    raise exception 'invalid music_track_id format';
  end if;

  if p_kind = 'post' then
    insert into public.bulletin_posts (body, author_name, music_track_id, media_ids, target_post_id)
    values (p_body, p_author_name, p_music_track_id, p_media_ids, p_target_post_id)
    returning to_jsonb(bulletin_posts.*) into v_post;
    return jsonb_build_object('post', to_jsonb(v_post));
  elsif p_kind = 'reply' then
    if p_target_post_id is null then
      raise exception 'target_post_id is required for reply';
    end if;
    insert into public.post_replies (post_id, body, author_name, music_track_id, media_ids)
    values (p_target_post_id, p_body, p_author_name, p_music_track_id, p_media_ids)
    returning to_jsonb(post_replies.*) into v_reply;
    return jsonb_build_object('reply', to_jsonb(v_reply));
  else
    raise exception 'invalid kind: %', p_kind;
  end if;
end;
$$;

create or replace function public.create_birthday_reply(
  p_thread_id uuid,
  p_body text,
  p_author_name text default null,
  p_music_track_id text default null,
  p_media_ids uuid[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reply public.post_replies;
begin
  if p_music_track_id is not null and p_music_track_id !~ '^(?:omoide:)?[0-9]{1,12}$|^soundcloud:[0-9]{1,20}$' then
    raise exception 'invalid music_track_id format';
  end if;

  insert into public.post_replies (post_id, body, author_name, music_track_id, media_ids)
  select p_thread_id, p_body, p_author_name, p_music_track_id, p_media_ids
  where exists (select 1 from public.bulletin_posts b where b.id = p_thread_id)
  returning to_jsonb(post_replies.*) into v_reply;

  if v_reply is null then
    raise exception 'thread not found or insert failed';
  end if;
  return jsonb_build_object('reply', v_reply);
end;
$$;

revoke execute on function public.create_community_submission(text, text, text, text, uuid[], uuid) from anon, authenticated;
revoke execute on function public.create_birthday_reply(uuid, text, text, text, uuid[]) from anon, authenticated;
grant execute on function public.create_community_submission(text, text, text, text, uuid[], uuid) to service_role;
grant execute on function public.create_birthday_reply(uuid, text, text, text, uuid[]) to service_role;
