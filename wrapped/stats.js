/* Reads a TikTok data export (.json or .zip) and turns it into yearly stats. Runs only in the browser: no network. */
(function (root) {
  'use strict';

  class ExportError extends Error {}

  // ---------- File reading ----------

  async function inflate(bytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new ExportError('Este navegador no puede abrir el ZIP. Descomprímelo y sube el archivo .json que trae adentro.');
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function unzip(buffer) {
    const view = new DataView(buffer);
    const bytes = new Uint8Array(buffer);
    let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
    }
    if (end < 0) throw new ExportError('El ZIP está incompleto o dañado. Vuelve a descargarlo desde TikTok.');
    const files = [];
    let p = view.getUint32(end + 16, true);
    for (let n = view.getUint16(end + 10, true); n > 0; n--) {
      const nameLength = view.getUint16(p + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLength));
      files.push({
        name,
        encrypted: (view.getUint16(p + 8, true) & 1) === 1,
        method: view.getUint16(p + 10, true),
        size: view.getUint32(p + 20, true),
        offset: view.getUint32(p + 42, true),
      });
      p += 46 + nameLength + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    }
    const wanted = files.filter((f) => /\.json$/i.test(f.name) && !/__MACOSX/.test(f.name));
    if (!wanted.length) {
      throw new ExportError(files.some((f) => /\.(txt|html)$/i.test(f.name))
        ? 'Este archivo viene en formato TXT. Pide tus datos otra vez y elige JSON como formato.'
        : 'El ZIP no trae ningún archivo .json de TikTok.');
    }
    const texts = [];
    for (const f of wanted) {
      if (f.encrypted) throw new ExportError('El ZIP tiene contraseña. Descomprímelo y sube el .json.');
      const start = f.offset + 30 + view.getUint16(f.offset + 26, true) + view.getUint16(f.offset + 28, true);
      const raw = bytes.subarray(start, start + f.size);
      texts.push(new TextDecoder().decode(f.method === 0 ? raw : await inflate(raw)));
    }
    return texts;
  }

  async function readFile(file) {
    const buffer = await file.arrayBuffer();
    const head = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
    const isZip = head[0] === 0x50 && head[1] === 0x4b;
    const texts = isZip ? await unzip(buffer) : [new TextDecoder().decode(buffer)];
    return texts.map((text) => {
      try {
        return JSON.parse(text.replace(/^\uFEFF/, ''));
      } catch {
        throw new ExportError(/^\s*(Date|Fecha)\s*:/m.test(text.slice(0, 5000))
          ? 'Este archivo está en formato TXT. Pide tus datos otra vez y elige JSON como formato.'
          : 'No pudimos leer el archivo como JSON. Sube el que te entregó TikTok, sin modificar.');
      }
    });
  }

  // ---------- Normalizing ----------

  // TikTok writes dates in UTC. Everything is shown in the viewer's time zone.
  function parseDate(value) {
    const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/.exec(value || '');
    return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : NaN;
  }

  function field(row, ...names) {
    for (const key in row) if (names.includes(key.toLowerCase())) return row[key];
    return undefined;
  }

  // Section names changed over the years ("Activity" / "Your Activity"), so lists are found by path, not by a fixed route.
  const LISTS = [
    ['watch', /(browsing|watch) history.*\/videolist$/i],
    ['posts', /(^|\/)(posts?|videos?)\/.*videolist$/i],
    ['likes', /\/itemfavoritelist$/i],
    ['favorites', /\/favoritevideolist$/i],
    ['comments', /\/commentslist$/i],
    ['searches', /\/searchlist$/i],
    ['shares', /\/sharehistorylist$/i],
  ];

  function normalize(documents) {
    const data = { user: '', watch: [], posts: [], likes: [], favorites: [], comments: [], searches: [], shares: [], messages: [] };
    const chats = new Map();

    const walk = (node, path) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        const list = LISTS.find(([, pattern]) => pattern.test(path));
        if (list) {
          for (const row of node) {
            const t = parseDate(field(row, 'date'));
            if (!Number.isNaN(t)) data[list[0]].push({ t, row });
          }
        }
        return;
      }
      for (const key in node) {
        const value = node[key];
        if (/^chathistory$/i.test(key.replace(/ /g, '')) && value && !Array.isArray(value)) {
          for (const title in value) {
            if (Array.isArray(value[title])) {
              const name = title.replace(/^chat history with\s*/i, '').replace(/:\s*$/, '');
              chats.set(name, (chats.get(name) || []).concat(value[title]));
            } else walk(value[title], `${path}/${key}/${title}`);
          }
          continue;
        }
        if (/^profilemap$/i.test(key) && value) data.user = String(field(value, 'username') || data.user);
        walk(value, `${path}/${key}`);
      }
    };
    documents.forEach((doc) => walk(doc, ''));

    for (const [name, rows] of chats) {
      for (const row of rows) {
        const t = parseDate(field(row, 'date'));
        if (!Number.isNaN(t)) data.messages.push({ t, name, row, mine: field(row, 'from') === data.user });
      }
    }
    // Two downloads can overlap: the same row on the same second counts once.
    if (documents.length > 1) {
      for (const key of [...LISTS.map(([name]) => name), 'messages']) {
        const seen = new Set();
        data[key] = data[key].filter((item) => {
          const id = `${item.t}|${JSON.stringify(item.row)}${item.name || ''}`;
          return seen.has(id) ? false : seen.add(id);
        });
      }
    }
    for (const key of ['watch', 'likes', 'comments', 'posts']) data[key].sort((a, b) => a.t - b.t);
    if (!data.watch.length) {
      throw new ExportError(data.likes.length || data.comments.length || data.user
        ? 'El archivo es de TikTok, pero no trae tu historial de videos. Pide los datos otra vez con «Seleccionar todo».'
        : 'Este JSON no parece ser la descarga de datos de TikTok.');
    }
    return data;
  }

  function years(data) {
    const count = new Map();
    for (const v of data.watch) {
      const y = new Date(v.t).getFullYear();
      count.set(y, (count.get(y) || 0) + 1);
    }
    return [...count].sort((a, b) => b[0] - a[0]).map(([year, videos]) => ({ year, videos }));
  }

  // In early January the new year is almost empty: the finished one is the recap people want.
  function defaultYear(data) {
    const [last, previous] = years(data);
    return previous && previous.year === last.year - 1 && last.videos < previous.videos * 0.1 ? previous.year : last.year;
  }

  // ---------- Stats ----------

  const DAY = 86400000;
  const SESSION_GAP = 5 * 60; // seconds without a new video that end a session
  const VIDEO_CAP = 3 * 60;   // most seconds counted for one video
  const LAST_VIDEO = 15;      // the last video of a session has no next one to measure against
  const THUMB_METERS = 0.09;  // one swipe

  const dayKey = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

  function top(items, limit) {
    const count = new Map();
    for (const item of items) count.set(item, (count.get(item) || 0) + 1);
    return [...count].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([name, times]) => ({ name, count: times }));
  }

  const NOUNS = { NM: 'Búho', NP: 'Murciélago', DM: 'Maratonista', DP: 'Colibrí' };
  const ADJECTIVES = { RS: 'desatado', RO: 'sigiloso', TS: 'sociable', TO: 'contemplativo' };

  const typeName = (code) => `${NOUNS[code.slice(0, 2)]} ${ADJECTIVES[code.slice(2)]}`;
  function typeOf(s) {
    const interactions = (s.likes + s.comments + s.shares + s.favorites) / s.videos;
    const perSession = s.seconds / s.sessions / 60;
    const perVideo = s.seconds / s.videos;
    const traits = [
      s.nightShare >= 0.2
        ? { letter: 'N', name: 'Nocturno', why: `${Math.round(s.nightShare * 100)}% de tu scroll es después de las 23:00` }
        : { letter: 'D', name: 'Diurno', why: `${Math.round((1 - s.nightShare) * 100)}% de tu scroll es antes de las 23:00` },
      perSession >= 15
        ? { letter: 'M', name: 'Maratonista', why: `${Math.round(perSession)} min por sesión` }
        : { letter: 'P', name: 'De picoteo', why: `${Math.max(1, Math.round(perSession))} min por sesión` },
      perVideo < 18
        ? { letter: 'R', name: 'Rápido', why: `${Math.round(perVideo)} segundos por video` }
        : { letter: 'T', name: 'Tranquilo', why: `${Math.round(perVideo)} segundos por video` },
      interactions >= 0.03
        ? { letter: 'S', name: 'Sociable', why: `reaccionas a ${Math.round(interactions * 100)} de cada 100 videos` }
        : { letter: 'O', name: 'Observador', why: 'miras mucho y reaccionas poco' },
    ];
    const code = traits.map((t) => t.letter).join('');
    return { code, traits, name: typeName(code) };
  }

  // A game, not a measurement: more night scrolling, speed and volume make you "younger".
  function ageOf(s) {
    const perVideo = s.seconds / s.videos;
    const age = 34 - Math.min(14, s.perDay / 45) - s.nightShare * 22 + Math.max(-8, Math.min(30, (perVideo - 16) * 1.5));
    return Math.round(Math.max(13, Math.min(78, age)));
  }

  function compute(data, year) {
    const from = new Date(year, 0, 1).getTime();
    const to = new Date(year + 1, 0, 1).getTime();
    const inYear = (list) => list.filter((x) => x.t >= from && x.t < to);
    const watch = inYear(data.watch);
    const likes = inYear(data.likes);
    const comments = inYear(data.comments);
    const s = {
      user: data.user, year,
      videos: watch.length, allVideos: data.watch.length,
      likes: likes.length, allLikes: data.likes.length,
      comments: comments.length, allComments: data.comments.length,
      favorites: inYear(data.favorites).length,
      shares: inYear(data.shares).length,
      hours: new Array(24).fill(0),
      days: new Map(),
    };

    s.first = new Date(watch[0].t);
    s.last = new Date(watch[watch.length - 1].t);
    const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    s.spanDays = Math.round((midnight(s.last) - midnight(s.first)) / DAY) + 1;
    s.partial = midnight(s.first) - from > 7 * DAY;
    s.perDay = Math.round(s.videos / s.spanDays);

    let seconds = 0;
    let sessions = 0;
    let night = 0;
    let latest = null;
    const nights = new Set();
    let session = null;
    let record = null;
    const close = () => {
      session.seconds += LAST_VIDEO;
      seconds += session.seconds;
      sessions++;
      if (!record || session.seconds > record.seconds) record = session;
    };
    for (const { t } of watch) {
      const d = new Date(t);
      const hour = d.getHours();
      const key = dayKey(d);
      s.hours[hour]++;
      s.days.set(key, (s.days.get(key) || 0) + 1);
      if (hour >= 23 || hour < 5) night++;
      if (hour < 5) {
        nights.add(key);
        const minute = hour * 3600 + d.getMinutes() * 60 + d.getSeconds();
        if (!latest || minute > latest.minute) latest = { minute, date: d };
      }
      const gap = session ? (t - session.end) / 1000 : Infinity;
      if (gap > SESSION_GAP) {
        if (session) close();
        session = { start: t, end: t, seconds: 0, videos: 1 };
      } else {
        session.seconds += Math.min(gap, VIDEO_CAP);
        session.end = t;
        session.videos++;
      }
    }
    close();
    record.likes = likes.filter((l) => l.t >= record.start && l.t <= record.end + 60000).length;

    Object.assign(s, { seconds, sessions, record, latest, nights: nights.size, nightShare: night / s.videos });
    s.minutes = Math.round(seconds / 60);
    s.activeDays = s.days.size;
    s.km = (s.videos * THUMB_METERS) / 1000;
    s.peakHour = s.hours.indexOf(Math.max(...s.hours));
    const [topKey, topCount] = [...s.days].reduce((a, b) => (b[1] > a[1] ? b : a));
    s.topDay = { date: new Date(Math.floor(topKey / 10000), Math.floor(topKey / 100) % 100 - 1, topKey % 100), videos: topCount };

    const messages = inYear(data.messages);
    s.messages = messages.length;
    s.topChats = top(messages.map((m) => m.name), 3);
    const searches = inYear(data.searches).map((x) => String(field(x.row, 'searchterm') || '').trim().toLowerCase()).filter(Boolean);
    s.searches = searches.length;
    s.topSearches = top(searches, 3);

    const texts = comments.map((c) => String(field(c.row, 'comment') || '').trim()).filter(Boolean);
    const emoji = top(texts.flatMap((text) => text.match(/\p{Extended_Pictographic}/gu) || []), 1)[0];
    s.topEmoji = emoji ? emoji.name : '';
    s.topComment = top(texts.filter((text) => text.length <= 60), 1)[0] || null;

    const posts = inYear(data.posts).map((p) => ({ date: new Date(p.t), likes: parseInt(String(field(p.row, 'likes') || '0').replace(/\D/g, ''), 10) || 0 }));
    s.posts = posts.length;
    s.bestPost = posts.reduce((a, b) => (b.likes > (a ? a.likes : 0) ? b : a), null);

    s.type = typeOf(s);
    s.age = ageOf(s);
    return s;
  }

  // What an account stores: figures only. Chat names, searches and comment texts never leave the browser.
  const NUMBERS = ['year', 'videos', 'allVideos', 'likes', 'allLikes', 'comments', 'allComments', 'favorites', 'shares', 'spanDays', 'perDay', 'seconds', 'sessions', 'nights', 'nightShare', 'minutes', 'activeDays', 'km', 'peakHour', 'messages', 'searches', 'posts'];
  function pack(s) {
    const out = { v: 1, user: s.user, partial: s.partial, first: +s.first, last: +s.last, hours: s.hours, days: [...s.days], topEmoji: s.topEmoji };
    for (const key of NUMBERS) out[key] = s[key];
    out.record = s.record;
    out.latest = s.latest && { minute: s.latest.minute, date: +s.latest.date };
    out.topDay = { date: +s.topDay.date, videos: s.topDay.videos };
    out.bestPost = s.bestPost && { date: +s.bestPost.date, likes: s.bestPost.likes };
    return out;
  }
  function unpack(saved) {
    const n = (value) => Number(value) || 0;
    const s = { user: String(saved.user || ''), partial: Boolean(saved.partial), topEmoji: String(saved.topEmoji || '').slice(0, 8), topChats: [], topSearches: [], topComment: null };
    for (const key of NUMBERS) s[key] = n(saved[key]);
    s.first = new Date(n(saved.first));
    s.last = new Date(n(saved.last));
    s.hours = Array.from({ length: 24 }, (_, i) => n(saved.hours[i]));
    s.days = new Map(saved.days.map(([key, count]) => [n(key), n(count)]));
    s.record = { start: n(saved.record.start), end: n(saved.record.end), seconds: n(saved.record.seconds), videos: n(saved.record.videos), likes: n(saved.record.likes) };
    s.latest = saved.latest ? { minute: n(saved.latest.minute), date: new Date(n(saved.latest.date)) } : null;
    s.topDay = { date: new Date(n(saved.topDay.date)), videos: n(saved.topDay.videos) };
    s.bestPost = saved.bestPost ? { date: new Date(n(saved.bestPost.date)), likes: n(saved.bestPost.likes) } : null;
    s.type = typeOf(s);
    s.age = ageOf(s);
    return s;
  }

  root.WrappedStats = { typeName, pack, unpack, ExportError, readFile, normalize, years, defaultYear, compute, dayKey };
})(typeof window === 'undefined' ? globalThis : window);
