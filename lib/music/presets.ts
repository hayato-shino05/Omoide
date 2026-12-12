import type { LegacySearchTrack } from './types'

// ponytail: mp3l/mp3d.jamendo.com は 2026-12 時点で全 trackid に 404 を返すため廃止。
// Jamendo の再生は API が返す audio フィールドのみを使う（lib/music/server.ts 参照）。

/**
 * プリセットの静的フォールバック配列
 * 実際の全曲リストと優先順位は Supabase (public.music_tracks.sort_order) から動的に取得されます
 */
export const JAPAN_PRESET_TRACKS: LegacySearchTrack[] = []
