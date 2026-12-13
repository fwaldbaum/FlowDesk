import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { requireOwner } from '../middleware/auth.js';
import { appUrl, createRateLimiter, getSession, parseCookies, SESSION_COOKIE } from '../services/auth.js';
import { createLead, moveLead } from '../services/leads.js';
import { STATUSES } from '../constants.js';
import { formatZodError } from '../validation.js';

/**
 * Online stores built with ZERO connect to a workspace and send every purchase as a lead.
 *
 * Connecting works like Repeat, Pido and Venu: the store sends the owner to /api/tienda/conectar with its
 * name, a return address without the scheme (zerosolutions.cl's firewall rejects "http://" inside a
 * request; local stores get http, the rest https), a state and a challenge (base64url SHA-256 of a secret
 * only the store knows). The owner approves while signed in; FlowDesk sends them back with a one-time code
 * and the store trades code + secret for an API key at POST /api/tienda/v1/canje. Keys are stored hashed,
 * belong to one workspace and are revoked from Settings (or by the store with /v1/desconectar).
 *
 * Calls carry "X-Flowdesk-Key: fk_..." (or "Authorization: Bearer fk_..."). Each sale carries the store's
 * own order id, so sending it again returns the same lead instead of a duplicate. Sales are accepted on
 * every plan, like the web form: a purchase is never dropped.
 */
export const storePublicRouter = Router();
/** Session-protected: the connections list in Settings. */
export const storeRouter = Router();

const RETURN_COOKIE = 'fd_return';
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const b64url = (buf) => buf.toString('base64url');
const token = (bytes = 24) => b64url(randomBytes(bytes));
const exchangeLimiter = createRateLimiter({ max: 20, windowMs: 10 * 60 * 1000 });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Lucide icons (the same set the app uses), inlined so the page needs nothing else.
const ICONS = {
  lead: '<path d="M2 21a8 8 0 0 1 13.292-6"/><circle cx="10" cy="8" r="5"/><path d="M19 16v6"/><path d="M22 19h-6"/>',
  stage: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  plug: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
  login: '<path d="m10 17 5-5-5-5"/><path d="M15 12H3"/><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
};
const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

const PERMISSIONS = [
  ['lead', 'Crear un lead por cada compra, con el cliente, lo que compró y el total'],
  ['stage', 'Mover esas ventas de etapa (por ejemplo, a Perdido si se anula el pedido)'],
  ['eye', 'Ver el nombre de tu espacio y tu plan'],
];


// ---- Connect: the owner approves the store --------------------------------------------------

