import { NextRequest, NextResponse } from 'next/server'
import { getServiceSupabase, isServerSupabaseConfigured, isOfflineFallbackAllowed } from '@/lib/supabase/server'
import { createHash } from 'node:crypto'

export async function POST(request: NextRequest) {
  try {
    const { roomId, userIdentifier, memberToken } = await request.json()

    if (
      !roomId ||
      typeof roomId !== 'string' ||
      !userIdentifier ||
      typeof userIdentifier !== 'string' ||
      !userIdentifier.trim()
    ) {
      return NextResponse.json({ error: '無効なリクエストパラメータです' }, { status: 400 })
    }

    const memberTokenHash =
      typeof memberToken === 'string' && memberToken.trim()
        ? createHash('sha256').update(memberToken.trim()).digest('hex')
        : null

    if (!isServerSupabaseConfigured()) {
      if (!isOfflineFallbackAllowed()) {
        return NextResponse.json({ error: '勉強部屋は現在利用できません' }, { status: 503 })
      }
      return NextResponse.json({ success: true, migrated_host_id: null }, { status: 200 })
    }

    const supabase = getServiceSupabase()

    const { data, error } = await supabase.rpc('leave_study_room', {
      p_room_id: roomId,
      p_user_identifier: userIdentifier.trim(),
      p_member_token_hash: memberTokenHash,
    })

    if (error) {
      if (error.message === 'UNAUTHORIZED_MEMBER') {
        return NextResponse.json({ error: '退室権限がありません' }, { status: 403 })
      }
      return NextResponse.json({ error: '退室処理に失敗しました' }, { status: 500 })
    }

    return NextResponse.json(
      { success: true, data, migrated_host_id: data?.migrated_host_id ?? null },
      { status: 200 }
    )
  } catch (err) {
    console.error('[API study/leave] Error:', err)
    return NextResponse.json({ error: 'サーバーエラーが発生しました' }, { status: 500 })
  }
}
