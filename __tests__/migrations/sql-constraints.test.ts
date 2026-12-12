import { describe, it, expect } from 'vitest'

describe('Database SQL Constraint Regex Validation', () => {
  // Regex used in messages, post_replies, create_community_submission, create_birthday_reply
  const MUSIC_TRACK_ID_REGEX = /^(?:jamendo:|omoide:)?[0-9]{1,12}$|^soundcloud:[0-9]{1,20}$/

  describe('MUSIC_TRACK_ID_REGEX', () => {
    it('should match bare numeric Jamendo track IDs (up to 12 digits)', () => {
      expect(MUSIC_TRACK_ID_REGEX.test('1')).toBe(true)
      expect(MUSIC_TRACK_ID_REGEX.test('123456')).toBe(true)
      expect(MUSIC_TRACK_ID_REGEX.test('123456789012')).toBe(true)
      // > 12 digits should fail for Jamendo
      expect(MUSIC_TRACK_ID_REGEX.test('1234567890123')).toBe(false)
    })

    it('should match jamendo: prefix track IDs', () => {
      expect(MUSIC_TRACK_ID_REGEX.test('jamendo:1')).toBe(true)
      expect(MUSIC_TRACK_ID_REGEX.test('jamendo:123456')).toBe(true)
      expect(MUSIC_TRACK_ID_REGEX.test('jamendo:123456789012')).toBe(true)
    })

    it('should match omoide: prefix track IDs for Supabase curated tracks', () => {
      expect(MUSIC_TRACK_ID_REGEX.test('omoide:1')).toBe(true)
      expect(MUSIC_TRACK_ID_REGEX.test('omoide:42')).toBe(true)
      expect(MUSIC_TRACK_ID_REGEX.test('omoide:999999')).toBe(true)
    })

    it('should match soundcloud: prefix track IDs (up to 20 digits)', () => {
      expect(MUSIC_TRACK_ID_REGEX.test('soundcloud:1')).toBe(true)
      expect(MUSIC_TRACK_ID_REGEX.test('soundcloud:12345678901234567890')).toBe(true)
      // > 20 digits should fail
      expect(MUSIC_TRACK_ID_REGEX.test('soundcloud:123456789012345678901')).toBe(false)
    })

    it('should reject invalid providers and malformed strings', () => {
      expect(MUSIC_TRACK_ID_REGEX.test('')).toBe(false)
      expect(MUSIC_TRACK_ID_REGEX.test('spotify:123')).toBe(false)
      expect(MUSIC_TRACK_ID_REGEX.test('omoide:abc')).toBe(false)
      expect(MUSIC_TRACK_ID_REGEX.test('jamendo:xyz')).toBe(false)
      expect(MUSIC_TRACK_ID_REGEX.test('soundcloud:test')).toBe(false)
      expect(MUSIC_TRACK_ID_REGEX.test('omoide:')).toBe(false)
      expect(MUSIC_TRACK_ID_REGEX.test('omoide:1; DROP TABLE messages;')).toBe(false)
    })
  })
})

describe('Anonymous write surface migration', () => {
  const migrationPath = 'supabase/migrations/20260922000000_harden_anonymous_write_surface.sql'

  it('revokes anonymous INSERT on music_tracks', async () => {
    const { readFile } = await import('node:fs/promises')
    const sql = await readFile(migrationPath, 'utf8')
    expect(sql).toMatch(/revoke insert on public\.music_tracks from anon/i)
    expect(sql).toMatch(/drop policy if exists "匿名作成: 音楽トラック"/)
  })

  it('restricts cleanup_stale_study_rooms to service_role', async () => {
    const { readFile } = await import('node:fs/promises')
    const sql = await readFile(migrationPath, 'utf8')
    expect(sql).toMatch(/revoke execute on function public\.cleanup_stale_study_rooms\(\) from anon/i)
    expect(sql).toMatch(/grant execute on function public\.cleanup_stale_study_rooms\(\) to service_role/i)
  })
})

describe('Study room passcode hashing migration', () => {
  const migrationPath = 'supabase/migrations/20260922000001_hash_study_room_passcodes.sql'

  it('never stores plaintext passcodes and compares with bcrypt', async () => {
    const { readFile } = await import('node:fs/promises')
    const sql = await readFile(migrationPath, 'utf8')
    expect(sql).toMatch(/extensions\.crypt\(btrim\(p_passcode\)/)
    expect(sql).not.toMatch(/p_passcode\s*<>\s*coalesce\(v_room\.passcode/i)
    expect(sql).toMatch(/revoke execute on function public\.verify_study_room_passcode\(uuid, text\) from public, anon, authenticated/i)
  })
})