function readRequest(input) {
  const name = String(input.tienda ?? '').replace(/\s+/g, ' ').trim();
  const backRaw = String(input.volver ?? '').trim();
  const state = String(input.estado ?? '');
  const challenge = String(input.desafio ?? '');
  const rawHost = backRaw.split('/')[0].replace(/:\d+$/, '').toLowerCase();
  const local = ['localhost', '127.0.0.1'].includes(rawHost) || rawHost.endsWith('.localhost') || rawHost.endsWith('.test');
  let back = null;
  if (/^[a-z0-9.-]+(:\d{2,5})?(\/[^\s#]*)?$/i.test(backRaw) && backRaw.length <= 300) {
    try {
      back = new URL(`${local ? 'http' : 'https'}://${backRaw}`);
    } catch {
      back = null;
    }
  }
  if (name.length < 2 || name.length > 60) return { error: 'La tienda no dijo su nombre.' };
  if (!back || back.username || back.password) return { error: 'La dirección de vuelta de la tienda no es válida.' };
  if (!/^[\w-]{16,128}$/.test(state) || !/^[\w-]{43}$/.test(challenge)) return { error: 'La solicitud de la tienda está incompleta.' };
  return { name, back, backRaw, state, challenge, origin: back.host };
}

function backTo(req, params) {
  const url = new URL(req.back);
  for (const [k, v] of Object.entries({ ...params, estado: req.state })) url.searchParams.set(k, v);
  return url.toString();
}

async function sessionUser(req) {
  const session = await getSession(parseCookies(req.headers.cookie)[SESSION_COOKIE]);
  return session?.user ?? null;
}

// The FD monogram from client/src/components/Logo.tsx.
const BRAND = `<div class="brand"><svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true"><defs><linearGradient id="fd-g" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse"><stop stop-color="#3B82F6"/><stop offset="1" stop-color="#6366F1"/></linearGradient></defs><g stroke="url(#fd-g)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 26V13a7 7 0 0 1 7-7h5"/><path d="M5 16.5h7.5"/><path d="M17 6a10 10 0 0 1 0 20h-4.5V12"/></g></svg><span><b>Flow</b>Desk</span></div>`;

function page(res, status, { title, body }) {
  res.status(status).set({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "frame-ancestors 'none'",
    'X-Robots-Tag': 'noindex',
  }).send(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · FlowDesk</title><meta name="robots" content="noindex"><meta name="theme-color" content="#0B0F17">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box} html{color-scheme:dark}
  body{margin:0;min-height:100vh;display:grid;place-items:center;padding:32px 18px;background:#0B0F17 radial-gradient(640px 340px at 50% -80px,rgba(79,70,229,.24),transparent 70%) no-repeat;color:#F3F4F6;font:15px/1.55 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased;font-feature-settings:'cv11','ss01'}
  .card{width:min(100%,480px);background:#161B26;border:1px solid #262D3D;border-radius:16px;padding:30px 28px;box-shadow:0 12px 32px -8px rgb(0 0 0/.6)}
  .brand{display:flex;align-items:center;gap:10px;font-size:18px;font-weight:500;letter-spacing:-.01em} .brand b{font-weight:700}
  h1{font-size:26px;line-height:1.15;letter-spacing:-.02em;font-weight:700;margin:22px 0 10px}
  p{margin:0;color:#D5D9E1} p b{color:#F3F4F6;font-weight:600}
  .perm{list-style:none;padding:0;margin:16px 0 0;display:grid;gap:12px}
  .perm li{display:flex;gap:12px;align-items:flex-start;color:#E6E8EC} .perm svg{flex:none;margin-top:2px;color:#818CF8}
  .hint{color:#9AA3B2;font-size:14px}
  .actions{display:grid;gap:10px;margin-top:24px}
  .btn{display:flex;justify-content:center;align-items:center;gap:8px;width:100%;min-height:48px;padding:12px 16px;border-radius:12px;border:1px solid #262D3D;background:#1C2230;color:#F3F4F6;font:600 15px Inter,system-ui,sans-serif;text-decoration:none;cursor:pointer;transition:background-color .15s,border-color .15s}
  .btn:hover{background:#232A3A;border-color:#343C50}
  .btn-primary{background:#4F46E5;border-color:#4F46E5;color:#fff;box-shadow:inset 0 1px 0 rgb(255 255 255/.14)}
  .btn-primary:hover{background:#4338CA;border-color:#4338CA}
  .btn:focus-visible{outline:2px solid #818CF8;outline-offset:2px}
  .note{display:flex;gap:10px;align-items:flex-start;margin-top:18px;padding:12px 14px;border-radius:12px;background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.25);color:#FCD34D;font-size:14px} .note svg{flex:none;margin-top:2px}
  .err{display:inline-grid;place-items:center;width:44px;height:44px;margin-top:22px;border-radius:12px;background:rgba(239,68,68,.12);color:#F87171} .err+h1{margin-top:14px}
  .who{text-align:center;margin-top:16px}
</style></head><body><main class="card">${BRAND}${body}</main></body></html>`);
}

const errorPage = (res, status, text) =>
  page(res, status, { title: 'No se pudo conectar', body: `<div class="err">${icon('alert', 22)}</div><h1>No se pudo conectar</h1><p>${esc(text)}</p>` });

storePublicRouter.get('/tienda/conectar', async (req, res) => {
  const r = readRequest(req.query);
  if (r.error) {
    return errorPage(res, 400, `${r.error} Vuelve a la tienda e inténtalo de nuevo.`);
  }
  const user = await sessionUser(req);
  if (!user) {
    // After signing in with ZERO, /api/auth/zero brings the owner back here.
    res.cookie(RETURN_COOKIE, req.originalUrl, { httpOnly: true, sameSite: 'lax', secure: req.secure || process.env.NODE_ENV === 'production', maxAge: 15 * 60 * 1000, path: '/' });
    return page(res, 200, {
      title: 'Entra para conectar',
      body: `<h1>Entra a FlowDesk para conectar ${esc(r.name)}</h1>
<p>La tienda en <b>${esc(r.origin)}</b> quiere enviar sus ventas a tu FlowDesk. Primero entra con tu cuenta ZERO; después vuelves aquí para aprobar.</p>
<div class="actions"><a class="btn btn-primary" href="https://zerosolutions.cl/abrir/flowdesk">${icon('login')} Entrar con mi cuenta ZERO</a><a class="btn" href="${esc(backTo(r, { error: 'cancelado' }))}">No conectar</a></div>`,
    });
  }
  const { rows: [ws] } = await query('SELECT name FROM workspaces WHERE id = $1', [user.workspace_id]);
  const owner = user.role === 'owner';
  const hidden = ['tienda', 'volver', 'estado', 'desafio']
    .map((k) => `<input type="hidden" name="${k}" value="${esc(k === 'tienda' ? r.name : k === 'volver' ? r.backRaw : k === 'estado' ? r.state : r.challenge)}">`)
    .join('');
  return page(res, 200, {
    title: `Conectar ${r.name}`,
    body: `<h1>¿Conectar ${esc(r.name)} a tus ventas?</h1>
<p>La tienda en <b>${esc(r.origin)}</b> quiere enviar sus ventas al espacio <b>${esc(ws?.name ?? 'de tu equipo')}</b>. Podrá:</p>
<ul class="perm">${PERMISSIONS.map(([ic, text]) => `<li>${icon(ic)}<span>${esc(text)}</span></li>`).join('')}</ul>
<p class="hint" style="margin-top:16px">No ve tus otros leads ni tus notas. Puedes desconectarla cuando quieras en FlowDesk, en Configuración; las ventas que ya llegaron se quedan.</p>
${owner
    ? `<form class="actions" method="post" action="conectar">${hidden}<button class="btn btn-primary" name="decision" value="conectar">${icon('plug')} Conectar tienda</button><button class="btn" name="decision" value="cancelar">No conectar</button></form>`
    : `<div class="note">${icon('lock')}<span><b>Solo la persona dueña del espacio puede conectar tiendas.</b> Pídele que entre a FlowDesk y apruebe la conexión desde la tienda.</span></div>
<div class="actions"><a class="btn" href="${esc(backTo(r, { error: 'cancelado' }))}">Volver a la tienda</a></div>`}
<p class="hint who">Entraste como ${esc(user.email)}</p>`,
  });
});

storePublicRouter.post('/tienda/conectar', async (req, res) => {
  // The session cookie is SameSite=Lax, so a cross-site form never carries it; refuse foreign origins too.
  const from = req.get('origin');
  if (from && from !== 'null') {
    let host = '';
    try {
      host = new URL(from).host;
    } catch {
      host = '';
    }
    if (host !== req.get('host') && host !== req.get('x-zero-host')) return res.status(403).send('Origen no permitido');
  }
  const r = readRequest(req.body ?? {});
  if (r.error) return errorPage(res, 400, r.error);
  const user = await sessionUser(req);
  if (!user || user.role !== 'owner') {
    return errorPage(res, 403, 'Entra con la cuenta dueña del espacio y vuelve a intentarlo desde la tienda.');
  }
  if (req.body.decision !== 'conectar') return res.redirect(303, backTo(r, { error: 'cancelado' }));
  const code = token();
  await query(
    `INSERT INTO store_codes (code_hash, workspace_id, name, origin, challenge, expires_at)
     VALUES ($1, $2, $3, $4, $5, now() + interval '10 minutes')`,
    [sha256(code), user.workspace_id, r.name, r.origin, r.challenge],
  );
  query("DELETE FROM store_codes WHERE expires_at < now() - interval '1 day'").catch(() => {});
  return res.redirect(303, backTo(r, { codigo: code }));
});

/** Where /api/auth/zero sends the owner after signing in, when they came to approve a store. */
export function takeStoreReturn(req, res) {
  const next = parseCookies(req.headers.cookie)[RETURN_COOKIE];
  if (!next) return null;
  res.clearCookie(RETURN_COOKIE, { path: '/' });
  return next.startsWith('/api/tienda/conectar?') ? next : null;
}

// ---- API for the store's server ---------------------------------------------------------------

storePublicRouter.post('/tienda/v1/canje', async (req, res) => {
  const wait = exchangeLimiter.hit(req.ip);
  if (wait) return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });
  const code = String(req.body?.codigo ?? '');
  const verifier = String(req.body?.verificador ?? '');
  const invalid = () => res.status(400).json({ error: 'El código no es válido o ya expiró. Vuelve a conectar la tienda.' });
  if (!/^[\w-]{20,64}$/.test(code) || !/^[\w-]{43,128}$/.test(verifier)) return invalid();
  const { rows: [row] } = await query(
    `UPDATE store_codes SET used_at = now()
      WHERE code_hash = $1 AND used_at IS NULL AND expires_at > now()
      RETURNING workspace_id, name, origin, challenge`,
    [sha256(code)],
  );
  const expected = row ? Buffer.from(row.challenge) : null;
  const given = Buffer.from(b64url(createHash('sha256').update(verifier).digest()));
  if (!row || expected.length !== given.length || !timingSafeEqual(expected, given)) return invalid();
  const key = `fk_${token()}`;
  // Connecting the same store again replaces its previous key.
  await query(
    `UPDATE store_connections SET revoked_at = now()
      WHERE workspace_id = $1 AND origin = $2 AND name = $3 AND revoked_at IS NULL`,
    [row.workspace_id, row.origin, row.name],
  );
  await query(
    'INSERT INTO store_connections (workspace_id, name, origin, key_hash, key_hint) VALUES ($1, $2, $3, $4, $5)',
    [row.workspace_id, row.name, row.origin, sha256(key), key.slice(-4)],
  );
  res.status(201).json({ clave: key, negocio: await businessPayload(req, row.workspace_id) });
});

async function requireStoreKey(req, res, next) {
  const auth = req.get('authorization') ?? '';
  const key = (/^Bearer\s+(\S+)$/i.exec(auth)?.[1]) ?? req.get('x-flowdesk-key') ?? '';
  if (!/^fk_[\w-]{20,80}$/.test(key)) return res.status(401).json({ error: 'Falta la clave de la API de FlowDesk.' });
  const { rows: [conn] } = await query(
    `UPDATE store_connections SET last_used_at = now()
      WHERE key_hash = $1 AND revoked_at IS NULL RETURNING id, workspace_id, name`,
    [sha256(key)],
  );
  if (!conn) return res.status(401).json({ error: 'Esta conexión ya no es válida: se desconectó desde FlowDesk. Vuelve a conectar la tienda.' });
  req.store = conn;
  next();
}

async function businessPayload(req, workspaceId) {
  const { rows: [ws] } = await query(
    `SELECT w.name, w.plan, (SELECT count(*)::int FROM leads l WHERE l.workspace_id = w.id AND l.external_ref IS NOT NULL) AS ventas
       FROM workspaces w WHERE w.id = $1`,
    [workspaceId],
  );
  return { nombre: ws.name, plan: ws.plan, pro: ws.plan !== 'free', ventas: ws.ventas, url_panel: `${appUrl(req)}/app` };
}

storePublicRouter.get('/tienda/v1/negocio', requireStoreKey, async (req, res) => {
  res.json({ negocio: await businessPayload(req, req.store.workspace_id) });
});

const money = (n) => `$${Math.round(n).toLocaleString('es-CL')}`;
const text = (max) => z.string().trim().max(max).optional().nullable();
const saleSchema = z.object({
  ref: z.string({ required_error: 'Falta el id del pedido (ref)' }).regex(/^[\w.:-]{1,64}$/, 'El id del pedido (ref) tiene caracteres no válidos'),
  numero: z.coerce.string().trim().max(30).optional().nullable(),
  nombre: z.string({ required_error: 'Falta el nombre del cliente' }).trim().min(1, 'Falta el nombre del cliente').max(200),
  telefono: z.coerce.string().trim().max(50).optional().nullable(),
  correo: z.string().trim().email('Correo inválido').max(320).optional().nullable().or(z.literal('')),
  total: z.coerce.number().min(0).max(1e12),
  estado: z.enum(STATUSES).optional(),
  productos: z.array(z.object({
    nombre: z.string().trim().min(1).max(120),
    cantidad: z.coerce.number().int().min(1).max(10000),
    precio: z.coerce.number().min(0).max(1e10),
    detalle: text(120),
  })).max(100).default([]),
  entrega: text(200),
  pago: text(120),
  notas: text(2000),
});

storePublicRouter.post('/tienda/v1/ventas', requireStoreKey, async (req, res) => {
  const parsed = saleSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(422).json({ error: 'Venta inválida', details: formatZodError(parsed.error) });
  const s = parsed.data;
  const ws = req.store.workspace_id;
  const found = async () => (await query('SELECT id FROM leads WHERE workspace_id = $1 AND external_ref = $2', [ws, s.ref])).rows[0];
  const existing = await found();
  if (existing) return res.json({ ok: true, repetida: true, lead: { id: existing.id } });

  const lines = [
    `Compra${s.numero ? ` #${s.numero}` : ''} en ${req.store.name} (tienda online)`,
    ...s.productos.map((p) => `${p.cantidad} × ${p.nombre}${p.detalle ? ` (${p.detalle})` : ''}: ${money(p.precio * p.cantidad)}`),
    s.entrega ? `Entrega: ${s.entrega}` : null,
    s.pago ? `Pago: ${s.pago}` : null,
    `Total: ${money(s.total)}`,
    s.notas ? `\n${s.notas}` : null,
  ].filter(Boolean);
  try {
    const lead = await createLead(ws, {
      name: s.nombre,
      email: s.correo || null,
      phone: s.telefono || null,
      source: `Tienda online · ${req.store.name}`.slice(0, 100),
      value: s.total,
      status: s.estado ?? 'won',
      notes: lines.join('\n'),
      external_ref: s.ref,
    }, { origin: 'store' });
    return res.status(201).json({ ok: true, lead: { id: lead.id, status: lead.status } });
  } catch (err) {
    // Two copies of the same sale at once: the unique index keeps one.
    if (err.code === '23505') {
      const again = await found();
      if (again) return res.json({ ok: true, repetida: true, lead: { id: again.id } });
    }
    throw err;
  }
});

storePublicRouter.post('/tienda/v1/ventas/estado', requireStoreKey, async (req, res) => {
  const ref = String(req.body?.ref ?? '');
  const status = String(req.body?.estado ?? '');
  if (!STATUSES.includes(status)) return res.status(422).json({ error: `El estado debe ser uno de: ${STATUSES.join(', ')}` });
  const { rows: [lead] } = await query('SELECT id FROM leads WHERE workspace_id = $1 AND external_ref = $2', [req.store.workspace_id, ref]);
  if (!lead) return res.status(404).json({ error: 'Esa venta no está en FlowDesk.' });
  const moved = await moveLead(req.store.workspace_id, lead.id, { status });
  res.json({ ok: true, lead: { id: lead.id, status: moved?.status ?? status } });
});

storePublicRouter.post('/tienda/v1/desconectar', requireStoreKey, async (req, res) => {
  await query('UPDATE store_connections SET revoked_at = now() WHERE id = $1', [req.store.id]);
  res.json({ ok: true });
});

// ---- Settings: list and revoke connected stores --------------------------------------------

storeRouter.get('/tienda/conexiones', async (req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.name, c.origin, c.key_hint, c.created_at, c.last_used_at,
            (SELECT count(*)::int FROM leads l WHERE l.workspace_id = c.workspace_id AND l.source = 'Tienda online · ' || c.name) AS sales
       FROM store_connections c
      WHERE c.workspace_id = $1 AND c.revoked_at IS NULL
      ORDER BY c.created_at DESC`,
    [req.user.workspace_id],
  );
  res.json(rows);
});

storeRouter.delete('/tienda/conexiones/:id', requireOwner, async (req, res) => {
  await query(
    'UPDATE store_connections SET revoked_at = now() WHERE id = $1 AND workspace_id = $2 AND revoked_at IS NULL',
    [Number(req.params.id) || 0, req.user.workspace_id],
  );
  res.status(204).end();
});
