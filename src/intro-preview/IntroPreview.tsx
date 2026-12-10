import { ArrowLeft, ArrowRight, ArrowUpRight, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Handwriting, type HandwritingDesign } from '../components/handwriting/Handwriting'
import { koreanHandwriting } from '../components/handwriting/koreanHandwriting'
import { englishHandwriting, stackedEnglishHandwriting } from './englishHandwriting'
import { koreanHeartHandwriting, playfulHandwriting, playfulHeartHandwriting } from './koreanHandwriting'
import './introPreview.css'

type Lettering = { lines: string[]; lang: 'ko' | 'en' }

type Theme = {
  id: string
  name: string
  description: string
  source: string
  cover: string
  lettering: Lettering
  opening?: HandwritingDesign
  alternateOpening?: HandwritingDesign
  coverHandwriting?: HandwritingDesign
  frames?: string[]
}

const english: Lettering = { lines: ['We’re getting', 'married.'], lang: 'en' }
const korean: Lettering = { lines: ['저희', '결혼합니다'], lang: 'ko' }

const themes: Theme[] = [
  { id: 'ink', name: '한글 손편지', description: '밝은 종이 위에 “저희 결혼합니다”를 한 획씩 적어 내려갑니다.',
    source: '3ad208r7xv', cover: '202605/29/5/405fb699.png',
    opening: koreanHandwriting, alternateOpening: koreanHeartHandwriting, coverHandwriting: koreanHandwriting, lettering: korean },
  { id: 'ink-playful', name: '삐뚤빼뚤 손편지', description: '동그란 획과 조금씩 기울어진 글자로 “저희 결혼합니다”를 씁니다.',
    source: '3ad208r7xv', cover: '202605/29/5/405fb699.png',
    opening: playfulHandwriting, alternateOpening: playfulHeartHandwriting, coverHandwriting: playfulHandwriting, lettering: korean },
  { id: 'veil', name: '분홍빛 베일', description: '사진 위 분홍빛 영문 인트로가 걷히고 한글 표지가 이어집니다.',
    source: 'sample1_2', cover: '202605/29/5/9c412bec.png',
    opening: englishHandwriting, coverHandwriting: koreanHandwriting, lettering: korean },
  { id: 'butter', name: '버터 크림', description: '버터색 종이 위에 파란 영문 필기체를 한 획씩 씁니다.',
    source: 'sample2_2', cover: '202605/29/5/2f66903f.png', opening: englishHandwriting, lettering: english },
  { id: 'blush', name: '로즈 포토', description: '사진이 바로 보이고 그 위에 분홍빛 영문 글씨를 적어 내려갑니다.',
    source: 's5lajly1m3', cover: '202408/16/5/4a201853.png', coverHandwriting: englishHandwriting, lettering: english },
  { id: 'dusk', name: '모노크롬', description: '어두운 사진 위에 흰 대문자를 세 줄로 쓰고, 표지에서 필기체로 바뀝니다.',
    source: 'fpglo0twky', cover: '202604/05//d91dbe49.png',
    opening: stackedEnglishHandwriting,
    lettering: { lines: ['Happy wedding', 'day'], lang: 'en' } },
  { id: 'film', name: '필름 스트립', description: '네 장의 사진이 차례로 드러나고 아래에 짧은 영문 문구가 나타납니다.',
    source: 'fb7i16olnt', cover: '202604/30/5/5808f9b5.png',
    opening: englishHandwriting, lettering: english,
    frames: ['202612/09/5/579eaaed.jpg', '202612/09/5/f54fb105.jpg',
      '202612/09/5/8b995416.jpg', '202612/09/5/ed985220.jpg'] },
]

const sampleUrl = (theme: Theme) => `https://salondeletter.com/w/${theme.source}`
const photoUrl = (path: string, width: number) =>
  `https://cdn.salondeletter.com/forever/${path}?resize=p_4,w_${width}&q=85`

function Photo({ path, width, alt, eager = false }: { path: string; width: number; alt: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false)

  return failed ? <span className="photo-fallback">샘플 사진을 불러오지 못했습니다.</span> : (
    <img src={photoUrl(path, width)} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async"
      draggable={false} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  )
}

function LetteringText({ lettering, className, decorative = false }: { lettering: Lettering; className: string; decorative?: boolean }) {
  return (
    <p className={className} lang={lettering.lang} aria-hidden={decorative || undefined}>
      {lettering.lines.map((line) => <span key={line}>{line}</span>)}
    </p>
  )
}

