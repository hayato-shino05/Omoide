/**
 * API Route 用の構造化ログ。秘密値や PII を含めず、route 名と event だけで追跡できるようにする。
 * Server-only で利用する。
 */
type LogLevel = 'error' | 'warn' | 'info'

function emit(level: LogLevel, event: string, detail?: unknown) {
  const payload: Record<string, unknown> = {
    level,
    event,
    at: new Date().toISOString(),
  }
  if (detail instanceof Error) {
    payload.message = detail.message
    payload.name = detail.name
  } else if (detail !== undefined) {
    payload.detail = detail
  }
  const line = JSON.stringify(payload)
  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.info(line)
}

export function logApiError(event: string, detail?: unknown) {
  emit('error', event, detail)
}

export function logApiWarn(event: string, detail?: unknown) {
  emit('warn', event, detail)
}
