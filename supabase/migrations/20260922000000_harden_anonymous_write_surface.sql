-- ==============================================================================
-- Migration: 20260922000000_harden_anonymous_write_surface.sql
-- Description: サーバ専用の書き込み経路を anon から遮断する
-- ==============================================================================

begin;

-- 1. music_tracks は anon から直接 INSERT させない（キュレーションは運用手順のみ）
--    列 CHECK は無く、anon が任意 URL のトラックを差し込めてしまうため revoke する
drop policy if exists "匿名作成: 音楽トラック" on public.music_tracks;
revoke insert on public.music_tracks from anon, authenticated;

-- 2. 手動クリーンアップ RPC はサーバ専用にする（anon が任意に部屋を削除できていた）
revoke execute on function public.cleanup_stale_study_rooms() from anon, authenticated;
grant execute on function public.cleanup_stale_study_rooms() to service_role;

-- 3. アプリにアップロード経路が無いバケットへの匿名 INSERT を塞ぐ
--    community-media は署名付きアップロードで createSignedUploadUrl が INSERT 権限を要求するため残す
drop policy if exists "匿名作成: 音楽ストレージ" on storage.objects;
drop policy if exists "匿名作成: アルバムストレージ" on storage.objects;
drop policy if exists "匿名作成: アバターストレージ" on storage.objects;

commit;