function ThemeIndex() {
  return (
    <main className="index">
      <header className="index-heading">
        <div>
          <h1>청첩장 인트로 시안</h1>
          <p>한글 손글씨, 영문 레터링, 사진 오프닝을 비교해 보세요.</p>
        </div>
        <a href={import.meta.env.BASE_URL} className="text-link">현재 청첩장 <ArrowUpRight size={16} aria-hidden="true" /></a>
      </header>
      <div className="theme-grid">
        {themes.map((theme) => (
          <a className="theme-card" key={theme.id} href={`?theme=${theme.id}`}>
            <div className="card-cover" data-theme={theme.id}>
              <Photo path={theme.cover} width={400} alt="" />
              {theme.coverHandwriting && theme.lettering.lang === 'ko'
                ? <div className="card-ink"><Handwriting design={theme.coverHandwriting} mode="still" decorative /></div>
                : <LetteringText lettering={theme.lettering} className="card-lettering" decorative />}
            </div>
            <div className="card-caption">
              <div><h2>{theme.name}</h2><p>{theme.description}</p></div>
              <ArrowRight size={18} aria-hidden="true" />
            </div>
          </a>
        ))}
      </div>
    </main>
  )
}

function Opening({ design, duration, frames, onFinish }: {
  design: HandwritingDesign; duration: number; frames?: string[]; onFinish: () => void
}) {
  return (
    <div className="opening"
      style={{ animationDuration: `${duration}ms` }}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onFinish()
      }}>
      {frames && (
        <div className="opening-frames" aria-hidden="true">
          {frames.map((path) => <Photo key={path} path={path} width={400} alt="" eager />)}
        </div>
      )}
      <Handwriting className="handwriting" design={design} mode="writing" />
      <button type="button" className="skip" onClick={onFinish}>건너뛰기</button>
    </div>
  )
}

function PreviewStage({ theme, design = theme.opening, duration }: {
  theme: Theme; design?: HandwritingDesign; duration?: number
}) {
  const [opening, setOpening] = useState(() =>
    Boolean(design) && (Boolean(theme.alternateOpening) || !window.matchMedia('(prefers-reduced-motion: reduce)').matches))
  const coverMode = theme.alternateOpening || theme.coverHandwriting === design ? 'still' : opening ? 'waiting' : 'writing'

  return (
    <section className="stage" data-theme={theme.id} aria-label="청첩장 첫 화면 미리보기">
      <div className="stage-photo"><Photo path={theme.cover} width={800} alt="살롱드레터 샘플 웨딩 사진" eager /></div>
      <div className="stage-caption">
        {theme.coverHandwriting
          ? <Handwriting className="handwriting" design={theme.coverHandwriting} compact mode={coverMode} />
          : <LetteringText lettering={theme.lettering} className="stage-lettering" />}
        <p className="stage-date">2027.04.25 · 오후 12시</p>
        <p className="stage-venue">웨스턴팰리스 호텔 웨딩 · 7층 웨스턴홀</p>
      </div>
      {opening && design && <Opening design={design} duration={duration ?? design.duration + 575}
        frames={theme.frames} onFinish={() => setOpening(false)} />}
    </section>
  )
}

function ThemePreview({ theme }: { theme: Theme }) {
  const [play, setPlay] = useState(0)
  const next = themes[(themes.indexOf(theme) + 1) % themes.length]
  const alternate = theme.alternateOpening
  const comparisonOpening = alternate && theme.opening ? { ...theme.opening, viewBox: alternate.viewBox } : theme.opening
  const comparisonDuration = alternate ? alternate.duration + 850 : undefined

  return (
    <main className="preview">
      <nav className="preview-nav" aria-label="시안 탐색">
        <a href="./" className="text-link"><ArrowLeft size={16} aria-hidden="true" /> 전체 시안</a>
        <a href={`?theme=${next.id}`} className="text-link">다음 시안 <ArrowRight size={16} aria-hidden="true" /></a>
      </nav>
      <div className={alternate ? 'preview-layout preview-layout--compare' : 'preview-layout'}>
        <section className="preview-info">
          <h1>{theme.name}</h1>
          <p>{theme.description}</p>
          <div className="preview-actions">
            <button type="button" className="replay" onClick={() => setPlay((value) => value + 1)}>
              <RotateCcw size={16} aria-hidden="true" /> {alternate ? '두 인트로 다시 보기' : theme.opening ? '인트로 다시 보기' : '레터링 다시 보기'}
            </button>
            <a className="text-link" href={sampleUrl(theme)} target="_blank" rel="noreferrer">
              살롱드레터 참고 예시 <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        </section>
        {alternate ? (
          <div className="preview-comparison" key={play}>
            <section aria-labelledby="intro-standard">
              <h2 id="intro-standard">인트로 1</h2>
              <PreviewStage theme={theme} design={comparisonOpening} duration={comparisonDuration} />
            </section>
            <section aria-labelledby="intro-heart">
              <h2 id="intro-heart">인트로 2 (하트 포함)</h2>
              <PreviewStage theme={theme} design={alternate} duration={comparisonDuration} />
            </section>
          </div>
        ) : <PreviewStage key={play} theme={theme} />}
      </div>
    </main>
  )
}

const selected = new URLSearchParams(window.location.search).get('theme')
const theme = themes.find((item) => item.id === selected)
createRoot(document.getElementById('root')!).render(theme ? <ThemePreview theme={theme} /> : <ThemeIndex />)
