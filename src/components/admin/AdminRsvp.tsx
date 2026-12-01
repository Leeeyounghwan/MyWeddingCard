import { CalendarCheck, Download, Heart, Images, LogOut, MessageSquare, RefreshCw, Search, StickyNote, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { deleteAdminSelection, formatKoreanPhone, type AdminRequest, type RsvpRow } from '../../lib/admin'
import type { GuestbookEntry } from '../../lib/guestbook'
import { toUserMessage } from '../../lib/supabase'
import { toast } from '../../lib/toast'
import { Button } from '../common/Button'
import styles from './AdminRsvp.module.css'
import { AdminGuestPhotos } from './AdminGuestPhotos'

type Filter = 'all' | 'attending' | 'absent'
type AdminTab = 'rsvp' | 'guestbook' | 'photos'
const tabLabel = { rsvp: '참석 여부 관리', guestbook: '방명록 관리', photos: '하객 사진' } as const
const tabs = [
  { id: 'rsvp', label: '참석 여부', icon: CalendarCheck },
  { id: 'guestbook', label: '방명록', icon: MessageSquare },
  { id: 'photos', label: '하객 사진', icon: Images },
] as const

const sideLabel = { groom: '신랑측', bride: '신부측' } as const
const sideOptions = { all: '양가 전체', ...sideLabel } as const
const mealLabel = { yes: '식사', no: '식사 안 함', undecided: '식사 미정' } as const

function isMemoBackdrop(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false
  const bounds = event.currentTarget.getBoundingClientRect()
  return event.clientX < bounds.left || event.clientX >= bounds.right ||
    event.clientY < bounds.top || event.clientY >= bounds.bottom
}

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Seoul',
  }).format(new Date(iso))

const csvCell = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`

function downloadCsv(rows: RsvpRow[]) {
  const header = ['제출일', '구분', '성함', '참석', '인원', '식사', '연락처', '메모']
  const body = rows.map((r) => [
    fmtDate(r.created_at),
    sideLabel[r.side],
    r.name,
    r.attending ? '참석' : '불참',
    r.party_size,
    r.attending ? mealLabel[r.meal] : '',
    r.phone ?? '',
    r.memo ?? '',
  ])
  const csv = '\ufeff' + [header, ...body].map((row) => row.map(csvCell).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `rsvp-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

