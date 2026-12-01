import { LockKeyhole } from 'lucide-react'
import { StrictMode, useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { AdminRsvp } from './components/admin/AdminRsvp'
import styles from './components/admin/AdminRsvp.module.css'
import { Button } from './components/common/Button'
import { ToastHost } from './components/common/ToastHost'
import { requestGuestPhotos } from './components/guest-photos/guestPhotoUpload'
import { isSupabaseConfigured, toUserMessage } from './lib/supabase'
import type { AdminRequest } from './lib/admin'
import './styles/global.css'

interface AdminSession { token: string; expiresAt: number; setup: boolean }

function Manage() {
  const [session, setSession] = useState<AdminSession | null>(null)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function expire() {
    setSession(null)
    setError('로그인이 만료되었습니다. 다시 로그인해 주세요.')
  }

  useEffect(() => {
    if (!session) return
    const timer = window.setTimeout(expire, Math.max(0, session.expiresAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [session])

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return
    if (session?.setup && password.trim() !== confirmation.trim()) {
      setError('새 비밀번호와 확인 값이 일치하지 않아요.')
      return
    }
    setLoading(true)
    setError(null)
    try {
      if (session?.setup) {
        setSession(await requestGuestPhotos<AdminSession>({ action: 'admin-setup', session: session.token, password }))
      } else if (import.meta.env.DEV && password === '0000') {
        const response = await fetch(`${import.meta.env.BASE_URL}__manage_setup`, {
          method: 'POST', headers: { 'x-initial-password': password },
        })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error)
        setSession(result as AdminSession)
      } else {
        setSession(await requestGuestPhotos<AdminSession>({ action: 'admin-login', password }))
      }
      setPassword('')
      setConfirmation('')
    } catch (e) {
      if (e instanceof Error && e.message === 'ADMIN_SESSION_EXPIRED') expire()
      else setError(toUserMessage(e))
    } finally {
      setLoading(false)
    }
  }

  if (session && !session.setup) {
    const request: AdminRequest = async (body, signal) => {
      try {
        return await requestGuestPhotos({ ...body, session: session.token }, signal)
      } catch (e) {
        if (e instanceof Error && e.message === 'ADMIN_SESSION_EXPIRED') expire()
        throw e
      }
    }
    return <><AdminRsvp request={request} onLogout={() => setSession(null)} /><ToastHost /></>
  }

  return (
    <main className={styles.loginPage}>
      <form className={styles.loginCard} onSubmit={login}>
        <span className={styles.loginIcon}><LockKeyhole size={23} aria-hidden="true" /></span>
        <h1>{session?.setup ? '관리 비밀번호 설정' : '청첩장 관리'}</h1>
        <label htmlFor="admin-password">{session?.setup ? '새 비밀번호 (8~50자)' : '관리 비밀번호'}</label>
        <input key={session?.setup ? 'new' : 'current'} id="admin-password" type="password"
          autoComplete={session?.setup ? 'new-password' : 'current-password'} required minLength={session?.setup ? 8 : undefined} maxLength={session?.setup ? 50 : 128}
          value={password} onChange={(event) => setPassword(event.target.value)} />
        {session?.setup && <>
          <label htmlFor="admin-password-confirmation">새 비밀번호 확인</label>
          <input id="admin-password-confirmation" type="password" autoComplete="new-password" required
            minLength={8} maxLength={50} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
        </>}
        <Button type="submit" variant="primary" loading={loading} disabled={!isSupabaseConfigured} block>
          {session?.setup ? '비밀번호 저장' : '로그인'}
        </Button>
        {(error || !isSupabaseConfigured) && <p role="alert" className={styles.error}>{error ?? '관리 서비스를 연결한 뒤 사용할 수 있습니다.'}</p>}
      </form>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><Manage /></StrictMode>)
