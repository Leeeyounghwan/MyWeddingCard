import { ZoomIn, ZoomOut } from 'lucide-react'
import { useRef, useState, type PointerEvent } from 'react'
import styles from './Location.module.css'

type Point = { x: number; y: number }

const maxScale = 4
const zoomStep = 1.5

function gesture(points: Map<number, Point>) {
  const [first, second] = [...points.values()]
  if (!second) return { center: first, distance: 1 }
  return {
    center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
  }
}

export function ParkingPhoto({ src, alt }: { src: string; alt: string }) {
  const frameRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 })

  function movePhoto(factor: number, from?: Point, to = from) {
    const frame = frameRef.current
    const image = imageRef.current
    if (!frame || !image?.naturalWidth) return

    const { left, top, width, height } = frame.getBoundingClientRect()
    const center = { x: left + width / 2, y: top + height / 2 }
    const start = from ?? center
    const end = to ?? center
    const fit = Math.min(width / image.naturalWidth, height / image.naturalHeight)

    setView((current) => {
      const scale = Math.max(1, Math.min(maxScale, current.scale * factor))
      if (scale === 1) return { scale, x: 0, y: 0 }

      const ratio = scale / current.scale
      // Keep the image point under the gesture center as the scale changes.
      const x = (current.x + center.x - start.x) * ratio + end.x - center.x
      const y = (current.y + center.y - start.y) * ratio + end.y - center.y
      const limitX = Math.max(0, (image.naturalWidth * fit * scale - width) / 2)
      const limitY = Math.max(0, (image.naturalHeight * fit * scale - height) / 2)
      return {
        scale,
        x: Math.max(-limitX, Math.min(limitX, x)),
        y: Math.max(-limitY, Math.min(limitY, y)),
      }
    })
  }

  function startGesture(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || pointers.current.size === 2) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function updateGesture(event: PointerEvent<HTMLDivElement>) {
    const active = pointers.current
    if (!active.has(event.pointerId)) return

    const before = gesture(active)
    active.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const after = gesture(active)
    movePhoto(after.distance / before.distance, before.center, after.center)
  }

  function endGesture(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
  }

  return (
    <>
      <div className={styles.photoZoomControls} role="group" aria-label="주차 안내 사진 확대 조절">
        <button type="button" aria-label="사진 확대" onClick={() => movePhoto(zoomStep)} disabled={view.scale >= maxScale}>
          <ZoomIn size={22} aria-hidden="true" />
        </button>
        <button type="button" aria-label="사진 축소" onClick={() => movePhoto(1 / zoomStep)} disabled={view.scale <= 1}>
          <ZoomOut size={22} aria-hidden="true" />
        </button>
      </div>
      <div
        ref={frameRef}
        className={styles.photoFrame}
        data-zoomed={view.scale > 1}
        onPointerDown={startGesture}
        onPointerMove={updateGesture}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        onLostPointerCapture={endGesture}
      >
        <img
          ref={imageRef}
          src={src}
          alt={alt}
          draggable={false}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        />
      </div>
    </>
  )
}
