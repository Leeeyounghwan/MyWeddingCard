import { CalendarDays, MapPin, Phone } from 'lucide-react'
import { lazy, Suspense, useEffect, useState } from 'react'
import styles from './App.module.css'
import BelowFold from './BelowFold'
import { Account } from './components/account/Account'
import { Button } from './components/common/Button'
import { ToastHost } from './components/common/ToastHost'
import { FloatingNav } from './components/floating/FloatingNav'
import { GuestPhotos, guestPhotosVisible } from './components/guest-photos/GuestPhotos'
import { Hero } from './components/hero/Hero'
import { Invitation } from './components/invitation/Invitation'
import { Location } from './components/location/Location'
import { MusicButton } from './components/music/MusicButton'
import { bride, ceremony, features, groom, venue } from './data/wedding'
import { useDisclosure } from './hooks/useDisclosure'
import { fullDateKo, isWeddingDay } from './lib/date'

const params = new URLSearchParams(window.location.search)
const managePath = `${import.meta.env.BASE_URL}manage/`
const redirectToManage = window.location.pathname === managePath.slice(0, -1) || params.has('admin') || params.get('manage') === 'photos'
const previewWeddingDay = import.meta.env.DEV && params.get('preview') === 'wedding-day'
const ContactSheet = lazy(() => import('./components/contact/ContactSheet'))

export default function App() {
  useEffect(() => {
    if (!redirectToManage) return
    window.history.replaceState(null, '', managePath)
    window.location.reload()
  }, [])
  if (redirectToManage) return null

  return <InvitationPage />
}

function InvitationPage() {
  const [weddingDay, setWeddingDay] = useState(() => previewWeddingDay || isWeddingDay())

  useEffect(() => {
    if (previewWeddingDay) return
    const update = () => setWeddingDay(isWeddingDay())
    const timer = window.setInterval(update, 60_000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  return (
    <>
      <main className={weddingDay ? styles.weddingDay : undefined}>
        {weddingDay ? (
          <>
            <WeddingDayIntro />
            <Location weddingDay />
            {guestPhotosVisible && <GuestPhotos weddingDay />}
            {features.account && <Account />}
          </>
        ) : (
          <>
            <Hero />
            <Invitation />
            <BelowFold />
          </>
        )}
      </main>
      {!weddingDay && <MusicButton visible />}
      <LargeTextToggle />
      <FloatingNav />
      <ToastHost />
    </>
  )
}

function WeddingDayIntro() {
  const contact = useDisclosure()

  return (
    <header className={styles.dayHeader}>
      <div className={styles.dayHeading}>
        <p className={styles.dayLabel}>예식 당일 안내</p>
        {features.contact && (
          <Button size="sm" variant="outline" className={styles.dayContact}
            icon={<Phone size={14} aria-hidden="true" />} onClick={contact.show} aria-haspopup="dialog">
            연락하기
          </Button>
        )}
        <h1>{groom.firstName} <span>&amp;</span> {bride.firstName}<span className="sr-only"> 결혼식</span></h1>
      </div>
      <div className={styles.dayDetails}>
        <p>
          <MapPin size={16} aria-hidden="true" />
          <span><strong>{venue.name}</strong>{venue.hall && <span className={styles.dayHall}>{venue.hall}</span>}</span>
        </p>
        <p><CalendarDays size={16} aria-hidden="true" /><time dateTime={ceremony.dateTime}>{fullDateKo}</time></p>
      </div>
      {contact.mounted && (
        <Suspense fallback={null}>
          <ContactSheet open={contact.open} onClose={contact.hide} />
        </Suspense>
      )}
    </header>
  )
}

function LargeTextToggle() {
  const [large, setLarge] = useState(() => localStorage.getItem('large-text') === '1')

  useEffect(() => {
    document.documentElement.toggleAttribute('data-large-text', large)
    localStorage.setItem('large-text', large ? '1' : '0')
  }, [large])

  return (
    <button
      type="button"
      className="large-text-toggle"
      aria-pressed={large}
      aria-label={large ? '기본 글씨로 보기' : '큰 글씨로 보기'}
      onClick={() => setLarge((v) => !v)}
    >
      <span className="large-text-toggle__mark" aria-hidden="true">
        Aa
      </span>
      <span className="large-text-toggle__label">{large ? '기본' : '크게'}</span>
    </button>
  )
}
