import { createClient, SupabaseClient } from '@supabase/supabase-js'

let serviceClientInstance: SupabaseClient | null = null

function getServerConfig() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  }
}

/**
 * 未設定時にモック応答を返すオフライン開発用フォールバックを許可するか
 * 本番では設定漏れをモックで隠さず、呼び出し側で 503 を返す
 */
export function isOfflineFallbackAllowed(): boolean {
  return process.env.NODE_ENV !== 'production'
}

/**
 * サーバーサイドでSupabase接続環境変数が設定されているか判定
 */
export function isServerSupabaseConfigured(): boolean {
  const { url, serviceRoleKey, anonKey } = getServerConfig()
  return Boolean(url && (serviceRoleKey || anonKey) && url !== 'https://placeholder.supabase.co')
}

/**
 * サーバーサイド専用の特権・保護されたSupabaseクライアントを取得
 * SERVICE_ROLE_KEYが利用可能な場合はそれを優先し、未設定時はANON_KEYをフォールバックとして使用
 */
export function getServiceSupabase(): SupabaseClient {
  if (serviceClientInstance) {
    return serviceClientInstance
  }

  const { url, serviceRoleKey, anonKey } = getServerConfig()

  // 本番で URL 未設定のままプレースホルダへ接続すると、原因の分からないネットワークエラーになるため早期に失敗させる
  if (process.env.NODE_ENV === 'production' && (!url || url === 'https://placeholder.supabase.co')) {
    throw new Error('Supabase のサーバー設定が不足しています: NEXT_PUBLIC_SUPABASE_URL が必要です')
  }

  const effectiveUrl = url || 'https://placeholder.supabase.co'
  const effectiveKey = serviceRoleKey || anonKey || 'placeholder-service-key'

  serviceClientInstance = createClient(effectiveUrl, effectiveKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })

  return serviceClientInstance
}
