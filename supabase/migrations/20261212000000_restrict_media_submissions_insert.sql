-- media_submissions は finalize API（service role）のみが INSERT できるよう anon 権限を収束する。
-- これにより anon が任意の object_path / sender を持つ行を直接挿入して
-- finalize の byte 検証を迂回する経路を塞ぐ。

revoke insert on public.media_submissions from anon;

drop policy if exists "匿名作成: メディア投稿" on public.media_submissions;

-- service role は RLS をバイパスするため、ポリシー追加なしで INSERT できる。
-- 閲覧（select）は従来通り anon に残す。
