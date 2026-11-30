import { Copy, Phone } from 'lucide-react'
import { Suspense, useCallback, useState } from 'react'
import { venue } from '../../data/wedding'
import { transportation } from '../../data/transportation'
import { getCurrentPosition, openKakaoMap, openNaverMap, openTmap } from '../../lib/map'
import { copyText } from '../../lib/share'
import { Reveal } from '../common/Reveal'
import { Section } from '../common/Section'
import { MapView } from './map/MapProvider'
import { StaticMap } from './StaticMap'
import { Transportation } from './Transportation'
import { Sheet } from '../common/Sheet'
import styles from './Location.module.css'

function MapAppIcon({ app }: { app: 'naver' | 'kakao' | 'tmap' }) {
  return <span className={styles.appIcon} data-app={app} aria-hidden="true" />
}

type MapApp = 'naver' | 'kakao' | 'tmap'

export function Location() {
  const [mapFailed, setMapFailed] = useState(false)
  const [parkingGuideOpen, setParkingGuideOpen] = useState(false)
  const onMapError = useCallback(() => setMapFailed(true), [])
  const openRoute = useCallback(async (app: MapApp) => {
    const result = await getCurrentPosition()
    const from = result.ok ? result.position : null

    if (app === 'naver') openNaverMap(from)
    else if (app === 'kakao') openKakaoMap(from)
    else openTmap(from)
  }, [])

  return (
    <Section id="location" eyebrow="Location" title="오시는 길" className={styles.section}>
      <Reveal className={styles.venue}>
        <h3 className={styles.name}>{venue.name}</h3>
        {venue.hall && <p className={styles.hall}>{venue.hall}</p>}
        <p className={styles.address}>
          {venue.address}
          <button
            type="button"
            className={styles.copy}
            onClick={() => copyText(venue.address, '주소가 복사되었습니다')}
            aria-label="주소 복사"
          >
            <Copy size={14} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </p>
        {venue.addressDetail && <p className={styles.detail}>{venue.addressDetail}</p>}
        {venue.tel && (
          <a className={styles.tel} href={`tel:${venue.tel.replace(/[^0-9]/g, '')}`}>
            <Phone size={13} strokeWidth={1.5} aria-hidden="true" /> {venue.tel}
          </a>
        )}
      </Reveal>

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

      <Reveal className={styles.apps} delay={0.15}>
        <div className={styles.appsHead}>
          <span>지도 앱 길찾기</span>
          <small>현재 위치에서 목적지까지</small>
        </div>
        <div className={styles.appGrid}>
          <button type="button" className={styles.app} onClick={() => void openRoute('naver')}>
            <MapAppIcon app="naver" />
            <span className={styles.appText}>
              <strong>네이버지도</strong>
              <small>예식장까지</small>
            </span>
          </button>
          <button type="button" className={styles.app} onClick={() => void openRoute('kakao')}>
            <MapAppIcon app="kakao" />
            <span className={styles.appText}>
              <strong>카카오맵</strong>
              <small>예식장까지</small>
            </span>
          </button>
          <button type="button" className={styles.app} onClick={() => void openRoute('tmap')}>
            <MapAppIcon app="tmap" />
            <span className={styles.appText}>
              <strong>티맵</strong>
              <small>주차장까지</small>
            </span>
          </button>
        </div>
      </Reveal>

      {transportation.length > 0 && (
        <>
          <Transportation items={transportation} />
          <button type="button" className={styles.parkingGuideButton} onClick={() => setParkingGuideOpen(true)}>
            주차 상세 안내
          </button>
        </>
      )}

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
          <img
            src="/images/parking/parking-map.png"
            alt="웨스턴팰리스 웨딩하우스 주차장 및 예식장 위치 안내 지도"
          />
          <div className={styles.walkingGuidePanel}>
            <h3 className={styles.walkingGuideTitle}>지하 2층 주차장에서 예식장까지 상세 안내</h3>
            <div className={styles.walkingGuideGrid}>
            <article className={styles.walkingGuideCard}>
              <img src="/images/parking/guide/step-1.png" alt="지하 2층 주차장에서 A동 방향 표지판" />
              <strong>1. 지하 2층 A동 방향</strong>
              <p>주차 후 안내 표지판을 따라 A동 방향으로 이동해 주세요.</p>
            </article>
            <article className={styles.walkingGuideCard}>
              <img src="/images/parking/guide/step-2.png" alt="지하 2층 만남의광장 표지판과 복도" />
              <strong>2. 만남의광장 통과</strong>
              <p>
                ‘만남의광장’ 표지를 따라 복도를 직진해 주세요.
                <span className={styles.warning}>엘리베이터는 이용하지 말아 주세요.</span>
              </p>
            </article>
            <article className={styles.walkingGuideCard}>
              <img src="/images/parking/guide/step-3.png" alt="지하철 연결 통로와 2번 출구 방향" />
              <strong>3. 지하철 2번 출구 이용</strong>
              <p>연결 통로를 따라 2번 출구 방향으로 이동해 주세요.</p>
            </article>
            <article className={styles.walkingGuideCard}>
              <img src="/images/parking/guide/step-4.png" alt="길 건너 웨스턴팰리스 웨딩홀 방향" />
              <strong>4. 웨딩홀 도착</strong>
              <p>오른쪽 골목으로 들어오시면 웨딩홀이 보입니다.</p>
            </article>
            </div>
          </div>
        </div>
      </Sheet>
    </Section>
  )
}
