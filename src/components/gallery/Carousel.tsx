import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { GalleryImage } from '../../data/types'
import { asset } from '../../lib/asset'
import styles from './Carousel.module.css'

/** Native scrolling keeps touch gestures and buttons on the same slide track. */
export function Carousel({ images }: { images: GalleryImage[] }) {
  const [index, setIndex] = useState(0)
  const [outgoing, setOutgoing] = useState<{ image: GalleryImage; request: number } | null>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const thumbsRef = useRef<HTMLDivElement>(null)
  const requestedIndex = useRef(0)
  const scrollingTo = useRef<number | null>(null)
  const navigation = useRef(0)
  const count = images.length

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const observer = new ResizeObserver(() => {
      track.scrollTo({ left: requestedIndex.current * track.clientWidth, behavior: 'instant' })
      scrollingTo.current = null
    })
    observer.observe(track)
    return () => observer.disconnect()
  }, [])

  const goTo = async (next: number) => {
    const track = trackRef.current
    if (!track?.clientWidth || !count) return
    const destination = (next + count) % count
    const request = ++navigation.current
    const current = Math.round(track.scrollLeft / track.clientWidth)
    const jump = Math.abs(destination - current) > 1
    const crossfade = jump && !window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (crossfade) {
      const incoming = track.children[destination]?.querySelector('img')
      if (incoming) {
        incoming.loading = 'eager'
        await incoming.decode().catch(() => {})
      }
      if (request !== navigation.current || trackRef.current !== track) return
      // Mount the outgoing image before jumping the track so no intermediate photo is painted.
      const visible = Math.max(0, Math.min(count - 1, Math.round(track.scrollLeft / track.clientWidth)))
      flushSync(() => setOutgoing({ image: images[visible], request }))
    } else {
      setOutgoing(null)
    }

    const left = destination * track.clientWidth
    requestedIndex.current = destination
    scrollingTo.current = Math.abs(track.scrollLeft - left) > 1 ? destination : null
    track.scrollTo({ left, behavior: jump ? 'instant' : 'auto' })
    setIndex(destination)
    centerThumb(destination)
  }

  const interruptNavigation = () => {
    navigation.current += 1
    scrollingTo.current = null
    setOutgoing(null)
  }

  const centerThumb = (next: number) => {
    const thumbs = thumbsRef.current
    const thumb = thumbs?.children[next] as HTMLElement | undefined
    if (thumbs && thumb) thumbs.scrollTo({ left: thumb.offsetLeft - (thumbs.clientWidth - thumb.offsetWidth) / 2 })
  }

  if (!count) return null
  return (
    <div className={styles.wrap}>
      <div className={styles.frame} role="group" aria-roledescription="carousel"
        aria-label={`웨딩화보 ${index + 1} / ${count}`} tabIndex={0}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          goTo(requestedIndex.current + (event.key === 'ArrowRight' ? 1 : -1))
        }}>
        <div ref={trackRef} className={styles.track}
          onPointerDown={interruptNavigation}
          onWheel={(event) => {
            if (event.deltaX || event.shiftKey) interruptNavigation()
          }}
          onScroll={(event) => {
            const { scrollLeft, clientWidth } = event.currentTarget
            if (!clientWidth) return
            if (scrollingTo.current !== null) {
              // Keep the selected thumbnail on the destination as the track passes other photos.
              if (Math.abs(scrollLeft - scrollingTo.current * clientWidth) <= 1) scrollingTo.current = null
              return
            }
            const next = Math.max(0, Math.min(count - 1, Math.round(scrollLeft / clientWidth)))
            if (next === requestedIndex.current) return
            requestedIndex.current = next
            setIndex(next)
            centerThumb(next)
          }}>
          {images.map((image, i) => (
            <div key={image.src} className={styles.slide} aria-hidden={i !== index}>
              <img src={asset(image.src)} alt={image.alt} width={image.width} height={image.height}
                style={{ objectPosition: image.objectPosition }}
                draggable={false} loading={i < 2 ? 'eager' : 'lazy'} decoding="async" />
            </div>
          ))}
        </div>
        {outgoing && <img key={outgoing.request} className={styles.outgoing}
          src={asset(outgoing.image.src)} alt="" aria-hidden="true" draggable={false}
          style={{ objectPosition: outgoing.image.objectPosition }}
          onAnimationEnd={() => setOutgoing((active) => active?.request === outgoing.request ? null : active)} />}
        {count > 1 && <>
          <button type="button" className={`${styles.arrow} ${styles.prev}`} aria-label="이전 사진"
            onClick={() => goTo(requestedIndex.current - 1)}><ChevronLeft size={22} aria-hidden="true" /></button>
          <button type="button" className={`${styles.arrow} ${styles.next}`} aria-label="다음 사진"
            onClick={() => goTo(requestedIndex.current + 1)}><ChevronRight size={22} aria-hidden="true" /></button>
        </>}
      </div>
      {count > 1 && <>
        <p className={styles.counter} aria-hidden="true">{index + 1}<span className={styles.slash}>/</span>{count}</p>
        <div ref={thumbsRef} className={styles.thumbs} aria-label="갤러리 사진 선택">
          {images.map((image, i) => <button key={image.src} type="button" className={styles.thumb}
            data-active={i === index || undefined} aria-pressed={i === index}
            aria-label={`웨딩 사진 ${i + 1} 보기`} onClick={() => goTo(i)}>
            <img src={asset(image.src)} alt="" width={image.width} height={image.height}
              style={{ objectPosition: image.objectPosition }} loading="lazy" draggable={false} />
          </button>)}
        </div>
      </>}
    </div>
  )
}
