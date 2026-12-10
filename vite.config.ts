import react from '@vitejs/plugin-react'
import { readFile } from 'node:fs/promises'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { media, meta } from './src/data/site.ts'

function localManageSetup(base: string, env: Record<string, string>): Plugin {
  return {
    name: 'local-manage-setup',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const pathname = request.url?.split('?', 1)[0]
        if (pathname && (pathname === `${base}manage` || pathname === `${base}intro-preview`)) {
          response.statusCode = 302
          response.setHeader('Location', `${pathname}/${request.url?.slice(pathname.length) ?? ''}`)
          return response.end()
        }
        if (request.url !== `${base}__manage_setup`) return next()
        const port = request.socket.localPort
        const hosts = [`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`]
        const host = request.headers.host ?? ''
        response.setHeader('Content-Type', 'application/json')
        response.setHeader('Cache-Control', 'no-store')
        if (request.method !== 'POST' || request.headers['x-initial-password'] !== '0000' ||
          !hosts.includes(host) || request.headers.origin !== `http://${host}` ||
          !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress ?? '')) {
          response.statusCode = 403
          return response.end('{"error":"ADMIN_DENIED"}')
        }
        try {
          const file = await readFile('.guest-photos-admin.local', 'utf8')
          const password = file.match(/^GUEST_PHOTOS_ADMIN_KEY=(.+)$/m)?.[1].trim()
          if (!password) throw new Error('Missing bootstrap key')
          const result = await fetch(new URL('/functions/v1/guest-photos', env.VITE_SUPABASE_URL), {
            method: 'POST', signal: AbortSignal.timeout(10_000),
            headers: { apikey: env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'admin-login', password }),
          })
          const data = await result.json() as { setup?: boolean }
          const denied = result.ok && data.setup !== true
          response.statusCode = denied ? 403 : result.status
          response.end(JSON.stringify(denied ? { error: 'ADMIN_DENIED' } : data))
        } catch {
          response.statusCode = 503
          response.end('{"error":"ADMIN_NOT_CONFIGURED"}')
        }
      })
    },
  }
}

/**
 * index.html 의 __OG_TITLE__ 등 자리표시자를 src/data/site.ts 의 값으로 치환합니다.
 * 카카오톡은 og:image 에 절대 URL 이 필요하므로 VITE_SITE_URL(배포 주소)을 사용합니다.
 */
function htmlMeta(siteUrl: string, base: string): Plugin {
  const escape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const attr = (s: string) => escape(s).replace(/\r?\n/g, '&#10;')
  const abs = (p: string) => (/^https?:/.test(p) ? p : `${siteUrl}/${p.replace(/^\//, '')}`)
  return {
    name: 'wedding-html-meta',
    transformIndexHtml(html, ctx) {
      if (!siteUrl && !ctx.server && html.includes('__OG_IMAGE__')) {
        console.warn('\n⚠️  VITE_SITE_URL 이 비어 있어 og:image 가 상대경로로 들어갑니다. (카카오톡 미리보기 이미지가 안 나올 수 있음)\n')
      }
      return html
        .replaceAll('__OG_TITLE__', escape(meta.title))
        .replaceAll('__OG_DESCRIPTION__', attr(meta.description))
        .replaceAll('__OG_IMAGE__', escape(siteUrl ? abs(meta.ogImage) : `${base}${meta.ogImage}`))
        .replaceAll('__SITE_URL__', escape(siteUrl ? `${siteUrl}/` : base))
        .replaceAll('__HERO_IMAGE__', escape(`${base}${media.heroImage.replace(/^\//, '')}`))
        .replaceAll('__THEME_COLOR__', meta.themeColor)
        .replaceAll('__BASE__', base)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // GitHub Pages 프로젝트 사이트는 https://<user>.github.io/<repo>/ 이므로 base 가 '/<repo>/' 여야 합니다.
  // GitHub Actions 에서는 BASE_PATH 가 자동으로 주입됩니다(.github/workflows/deploy.yml).
  const rawBase = env.BASE_PATH || '/'
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
  const rawSiteUrl = (env.VITE_SITE_URL || '').replace(/\/$/, '')
  const siteUrl = /^http:\/\/(localhost|127\.0\.0\.1)([:/]|$)/.test(rawSiteUrl)
    ? rawSiteUrl
    : rawSiteUrl.replace(/^http:\/\//, 'https://')

  return {
    base,
    plugins: [react(), htmlMeta(siteUrl, base), localManageSetup(base, env)],
    build: {
      rolldownOptions: { input: ['index.html', 'manage/index.html', 'intro-preview/index.html'] },
      target: 'es2020',
      cssCodeSplit: true,
      sourcemap: false,
      assetsInlineLimit: 2048,
    },
    server: { host: true, port: 5173 },
    preview: { host: true, port: 4173 },
  }
})
