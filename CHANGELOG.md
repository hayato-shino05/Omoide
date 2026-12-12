# Changelog

このプロジェクトの変更履歴は [Keep a Changelog](https://keepachangelog.com/ja/1.1.0/) の形式に沿い、バージョンは [Semantic Versioning](https://semver.org/lang/ja/) に従います。

## [1.1.0] - 2026-12-12

### Security

- 匿名ロールによる `music_tracks` への INSERT と `cleanup_stale_study_rooms()` の実行権限、未使用バケットへの匿名 INSERT ポリシーを廃止（`20260922000000`）
- `study_rooms.passcode` を平文から bcrypt ハッシュへ移行し、検証を service_role 専用 RPC `verify_study_room_passcode` に集約（`20260922000001`）
- `study_rooms` / `study_room_members` のテーブルレベル SELECT を `anon` / `authenticated` から剥奪し、列単位（Column-Level Security）でのみハッシュ列を除外して再付与（`20261213000000`）
- `create_study_room` / `join_study_room` の RPC 応答から `passcode_hash` ・ `host_token_hash` ・ `member_token_hash` を除外（`20261213000002`）
- `20261212000003` が作成した存在しないカラムを参照する壊れた RPC オーバーロードを削除し、正規シグネチャも含め `public` / `anon` / `authenticated` から EXECUTE を剥奪（`20261213000000`）
- `jamendo:` 参照を持つ既存行がある環境でも安全に適用できるよう、`NOT VALID` で拘束を追加してから `VALIDATE` する方式へ変更（`20261213000001`）
- 本番環境で Supabase の環境変数（URL / service role key）が欠けている場合、anon キーへの暗黙フォールバックをやめ fail-closed で例外を投げるよう変更。study 系 API のモックフォールバックは本番では 503 で拒否
- `next.config.ts` に HSTS・`X-Frame-Options`・`X-Content-Type-Options` などのセキュリティヘッダーを追加
- API の catch で握りつぶしていたエラーを `lib/api-logger.ts` の構造化ログへ記録し、クライアントには内部メッセージを返さないよう変更
- `study/playback` の署名鍵としてハードコードされていた定数を廃止し、ホストトークンなしでは署名しないよう変更

### Fixed

- `useMusicPlayer` の `timeupdate` を 250ms に間引き、`Toast` の context 参照を `useMemo` で安定化し、同一再生エラーのトースト重複による無限ループ（Maximum update depth exceeded）を解消
- `audio.src` に `encodeURI()` を適用し、空白を含む R2 ファイル名の楽曲も再生できるように修正
- 再生エラー文言を i18n キー（`soundPlaybackError` / `soundLoadError`）に統一し、英語ハードコードを廃止
- モーダルの Escape をスタック最上位のみに限定し、フォーカスリングを統一
- 勉強部屋のダイアログを portal 化し、BGM 同期のハートビートと自動再生ブロック検知を修正
- ゲーム・クイズに読み込み状態と正しい ARIA ロールを追加し、クイズのシャッフル偏りを解消
- マイグレーション検証テスト 15 件を追加し、全 120 テストがパス

### Changed

- Jamendo プロバイダを全面廃止。楽曲ソースは Supabase `music_tracks`（Cloudflare R2 配信）と SoundCloud のみに集約し、`jamendo:` 参照は DB 拘束レベルでも拒否
- 歌詞ドロワーと音楽プレイヤーを単一カードに統合し、「歌詞」タブをカード上端に浮動配置。楽曲ピッカーモーダルとプレイヤーのデザインを music トークンで統一し、再生中のみ回転するレコード盤（`VinylArtwork`）を追加
- ダークモードを全廃し、常にライトテーマで描画
- クライアントから参照のない API ルート 6 系統（`messages` / `gifts` / `media` / `audio` / `video` / `upload`、43→32 ルート）と未使用 hooks・コンポーネントを削除
- 背景動画 6 本を約 170MB から約 6MB へ圧縮し、読み込みをアイドル時まで遅延
- タブ非表示時に Sparkles / Fireflies / TimeCapsule / ルーム BGM 同期のタイマーを停止
- `app/api/music/curated` に `revalidate = 3600` を設定し CDN キャッシュを有効化
- README にスクリーンショット節を追加（デスクトップ2枚の2カラム表＋モバイル1枚、`assets/screenshots/`）し、目次を廃止。STRUCTURE.md / DATABASE.md も実装と同期

## [1.0.0] - 2026-09-20

### Added

- リアルタイム音楽同期勉強部屋（Study Room）機能を追加（ホストBGM同期、選曲キュー、シャッフル、リピート、NTP ドリフト補正）
- メンバーからの楽曲リクエスト送信およびホスト承認モデレーション機能を追加（`SongRequestListModal`）
- ホスト退出時の自動ホスト権限移譲（Host Migration）および放置部屋の24時間クリーンアップを追加
- 個人環境音ミキサー（Ambient Mixer）を追加（雨音、喫茶店、風鈴、暖炉の4系統独立音量調整およびプリセット）
- 全画面 Zen 集中モード（Zen Focus）およびポモドーロタイマー（Pomodoro Ring、Solfeggio 528Hz 和みチャイム、Streak 記録）を追加
- 参加者の机グリッド存在感表示（Desk Presence）および静音非言語応援機能（Silent Cheer: ☕, 🔥, ✨, 📖）を追加
- ブラウザのデフォルトダイアログ（`alert` / `confirm`）を完全排除し、カスタム `ConfirmModal` および `Toast` システムへ刷新
- アプリ名を「Omoide（想い出箱）」へ刷新し、ロゴ・ファビコン・アプリアイコン・フッター表記を更新
- 「あの日」の思い出フラッシュバック、日替わりおみくじ、タイムカプセルを追加
- Three.js による 3D 想い出みくじ（みくじ筒・神社・桜と金粉のパーティクル・12 種の運勢）を追加
- 掲示板に誕生日スレッドを表示し、返信へ楽曲を添付できるように追加
- 誕生日スレッドの定期生成をスケジューラー経由で追加（実行日時を明示指定）
- サウンドコメントを Jamendo / SoundCloud の参照へ統一し、楽曲選択を固定カタログの新モーダルへ刷新
- 掲示板の Keepsake Export を追加
- photo-album / music / avatars / time-capsules の Storage バケットと、music_tracks テーブルを追加
- モバイル用ボトムナビゲーション Dock を追加
- フォトストリップ設定とフレームカテゴリを追加
- LINE 共有導線と定型メッセージを、投稿・共有の各操作へ追加
- 誕生日カウントダウンの表示切替（背景鑑賞用トグル）と、ポラロイド風スクラップブックカードを追加
- Reminder の配信状態を永続化し、配信リースの再取得と競合更新に対応
- イベントデータのマニフェスト生成と、locale・暦の parity 検証基盤を追加
- コンタクトシャドウ・木目テクスチャ・PBR ライティングなど、3D 表示の質を向上

### Changed

- 匿名投稿向けに Supabase スキーマを再設計し、データベース正本を migration へ統一。取得・保存 API を匿名クライアントへ一本化
- 音楽カタログを固定カタログからの選択方式へ変更し、楽曲アップロード機能を廃止
- カウントダウンカード・テーマバッジ・UI アイコンを刷新し、テーマを 13 種へ拡張
- フォントスタックを Windows / macOS の標準フォントへ統一
- テーマ判定をイベント評価の正規ロジックへ統一し、旧テーマ API の互換層を整理

### Fixed

- Time Capsule の日時境界・部分取得・空状態・再試行・モバイル操作・アクセシビリティを修正
- SoundCloud public API の認証と再生状態を修正
- healthcheck の REST endpoint を read-only クエリへ変更
- スライドパズルの可解性と Safari / 接続耐性を修正
- SSR のテーマ初期検出を修正し Hydration Mismatch を解消
- migration を再実行可能にし、部分ユニーク制約をインデックスへ置換
- メディア検証をファイル全体の構造チェックへ変更し、音楽付きメッセージの重複を DB 制約で防止
- 誕生日カウントダウンの日付境界と、システム時刻変更時の再計算を修正
- エフェクトへのモーション軽減設定の反映と、クリーンアップ時刻を修正
- アクセシビリティ（ラベル・キーボード操作・フォーカス表示）を改善
- E2E・回帰テストを安定化（CRLF 差異・fake timer・匿名送信経路の更新）

### Removed

- メイン画面の誕生日カレンダーを削除
- 未使用の MusicUploader / MusicLibrary / 動画サムネイル export を削除
- 管理者用の Supabase クライアント・環境変数と、匿名ユーザーの更新・削除経路を廃止

### Docs

- README / README.en を実装と同期し、アプリ名・バナー・コンセプトアートを更新
- STRUCTURE.md / DATABASE.md を実装と一致させ、CONTRIBUTING.md と CODE_OF_CONDUCT.md を刷新

## [0.5.0] - 2026-07-22

初回リリース。誕生日を「覚える」「祝う」「共有する」ための対話型 Web アプリケーションとして公開。技術構成は Next.js / React / TypeScript / Tailwind CSS で、全体像とセットアップは README.md を参照。

### Added

- リアルタイムカウントダウン、2D バースデーケーキ、ミュージックプレイヤー、ビジュアルエフェクト
- 写真・動画アルバム、タグ管理、メディアアップロード、検索
- 神経衰弱ゲーム、ジグソーパズル、バースデークイズ、バースデーカレンダー
- リアルタイムチャット、メッセージボード、ボイス・ビデオメッセージ、バーチャルギフト、共有導線
- 季節・イベントテーマ、動画背景、多言語対応

[Unreleased]: https://github.com/hayato-shino05/Omoide/compare/1.1.0...HEAD
[1.1.0]: https://github.com/hayato-shino05/Omoide/releases/tag/1.1.0
[1.0.0]: https://github.com/hayato-shino05/Omoide/releases/tag/1.0
[0.5.0]: https://github.com/hayato-shino05/Omoide/releases/tag/0.5
