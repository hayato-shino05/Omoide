import { NextRequest, NextResponse } from 'next/server'
import { getServiceSupabase, isServerSupabaseConfigured, isOfflineFallbackAllowed } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  try {
    const { roomId, passcode } = await request.json()

    if (!roomId || typeof roomId !== 'string' || typeof passcode !== 'string') {
      return NextResponse.json({ valid: false, error: '無効なリクエストです' }, { status: 400 })
    }

    // オフライン・ローカル開発用のフォールバック処理（Supabase環境変数が未設定の場合）
    if (!isServerSupabaseConfigured()) {
      if (!isOfflineFallbackAllowed()) {
        return NextResponse.json({ valid: false, error: '勉強部屋は現在利用できません' }, { status: 503 })
      }
      return NextResponse.json({ valid: true }, { status: 200 })
    }

    const supabase = getServiceSupabase()

    // パスコードは bcrypt ハッシュで保存され、照合は DB 内で完結する
    const { data, error } = await supabase.rpc('verify_study_room_passcode', {
      p_room_id: roomId,
      p_passcode: passcode.trim(),
    })

    if (error) {
      const missingRoom = error.code === '22P02' || error.message?.includes('invalid input syntax')
      return NextResponse.json(
        { valid: false, error: missingRoom ? '部屋が見つかりません' : 'サーバーエラーが発生しました' },
        { status: missingRoom ? 404 : 500 }
      )
    }

    if (!data) {
      return NextResponse.json({ valid: false, error: 'パスコードが正しくありません' }, { status: 403 })
    }

    return NextResponse.json({ valid: true }, { status: 200 })
  } catch (err) {
    console.error('[API verify-passcode] Error:', err)
    return NextResponse.json({ valid: false, error: 'サーバーエラーが発生しました' }, { status: 500 })
  }
}
