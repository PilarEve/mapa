import 'server-only';
import { createHmac, randomBytes } from 'node:crypto';
import { requireAdmin } from '@/lib/admin/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const { user } = await requireAdmin();
  const secret = process.env.SCRAPER_SSO_SECRET ?? '';
  const target = process.env.SCRAPER_SSO_TARGET ?? '';
  let endpoint: URL;
  try {
    endpoint = new URL(target);
    if (endpoint.protocol !== 'https:' || !endpoint.hostname.endsWith('.vercel.app') ||
        endpoint.username || endpoint.password || endpoint.port || endpoint.pathname !== '/' ||
        endpoint.search || endpoint.hash || secret.length < 43) throw new Error();
  } catch {
    return new Response('Acceso automático aún no configurado. Volvé al panel administrador.', {
      status: 503, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({
    iss: 'mapa-admin', aud: 'scraper-noticias', kind: 'handoff',
    sub: user.id, iat: now, exp: now + 60,
  })).toString('base64url');
  const signature = createHmac('sha256', secret).update(body).digest('base64url');
  const ticket = body + '.' + signature;
  const nonce = randomBytes(18).toString('base64');
  const action = new URL('/api/acceso_mapa', endpoint).href;
  // The endpoint is restricted to the configured HTTPS Vercel host, and the
  // ticket and nonce contain only URL-safe/base64 characters.
  const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Acceso al web scraping</title>
<body><main><h1>Abriendo web scraping</h1><form id="handoff" action="${action}" method="post"><input type="hidden" name="ticket" value="${ticket}"><button type="submit">Continuar al web scraping</button></form></main>
<script nonce="${nonce}">document.getElementById('handoff').submit();</script></body></html>`;
  return new Response(html, { headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Referrer-Policy': 'origin', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; form-action ${endpoint.origin}; base-uri 'none'; frame-ancestors 'none'`,
  } });
}
