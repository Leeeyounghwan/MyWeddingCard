import styles from './Handwriting.module.css'

export type Stroke = [path: string, milliseconds: number, lift?: number, timing?: string]
export type Letter = { x: number; y: number; strokes: Stroke[]; transform?: string }

export function handwritingDesign(
  label: string,
  viewBox: string,
  letters: Letter[],
  { letterGap = 65, strokeWidth = 3.8 }: { letterGap?: number; strokeWidth?: number } = {},
) {
  let elapsed = 95
  const sequence = letters.map(({ strokes, ...letter }) => {
    const paths = strokes.map(([path, duration, lift = 18, timing]) => {
      const stroke = { path, duration, delay: elapsed, timing }
      elapsed += duration + lift
      return stroke
    })
    elapsed += letterGap
    return { ...letter, paths }
  })
  return { label, viewBox, sequence, strokeWidth, duration: elapsed }
}

export type HandwritingDesign = ReturnType<typeof handwritingDesign>

export function Handwriting({
  design,
  mode,
  compact = false,
  decorative = false,
  className,
}: {
  design: HandwritingDesign
  mode: 'writing' | 'waiting' | 'still'
  compact?: boolean
  decorative?: boolean
  className?: string
}) {
  const pace = compact ? 0.64 : 1

  return (
    <svg
      className={className ? `${styles.handwriting} ${className}` : styles.handwriting}
      data-mode={mode}
      viewBox={design.viewBox}
      role="img"
      aria-label={design.label}
      aria-hidden={decorative || mode === 'waiting' || undefined}
      fill="none"
      stroke="currentColor"
      strokeWidth={design.strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {design.sequence.map(({ x, y, transform, paths }) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) ${transform ?? ''}`}>
          {paths.map(({ path, duration, delay, timing }) => (
            <path key={path} d={path} pathLength={1}
              style={{
                animationDelay: `${delay * pace}ms`,
                animationDuration: `${duration * pace}ms`,
                animationTimingFunction: timing,
              }} />
          ))}
        </g>
      ))}
    </svg>
  )
}
