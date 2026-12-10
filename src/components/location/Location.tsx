import { ArrowUpRight, ChevronRight, Copy, Phone, SquareParking, X, ZoomIn } from 'lucide-react'
import { Suspense, useCallback, useRef, useState } from 'react'
import { venue } from '../../data/wedding'
import { transportation } from '../../data/transportation'
import { asset } from '../../lib/asset'
import { getCurrentPosition, openKakaoMap, openNaverMap, openTmap } from '../../lib/map'
import { copyText } from '../../lib/share'
import { Reveal } from '../common/Reveal'
import { Section } from '../common/Section'
import { MapView } from './map/MapProvider'
import { ParkingPhoto } from './ParkingPhoto'
import { StaticMap } from './StaticMap'
import { Transportation } from './Transportation'
import { Sheet } from '../common/Sheet'
import styles from './Location.module.css'

function MapAppIcon({ app }: { app: 'naver' | 'kakao' | 'tmap' }) {
  return <span className={styles.appIcon} data-app={app} aria-hidden="true" />
}

type MapApp = 'naver' | 'kakao' | 'tmap'
const mapApps = [
  { id: 'naver', label: '네이버지도', destination: '예식장까지' },
  { id: 'kakao', label: '카카오맵', destination: '예식장까지' },
  { id: 'tmap', label: '티맵', destination: '주차장까지' },
] as const
const parking = transportation.find((item) => item.kind === 'parking')

