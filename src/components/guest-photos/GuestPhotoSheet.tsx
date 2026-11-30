import { Camera, Image, ImagePlus, X } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { isMobile } from '../../lib/platform'
import { Button } from '../common/Button'
import { Sheet } from '../common/Sheet'
import { photoUploadMessage, sendGuestPhoto } from './guestPhotoUpload'
import { addGuestPhotos, MAX_PHOTO_MB, MAX_PHOTOS, photoAccept, photoKey } from './photoSelection'
import styles from './GuestPhotos.module.css'

type PhotoTransfer = { id: string; progress: number; received?: boolean; error?: string }

export default function GuestPhotoSheet({ open, onClose, title, live }: {
  open: boolean
  onClose: () => void
  title: string
  live: boolean
}) {
  const picker = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [previewed, setPreviewed] = useState(false)
  const [sending, setSending] = useState(false)
  const [transfers, setTransfers] = useState<Record<string, PhotoTransfer>>({})
  const activeUpload = useRef<AbortController | null>(null)
  const received = files.filter((file) => transfers[photoKey(file)]?.received).length
  const failed = files.filter((file) => transfers[photoKey(file)]?.error).length

  useEffect(() => () => activeUpload.current?.abort(), [])

  function selectPhotos(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    if (!input.files?.length) return
    const selection = addGuestPhotos(files, input.files)
    setFiles(selection.files)
    setErrors(selection.errors)
    setPreviewed(false)
    input.value = ''
  }

  function removePhoto(file: File) {
    setFiles((selected) => selected.filter((item) => item !== file))
    setErrors([])
    setPreviewed(false)
  }

  function close() {
    activeUpload.current?.abort()
    activeUpload.current = null
    setSending(false)
    setTransfers({})
    setFiles([])
    setErrors([])
    setPreviewed(false)
    onClose()
  }

  async function send() {
    if (!live) {
      setPreviewed(true)
      return
    }
    if (activeUpload.current) return
    const controller = new AbortController()
    activeUpload.current = controller
    setSending(true)
    setErrors([])

    try {
      for (const file of files) {
        if (controller.signal.aborted) return
        const key = photoKey(file)
        if (transfers[key]?.received) continue
        const id = transfers[key]?.id ?? crypto.randomUUID()
        const update = (transfer: Omit<PhotoTransfer, 'id'>) => {
          if (!controller.signal.aborted) setTransfers((previous) => ({ ...previous, [key]: { id, ...transfer } }))
        }
        update({ progress: 0 })
        try {
          await sendGuestPhoto(file, id, controller.signal, (progress) => update({ progress }))
          update({ progress: 100, received: true })
        } catch (error) {
          update({ progress: 0, error: photoUploadMessage(error) })
        }
      }
    } finally {
      if (activeUpload.current === controller) {
        activeUpload.current = null
        setSending(false)
      }
    }
  }

  return (
    <Sheet open={open} onClose={close} title={title}>
      <div className={styles.sheetContent}>
        {!live && <p className={styles.previewNote}>개발 미리보기예요. 선택한 사진은 서버에 저장되지 않아요.</p>}
        <p className={styles.fileRules}>JPG·PNG·HEIC/HEIF · 최대 {MAX_PHOTOS}장 · 장당 {MAX_PHOTO_MB}MB</p>
        <div className={styles.pickerActions}>
          <input ref={picker} type="file" accept={photoAccept} multiple hidden onChange={selectPhotos} />
          <Button variant="outline" disabled={sending} icon={<ImagePlus size={17} aria-hidden="true" />} onClick={() => picker.current?.click()}>
            사진 선택
          </Button>
          {isMobile && (
            <>
              <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={selectPhotos} />
              <Button variant="outline" disabled={sending} icon={<Camera size={17} aria-hidden="true" />} onClick={() => camera.current?.click()}>
                사진 찍기
              </Button>
            </>
          )}
        </div>
        {errors.length > 0 && (
          <ul className={styles.errors} role="alert">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
        )}
        <p className={styles.selectionCount} aria-live="polite">선택한 사진 {files.length}장 / 최대 {MAX_PHOTOS}장</p>
        {files.length > 0 && (
          <ul className={styles.photoList} aria-label="선택한 사진">
            {files.map((file) => {
              const key = photoKey(file)
              const transfer = transfers[key]
              return (
                <li key={key}>
                  <PhotoThumbnail file={file} />
                  <div className={styles.fileName}>
                    {file.name}
                    {transfer?.received && <p className={styles.transferStatus}>전송 완료</p>}
                    {transfer?.error && <p className={styles.errors}>{transfer.error}</p>}
                    {sending && transfer && !transfer.received && !transfer.error && (
                      <progress className={styles.progress} aria-label={`${file.name} 전송 진행률`} max={100} value={transfer.progress} />
                    )}
                  </div>
                  {!transfer?.received && (
                    <button type="button" className={styles.remove} disabled={sending} aria-label={`${file.name} 제거`} onClick={() => removePhoto(file)}>
                      <X size={17} aria-hidden="true" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        <Button variant="primary" block disabled={files.length === received || previewed} loading={sending} onClick={() => void send()}>
          {sending ? '사진을 보내는 중' : live ? (failed > 0 ? '보내지 못한 사진 다시 보내기' : '사진 보내기') : '전송 미리보기'}
        </Button>
        {previewed && (
          <p className={styles.result} role="status">사진 {files.length}장의 전송 미리보기를 완료했어요. 실제로 전송되지는 않았어요.</p>
        )}
        {live && !sending && (received > 0 || failed > 0) && (
          <p className={styles.result} role="status">전송 완료 {received}장{failed > 0 ? ` · 전송 실패 ${failed}장` : ''}</p>
        )}
      </div>
    </Sheet>
  )
}

function PhotoThumbnail({ file }: { file: File }) {
  const [src, setSrc] = useState('')
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  return (
    <span className={styles.thumbnail}>
      {src && !unavailable ? (
        <img src={src} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setUnavailable(true)} />
      ) : (
        <Image size={18} role="img" aria-label="사진 미리보기 없음" />
      )}
    </span>
  )
}
