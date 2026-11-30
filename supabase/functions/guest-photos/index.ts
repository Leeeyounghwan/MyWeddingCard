import { createClient } from 'npm:@supabase/supabase-js@2.117.2'
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { matchesPhotoHeader } from './media.ts'

const bucket = 'guest-photos'
const adminPhotoKey = Deno.env.get('GUEST_PHOTOS_ADMIN_KEY')?.trim() ?? ''
const adminPhotoKeyDigest = adminPhotoKey.length >= 24 && adminPhotoKey.length <= 128
  ? createHash('sha256').update(adminPhotoKey).digest()
  : null
const adminPageSize = 12
const adminSessionMs = 4 * 60 * 60 * 1000
const rsvpFields = 'id, side, name, attending, party_size, meal, phone, memo, created_at'
const projectUrl = Deno.env.get('SUPABASE_URL') ?? ''
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || defaultKey('SUPABASE_SECRET_KEYS')
const publicKeys = [Deno.env.get('SUPABASE_ANON_KEY'), defaultKey('SUPABASE_PUBLISHABLE_KEYS')].filter(Boolean)
const client = createClient(projectUrl, secret, { auth: { persistSession: false, autoRefreshToken: false } })
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info',
  'Cache-Control': 'no-store',
}
const errorStatus: Record<string, number> = {
  INVALID_PHOTO: 422, NOT_OPEN: 503, CLOSED: 410, RATE_LIMITED: 429,
  CAPACITY_FULL: 507, INCOMPLETE: 409, NOT_FOUND: 404,
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function defaultKey(name: string): string {
  const config = Deno.env.get(name)
  return config ? JSON.parse(config).default ?? '' : ''
}

function respond(payload: object, status = 200): Response {
  return Response.json(payload, { status, headers: cors })
}

function problem(code: string, status = errorStatus[code] ?? 500): Response {
  return respond({ error: code }, status)
}

async function sourceHash(request: Request): Promise<string> {
  const address = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',').at(-1) || 'unknown'
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${secret}:${address.trim().slice(0, 100)}`))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function readHeader(path: string): Promise<Uint8Array> {
  const signed = await client.storage.from(bucket).createSignedUrl(path, 60)
  if (signed.error) throw signed.error
  // Use the internal Storage gateway when the local project URL is reachable only inside Docker.
  const signedUrl = new URL(signed.data.signedUrl)
  const url = new URL(signedUrl.pathname + signedUrl.search, projectUrl)
  const response = await fetch(url, { headers: { Range: 'bytes=0-255' }, signal: AbortSignal.timeout(8000) })
  if (!response.ok || !response.body) throw new Error('Photo could not be read')
  return await readPrefix(response.body, 256)
}

async function readPrefix(stream: ReadableStream<Uint8Array>, limit: number): Promise<Uint8Array> {
  const reader = stream.getReader()
  const result = new Uint8Array(limit)
  let length = 0
  try {
    while (length < result.length) {
      const { done, value } = await reader.read()
      if (done) break
      const part = value.subarray(0, result.length - length)
      result.set(part, length)
      length += part.length
    }
  } finally {
    await reader.cancel().catch(() => undefined)
  }
  return result.subarray(0, length)
}

async function discard(path: string) {
  const { error } = await client.storage.from(bucket).remove([path])
  if (error) console.error('Rejected guest photo could not be removed')
}

async function complete(id: string): Promise<Response> {
  const { data: upload, error } = await client.from('guest_photo_uploads')
    .select('object_name, content_type, received_at').eq('id', id).maybeSingle()
  if (error) throw error
  if (!upload) return problem('NOT_FOUND')
  if (upload.received_at) return respond({ state: 'received' })
  const file = await client.storage.from(bucket).exists(upload.object_name)
  if (!file.data) return problem('INCOMPLETE')
  const header = await readHeader(upload.object_name)
  if (!matchesPhotoHeader(header, upload.content_type)) {
    await discard(upload.object_name)
    return problem('INVALID_PHOTO')
  }

  const result = await client.rpc('confirm_guest_photo', { p_id: id })
  if (result.error) throw result.error
  if (result.data === 'RECEIVED') return respond({ state: 'received' })
  if (result.data === 'CLOSED' || result.data === 'INVALID_PHOTO') await discard(upload.object_name)
  return problem(result.data)
}

function signAdminSession(expiresAt: string, scope: 'session' | 'setup'): string {
  return createHmac('sha256', secret).update('wedding-manage:' + scope).update(adminPhotoKeyDigest ?? '').update(expiresAt).digest('hex')
}

function adminSession(scope: 'session' | 'setup') {
  const expiresAt = Date.now() + (scope === 'session' ? adminSessionMs : 15 * 60 * 1000)
  return respond({ token: `${expiresAt}.${signAdminSession(String(expiresAt), scope)}`, expiresAt, setup: scope === 'setup' })
}

async function loginAdmin(password: unknown, request: Request): Promise<Response> {
  if (typeof password !== 'string') return problem('ADMIN_DENIED', 403)
  const key = password.trim()
  if (key.length < 8 || key.length > 128) return problem('ADMIN_DENIED', 403)
  const limit = await client.rpc('check_manage_login', { p_source_hash: await sourceHash(request) })
  if (limit.error?.message === 'RATE_LIMITED') return problem('RATE_LIMITED')
  if (limit.error) throw limit.error
  const supplied = createHash('sha256').update(key).digest()
  const verified = await client.rpc('check_manage_password', { p_digest: supplied.toString('hex') })
  if (verified.error) throw verified.error
  if (verified.data === 'verified') return adminSession('session')
  if (verified.data === 'setup' && adminPhotoKeyDigest && timingSafeEqual(supplied, adminPhotoKeyDigest)) return adminSession('setup')
  if (verified.data === 'setup' && !adminPhotoKeyDigest) return problem('ADMIN_NOT_CONFIGURED', 503)
  return problem('ADMIN_DENIED', 403)
}

function validAdminSession(token: unknown, scope: 'session' | 'setup'): boolean {
  if (typeof token !== 'string' || !/^\d{13}\.[0-9a-f]{64}$/.test(token)) return false
  const [expiresAt, signature] = token.split('.')
  if (Number(expiresAt) <= Date.now()) return false
  const encode = new TextEncoder()
  return timingSafeEqual(encode.encode(signature), encode.encode(signAdminSession(expiresAt, scope)))
}

async function setAdminPassword(token: unknown, password: unknown): Promise<Response> {
  if (!validAdminSession(token, 'setup')) return problem('ADMIN_SESSION_EXPIRED', 401)
  const key = typeof password === 'string' ? password.trim() : ''
  if (key.length < 8 || key.length > 50) return problem('INVALID_INPUT', 400)
  const digest = createHash('sha256').update(key).digest()
  if (adminPhotoKeyDigest && timingSafeEqual(digest, adminPhotoKeyDigest)) return problem('ADMIN_PASSWORD_REUSED', 400)
  const result = await client.rpc('set_initial_manage_password', { p_digest: digest.toString('hex') })
  if (result.error) throw result.error
  return result.data ? adminSession('session') : problem('ADMIN_SESSION_EXPIRED', 401)
}

async function manageInvitation(action: string): Promise<Response> {
  if (action === 'admin-rsvp') {
    const { data, error } = await client.from('rsvp').select(rsvpFields).order('created_at', { ascending: false })
    if (error) throw error
    return respond({ rows: data })
  }
  const { data, error } = await client.from('guestbook').select('id, name, message, created_at')
    .eq('is_visible', true).order('created_at', { ascending: false })
  if (error) throw error
  return respond({ rows: data })
}

async function deleteAdminRows(action: string, ids: unknown): Promise<Response> {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 50 ||
    !ids.every((id) => typeof id === 'string' && uuid.test(id))) return problem('INVALID_INPUT', 400)

  if (action === 'admin-delete-rsvps') {
    const { error } = await client.from('rsvp').delete().in('id', ids)
    if (error) throw error
    return respond({ deleted: true })
  }
  if (action === 'admin-delete-entries') {
    const { error } = await client.from('guestbook').update({ is_visible: false }).in('id', ids)
    if (error) throw error
    return respond({ deleted: true })
  }
  const { data, error } = await client.from('guest_photo_uploads').select('object_name')
    .in('id', ids).not('received_at', 'is', null)
  if (error) throw error
  if (data.length) {
    const removed = await client.storage.from(bucket).remove(data.map(({ object_name }) => object_name))
    if (removed.error) throw removed.error
    const receipts = await client.from('guest_photo_uploads').delete().in('id', ids).not('received_at', 'is', null)
    if (receipts.error) throw receipts.error
  }
  return respond({ deleted: true })
}

async function managePhotos(input: { action?: unknown; page?: unknown; id?: unknown; after?: unknown }): Promise<Response> {
  if (input.action === 'admin-ids') {
    const after = input.after
    if (after !== null && (typeof after !== 'string' || !uuid.test(after))) return problem('INVALID_INPUT', 400)
    const query = client.from('guest_photo_uploads').select('id').not('received_at', 'is', null)
      .order('id', { ascending: true }).limit(501)
    const { data, error } = await (typeof after === 'string' ? query.gt('id', after) : query)
    if (error) throw error
    const ids = data.slice(0, 500).map(({ id }) => id)
    return respond({ ids, next: data.length > 500 ? ids.at(-1) : null })
  }

  const storage = client.storage.from(bucket)
  const received = client.from('guest_photo_uploads')
    .select('id, object_name, original_name, received_at', { count: input.action === 'admin-list' ? 'exact' : undefined })
    .not('received_at', 'is', null)
  if (input.action === 'admin-download') {
    if (typeof input.id !== 'string' || !uuid.test(input.id)) return problem('INVALID_INPUT', 400)
    const { data, error } = await received.eq('id', input.id).maybeSingle()
    if (error) throw error
    if (!data) return problem('NOT_FOUND')
    const file = await storage.createSignedUrl(data.object_name, 60, { download: data.original_name })
    if (file.error) throw file.error
    return respond({ url: file.data.signedUrl, name: data.original_name })
  }

  const page = input.page
  if (typeof page !== 'number' || !Number.isSafeInteger(page) || page < 0 || page > 100_000) return problem('INVALID_INPUT', 400)
  const offset = page * adminPageSize
  const { data, error, count } = await received.order('received_at', { ascending: false }).order('id', { ascending: false })
    .range(offset, offset + adminPageSize)
  if (error) throw error
  const rows = data.slice(0, adminPageSize)
  const files = new Map<string, string>()
  if (rows.length) {
    const signed = await storage.createSignedUrls(rows.map((row) => row.object_name), 300)
    if (signed.error) throw signed.error
    for (const file of signed.data) {
      if (file.path && file.signedUrl && !file.error) files.set(file.path, file.signedUrl)
    }
  }
  return respond({ photos: rows.map((row) => ({
    id: row.id, name: row.original_name, receivedAt: row.received_at, url: files.get(row.object_name) ?? null,
  })), hasNext: data.length > adminPageSize, total: count ?? 0 })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  if (request.method !== 'POST') return problem('METHOD_NOT_ALLOWED', 405)
  if (!publicKeys.includes(request.headers.get('apikey') ?? '')) return problem('UNAUTHORIZED', 401)
  if (Number(request.headers.get('content-length') ?? 0) > 4096) return problem('INVALID_INPUT', 400)

  if (!request.body) return problem('INVALID_INPUT', 400)
  const raw = await readPrefix(request.body, 4097).catch(() => null)
  if (!raw || raw.length > 4096) return problem('INVALID_INPUT', 400)
  let input: { action?: unknown; id?: unknown; name?: unknown; contentType?: unknown; size?: unknown; password?: unknown;
    session?: unknown; page?: unknown; after?: unknown; ids?: unknown }
  try { input = JSON.parse(new TextDecoder().decode(raw)) } catch { return problem('INVALID_INPUT', 400) }
  if (!input || typeof input !== 'object') return problem('INVALID_INPUT', 400)

  try {
    if (input.action === 'admin-login') return await loginAdmin(input.password, request)
    if (input.action === 'admin-setup') return await setAdminPassword(input.session, input.password)
    if (typeof input.action === 'string' && input.action.startsWith('admin-')) {
      if (!validAdminSession(input.session, 'session')) return problem('ADMIN_SESSION_EXPIRED', 401)
      if (input.action === 'admin-list' || input.action === 'admin-download' || input.action === 'admin-ids') return await managePhotos(input)
      if (input.action === 'admin-delete-rsvps' || input.action === 'admin-delete-entries' || input.action === 'admin-delete-photos') {
        return await deleteAdminRows(input.action, input.ids)
      }
      if (input.action === 'admin-rsvp' || input.action === 'admin-guestbook') {
        return await manageInvitation(input.action)
      }
      return problem('INVALID_INPUT', 400)
    }
    if (input.action === 'status') {
      const { data, error } = await client.from('guest_photo_settings').select('enabled, closes_at').eq('id', true).single()
      if (error) throw error
      return respond({ enabled: data.enabled, closed: Date.now() >= Date.parse(data.closes_at), closesAt: data.closes_at })
    }
    if (typeof input.id !== 'string' || !uuid.test(input.id)) return problem('INVALID_INPUT', 400)
    if (input.action === 'complete') return await complete(input.id)
    if (input.action !== 'reserve' || typeof input.name !== 'string' || typeof input.contentType !== 'string' ||
      typeof input.size !== 'number' || !Number.isSafeInteger(input.size)) return problem('INVALID_INPUT', 400)

    const reservation = await client.rpc('reserve_guest_photo', {
      p_id: input.id, p_name: input.name, p_content_type: input.contentType, p_size: input.size,
      p_source_hash: await sourceHash(request),
    })
    if (reservation.error) throw reservation.error
    if (reservation.data.error) return problem(reservation.data.error)
    if (reservation.data.state === 'received') return respond({ state: 'received' })
    if (reservation.data.state === 'uploaded') return await complete(input.id)

    const signed = await client.storage.from(bucket).createSignedUploadUrl(reservation.data.path, { upsert: false })
    if (signed.error) throw signed.error
    return respond({ state: 'reserved', path: signed.data.path, token: signed.data.token }, 201)
  } catch (error) {
    console.error('Guest photo request failed', error instanceof Error ? error.name : 'upstream error')
    return problem('UNAVAILABLE')
  }
})
