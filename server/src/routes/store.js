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

const PERMISSIONS = [
  'Crear un lead por cada compra, con el cliente, lo que compró y el total',
  'Mover esas ventas de etapa (por ejemplo, a Perdido si se anula el pedido)',
  'Ver el nombre de tu espacio y tu plan',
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

function page(res, status, { title, body }) {
  res.status(status).set({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "frame-ancestors 'none'",
    'X-Robots-Tag': 'noindex',
  }).send(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · FlowDesk</title><meta name="robots" content="noindex">
<style>
  *{box-sizing:border-box} body{margin:0;min-height:100vh;display:grid;place-items:center;padding:32px 18px;background:#F4F5F8;color:#14161F;font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .card{width:min(100%,480px);background:#fff;border:1px solid #E3E5EC;border-radius:16px;padding:30px 28px;box-shadow:0 8px 30px rgba(20,22,31,.06)}
  .brand{display:flex;align-items:center;gap:8px;font-weight:700;font-size:16px} .brand i{width:26px;height:26px;border-radius:8px;background:#4F46E5;display:inline-block}
  h1{font-size:24px;line-height:1.2;margin:20px 0 10px} ul{list-style:none;padding:0;margin:16px 0 0;display:grid;gap:10px}
  li{display:flex;gap:10px} li:before{content:"";flex:none;width:18px;height:18px;margin-top:2px;border-radius:50%;background:#EEF0FF url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%234F46E5' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E") center/12px no-repeat}
  .hint{color:#6B7080;font-size:13.5px} form{display:grid;gap:10px;margin-top:22px}
  .btn{display:flex;justify-content:center;align-items:center;width:100%;padding:12px 16px;border-radius:10px;border:1px solid #E3E5EC;background:#fff;color:#14161F;font:600 15px system-ui,sans-serif;text-decoration:none;cursor:pointer}
  .btn-primary{background:#4F46E5;border-color:#4F46E5;color:#fff}
</style></head><body><main class="card"><div class="brand"><i></i>FlowDesk</div>${body}</main></body></html>`);
}

storePublicRouter.get('/tienda/conectar', async (req, res) => {
  const r = readRequest(req.query);
  if (r.error) {
    return page(res, 400, { title: 'No se pudo conectar', body: `<h1>No se pudo conectar</h1><p>${esc(r.error)} Vuelve a la tienda e inténtalo de nuevo.</p>` });
  }
  const user = await sessionUser(req);
  if (!user) {
    // After signing in with ZERO, /api/auth/zero brings the owner back here.
    res.cookie(RETURN_COOKIE, req.originalUrl, { httpOnly: true, sameSite: 'lax', secure: req.secure || process.env.NODE_ENV === 'production', maxAge: 15 * 60 * 1000, path: '/' });
    return page(res, 200, {
      title: 'Entra para conectar',
      body: `<h1>Entra a FlowDesk para conectar ${esc(r.name)}</h1><p>La tienda quiere enviar sus ventas a tu FlowDesk. Primero entra con tu cuenta ZERO; después vuelves aquí para aprobar.</p>
<p style="margin-top:22px"><a class="btn btn-primary" href="https://zerosolutions.cl/abrir/flowdesk">Entrar con mi cuenta ZERO</a></p>`,
    });
  }
  const { rows: [ws] } = await query('SELECT name FROM workspaces WHERE id = $1', [user.workspace_id]);
  const owner = user.role === 'owner';
  const hidden = ['tienda', 'volver', 'estado', 'desafio']
    .map((k) => `<input type="hidden" name="${k}" value="${esc(k === 'tienda' ? r.name : k === 'volver' ? r.backRaw : k === 'estado' ? r.state : r.challenge)}">`)
    .join('');
  return page(res, 200, {
    title: `Conectar ${r.name}`,
    body: `<h1>¿Conectar ${esc(r.name)} a tu FlowDesk?</h1>
<p>La tienda en <b>${esc(r.origin)}</b> quiere enviar sus ventas a <b>${esc(ws?.name ?? 'tu espacio')}</b>. Podrá:</p>
<ul>${PERMISSIONS.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
<p class="hint" style="margin-top:16px">No ve tus otros leads ni tus notas. Puedes desconectarla cuando quieras en Configuración; las ventas que ya llegaron se quedan.</p>
${owner
    ? `<form method="post" action="conectar">${hidden}<button class="btn btn-primary" name="decision" value="conectar">Conectar tienda</button><button class="btn" name="decision" value="cancelar">No conectar</button></form>`
    : '<p class="hint" style="margin-top:16px"><b>Solo la persona dueña del espacio puede conectar tiendas.</b></p>'}
<p class="hint" style="text-align:center;margin-top:14px">Entraste como ${esc(user.email)}</p>`,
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
  if (r.error) return page(res, 400, { title: 'No se pudo conectar', body: `<h1>No se pudo conectar</h1><p>${esc(r.error)}</p>` });
  const user = await sessionUser(req);
  if (!user || user.role !== 'owner') {
    return page(res, 403, { title: 'No se pudo conectar', body: '<h1>No se pudo conectar</h1><p>Entra con la cuenta dueña del espacio y vuelve a intentarlo desde la tienda.</p>' });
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
