import { Zip, ZipPassThrough } from 'fflate'
import type { AdminRequest } from '../../lib/admin'

export async function createGuestPhotoZip(request: AdminRequest, ids: readonly string[], signal: AbortSignal,
  onProgress: (completed: number) => void): Promise<Blob> {
  const files: Blob[] = []
  let chunks: BlobPart[] = []
  const archive = new Zip((error, chunk) => {
    if (error) throw error
    chunks.push(chunk as Uint8Array<ArrayBuffer>)
  })

  try {
    for (const [index, id] of ids.entries()) {
      signal.throwIfAborted()
      const { url, name } = await request<{ url: string; name: string }>({ action: 'admin-download', id }, signal)
      const response = await fetch(url, { signal, referrerPolicy: 'no-referrer' })
      if (!response.ok || !response.body) throw new Error('PHOTO_DOWNLOAD_FAILED')
      const safeName = name.replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, '_').trim().replace(/\.+$/, '') || 'photo'
      const entry = new ZipPassThrough(`${String(index + 1).padStart(4, '0')}-${safeName}`)
      archive.add(entry)
      const reader = response.body.getReader()
      try {
        for (;;) {
          const part = await reader.read()
          if (part.done) break
          entry.push(part.value)
        }
      } finally {
        reader.releaseLock()
      }
      entry.push(new Uint8Array(), true)
      files.push(new Blob(chunks))
      chunks = []
      onProgress(index + 1)
    }
    archive.end()
    return new Blob([...files, ...chunks], { type: 'application/zip' })
  } catch (error) {
    archive.terminate()
    throw error
  }
}
