import { describe, it, expect } from 'vitest'

describe('Database SQL Constraint Regex Validation', () => {
  // Regex used in messages, post_replies, create_community_submission, create_birthday_reply
  const MUSIC_TRACK_ID_REGEX = /^(?:omoide:)?[0-9]{1,12}$|^soundcloud:[0-9]{1,20}$/

  describe('MUSIC_TRACK_ID_REGEX', () => {
    it('should match bare numeric omoide track IDs (up to 12 digits)', () => {
      expect(MUSIC_TRACK_ID_REGEX.test('1')).toBe(true)
      expect(MUSIC_TRACK_ID_REGEX.test('123456')).toBe(true)
      expect(MUSIC_TRACK_ID_REGEX.test('123456789012')).toBe(true)
      // > 12 digits should fail
      expect(MUSIC_TRACK_ID_REGEX.test('1234567890123')).toBe(false)
    })

    it('should reject removed jamendo: prefix', () => {
      expect(MUSIC_TRACK_ID_REGEX.test('jamendo:1')).toBe(false)
      expect(MUSIC_TRACK_ID_REGEX.test('jamendo:123456')).toBe(false)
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

describe('Security grant hardening migration (20261213000000)', () => {
  const migrationPath = 'supabase/migrations/20261213000000_revoke_public_function_grants_and_study_room_select.sql'

  it('revokes cleanup_stale_study_rooms from PUBLIC as well as anon/authenticated', async () => {
    const { readFile } = await import('node:fs/promises')
    const sql = await readFile(migrationPath, 'utf8')
    expect(sql).toMatch(/revoke execute on function public\.cleanup_stale_study_rooms\(\) from public, anon, authenticated/i)
    expect(sql).toMatch(/grant execute on function public\.cleanup_stale_study_rooms\(\) to service_role/i)
  })

  it('revokes table-level SELECT before column-level grants on study_rooms', async () => {
    const { readFile } = await import('node:fs/promises')
    const sql = await readFile(migrationPath, 'utf8')
    expect(sql).toMatch(/revoke select on public\.study_rooms from anon, authenticated/i)
    expect(sql).toMatch(/revoke select on public\.study_room_members from anon, authenticated/i)
    // passcode_hash / host_token_hash / member_token_hash must not appear in the granted column list
    const grantBlock = sql.slice(sql.indexOf('grant select ('))
    expect(grantBlock).not.toMatch(/passcode_hash|host_token_hash|member_token_hash/)
  })

  it('drops the broken RPC overloads created by 20261212000003', async () => {
    const { readFile } = await import('node:fs/promises')
    const sql = await readFile(migrationPath, 'utf8')
    expect(sql).toMatch(/drop function if exists public\.create_community_submission\(text, text, text, text, uuid\[\], uuid\)/i)
    expect(sql).toMatch(/drop function if exists public\.create_birthday_reply\(uuid, text, text, text, uuid\[\]\)/i)
  })

  it('revokes the canonical RPC signatures from public, anon, authenticated', async () => {
    const { readFile } = await import('node:fs/promises')
    const sql = await readFile(migrationPath, 'utf8')
    expect(sql).toMatch(/revoke execute on function public\.create_community_submission\(text, text, text, text, text, text, text, text, text, bigint, text\) from public, anon, authenticated/i)
    expect(sql).toMatch(/revoke execute on function public\.create_birthday_reply\(bigint, text, text, text\) from public, anon, authenticated/i)
  })
})

describe('Jamendo constraint safety migration (20261213000001)', () => {
  const migrationPath = 'supabase/migrations/20261213000001_jamendo_constraint_not_valid_then_validate.sql'

  it('nulls historical jamendo: references before adding constraints', async () => {
    const { readFile } = await import('node:fs/promises')
    const sql = await readFile(migrationPath, 'utf8')
    expect(sql).toMatch(/update public\.messages\s+set music_track_id = null\s+where music_track_id ~ '\^jamendo:'/i)
    expect(sql).toMatch(/update public\.post_replies\s+set music_track_id = null/i)
    expect(sql).toMatch(/update public\.bulletin_posts\s+set music_track_id = null/i)
  })

  it('adds constraints as NOT VALID then validates, and drops the real *_format_check names', async () => {
    const { readFile } = await import('node:fs/promises')
    const sql = await readFile(migrationPath, 'utf8')
    expect(sql).toMatch(/add constraint messages_music_track_id_format_check\s+not valid/i)
    expect(sql).toMatch(/validate constraint messages_music_track_id_format_check/i)
    expect(sql).toMatch(/drop constraint if exists messages_music_track_id_format_check/i)
    expect(sql).toMatch(/drop constraint if exists post_replies_music_track_id_format_check/i)
    expect(sql).toMatch(/drop constraint if exists bulletin_posts_music_track_id_format_check/i)
  })
})

describe('Study room RPC response hardening (20261213000002)', () => {
  const migrationPath = 'supabase/migrations/20261213000002_strip_hashes_from_study_room_rpc_responses.sql'

  it('strips hash columns from create_study_room / join_study_room responses', async () => {
    const { readFile } = await import('node:fs/promises')
    const sql = await readFile(migrationPath, 'utf8')
    expect(sql).toMatch(/to_jsonb\(v_room\)\s+- 'passcode_hash'\s+- 'host_token_hash'\s+- 'passcode'/i)
    expect(sql).toMatch(/to_jsonb\(v_member\) - 'member_token_hash'/i)
  })
})
