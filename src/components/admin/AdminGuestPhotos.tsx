import { Download, Image, RefreshCw, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { deleteAdminSelection, type AdminRequest } from '../../lib/admin'
import { toUserMessage } from '../../lib/supabase'
import { toast } from '../../lib/toast'
import { Button } from '../common/Button'
import styles from './AdminRsvp.module.css'

interface PhotoPage {
  photos: Array<{ id: string; name: string; receivedAt: string; url: string | null }>
  hasNext: boolean
  total: number
}

const emptyPage: PhotoPage = { photos: [], hasNext: false, total: 0 }

export function AdminGuestPhotos({ request, formatDate }: { request: AdminRequest; formatDate: (iso: string) => string }) {
  const [page, setPage] = useState(0)
  const [result, setResult] = useState(emptyPage)
  const [loading, setLoading] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [downloaded, setDownloaded] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const archiveRequest = useRef<AbortController | null>(null)
  const downloading = downloaded !== null
  const busy = loading || selecting || downloading || deleting
  const allSelected = result.total > 0 && selected.size === result.total

  useEffect(() => () => archiveRequest.current?.abort(), [])

  async function load(nextPage: number) {
    setLoading(true)
    setError(null)
    try {
      setResult(await request<PhotoPage>({ action: 'admin-list', page: nextPage }))
      setPage(nextPage)
    } catch (e) {
      setError(toUserMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load(0) }, [])

  async function selectAll(checked: boolean) {
    if (!checked) {
      setSelected(new Set())
      return
    }
    setSelecting(true)
    setError(null)
    try {
      const ids = new Set<string>()
      let after: string | null = null
      do {
        const batch: { ids: string[]; next: string | null } = await request({ action: 'admin-ids', after })
        for (const id of batch.ids) ids.add(id)
        after = batch.next
      } while (after)
      setSelected(ids)
      setResult((current) => ({ ...current, total: ids.size }))
    } catch (e) {
      setError(toUserMessage(e))
    } finally {
      setSelecting(false)
    }
  }

  async function downloadSelected() {
    const controller = new AbortController()
    archiveRequest.current = controller
    setDownloaded(0)
    setError(null)
    try {
      const { createGuestPhotoZip } = await import('./guestPhotoZip')
      const zip = await createGuestPhotoZip(request, [...selected], controller.signal, setDownloaded)
      controller.signal.throwIfAborted()
      const url = URL.createObjectURL(zip)
      const link = document.createElement('a')
      link.href = url
      const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })
      link.download = `guest-photos-${date}.zip`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (e) {
      if (!controller.signal.aborted) setError(`ZIP 다운로드를 완료하지 못했습니다. ${toUserMessage(e)}`)
    } finally {
      setDownloaded(null)
      archiveRequest.current = null
    }
  }

  async function deleteSelected() {
    if (!selected.size || !window.confirm(`하객 사진 ${selected.size}장의 원본과 접수 기록을 삭제할까요? 삭제한 사진은 복구할 수 없습니다.`)) return
    setDeleting(true)
    setError(null)
    try {
      await deleteAdminSelection(request, 'admin-delete-photos', [...selected], (deleted) => {
        const ids = new Set(deleted)
        setResult((current) => ({ ...current, photos: current.photos.filter(({ id }) => !ids.has(id)),
          total: Math.max(0, current.total - ids.size) }))
        setSelected((current) => new Set([...current].filter((id) => !ids.has(id))))
      })
      await load(0)
      toast('선택한 사진을 삭제했어요.')
    } catch (e) {
      setError(toUserMessage(e))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section aria-label="하객 사진 목록" aria-busy={loading} className={styles.photoSection}>
      <div className={styles.header}>
        <h1>하객 사진</h1>
        <Button size="sm" variant="soft" loading={loading} disabled={selecting || downloading || deleting}
          icon={<RefreshCw size={14} aria-hidden="true" />} onClick={() => void load(0)}>새로고침</Button>
      </div>
      {(result.total > 0 || selected.size > 0) && <div className={styles.photoToolbar}>
        <label className={styles.photoSelectAll}>
          <input type="checkbox" className={styles.checkbox} checked={allSelected} disabled={busy || result.total === 0}
            ref={(element) => { if (element) element.indeterminate = !allSelected && selected.size > 0 }}
            onChange={(event) => void selectAll(event.target.checked)} />
          전체 선택
        </label>
        <span role="status">{selecting ? '사진 목록 불러오는 중' : downloading ? `${downloaded}/${selected.size}장 준비 중` : `${selected.size}장 선택`}</span>
        <div className={styles.photoActions}>
          {downloading
            ? <Button size="sm" onClick={() => archiveRequest.current?.abort()}>취소</Button>
            : <Button size="sm" variant="primary" disabled={busy || selected.size === 0}
              icon={<Download size={14} aria-hidden="true" />} onClick={() => void downloadSelected()}>ZIP 다운로드</Button>}
          <Button size="sm" className={styles.dangerButton} disabled={busy || !selected.size} loading={deleting}
            icon={<Trash2 size={14} aria-hidden="true" />} onClick={() => void deleteSelected()}>선택 삭제</Button>
        </div>
      </div>}
      {result.photos.length === 0 ? <p className={styles.empty}>{loading ? '사진을 불러오는 중입니다.' : '접수된 하객 사진이 없습니다.'}</p> : (
        <div className={styles.photoGrid}>
          {result.photos.map((photo) => (
            <article key={photo.id} className={styles.photoCard} data-selected={selected.has(photo.id)}>
              <div className={styles.photoPreview}>
                {photo.url && <img key={photo.url} src={photo.url} alt={photo.name} loading="lazy" decoding="async"
                  referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.hidden = true }} />}
                <span aria-hidden="true"><Image size={20} /> 미리보기 없음</span>
                <label className={styles.photoCheckbox}>
                  <input type="checkbox" className={styles.checkbox} aria-label={`${photo.name} 선택`}
                    checked={selected.has(photo.id)} disabled={busy} onChange={(event) => {
                      const checked = event.target.checked
                      setSelected((current) => {
                        const next = new Set(current)
                        if (checked) next.add(photo.id)
                        else next.delete(photo.id)
                        return next
                      })
                    }} />
                </label>
              </div>
              <div className={styles.photoDetails}>
                <strong title={photo.name}>{photo.name}</strong>
                <time dateTime={photo.receivedAt}>{formatDate(photo.receivedAt)}</time>
              </div>
            </article>
          ))}
        </div>
      )}
      {(page > 0 || result.hasNext) && <nav className={styles.photoPaging} aria-label="사진 페이지">
        <Button size="sm" disabled={busy || page === 0}
          onClick={() => void load(page - 1)}>이전</Button>
        <span>{page + 1} 페이지</span>
        <Button size="sm" disabled={busy || !result.hasNext}
          onClick={() => void load(page + 1)}>다음</Button>
      </nav>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </section>
  )
}
