import { getSupabase } from '../../lib/supabase'
import { guestPhotoType } from './photoSelection'

interface GuestPhotoStatus {
  enabled: boolean
  closed: boolean
  closesAt: string
}

type Reservation = { state: 'received' } | { state: 'reserved'; path: string; token: string }

export async function requestGuestPhotos<T>(body: object, signal?: AbortSignal): Promise<T> {
  const client = await getSupabase()
  const { data, error } = await client.functions.invoke<T>('guest-photos', { body, signal, timeout: 10_000 })
  if (error) {
    const response: unknown = error.context
    if (response instanceof Response) {
      const payload = await response.json().catch(() => null)
      if (typeof payload?.error === 'string') throw new Error(payload.error)
    }
    throw error
  }
  if (!data) throw new Error('UNAVAILABLE')
  return data
}

export function getGuestPhotoStatus(signal: AbortSignal): Promise<GuestPhotoStatus> {
  return requestGuestPhotos({ action: 'status' }, signal)
}

export async function sendGuestPhoto(file: File, id: string, signal: AbortSignal, onProgress: (value: number) => void) {
  const contentType = guestPhotoType(file)
  if (!contentType) throw new Error('INVALID_PHOTO')
  const reservation = await requestGuestPhotos<Reservation>({ action: 'reserve', id, name: file.name, contentType, size: file.size }, signal)
  if (reservation.state === 'received') return
  await sendToStorage(file, id, reservation, contentType, signal, onProgress)
  await requestGuestPhotos({ action: 'complete', id }, signal)
}

async function sendToStorage(file: File, id: string, reservation: Extract<Reservation, { state: 'reserved' }>,
  contentType: string, signal: AbortSignal, onProgress: (value: number) => void) {
  const { Upload } = await import('tus-js-client')
  signal.throwIfAborted()
  const storage = new URL(import.meta.env.VITE_SUPABASE_URL!)
  if (/^[a-z0-9]+\.supabase\.co$/.test(storage.hostname)) {
    storage.hostname = storage.hostname.replace('.supabase.co', '.storage.supabase.co')
  }
  let upload: InstanceType<typeof Upload> | undefined
  let abort: (() => void) | undefined
  let timer: number | undefined
  let stopped = false
  try {
    await new Promise<void>((resolve, reject) => {
      upload = new Upload(file, {
        endpoint: new URL('/storage/v1/upload/resumable/sign', storage).href,
        headers: { 'x-signature': reservation.token },
        metadata: { bucketName: 'guest-photos', objectName: reservation.path, contentType, cacheControl: '60' },
        fingerprint: async () => `guest-photo:${storage.origin}:${id}`,
        chunkSize: 6 * 1024 * 1024,
        retryDelays: [0, 1000, 3000, 5000],
        removeFingerprintOnSuccess: true,
        onProgress: (sent, total) => onProgress(Math.min(99, Math.floor(sent / total * 100))),
        onSuccess: () => resolve(),
        onError: reject,
      })
      abort = () => {
        stopped = true
        void upload?.abort().catch(() => undefined)
        reject(signal.reason)
      }
      timer = window.setTimeout(() => {
        stopped = true
        void upload?.abort().catch(() => undefined)
        reject(new Error('UPLOAD_TIMEOUT'))
      }, 120_000)
      signal.addEventListener('abort', abort, { once: true })
      const pending = upload
      void pending.findPreviousUploads().catch(() => []).then((previous) => {
        if (stopped || signal.aborted) return
        if (previous[0]) pending.resumeFromPreviousUpload(previous[0])
        pending.start()
      }).catch(reject)
    })
  } finally {
    window.clearTimeout(timer)
    if (abort) signal.removeEventListener('abort', abort)
  }
}

export function photoUploadMessage(error: unknown): string {
  switch (error instanceof Error ? error.message : '') {
    case 'CLOSED': return '사진 접수가 마감되었어요.'
    case 'INVALID_PHOTO': return '올바른 사진 파일인지 확인해 주세요.'
    case 'RATE_LIMITED': return '요청이 많아요. 잠시 후 다시 시도해 주세요.'
    case 'CAPACITY_FULL': return '사진을 받는 공간이 가득 찼어요. 잠시 후 다시 시도해 주세요.'
    case 'NOT_OPEN': return '아직 사진을 받을 수 없어요.'
    default: return '전송을 완료하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'
  }
}
