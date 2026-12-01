import { ImagePlus } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { features } from '../../data/wedding'
import { useDisclosure } from '../../hooks/useDisclosure'
import { isSupabaseConfigured } from '../../lib/supabase'
import { Button } from '../common/Button'
import { Section } from '../common/Section'
import { getGuestPhotoStatus } from './guestPhotoUpload'
import styles from './GuestPhotos.module.css'

const uploadEnabled = import.meta.env.VITE_GUEST_PHOTOS_ENABLED === 'true' && isSupabaseConfigured
export const guestPhotosVisible = import.meta.env.DEV || uploadEnabled
const GuestPhotoSheet = guestPhotosVisible ? lazy(() => import('./GuestPhotoSheet')) : null
const previewDeadline = new Date(features.guestPhotoClosesAt).getTime()
const deadlineFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'long', day: 'numeric',
})
const previewClosed = import.meta.env.DEV && new URLSearchParams(window.location.search).get('photo-preview') === 'closed'
const live = uploadEnabled && !previewClosed
const isPreviewClosed = () => previewClosed || Date.now() >= previewDeadline
type Availability = 'checking' | 'open' | 'closed' | 'unavailable'

export function GuestPhotos({ weddingDay = false }: { weddingDay?: boolean }) {
  const sheet = useDisclosure()
  const [availability, setAvailability] = useState<Availability>(() =>
    live ? 'checking' : isPreviewClosed() ? 'closed' : 'open')
  const [deadline, setDeadline] = useState(previewDeadline)
  const action = weddingDay ? '오늘 찍은 사진 보내기' : '우리에게 사진 보내기'

  useEffect(() => {
    const controller = new AbortController()
    async function check() {
      if (!live) {
        setAvailability(isPreviewClosed() ? 'closed' : 'open')
        return
      }
      try {
        const status = await getGuestPhotoStatus(controller.signal)
        if (controller.signal.aborted) return
        setDeadline(Date.parse(status.closesAt))
        setAvailability(status.closed ? 'closed' : status.enabled ? 'open' : 'unavailable')
      } catch {
        if (!controller.signal.aborted) setAvailability('unavailable')
      }
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void check() }
    const timer = window.setInterval(onVisible, 60_000)
    void check()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const status = {
    closed: '사진 접수가 마감되었어요.',
    checking: '사진 접수 상태를 확인 중이에요.',
    unavailable: '지금은 사진을 받을 수 없어요. 잠시 후 다시 확인해 주세요.',
    open: null,
  }[availability]
  const deadlineNote = Number.isFinite(deadline) && (
    <p className={styles.deadline}>{deadlineFormat.format(deadline - 1)}까지 · 두 사람만 볼 수 있어요</p>
  )
  const pickPhotos = (
    <Button variant="outline" aria-haspopup="dialog" onClick={() => {
      if (!live && isPreviewClosed()) setAvailability('closed')
      else sheet.show()
    }}>
      사진 고르기
    </Button>
  )

  return (
    <>
      {weddingDay ? (
        <section id="guest-photos" className={styles.daySection} aria-labelledby="guest-photos-title">
          <div className={styles.card}>
            <div className={styles.cardIcon}><ImagePlus size={20} aria-hidden="true" /></div>
            <div className={styles.cardContent}>
              <h2 id="guest-photos-title">{action}</h2>
              {status ? <p>{status}</p> : (
                <>
                  <p>함께한 순간을 사진으로 남겨 주세요.</p>
                  {deadlineNote}
                  {pickPhotos}
                </>
              )}
            </div>
          </div>
        </section>
      ) : (
        <Section id="guest-photos" eyebrow="Guest Photos" title={action} tone="surface"
          description={'오늘은 하객 여러분이 사진작가예요!\n함께 웃고 축하한 순간을 사진으로 남겨 주세요.'}>
          <div className={styles.sectionActions}>
            {status ? <p>{status}</p> : pickPhotos}
          </div>
        </Section>
      )}
      {GuestPhotoSheet && sheet.mounted && (
        <Suspense fallback={null}>
          <GuestPhotoSheet open={sheet.open} onClose={sheet.hide} title={action} live={live} />
        </Suspense>
      )}
    </>
  )
}