function downloadGuestbookCsv(rows: GuestbookEntry[]) {
  const header = ['작성일', '이름', '내용']
  const body = rows.map((entry) => [fmtDate(entry.created_at), entry.name, entry.message])
  const csv = '\ufeff' + [header, ...body].map((row) => row.map(csvCell).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `guestbook-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export function AdminRsvp({ request, onLogout }: { request: AdminRequest; onLogout: () => void }) {
  const [activeTab, setActiveTab] = useState<AdminTab>('rsvp')
  const [rows, setRows] = useState<RsvpRow[]>([])
  const [guestbookRows, setGuestbookRows] = useState<GuestbookEntry[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const [side, setSide] = useState<'all' | RsvpRow['side']>('all')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [guestbookLoading, setGuestbookLoading] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [memoRow, setMemoRow] = useState<RsvpRow | null>(null)
  const memoDialog = useRef<HTMLDialogElement>(null)
  const backdropPressed = useRef(false)

  function closeMemo() {
    memoDialog.current?.close()
    backdropPressed.current = false
    setMemoRow(null)
  }

  function changeTab(tab: AdminTab) {
    if (tab === activeTab) return
    setActiveTab(tab)
    setSelected(new Set())
    setError(null)
  }

  function toggleSelected(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [rsvps, guestbook] = await Promise.all([
        request<{ rows: RsvpRow[] }>({ action: 'admin-rsvp' }),
        request<{ rows: GuestbookEntry[] }>({ action: 'admin-guestbook' }),
      ])
      setRows(rsvps.rows)
      setGuestbookRows(guestbook.rows)
    } catch (e) {
      setError(toUserMessage(e))
    } finally {
      setLoading(false)
    }
  }

  const removeSelection = async (ids: string[]) => {
    const rsvp = activeTab === 'rsvp'
    if (!ids.length || !window.confirm(rsvp
      ? `참석 응답 ${ids.length}건을 삭제할까요? 삭제한 응답은 복구할 수 없습니다.`
      : `방명록 ${ids.length}건을 청첩장과 관리 목록에서 숨길까요?`)) return
    setGuestbookLoading(true)
    setError(null)
    try {
      await deleteAdminSelection(request, rsvp ? 'admin-delete-rsvps' : 'admin-delete-entries', ids, (deleted) => {
        const batch = new Set(deleted)
        if (rsvp) setRows((current) => current.filter((item) => !batch.has(item.id)))
        else setGuestbookRows((current) => current.filter((item) => !batch.has(item.id)))
        setSelected((current) => new Set([...current].filter((id) => !batch.has(id))))
      })
      toast(rsvp ? '선택한 참석 응답을 삭제했어요.' : '선택한 방명록을 숨겼어요.')
    } catch (e) {
      setError(toUserMessage(e))
    } finally {
      setGuestbookLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  useEffect(() => {
    const dialog = memoDialog.current
    if (!memoRow || !dialog) return
    dialog.showModal()
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !dialog.open) return
      event.preventDefault()
      event.stopPropagation()
      closeMemo()
    }
    window.addEventListener('keydown', onEscape, true)
    return () => window.removeEventListener('keydown', onEscape, true)
  }, [memoRow])

  const sideRows = useMemo(() => side === 'all' ? rows : rows.filter((row) => row.side === side), [rows, side])

  const filtered = useMemo(
    () => {
      const search = query.trim().toLowerCase()
      const phoneSearch = /^[\d\s()-]+$/.test(search) ? search.replace(/\D/g, '') : ''
      return sideRows.filter((r) => {
        if (filter === 'attending' && !r.attending) return false
        if (filter === 'absent' && r.attending) return false
        return `${r.name} ${r.phone ?? ''} ${r.memo ?? ''}`.toLowerCase().includes(search) ||
          (phoneSearch !== '' && Boolean(r.phone?.replace(/\D/g, '').includes(phoneSearch)))
      })
    },
    [sideRows, filter, query],
  )

  const summary = useMemo(
    () => ({
      responses: sideRows.length,
      attendingPeople: sideRows.reduce((sum, r) => sum + (r.attending ? r.party_size : 0), 0),
      meal: sideRows.reduce((sum, r) => sum + (r.attending && r.meal === 'yes' ? r.party_size : 0), 0),
      absent: sideRows.filter((r) => !r.attending).length,
    }),
    [sideRows],
  )

  const visibleItems = activeTab === 'rsvp' ? filtered : guestbookRows
  const allVisibleSelected = visibleItems.length > 0 && visibleItems.every(({ id }) => selected.has(id))

  return (
    <main className={styles.page}>
      <header className={styles.adminTop}>
        <div className={styles.brand}><span><Heart size={18} aria-hidden="true" /></span>청첩장 관리</div>
        <Button size="sm" variant="ghost" icon={<LogOut size={15} aria-hidden="true" />} onClick={onLogout}>로그아웃</Button>
      </header>
      <nav className={styles.tabs} aria-label="관리 메뉴">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={styles.tab} aria-pressed={activeTab === id}
            disabled={guestbookLoading} onClick={() => changeTab(id)}>
            <Icon size={17} aria-hidden="true" />
            {label}
            {id !== 'photos' && <span>{id === 'rsvp' ? rows.length : guestbookRows.length}</span>}
          </button>
        ))}
      </nav>
      <div className={styles.content}>
        {activeTab !== 'photos' && <div className={styles.header}>
          <h1>{tabLabel[activeTab]}</h1>
          <div className={styles.actions}>
            <Button size="sm" variant="soft" icon={<RefreshCw size={14} aria-hidden="true" />} loading={loading} disabled={guestbookLoading} onClick={load}>
              새로고침
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={<Download size={14} aria-hidden="true" />}
              disabled={activeTab === 'rsvp' ? filtered.length === 0 : guestbookRows.length === 0}
              onClick={() => activeTab === 'rsvp' ? downloadCsv(filtered) : downloadGuestbookCsv(guestbookRows)}
            >
              CSV
            </Button>
          </div>
        </div>}

        {activeTab === 'photos' && <AdminGuestPhotos request={request} formatDate={fmtDate} />}

        {activeTab === 'rsvp' && <section className={styles.summaryPanel} aria-labelledby="rsvp-summary-title">
          <div className={styles.summaryHead}>
            <h2 id="rsvp-summary-title">참석 집계</h2>
            <div className={styles.sideSwitch} role="group" aria-label="집계 범위">
              {(['all', 'groom', 'bride'] as const).map((value) => (
                <button type="button" key={value} aria-pressed={side === value} onClick={() => {
                  if (side === value) return
                  setSide(value)
                  setSelected(new Set())
                }}>{sideOptions[value]}</button>
              ))}
            </div>
          </div>
          <dl className={styles.summary}>
            <div><dt>응답</dt><dd>{summary.responses}<span>건</span></dd></div>
            <div><dt>참석 인원</dt><dd>{summary.attendingPeople}<span>명</span></dd></div>
            <div><dt>불참 응답</dt><dd>{summary.absent}<span>건</span></dd></div>
            <div><dt>식사 인원</dt><dd>{summary.meal}<span>명</span></dd></div>
          </dl>
        </section>}

        {activeTab === 'rsvp' && <section className={styles.filters} aria-label="필터">
          <label className={styles.search}>
            <Search size={17} aria-hidden="true" />
            <input type="search" aria-label="이름, 연락처, 메모 검색" value={query}
              onChange={(e) => { setQuery(e.target.value); setSelected(new Set()) }} placeholder="이름, 연락처, 메모 검색" />
          </label>
          <select aria-label="참석 상태" value={filter} onChange={(e) => { setFilter(e.target.value as Filter); setSelected(new Set()) }}>
            <option value="all">전체</option>
            <option value="attending">참석</option>
            <option value="absent">불참</option>
          </select>
        </section>}

        {activeTab === 'rsvp' && <p className={styles.resultCount} role="status">
          {loading ? '응답 불러오는 중' : <>{sideOptions[side]} <strong>{filtered.length}건</strong> 표시</>}
        </p>}

        {activeTab !== 'photos' && error ? <p className={styles.error}>{error}</p> : null}

        {activeTab !== 'photos' && (visibleItems.length > 0 || selected.size > 0) && <div className={styles.selectionToolbar}>
          <label className={styles.photoSelectAll}>
            <input type="checkbox" className={styles.checkbox} checked={allVisibleSelected} disabled={loading || guestbookLoading || !visibleItems.length}
              ref={(element) => { if (element) element.indeterminate = !allVisibleSelected && visibleItems.some(({ id }) => selected.has(id)) }}
              onChange={(event) => {
                const checked = event.target.checked
                setSelected((current) => {
                  const next = new Set(current)
                  for (const { id } of visibleItems) {
                    if (checked) next.add(id)
                    else next.delete(id)
                  }
                  return next
                })
              }} />
            표시된 항목 전체 선택
          </label>
          <Button size="sm" className={styles.dangerButton} loading={guestbookLoading} disabled={loading || !selected.size}
            icon={<Trash2 size={14} aria-hidden="true" />} onClick={() => void removeSelection([...selected])}>
            선택 삭제{selected.size > 0 && ` (${selected.size})`}
          </Button>
        </div>}

        {activeTab === 'rsvp' && <section className={styles.list} aria-busy={loading}>
          {filtered.length === 0 ? (
            <p className={styles.empty}>{loading ? '불러오는 중입니다.' : '조건에 맞는 회신이 없습니다.'}</p>
          ) : (
            filtered.map((r) => (
              <article key={r.id} className={styles.card} data-side={r.side} data-selected={selected.has(r.id)}>
                <div className={styles.cardHead}>
                  <div className={styles.cardIdentity}>
                    <label className={styles.rowSelect}><input type="checkbox" className={styles.checkbox} checked={selected.has(r.id)} disabled={loading || guestbookLoading}
                      aria-label={`${r.name} 참석 응답 선택`} onChange={(event) => toggleSelected(r.id, event.target.checked)} /><strong>{r.name}</strong></label>
                    <span className={styles.sideBadge}>{sideLabel[r.side]}</span>
                  </div>
                  <em data-attending={r.attending}>{r.attending ? '참석' : '불참'}</em>
                </div>
                <dl className={styles.meta}>
                  <div>
                    <dt>인원</dt>
                    <dd>{r.attending ? `${r.party_size}명` : '-'}</dd>
                  </div>
                  <div>
                    <dt>식사</dt>
                    <dd>{r.attending ? mealLabel[r.meal] : '-'}</dd>
                  </div>
                  <div>
                    <dt>연락처</dt>
                    <dd className={styles.phone}>{r.phone ? formatKoreanPhone(r.phone) : '-'}</dd>
                  </div>
                </dl>
                <div className={styles.cardFooter}>
                  <span>제출 <time dateTime={r.created_at}>{fmtDate(r.created_at)}</time></span>
                  {r.memo && <Button size="sm" variant="ghost" className={styles.memoAction} aria-haspopup="dialog" aria-label={`${r.name} 메모 보기`}
                    icon={<StickyNote size={14} aria-hidden="true" />} onClick={() => setMemoRow(r)}>메모</Button>}
                </div>
              </article>
            ))
          )}
        </section>}

        {activeTab === 'guestbook' && <section className={styles.guestbook} aria-label="방명록 목록">
          {guestbookRows.length === 0 ? (
            <p className={styles.empty}>{loading ? '불러오는 중입니다.' : '등록된 방명록이 없습니다.'}</p>
          ) : (
            <div className={styles.guestbookList} aria-busy={guestbookLoading}>
              {guestbookRows.map((entry) => (
                <article key={entry.id} className={styles.guestbookCard} data-selected={selected.has(entry.id)}>
                  <div className={styles.guestbookHead}>
                    <label className={styles.rowSelect}><input type="checkbox" className={styles.checkbox} checked={selected.has(entry.id)} disabled={loading || guestbookLoading}
                      aria-label={`${entry.name} 방명록 선택`} onChange={(event) => toggleSelected(entry.id, event.target.checked)} /><strong>{entry.name}</strong></label>
                    <time dateTime={entry.created_at}>{fmtDate(entry.created_at)}</time>
                  </div>
                  <p>{entry.message}</p>
                  <button type="button" className={styles.deleteButton} onClick={() => void removeSelection([entry.id])} disabled={loading || guestbookLoading}>
                    <Trash2 size={14} aria-hidden="true" />
                    삭제
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>}
      </div>
      <dialog ref={memoDialog} className={styles.memoDialog} aria-labelledby="rsvp-memo-title"
        onCancel={(event) => { event.preventDefault(); closeMemo() }}
        onPointerDown={(event) => { backdropPressed.current = isMemoBackdrop(event) }}
        onClick={(event) => {
          if (backdropPressed.current && isMemoBackdrop(event)) closeMemo()
          backdropPressed.current = false
        }}>
        <header className={styles.memoDialogHeader}>
          <h2 id="rsvp-memo-title">{memoRow ? `${memoRow.name}님의 메모` : '참석 메모'}</h2>
          <Button size="sm" variant="soft" onClick={closeMemo}>닫기</Button>
        </header>
        <div className={styles.memoBody} tabIndex={0}>
          <p>{memoRow?.memo}</p>
        </div>
      </dialog>
    </main>
  )
}