export function Location({ weddingDay = false }: { weddingDay?: boolean }) {
  const [mapFailed, setMapFailed] = useState(false)
  const [parkingGuideOpen, setParkingGuideOpen] = useState(false)
  const [expandedPhoto, setExpandedPhoto] = useState<{ src: string; alt: string } | null>(null)
  const photoDialog = useRef<HTMLDialogElement>(null)
  const [showMap, setShowMap] = useState(false)
  const onMapError = useCallback(() => setMapFailed(true), [])
  const openRoute = useCallback(async (app: MapApp) => {
    const result = await getCurrentPosition()
    const from = result.ok ? result.position : null

    if (app === 'naver') openNaverMap(from)
    else if (app === 'kakao') openKakaoMap(from)
    else openTmap(from)
  }, [])

  const parkingImage = (path: string, alt: string) => {
    const src = asset(path)
    return (
      <button
        type="button"
        className={styles.parkingImage}
        aria-label={`${alt} 확대`}
        aria-haspopup="dialog"
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true })
          setExpandedPhoto({ src, alt })
          photoDialog.current?.showModal()
        }}
      >
        <img src={src} alt={alt} />
        <ZoomIn className={styles.zoomIcon} size={18} aria-hidden="true" />
      </button>
    )
  }

  const map = (
    <Reveal className={styles.mapFrame} delay={0.1}>
      <div className={styles.map}>
        {MapView && !mapFailed ? (
          <Suspense fallback={<StaticMap />}>
            <MapView lat={venue.lat} lng={venue.lng} title={venue.name} address={venue.address} onError={onMapError} />
          </Suspense>
        ) : (
          <StaticMap />
        )}
      </div>
    </Reveal>
  )
  const parkingButton = transportation.length > 0 && (
    <button type="button" className={styles.parkingGuideButton} onClick={() => setParkingGuideOpen(true)}>
      주차 상세 안내
    </button>
  )
  const transport = transportation.length > 0 && <Transportation items={transportation} />
  const Details = weddingDay ? 'div' : Reveal

  return (
    <Section id="location" eyebrow={weddingDay ? undefined : 'Location'} title="오시는 길"
      className={weddingDay ? styles.daySection : styles.section}>
      <Details className={styles.venue}>
        {!weddingDay && (
          <>
            <h3 className={styles.name}>{venue.name}</h3>
            {venue.hall && <p className={styles.hall}>{venue.hall}</p>}
          </>
        )}
        <p className={styles.address}>
          {venue.address}
          <button
            type="button"
            className={styles.copy}
            onClick={() => copyText(venue.address, '주소가 복사되었습니다')}
            aria-label="주소 복사"
          >
            <Copy size={14} strokeWidth={1.5} aria-hidden="true" />
            {weddingDay && <span>복사</span>}
          </button>
        </p>
        {venue.addressDetail && <p className={styles.detail}>{venue.addressDetail}</p>}
        {venue.tel && (
          <a className={styles.tel} href={`tel:${venue.tel.replace(/[^0-9]/g, '')}`}>
            <Phone size={13} strokeWidth={1.5} aria-hidden="true" /> {venue.tel}
          </a>
        )}
      </Details>

      {!weddingDay && map}

      <Details className={styles.apps} {...(!weddingDay && { delay: 0.15 })}>
        {!weddingDay && (
          <div className={styles.appsHead}>
            <span>지도 앱 길찾기</span>
            <small>현재 위치에서 목적지까지</small>
          </div>
        )}
        <div className={weddingDay ? styles.dayAppList : styles.appGrid}>
          {mapApps.map(({ id, label, destination }) => (
            <button key={id} type="button" className={styles.app} onClick={() => void openRoute(id)}>
              <MapAppIcon app={id} />
              <span className={styles.appText}>
                <strong>{label}</strong>
                <small>{destination}</small>
              </span>
              {weddingDay && <ArrowUpRight size={16} aria-hidden="true" />}
            </button>
          ))}
        </div>
      </Details>

      {weddingDay ? (
        <>
          {parking && (
            <button type="button" className={styles.dayParking} aria-haspopup="dialog" onClick={() => setParkingGuideOpen(true)}>
              <SquareParking size={21} aria-hidden="true" />
              <span>
                <strong>주차 상세 안내</strong>
                {parking.lines.slice(0, 2).map((line) => <small key={line}>{line}</small>)}
              </span>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          )}
          <div className={styles.dayTravel}>
            {transportation.filter((item) => item.kind !== 'parking').map((item) => (
              <details key={item.kind}>
                <summary>{item.title} <ChevronRight size={16} aria-hidden="true" /></summary>
                <ul>{item.lines.map((line) => <li key={line}>{line}</li>)}</ul>
              </details>
            ))}
            <details onToggle={(event) => setShowMap(event.currentTarget.open)}>
              <summary>지도 보기 <ChevronRight size={16} aria-hidden="true" /></summary>
              {showMap && map}
            </details>
          </div>
        </>
      ) : <>{transport}{parkingButton}</>}

      <Sheet
        open={parkingGuideOpen}
        onClose={() => setParkingGuideOpen(false)}
        eyebrow="Parking Guide"
        title="주차 상세 안내"
        variant="dialog"
        headerAction={
          <a
            className={styles.parkingVideoButton}
            href="https://m.site.naver.com/1TZYx"
            target="_blank"
            rel="noreferrer"
          >
            오시는 길 안내 영상
          </a>
        }
      >
        <div className={styles.parkingGuide}>
          <div className={styles.parkingGuideHeading}>
            <h3>주차장 안내</h3>
          </div>
          {parkingImage('images/parking/parking-map.png', '웨스턴팰리스 웨딩하우스 주차장 및 예식장 위치 안내 지도')}
          <div className={styles.walkingGuidePanel}>
            <h3 className={styles.walkingGuideTitle}>지하 2층 주차장에서 예식장까지 상세 안내</h3>
            <div className={styles.walkingGuideGrid}>
            <article className={styles.walkingGuideCard}>
              {parkingImage('images/parking/guide/step-1.png', '지하 2층 주차장에서 A동 방향 표지판')}
              <strong>1. 지하 2층 A동 방향</strong>
              <p>주차 후 안내 표지판을 따라 A동 방향으로 이동해 주세요.</p>
            </article>
            <article className={styles.walkingGuideCard}>
              {parkingImage('images/parking/guide/step-2.png', '지하 2층 만남의광장 표지판과 복도')}
              <strong>2. 만남의광장 통과</strong>
              <p>
                ‘만남의광장’ 표지를 따라 복도를 직진해 주세요.
                <span className={styles.warning}>엘리베이터는 이용하지 말아 주세요.</span>
              </p>
            </article>
            <article className={styles.walkingGuideCard}>
              {parkingImage('images/parking/guide/step-3.png', '지하철 연결 통로와 2번 출구 방향')}
              <strong>3. 지하철 2번 출구 이용</strong>
              <p>연결 통로를 따라 2번 출구 방향으로 이동해 주세요.</p>
            </article>
            <article className={styles.walkingGuideCard}>
              {parkingImage('images/parking/guide/step-4.png', '길 건너 웨스턴팰리스 웨딩홀 방향')}
              <strong>4. 웨딩홀 도착</strong>
              <p>오른쪽 골목으로 들어오시면 웨딩홀이 보입니다.</p>
            </article>
            </div>
          </div>
        </div>
        <dialog
          ref={photoDialog}
          className={styles.photoDialog}
          aria-label="주차 안내 이미지 전체화면"
          onClose={() => setExpandedPhoto(null)}
          onKeyDown={(event) => {
            // Let the browser close the photo without closing the parking sheet.
            if (event.key === 'Escape') event.stopPropagation()
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close()
          }}
        >
          <button
            type="button"
            className={styles.photoClose}
            aria-label="전체화면 닫기"
            onClick={() => photoDialog.current?.close()}
          >
            <X size={24} aria-hidden="true" />
          </button>
          {expandedPhoto && <ParkingPhoto key={expandedPhoto.src} {...expandedPhoto} />}
        </dialog>
      </Sheet>
    </Section>
  )
}
