/* Home, story player and share images. */
(function () {
  'use strict';

  const Stats = window.WrappedStats, Fx = window.WrappedFx, Art = window.WrappedArt, Account = window.WrappedAccount;
  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WIDE = 'Archivo, "Arial Black", sans-serif', SERIF = 'Fraunces, Georgia, serif', TEXT = 'Inter, sans-serif', BUBBLE = 'Fredoka, "Arial Rounded MT Bold", sans-serif';
  const RED = '#FE2C55', CYAN = '#25F4EE', LIME = '#E8F032';

  // ---------- Formatting ----------

  const num = (n, digits = 0) => n.toLocaleString('es-CL', { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: 'always' });
  const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;
  const date = (d, options) => new Intl.DateTimeFormat('es-CL', options).format(d);
  const dayMonth = (d) => date(d, { day: 'numeric', month: 'long' });
  const weekday = (d) => date(d, { weekday: 'long' });
  const clock = (seconds) => `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}`;
  const duration = (seconds) => {
    const m = Math.round(seconds / 60);
    return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;
  };

  // ---------- Stories ----------

  const state = { data: null, stats: null, demo: false, hidden: false, slides: [], index: 0, elapsed: 0, paused: false, open: false };
  const mask = (name) => (state.hidden ? `${[...name][0] || ''}•••••` : name);
  const len = (text) => Math.max(3, [...String(text)].reduce((n, c) => n + (/[.,: ]/.test(c) ? 0.45 : 1), 0));
  const big = (text, extra = '') => `<p class="num" style="--len:${len(text)};--d:1"><span class="v" aria-hidden="true">${esc(text)}</span>${extra}<span class="sr">${esc(text)}</span></p>`;
  const stick = (text, d, r) => `<p class="stick" style="--d:${d};--r:${r}deg">${esc(text)}</p>`;

  function count(el, value, format, onValue) {
    if (calm) { if (onValue) onValue(value); return; }
    const stops = (onValue ? [500, 2000, 10000].filter((n) => n < value * 0.8) : []).concat(value);
    const leg = stops.length > 1 ? 1100 : 1700, hold = stops.length > 1 ? 350 : 0;
    const start = performance.now() + 250;
    const tick = (now) => {
      if (!el.isConnected) return;
      const t = Math.max(0, now - start);
      const i = Math.min(stops.length - 1, Math.floor(t / (leg + hold)));
      const k = Math.min(1, (t - i * (leg + hold)) / leg);
      const from = i ? stops[i - 1] : 0;
      const v = from + (stops[i] - from) * (1 - (1 - k) ** 3.2);
      el.textContent = format(v);
      if (onValue) onValue(v);
      if (i < stops.length - 1 || k < 1) requestAnimationFrame(tick);
    };
    el.textContent = format(0);
    requestAnimationFrame(tick);
  }

  function putBalloons(host, text, width) {
    const b = Fx.balloons(text, Math.min(230, Math.round(1150 / len(text))), BUBBLE);
    host.style.aspectRatio = `${b.width} / ${b.height}`;
    host.style.width = `min(${width}cqw, ${Math.round((b.width / b.height) * 24)}cqh)`;
    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', text);
    b.glyphs.forEach((g, i) => {
      g.canvas.style.cssText = `left:${(g.x / b.width) * 100}%;top:${(g.y / b.height) * 100}%;--i:${i};--r:${g.tilt}deg`;
      host.append(g.canvas);
    });
  }

  const TILES = ['linear-gradient(135deg,#ff6b8f,#a4123c)', 'linear-gradient(135deg,#ffb256,#c4551a)', 'linear-gradient(135deg,#5c6cff,#25127a)'];
  const podium = (rows, unit) => `<div class="tops" style="--d:1">${rows.map((r, i) => `<div class="pop" style="--d:${i + 1}"><span class="tile" style="--z:${[29, 23, 19][i]};background:${TILES[i]}">${esc(([...r.name][0] || '').toUpperCase())}${Art.CROWNS[i]}</span><span class="who">${esc(mask(r.name))}</span><span class="n">${num(r.count)}<small>${unit}</small></span></div>`).join('')}</div>
    <button type="button" class="hide" data-hide style="--d:5"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${state.hidden ? '' : '<path d="M4 4l16 16"/>'}</svg>${state.hidden ? 'Mostrar nombres' : 'Ocultar nombres'}</button>`;

  function heat(s) {
    const first = new Date(s.first.getFullYear(), s.first.getMonth(), s.first.getDate());
    const cells = Array((first.getDay() + 6) % 7).fill('<b></b>');
    for (const d = new Date(first); d <= s.last; d.setDate(d.getDate() + 1)) {
      const n = s.days.get(Stats.dayKey(d)) || 0;
      cells.push(`<i ${Stats.dayKey(d) === Stats.dayKey(s.topDay.date) ? 'class="on"' : `style="--a:${(0.08 + 0.92 * (n / s.topDay.videos) ** 0.6).toFixed(2)}"`}></i>`);
    }
    return `<div class="cal" style="--d:3" aria-hidden="true">${cells.join('')}</div>`;
  }

  function ageLine(age) {
    if (age < 18) return 'Tu pulgar todavía anda en el recreo';
    if (age < 25) return 'Con energía de sobra y cero horario';
    if (age < 35) return 'Ya dices «uno más y a dormir»';
    if (age < 50) return 'Ves los videos hasta el final, con calma';
    return 'Scroll pausado, con café y lentes';
  }

  function tiles(s) {
    const list = [
      ['Videos', num(s.videos), `${num(s.perDay)} al día`, LIME, '#15160a'],
      ['Tiempo', `${num(Math.round(s.seconds / 3600))}h`, `${num(s.seconds / 86400, 1)} días completos`, '#FFC4A8', '#1b1210'],
      ['Hora peak', `${s.peakHour}:00`, `${Math.round(s.nightShare * 100)}% de noche`, '#38BDF8', '#08202d'],
      ['Maratón récord', duration(s.record.seconds), dayMonth(new Date(s.record.start)), '#7C35EA', '#fff'],
      ['Likes', num(s.likes), s.allLikes > s.likes ? `${num(s.allLikes)} en total` : `1 cada ${num(Math.round(s.videos / Math.max(1, s.likes)))} videos`, '#E11D48', '#fff'],
      ['Comentarios', num(s.comments), s.topEmoji ? `emoji favorito ${s.topEmoji}` : `en ${s.year}`, '#FDF0D5', '#1b1210'],
    ];
    return list.map(([label, value, note, bg, ink]) => ({ label, value, note, bg, ink }));
  }

  function buildSlides(s) {
    const y = s.year, slides = [];
    const add = (slide) => slides.push(slide);
    const at = s.user ? `@${s.user}` : '';
    const range = `${dayMonth(s.first)} al ${dayMonth(s.last)} de ${y}`;

    add({
      scene: 4, cls: 'intro',
      html: `<p>${at ? `${esc(at)},<br>` : ''}tu año en TikTok,</p><b aria-label="${y}">${[...String(y)].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</b><p class="w" style="--d:7">wrapped.</p><small style="--d:10">Del ${range}<br>Toca a la derecha para seguir, a la izquierda para volver</small>`,
      enter: () => (calm ? null : Fx.confetti($('confetti'))),
      card: { top: 'Tu año en TikTok,', value: String(y), unit: 'wrapped.', sub: `Del ${range}`, color: '#fff', font: WIDE },
    });
    add({
      three: 'videos', stage: '#101012', cls: 'wave', style: `--c:${CYAN}`,
      html: `<p class="k">Este año viste</p>${big(num(s.videos))}<p class="unit big" style="--d:2">videos</p><p class="sub" style="--d:4">Cerca de <b>${num(s.perDay)}</b> al día.</p>`,
      enter: (el) => count(el.querySelector('.v'), s.videos, (v) => num(Math.round(v))),
      card: { top: 'Este año viste', value: num(s.videos), unit: 'videos', sub: `Cerca de ${num(s.perDay)} al día.`, color: CYAN, font: WIDE },
    });
    const days = s.seconds / 86400;
    const since = s.partial ? ` Tu archivo de TikTok parte el ${dayMonth(s.first)}, así que contamos desde ahí.` : '';
    const fullDays = days >= 1 ? `Son ${num(days, 1)} días completos de TikTok.` : `Son ${num(s.seconds / 3600, 1)} horas de TikTok.`;
    add({
      scene: 2, cls: 'wave', style: `--c:${RED}`, time: 12000,
      html: `${big(num(s.minutes))}<p class="unit" style="--d:1">minutos de scroll</p><p class="sub" style="--d:5;color:${CYAN}">${fullDays}${since}</p>`,
      enter: (el) => count(el.querySelector('.v'), s.minutes, (v) => num(Math.round(v)), (v) => {
        const done = v >= s.minutes;
        el.style.setProperty('--c', done || v > 5000 ? RED : v > 700 ? CYAN : '#C9FBFA');
        el.querySelector('.unit').textContent = done || v > 5000 ? 'minutos de scroll' : v > 700 ? 'y sigue subiendo' : v > 420 ? 'son muchos minutos' : 'minutos';
      }),
      card: { top: `Mi ${y} en TikTok`, value: num(s.minutes), unit: 'minutos de scroll', sub: fullDays, color: RED, font: WIDE },
    });
    const far = s.km >= 1, meters = s.km * 1000, towers = meters / 330;
    const distance = far ? num(s.km, 1) : num(Math.round(meters));
    const eiffel = (n) => (n < 1 ? `${Math.round(n * 100)}% de la torre Eiffel` : n < 1.05 ? 'Una torre Eiffel' : `${num(n, n < 10 ? 1 : 0)} torres Eiffel`);
    const MARKS = [[828, 'Ya pasaste el Burj Khalifa, el edificio más alto del mundo'], [2430, 'Ya vas más alto que Machu Picchu y sus nubes'], [6893, 'Ya pasaste el Ojos del Salado, el volcán más alto del mundo'], [8849, 'Ya pasaste la cumbre del Everest'], [11000, 'Ya vas más alto que un avión comercial'], [39000, 'Ya pasaste el salto de Felix Baumgartner desde la estratosfera'], [100000, 'Ya estás en el espacio']];
    const passed = (m) => (MARKS.filter(([at]) => m >= at).pop() || [0, 'Tu pulgar sube 9 centímetros con cada video'])[1];
    add({
      three: 'tower', stage: '#150d2b', cls: 'wave tower', time: 17000,
      html: `<p class="k">Tu pulgar subió</p>${big(distance, `<small>${far ? 'km' : 'm'}</small>`)}<p class="times" style="--d:2">${eiffel(towers)}</p><p class="sub" style="--d:3">${passed(meters)}</p>`,
      options: (el) => ({
        meters,
        onProgress(k) {
          if (calm || !el.isConnected || el.dataset.k === String(k)) return;
          el.dataset.k = k;
          el.querySelector('.v').textContent = far ? num(s.km * k, 1) : num(Math.round(meters * k));
          el.querySelector('.times').textContent = k < 1 ? `Torre ${num(Math.floor(towers * k) + 1)} de ${num(Math.ceil(towers))}` : eiffel(towers);
          el.querySelector('.sub').textContent = passed(meters * k + 0.01);
        },
      }),
      card: { top: 'Mi pulgar subió', value: `${distance} ${far ? 'km' : 'm'}`, unit: eiffel(towers), sub: passed(meters), color: '#fff', ink: '#fff', font: WIDE, low: true },
    });

    const hours = Math.round(s.seconds / 3600);
    const shifts = Math.round(s.seconds / 3600 / 8);
    const work = shifts >= 2 ? `Alcanza para ${num(shifts)} jornadas de trabajo de 8 horas` : 'Tranquilo: ni una semana de trabajo';
    add({
      cls: 'flat', bg: '#FFC4A8', ink: '#1B1210', light: true,
      html: `<p class="sub">En ${y} pasaste</p>${big(`${num(hours)}h`)}<p class="sub" style="--d:2">mirando TikTok.</p><div class="trio" style="--d:3"><p><b>${num(days, 1)}</b><span>días completos</span></p><p><b>${num(Math.round(s.seconds / 60 / s.spanDays))}m</b><span>al día</span></p><p><b>${num(s.sessions)}</b><span>${s.sessions === 1 ? 'sesión' : 'sesiones'}</span></p></div>${stick(work, 5, -2)}`,
      enter: (el) => count(el.querySelector('.v'), hours, (v) => `${num(Math.round(v))}h`),
      card: { top: `En ${y} pasé`, value: `${num(hours)}h`, unit: 'mirando TikTok.', sub: work, color: '#1B1210', bg: '#FFC4A8', font: SERIF },
    });
    const r = s.record, rDate = new Date(r.start);
    add({
      cls: 'flat', bg: '#7C35EA', ink: '#fff',
      html: `<p class="tag">Tu maratón récord</p><div style="color:${LIME};--d:1">${big(duration(r.seconds))}</div><p class="sub" style="--d:2">sin parar, un ${weekday(rDate)}<br><b>${dayMonth(rDate)}</b></p>${stick(plural(r.videos, 'video', 'videos'), 4, -3)}${r.likes ? stick(`${plural(r.likes, 'like', 'likes')} en el camino`, 5, 2) : ''}`,
      card: { top: 'Mi maratón récord', value: duration(r.seconds), unit: 'sin parar', sub: `${plural(r.videos, 'video', 'videos')} el ${dayMonth(rDate)}`, color: LIME, ink: '#fff', bg: '#7C35EA', font: SERIF },
    });
    if (s.latest) {
      const l = s.latest, pct = Math.round(s.nightShare * 100);
      add({
        three: 'moon', stage: 'linear-gradient(#07060d,#1b1140)', cls: 'flat night', bg: '#0A0A0C', ink: '#fff',
        html: `<p class="sub">Tu scroll más trasnochado</p><div style="color:${LIME};--d:1">${big(clock(l.minute))}</div><p class="sub" style="--d:2">la madrugada del ${weekday(l.date)} ${dayMonth(l.date)}</p>${stick(`${plural(s.nights, 'noche', 'noches')} después de medianoche`, 4, -3)}${pct ? stick(`${pct}% de tu scroll es después de las 23:00`, 5, 2) : ''}`,
        card: { top: 'Mi scroll más trasnochado', value: clock(l.minute), unit: `${dayMonth(l.date)}`, sub: `${plural(s.nights, 'noche', 'noches')} después de medianoche`, color: LIME, ink: '#fff', bg: '#0F0A20', font: SERIF, low: true },
      });
    }
    const peak = Math.max(...s.hours), share = Math.round((peak / s.videos) * 100);
    add({
      cls: 'flat', bg: '#38BDF8', ink: '#08202D', light: true,
      html: `<p class="tag">Tu hora peak</p>${big(`${s.peakHour}:00`)}<p class="sub" style="--d:2">A esa hora viste ${plural(peak, 'video', 'videos')},<br>el ${share}% de tu año.</p><div class="bars" style="--d:3" aria-hidden="true">${s.hours.map((n, i) => `<i ${i === s.peakHour ? 'class="on"' : ''} style="--h:${n / peak};--i:${i}"></i>`).join('')}</div><div class="axis" style="--d:4" aria-hidden="true"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div>`,
      card: { top: 'Mi hora peak', value: `${s.peakHour}:00`, unit: '', sub: `${share}% de mi TikTok pasa a esa hora`, color: '#08202D', bg: '#38BDF8', font: SERIF, bars: s.hours },
    });
    const dDate = date(s.topDay.date, { day: 'numeric', month: 'short' }).replace('.', '').replace('-', ' ');
    add({
      cls: 'flat', bg: LIME, ink: '#17190A', light: true,
      html: `<p class="tag">Tu día más intenso</p>${big(dDate)}<p class="sub" style="--d:2">Un ${weekday(s.topDay.date)} con <b>${plural(s.topDay.videos, 'video', 'videos')}</b>.</p>${heat(s)}<p class="sub" style="--d:4;font-size:calc(var(--u)*3.8)">Abriste TikTok ${num(s.activeDays)} de ${plural(s.spanDays, 'día', 'días')}</p>`,
      card: { top: 'Mi día más intenso', value: dDate, unit: plural(s.topDay.videos, 'video', 'videos'), sub: `Abrí TikTok ${num(s.activeDays)} de ${plural(s.spanDays, 'día', 'días')}`, color: '#17190A', bg: LIME, font: SERIF },
    });

    if (s.likes) {
      const every = Math.round(s.videos / s.likes);
      const pace = every >= 2 ? `Uno cada ${num(every)} videos` : 'Casi uno por video';
      add({
        three: 'hearts', stage: 'radial-gradient(circle at 50% 35%,#24161c,#0a0a0b 70%)', cls: 'dark likes', bg: '#0A0A0B', ink: '#fff',
        html: `<div class="check back-art"></div><span class="scrib" style="right:9cqw;top:14cqh;--d:5">¡wow!</span><p class="k">Repartiste</p><div class="balloons" data-text="${num(s.likes)}"></div><p class="k" style="--d:2">${s.likes === 1 ? 'like' : 'likes'} este año</p><p class="k" style="--d:4;margin-top:3cqh;font-size:calc(var(--u)*6.6)">${pace}</p>${Art.CROWD}`,
        balloons: 86,
        card: { top: 'Repartí', chrome: num(s.likes), unit: 'likes este año', sub: pace, art: ['crowd', 0, 1230, 1080, 513], y: 520, scale: 1.25, color: '#fff', bg: '#0A0A0B', font: WIDE },
      });
    }
    if (s.topChats.length) {
      add({
        cls: 'dark', bg: '#0A0A0B', ink: '#fff', names: true,
        html: () => `<p class="k">Con quienes más hablaste</p>${podium(s.topChats, 'mensajes')}`,
        card: () => ({ top: 'Con quienes más hablé', rows: s.topChats.map((c) => [mask(c.name), num(c.count)]), sub: `${plural(s.messages, 'mensaje', 'mensajes')} en ${y}`, color: '#fff', bg: '#0A0A0B', font: WIDE }),
      });
    }
    if (s.topSearches.length) {
      add({
        cls: 'dark', bg: '#0A0A0B', ink: '#fff', names: true,
        html: () => `<p class="k">Lo que más buscaste</p>${podium(s.topSearches, 'veces')}`,
        card: () => ({ top: 'Lo que más busqué', rows: s.topSearches.map((c) => [mask(c.name), num(c.count)]), sub: `${plural(s.searches, 'búsqueda', 'búsquedas')} en ${y}`, color: '#fff', bg: '#0A0A0B', font: WIDE }),
      });
    }
    const original = s.bestPost
      ? { line: `Tu video más querido, del ${dayMonth(s.bestPost.date)}`, n: s.bestPost.likes, unit: s.bestPost.likes === 1 ? 'like recibido' : 'likes recibidos' }
      : s.topComment && s.topComment.count > 1 ? { line: `«${s.topComment.name}»`, n: s.topComment.count, unit: 'veces lo comentaste' } : null;
    if (original) {
      add({
        cls: 'dark', bg: '#0A0A0B', ink: '#fff',
        html: `<div class="lights back-art"></div><p class="k">Un original, hecho por ti</p><div class="frame" style="--d:1">${Art.FRAME}</div><p class="sub" style="--d:3">${esc(original.line)}</p><div class="balloons" data-text="${num(original.n)}"></div><p class="k" style="--d:5;font-size:calc(var(--u)*4.6)">${original.unit}</p>`,
        balloons: 52,
        card: { top: 'Un original, hecho por mí', chrome: num(original.n), unit: original.unit, sub: original.line.replace(/^Tu /, 'Mi '), art: ['frame', 190, 330, 700, 700], y: 1080, color: '#fff', bg: '#0A0A0B', font: WIDE },
      });
    }
    add({
      cls: 'dark', bg: '#0A0A0B', ink: '#fff',
      html: `<p class="k">Tu edad de scroll es</p><div class="bouquet" style="--d:1">${Art.bouquet()}<div class="balloons" data-text="${s.age}"></div></div><p class="k" style="--d:5;font-weight:500">${ageLine(s.age)}</p>`,
      balloons: 74,
      card: { top: 'Mi edad de scroll es', chrome: String(s.age), unit: '', sub: ageLine(s.age), art: ['bouquet', 40, 400, 1000, 1000], wide: 640, y: 690, after: 1390, color: '#fff', bg: '#0A0A0B', font: WIDE },
    });

    const colors = [[LIME, '#15160A'], ['#FFC4A8', '#1B1210'], ['#38BDF8', '#08202D'], ['#E11D48', '#fff']];
    add({
      cls: 'flat', bg: '#120C1F', ink: '#fff', time: 11000,
      html: `<p class="tag" style="color:${LIME}">Tu tipo de TikTok</p><p class="code" style="--d:1" aria-label="${s.type.code}">${[...s.type.code].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</p><p class="sub" style="--d:2;opacity:1"><b>${s.type.name}</b></p><div class="traits" style="--d:3">${s.type.traits.map((t, i) => `<div class="pop" style="--d:${i + 3};--b:${colors[i][0]};--f:${colors[i][1]}"><b>${t.letter}</b><span><strong>${t.name}</strong><span>${t.why}</span></span></div>`).join('')}</div>`,
      card: { top: 'Mi tipo de TikTok', value: s.type.code, unit: s.type.name, sub: s.type.traits.map((t) => t.name).join(', '), color: '#FDF0D5', ink: '#fff', bg: '#120C1F', font: SERIF },
    });
    const yearList = state.data ? Stats.years(state.data) : [];
    add({
      cls: 'sum', bg: '#0B0A10', ink: '#fff', last: true,
      html: `<div class="top"><span>${esc(at)}</span><span>${y} Wrapped</span></div><div class="me" style="--d:1"><b>${s.type.code}</b><span>${s.type.name}</span></div><div class="grid" style="--d:2">${tiles(s).map((t, i) => `<div class="pop" style="--d:${i + 2};--b:${t.bg};--f:${t.ink}">${t.label}<b style="--len:${len(t.value)}">${esc(t.value)}</b>${esc(t.note)}</div>`).join('')}</div><div class="row" style="--d:8"><button type="button" class="ghost" data-again>Ver otra vez</button><button type="button" class="ghost" data-exit>${state.demo ? 'Subir mis datos' : 'Subir otro archivo'}</button>${yearList.length > 1 ? `<label class="sr" for="year">Año</label><select id="year" class="ghost">${yearList.map((v) => `<option ${v.year === y ? 'selected' : ''}>${v.year}</option>`).join('')}</select>` : ''}</div>`,
      card: { summary: true },
    });
    return slides;
  }

  // ---------- Share images ----------

  function wrap(ctx, text, width) {
    const lines = [''];
    for (const word of text.split(' ')) {
      const test = `${lines[lines.length - 1]} ${word}`.trim();
      if (ctx.measureText(test).width > width && lines[lines.length - 1]) lines.push(word);
      else lines[lines.length - 1] = test;
    }
    return lines;
  }
  function fit(ctx, text, weight, font, size, width) {
    ctx.font = `${weight} ${size}px ${font}`;
    const w = ctx.measureText(text).width;
    if (w > width) ctx.font = `${weight} ${Math.floor((size * width) / w)}px ${font}`;
    return Math.min(size, (size * width) / w);
  }
  function box(ctx, x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function drawCard(canvas, slide, s) {
    const W = (canvas.width = 1080), H = (canvas.height = 1920);
    const ctx = canvas.getContext('2d');
    const c = typeof slide.card === 'function' ? slide.card() : slide.card;
    ctx.fillStyle = c.bg || '#101012';
    ctx.fillRect(0, 0, W, H);
    if (slide.scene !== undefined && scene) ctx.drawImage(snapshot(slide.scene), 0, 0, W, H);
    if (slide.three && three && three.active && state.open) {
      three.snapshot((image) => ctx.drawImage(image, 0, 0, W, H));
      if (c.low) {
        const shade = ctx.createLinearGradient(0, 900, 0, H);
        shade.addColorStop(0, '#0A062000'); shade.addColorStop(0.45, '#0A0620D9'); shade.addColorStop(1, '#0A0620');
        ctx.fillStyle = shade; ctx.fillRect(0, 900, W, H - 900);
      }
    }
    const shift = c.low ? 460 : 0;

    if (c.summary) {
      const glow = ctx.createRadialGradient(920, 150, 0, 920, 150, 1100);
      glow.addColorStop(0, '#3A1B6B'); glow.addColorStop(1, '#0B0A10');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
      fit(ctx, s.user ? `@${s.user}` : ' ', 700, TEXT, 42, 560); ctx.fillText(s.user ? `@${s.user}` : '', 70, 180);
      box(ctx, 700, 125, 310, 80, 40, LIME);
      ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.font = `700 38px ${TEXT}`; ctx.fillText(`${s.year} Wrapped`, 855, 179);
      ctx.textAlign = 'left'; ctx.fillStyle = LIME; ctx.font = `600 40px ${TEXT}`; ctx.fillText('Mi tipo de TikTok', 70, 320);
      ctx.fillStyle = '#FDF0D5'; ctx.font = `900 170px ${SERIF}`; ctx.fillText(s.type.code, 62, 490);
      const w = ctx.measureText(s.type.code).width;
      ctx.fillStyle = '#fff'; ctx.font = `700 48px ${TEXT}`;
      wrap(ctx, s.type.name, 900 - w).forEach((line, i, all) => ctx.fillText(line, 105 + w, 486 - (all.length - 1 - i) * 58));
      tiles(s).forEach((t, i) => {
        const x = 60 + (i % 2) * 490, y = 570 + Math.floor(i / 2) * 390;
        box(ctx, x, y, 470, 370, 48, t.bg);
        ctx.fillStyle = t.ink;
        ctx.font = `500 38px ${TEXT}`; ctx.fillText(t.label, x + 44, y + 88);
        fit(ctx, t.value, 900, SERIF, 108, 390); ctx.fillText(t.value, x + 42, y + 212);
        fit(ctx, t.note, 500, TEXT, 34, 390); ctx.fillText(t.note, x + 44, y + 300);
      });
    } else {
      const ink = c.ink || c.color, wide = c.font === WIDE;
      ctx.textAlign = 'center';
      ctx.fillStyle = ink;
      ctx.font = `600 54px ${wide ? WIDE : TEXT}`;
      if (c.rows) {
        ctx.fillText(c.top, W / 2, 460);
        c.rows.forEach(([name, n], i) => {
          const y = 590 + i * 280;
          box(ctx, 80, y, 920, 240, 56, ['#A4123C', '#C4551A', '#33239A'][i]);
          ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
          fit(ctx, name, 700, WIDE, 54, 520); ctx.fillText(name, 140, y + 138);
          ctx.textAlign = 'right'; ctx.font = `900 88px ${WIDE}`; ctx.fillText(n, 940, y + 150);
        });
        ctx.textAlign = 'center'; ctx.fillStyle = '#aaa7b1'; ctx.font = `500 44px ${TEXT}`; ctx.fillText(c.sub, W / 2, 1530);
      } else {
        ctx.fillText(c.top, W / 2, (c.scale ? 430 : c.art ? c.art[2] - 60 : 690) + shift);
        let y = 930 + shift;
        const picture = c.art && Art.PICTURES[c.art[0]];
        if (picture && picture.naturalWidth) ctx.drawImage(picture, ...c.art.slice(1));
        if (c.chrome) {
          const b = Fx.balloons(c.chrome, Math.min(330, Math.round(1500 / len(c.chrome))), BUBBLE);
          const k = Math.min(c.scale || (c.wide ? 3 : c.y ? 0.8 : 1.25), (c.wide || 940) / b.width), left = (W - b.width * k) / 2;
          for (const g of b.glyphs) ctx.drawImage(g.canvas, left + g.x * k, (c.y || 780) + g.y * k, g.canvas.width * k, g.canvas.height * k);
          y = c.after || (c.y || 780) + b.height * k - 20;
        } else {
          ctx.fillStyle = c.color;
          fit(ctx, c.value, 900, c.font, 270, 940);
          ctx.fillText(c.value, W / 2, y);
        }
        ctx.fillStyle = ink;
        if (c.unit) { fit(ctx, c.unit, 700, wide ? WIDE : TEXT, 62, 900); ctx.fillText(c.unit, W / 2, (y += 110)); }
        ctx.font = `500 46px ${TEXT}`;
        wrap(ctx, c.sub, 800).forEach((line, i) => ctx.fillText(line, W / 2, y + 120 + i * 64));
        if (c.bars) c.bars.forEach((n, i) => { const h = Math.max(6, (n / Math.max(...c.bars)) * 380); box(ctx, 92 + i * 37.5, 1600 - h, 30, h, 12, h > 379 ? ink : '#0C2C3F59'); });
      }
    }
    const mark = $('mark');
    if (mark.naturalWidth) {
      // Tinted by hand: Safari has no canvas filters.
      const flat = document.createElement('canvas'), tint = flat.getContext('2d');
      flat.width = mark.naturalWidth; flat.height = mark.naturalHeight;
      tint.drawImage(mark, 0, 0);
      tint.globalCompositeOperation = 'source-in';
      tint.fillStyle = slide.light ? '#000' : '#fff';
      tint.fillRect(0, 0, flat.width, flat.height);
      ctx.save();
      ctx.globalAlpha = slide.light ? 0.7 : 0.92;
      if (!slide.light) { ctx.shadowColor = '#000a'; ctx.shadowBlur = 10; }
      ctx.drawImage(flat, 60, 50, 360, (360 * flat.height) / flat.width);
      ctx.restore();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = c.summary ? '#fff' : c.ink || (c.bg ? c.color : '#fff');
    fit(ctx, 'x', 600, TEXT, 36, 900);
    ctx.fillText(state.demo || s === demoStats ? 'Datos de ejemplo' : c.summary || !s.user ? `Mi TikTok Wrapped ${s.year}` : `@${s.user} · TikTok Wrapped ${s.year}`, W / 2, 1810);
    return canvas;
  }

  // ---------- Background loop ----------

  const sceneCanvas = $('scene'), threeCanvas = $('three');
  let three = null, homeCards = null;
  let scene = Fx.createScene(sceneCanvas);
  if (scene) scene.still = calm;
  else sceneCanvas.hidden = true;
  let snapScene = null, snapCanvas = null;
  function snapshot(mode) {
    if (!snapCanvas) {
      snapCanvas = document.createElement('canvas');
      Object.defineProperties(snapCanvas, { clientWidth: { value: 349 }, clientHeight: { value: 620 } });
      snapScene = Fx.createScene(snapCanvas);
      if (!snapScene) return snapCanvas;
      snapScene.still = true;
    }
    snapScene.show(mode);
    snapScene.draw(performance.now());
    return snapCanvas;
  }

  let heroVisible = true, last = 0;
  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe($('hero'));
  function loop(now) {
    const slide = state.slides[state.index];
    const delta = Math.min(100, now - last);
    last = now;
    if (scene && (state.open ? slide.scene !== undefined : heroVisible)) scene.draw(now);
    if (three && (state.open ? slide.three : host)) three.draw(now);
    if (state.open && !state.paused && !slide.last && !calm && !document.querySelector('dialog[open]') && !document.hidden) {
      state.elapsed += delta;
      const p = state.elapsed / (slide.time || 8500);
      $('dashes').children[state.index].style.setProperty('--p', Math.min(1, p));
      if (p >= 1) go(state.index + 1);
    }
    requestAnimationFrame(loop);
  }

  // ---------- Player ----------

  const music = Fx.createMusic();
  let loud = true;
  try { loud = localStorage.getItem('wrapped-sound') !== 'off'; } catch { /* storage can be blocked */ }
  let cleanup = null;

  // ---------- Background song ----------

  const stamp = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  let listening = false;
  // found: the song picked from the search ({ title, artist, cover, key }); key names its copy on the server.
  let found = null, asked = 0, pillName = '';
  const songName = () => (found ? `${found.title}, ${found.artist}` : music.file.name.replace(/\.[^.]+$/, ''));
  function tune(message = '') {
    const own = Boolean(music.file);
    $('tune-lead').innerHTML = own ? (found ? `<b>${esc(found.title)}</b><span>${esc(found.artist)}</span>` : `<b>${esc(songName())}</b><span>Desde tu dispositivo</span>`) : '<b>Ritmo original</b><span>Hecho por nosotros</span>';
    $('tune-cover').hidden = !(found && found.cover);
    if (found && found.cover && $('tune-cover').src !== found.cover) $('tune-cover').src = found.cover;
    $('tune-song').hidden = $('tune-reset').hidden = !own;
    $('tune-from').max = Math.max(0, Math.floor(music.duration) - 5);
    $('tune-from').value = music.from;
    $('tune-at').textContent = stamp(music.from);
    $('tune-from').setAttribute('aria-valuetext', stamp(music.from));
    $('tune-play').innerHTML = icon(listening ? 'pause' : 'play');
    $('tune-play').setAttribute('aria-label', listening ? 'Pausar' : 'Escuchar');
    $('tune-about').textContent = found ? 'Fragmento de 30 segundos de Deezer. Se elimina de nuestro servidor al terminar tu Wrapped.' : own ? 'Este audio no se sube a ninguna parte.' : 'Busca una canción y suena de fondo en tus historias.';
    $('tune-error').textContent = message;
    $('tune-error').hidden = !message;
    for (const el of document.querySelectorAll('.tune-name')) el.textContent = own ? songName() : 'Elegir mi canción';
    $('pill-text').textContent = own ? songName() : pillName;
  }
  async function ask(route, body) {
    let response;
    try {
      response = await fetch(`api/${route}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    } catch { throw new Error('No hay conexión. Revisa tu internet y prueba de nuevo.'); }
    if (response.ok) return response;
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'El servidor no respondió bien. Prueba de nuevo.');
  }
  // Deletes the server copy. The tab keeps its own in memory, so replaying the stories still has music.
  function dropSong(song = found) {
    if (!song || !song.key) return;
    const body = JSON.stringify({ key: song.key });
    song.key = '';
    if (!navigator.sendBeacon || !navigator.sendBeacon('api/song-end', new Blob([body], { type: 'application/json' }))) {
      fetch('api/song-end', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    }
  }
  addEventListener('pagehide', () => dropSong());

  async function findSongs(q) {
    const turn = ++asked, list = $('tune-list');
    tune();
    if (!q) return tune('Escribe el nombre de una canción o de un artista.');
    list.hidden = false;
    list.innerHTML = '<li class="wait">Buscando…</li>';
    try {
      const { songs } = await (await ask(`song-search?q=${encodeURIComponent(q)}`)).json();
      if (turn !== asked) return;
      if (!songs.length) list.innerHTML = '<li class="wait">No encontramos esa canción. Prueba con el nombre del artista.</li>';
      else list.replaceChildren(...songs.map((song) => {
        const li = document.createElement('li');
        li.innerHTML = `<button type="button">${/^https:\/\/[a-z0-9-]+\.dzcdn\.net\//.test(song.cover) ? `<img src="${esc(song.cover)}" width="48" height="48" alt="">` : '<i></i>'}<span><b>${esc(song.title)}</b><span>${esc(song.artist)}</span></span><em>Usar</em></button>`;
        li.firstChild.addEventListener('click', () => pickSong(song, li));
        return li;
      }));
    } catch (error) {
      if (turn !== asked) return;
      list.hidden = true;
      tune(error.message);
    }
  }
  async function pickSong(song, li) {
    const turn = ++asked;
    if (!music.file) { listen(false); music.unlock(); }
    for (const other of $('tune-list').children) { other.classList.toggle('busy', other === li); other.querySelector('em').textContent = other === li ? 'Descargando' : 'Usar'; }
    let next = null;
    try {
      const { key } = await (await ask('song', { id: song.id })).json();
      next = { ...song, key };
      const blob = turn === asked && await (await ask(`song?key=${key}`)).blob();
      if (turn !== asked) return dropSong(next);
      dropSong();
      found = null;
      await music.use(new File([blob], 'cancion.mp3', { type: 'audio/mpeg' }));
      found = next;
      loud = true;
      $('tune-list').hidden = true;
      listen($('tune').open);
      tune();
      if (!$('tune').open) controls();
    } catch (error) {
      dropSong(next);
      if (turn !== asked) return;
      li.classList.remove('busy');
      li.querySelector('em').textContent = 'Usar';
      listening = false;
      tune(error.message === 'unplayable' ? 'Este navegador no pudo reproducir esa canción. Prueba con otra.' : error.message);
    }
  }
  $('tune-find').addEventListener('submit', (e) => { e.preventDefault(); findSongs($('tune-q').value.trim()); });
  function listen(on) {
    listening = on;
    if (on) music.start(); else music.stop();
    $('stage').classList.toggle('loud', on && state.open);
  }
  for (const button of document.querySelectorAll('.tune-open')) button.addEventListener('click', () => {
    openTune();
  });
  function openTune(q = '') {
    listening = loud && state.open;
    tune();
    $('tune-list').hidden = true;
    $('tune-q').value = q;
    $('tune').showModal();
    if (q) findSongs(q);
  }
  $('ask').addEventListener('submit', (e) => { e.preventDefault(); openTune($('ask-q').value.trim()); });
  $('tune-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      asked++;
      dropSong();
      found = null;
      await music.use(file);
      $('tune-list').hidden = true;
      loud = true;
      listen($('tune').open);
      tune();
    } catch {
      listening = false;
      tune('Este navegador no puede reproducir ese archivo. Prueba con un MP3 o M4A que no esté protegido.');
    }
  });
  $('tune-from').addEventListener('input', (e) => { music.from = Number(e.target.value); listen(true); tune(); });
  $('tune-play').addEventListener('click', () => { listen(!listening); tune(); });
  $('tune-reset').addEventListener('click', () => { const on = listening; asked++; dropSong(); found = null; music.clear(); listen(on); tune(); $('tune-done').focus(); });
  for (const id of ['tune-done', 'tune-close']) $(id).addEventListener('click', () => $('tune').close());
  $('tune').addEventListener('close', () => {
    if (state.open && listening) loud = true;
    listening = false;
    controls();
  });

  const ICONS = {
    pause: '<path d="M8 5v14M16 5v14"/>', play: '<path d="M7 4l13 8-13 8z"/>',
    on: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.500 8.500a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12"/>', off: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="m17 9 5 6m0-6-5 6"/>',
  };
  const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  function controls() {
    $('pause').innerHTML = icon(state.paused ? 'play' : 'pause');
    $('pause').setAttribute('aria-label', state.paused ? 'Continuar' : 'Pausar');
    $('pause').hidden = calm;
    $('sound').innerHTML = icon(loud ? 'on' : 'off');
    $('sound').setAttribute('aria-label', loud ? 'Silenciar' : 'Activar sonido');
    $('stage').classList.toggle('loud', loud && state.open);
    if (loud && state.open && !document.hidden) music.start(); else music.stop();
  }

  function render() {
    const slide = state.slides[state.index], stage = $('stage'), back = state.index < state.from;
    if (cleanup) { cleanup(); cleanup = null; }
    for (const old of $('slide').children) {
      if (old.classList.contains('out')) old.remove();
      else { old.classList.remove('in', 'back'); old.classList.add('out'); old.classList.toggle('back', back); old.inert = true; setTimeout(() => old.remove(), 340); }
    }
    const el = document.createElement('div');
    el.className = `s ${slide.cls} in${back ? ' back' : ''}`;
    el.style.cssText = `${slide.style || ''};${slide.three && three ? 'background:none;' : slide.bg && slide.cls !== 'sum' && !slide.cls.startsWith('dark') ? `background:${slide.bg};` : ''}color:${slide.ink || 'var(--c,#fff)'}`;
    el.innerHTML = typeof slide.html === 'function' ? slide.html() : slide.html;
    $('slide').append(el);
    for (const host of el.querySelectorAll('.balloons')) putBalloons(host, host.dataset.text, slide.balloons);
    sceneCanvas.style.visibility = slide.scene === undefined ? 'hidden' : '';
    stage.style.background = slide.stage || slide.bg || '#101012';
    if (three) three.show(slide.three, slide.options ? slide.options(el) : {});
    if (slide.scene !== undefined && scene) scene.show(slide.scene);
    stage.classList.toggle('light', Boolean(slide.light));
    stage.classList.toggle('last', Boolean(slide.last));
    $('share').textContent = slide.last ? 'Compartir mi resumen' : 'Compartir esta historia';
    if (slide.last) dropSong();
    if (slide.enter) cleanup = slide.enter(el) || null;
    [...$('dashes').children].forEach((d, i) => d.style.setProperty('--p', i < state.index || slide.last || (calm && i === state.index) ? 1 : 0));
  }
  function go(index) {
    if (index < 0 || index >= state.slides.length) return;
    state.from = state.index;
    state.index = index;
    state.elapsed = 0;
    render();
  }

  new IntersectionObserver(([entry], seen) => {
    if (entry.isIntersecting) { entry.target.classList.add('lit'); seen.disconnect(); }
  }, { threshold: 0.6 }).observe($('logo-end'));

  let leftAt = 0, opener = null;
  function open(data, year, demo, saved) {
    state.data = data;
    state.demo = demo;
    state.stats = saved || Stats.compute(data, year);
    if (!demo && !saved && Account.user) Account.save(Stats.pack(state.stats)).catch((error) => console.warn(error.message));
    state.slides = buildSlides(state.stats);
    state.paused = false;
    state.open = true;
    state.index = 0;
    $('dashes').innerHTML = '<i></i>'.repeat(state.slides.length);
    pillName = demo ? 'Datos de ejemplo' : `Tu TikTok ${year}`;
    $('pill-text').textContent = music.file ? songName() : pillName;
    if (!$('home').hidden) leftAt = window.scrollY;
    if (three) { three.shift = 0; three.seek = null; }
    $('home').hidden = $('bar').hidden = true;
    $('player').hidden = false;
    document.body.classList.add('playing');
    $('stage').prepend(sceneCanvas, threeCanvas);
    music.rewind();
    controls();
    go(0);
    $('next').focus({ preventScroll: true });
  }
  function exit() {
    state.open = false;
    dropSong();
    if (cleanup) { cleanup(); cleanup = null; }
    $('slide').textContent = '';
    $('player').hidden = true;
    $('home').hidden = $('bar').hidden = false;
    document.body.classList.remove('playing');
    window.scrollTo({ top: leftAt, behavior: 'instant' });
    $('hero').prepend(sceneCanvas);
    sceneCanvas.style.visibility = '';
    host = beat = null;
    follow();
    if (scene) scene.show(0);
    controls();
    if (opener) opener.focus({ preventScroll: true });
  }

  const painted = () => new Promise((resolve) => setTimeout(resolve, 60));
  const fonts = () => Promise.race([
    Promise.all([`900 40px ${WIDE}`, `900 40px ${SERIF}`, `700 40px ${TEXT}`, `700 40px ${BUBBLE}`].map((f) => document.fonts.load(f, '0Aa'))).catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);

  async function load(files) {
    $('error').hidden = true;
    if (files) {
      showStart();
      files = [...files];
      await Account.start;
      try {
        if (!(await Account.require('Para subir tus archivos necesitas una cuenta. Escribe tu correo y te enviamos un código de 6 números.'))) { $('file').value = ''; return; }
      } catch (error) {
        return complain(error.message);
      }
    }
    if (loud) { music.start(); music.stop(); } // unlocks audio while the click still counts as a gesture
    $('start').close();
    $('loading').hidden = false;
    await painted();
    try {
      const data = files ? Stats.normalize((await Promise.all(files.map(Stats.readFile))).flat()) : demoData();
      await fonts();
      open(data, Stats.defaultYear(data), !files);
    } catch (error) {
      if (!(error instanceof Stats.ExportError)) console.error(error);
      complain(error instanceof Stats.ExportError ? error.message : 'No pudimos leer este archivo. Prueba con el .json que viene dentro del ZIP.');
    } finally {
      $('loading').hidden = true;
      $('file').value = '';
    }
  }

  function showStart() {
    if (!$('start').open) $('start').showModal();
  }
  function complain(message) {
    showStart();
    $('error').textContent = message;
    $('error').hidden = false;
    $('error').scrollIntoView({ block: 'center' });
  }
  $('file').addEventListener('change', (e) => { if (e.target.files.length) { opener = $('get'); load(e.target.files); } });
  for (const id of ['demo', 'demo-2', 'demo-3']) $(id).addEventListener('click', (e) => { opener = id === 'demo-3' ? $('get') : e.currentTarget; load(null); });
  for (const id of ['get', 'end-upload']) $(id).addEventListener('click', () => { $('error').hidden = true; showStart(); $('start').scrollTop = 0; });
  $('start-close').addEventListener('click', () => $('start').close());
  $('drop-locked').addEventListener('click', async () => {
    $('error').hidden = true;
    try {
      if (await Account.require('Tu cuenta guarda las cifras de tu año para que vuelvas a verlas. Te enviamos un código de 6 números, sin contraseñas.')) $('file').focus({ preventScroll: true });
    } catch (error) { complain(error.message); }
  });

  // ---------- Tutorial video ----------

  for (const box of document.querySelectorAll('.tut')) {
    const video = box.querySelector('video'), hint = box.querySelector('.tut-hint');
    const apple = Boolean(video.webkitSupportsPresentationMode && video.webkitSupportsPresentationMode('picture-in-picture'));
    const floats = apple || Boolean(document.pictureInPictureEnabled && video.requestPictureInPicture);
    hint.textContent = floats ? 'Toca el video para dejarlo flotando y abre TikTok.' : 'Toca el video para pausarlo y seguir los pasos.';
    box.querySelector('.float').hidden = !floats;
    box.querySelector('.tut-video .sr').textContent = floats ? 'Dejar el video flotando' : 'Pausar o seguir el video';
    box.querySelector('.tut-video').addEventListener('click', async () => {
      if (!floats) { if (video.paused) video.play(); else video.pause(); return; }
      try {
        if (video.paused) await video.play();
        if (apple) video.webkitSetPresentationMode(video.webkitPresentationMode === 'inline' ? 'picture-in-picture' : 'inline');
        else if (document.pictureInPictureElement === video) await document.exitPictureInPicture();
        else await video.requestPictureInPicture();
      } catch { hint.textContent = 'Este navegador no deja flotar el video. Míralo aquí y abre TikTok.'; }
    });
    for (const chip of box.querySelectorAll('[data-at]')) chip.addEventListener('click', () => { video.currentTime = Number(chip.dataset.at); video.play().catch(() => {}); });
    const chips = [...box.querySelectorAll('[data-at]')];
    video.addEventListener('timeupdate', () => chips.forEach((chip, i) => chip.classList.toggle('on', video.currentTime >= chip.dataset.at - 0.05 && !(chips[i + 1] && video.currentTime >= chips[i + 1].dataset.at - 0.05))));
    const floating = () => document.pictureInPictureElement === video || video.webkitPresentationMode === 'picture-in-picture';
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !calm) video.play().catch(() => {});
      else if (!e.isIntersecting && !floating()) video.pause();
    }, { threshold: 0.3 }).observe(video);
  }
  for (const type of ['dragenter', 'dragover']) addEventListener(type, (e) => { e.preventDefault(); $('drop').classList.add('over'); });
  for (const type of ['dragleave', 'drop']) addEventListener(type, (e) => { e.preventDefault(); $('drop').classList.remove('over'); });
  addEventListener('drop', (e) => { if (!state.open && !document.querySelector('dialog[open]:not(#start)') && e.dataTransfer.files.length) load(e.dataTransfer.files); });

  $('back').addEventListener('click', exit);
  $('next').addEventListener('click', () => go(state.index + 1));
  $('pause').addEventListener('click', () => { state.paused = !state.paused; controls(); });
  $('sound').addEventListener('click', () => {
    loud = !loud;
    try { localStorage.setItem('wrapped-sound', loud ? 'on' : 'off'); } catch { /* storage can be blocked */ }
    controls();
  });
  document.addEventListener('visibilitychange', controls);

  let press = null;
  $('stage').addEventListener('pointerdown', (e) => { press = e.target.closest('button, select, label') ? null : { x: e.clientX, y: e.clientY }; });
  $('stage').addEventListener('pointerup', (e) => {
    if (loud && state.open && !e.target.closest('header')) music.start(); // a browser may have blocked it until this tap
    if (!press) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    press = null;
    if (state.slides[state.index].last && Math.abs(dy) > Math.abs(dx)) return; // the summary may scroll
    const rect = $('stage').getBoundingClientRect();
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 45) go(state.index + ((Math.abs(dx) > Math.abs(dy) ? dx : dy) < 0 ? 1 : -1));
    else go(state.index + (e.clientX - rect.left < rect.width * 0.32 ? -1 : 1));
  });
  $('stage').addEventListener('pointercancel', () => { press = null; });
  $('slide').addEventListener('click', (e) => {
    if (e.target.closest('[data-hide]')) { state.hidden = !state.hidden; render(); }
    if (e.target.closest('[data-again]')) go(0);
    if (e.target.closest('[data-exit]')) exit();
  });
  $('slide').addEventListener('change', (e) => { if (e.target.id === 'year') open(state.data, Number(e.target.value), state.demo); });
  addEventListener('keydown', (e) => {
    if (!state.open || document.querySelector('dialog[open]') || e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go(state.index + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') go(state.index - 1);
    else if (e.key === 'Escape') exit();
    else return;
    e.preventDefault();
  });

  // ---------- Share sheet ----------

  let shared = null;
  const downloads = window.claude && window.claude.use ? window.claude.use('downloads').catch(() => null) : null;
  async function saver() {
    if (downloads) {
      const api = await Promise.race([downloads, new Promise((resolve) => setTimeout(resolve, 3000, null))]);
      return api && ((blob, filename) => api.save({ filename, data: blob }));
    }
    return (blob, filename) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    };
  }
  $('share').addEventListener('click', async () => {
    const canvas = drawCard(document.createElement('canvas'), state.slides[state.index], state.stats);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const file = new File([blob], `tiktok-wrapped-${state.stats.year}-${state.index + 1}.png`, { type: 'image/png' });
    if (shared) URL.revokeObjectURL(shared.url);
    shared = { file, url: URL.createObjectURL(blob), save: null };
    $('sheet-image').src = shared.url;
    $('sheet-share').hidden = Boolean(downloads) || !(navigator.canShare && navigator.canShare({ files: [file] }));
    $('sheet').showModal();
    shared.save = await saver();
    $('sheet-save').hidden = !shared.save;
  });
  $('sheet-share').addEventListener('click', () => navigator.share({ files: [shared.file] }).catch(() => {}));
  $('sheet-save').addEventListener('click', async () => {
    try { await shared.save(shared.file, shared.file.name); } catch { $('sheet-hint').textContent = 'No se guardó. Mantén presionada la imagen (o clic derecho) para guardarla.'; }
  });
  $('sheet-close').addEventListener('click', () => $('sheet').close());

  // ---------- Home ----------

  const now = new Date();
  const currentYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  let demoCache = null, demoStats = null;
  const demoData = () => (demoCache = demoCache || Stats.normalize([window.demoExport(currentYear)]));

  // The year is made of the same chrome balloons as the stories; each digit drifts at its own depth.
  function heroYear() {
    const text = String(currentYear), b = Fx.balloons(text, 230, BUBBLE), el = $('hero-year');
    el.textContent = '';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', text);
    el.style.aspectRatio = `${b.width} / ${b.height}`;
    b.glyphs.forEach((g, i) => {
      g.canvas.style.cssText = `left:${(g.x / b.width) * 100}%;top:${(g.y / b.height) * 100}%;--i:${i};--r:${g.tilt}deg;--z:${[1, -0.6, 0.8, -1][i % 4]}`;
      el.append(g.canvas);
    });
    if (!calm) $('hero').addEventListener('pointermove', (e) => {
      el.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
      el.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
    }, { passive: true });
  }

  // The page's single 3D canvas lives in the hero or in the tour, whichever is on screen.
  let host = null, beat = null;
  const beats = [...document.querySelectorAll('.beat')];
  const near = (r) => r.top < innerHeight && r.bottom > 0;
  function follow() {
    if (state.open) return;
    const middle = innerHeight / 2, tour = $('tour').getBoundingClientRect();
    const next = tour.top < innerHeight && tour.bottom > 0 ? $('tour-stage') : near($('fan').getBoundingClientRect()) ? $('fan') : null;
    if (next && next !== threeCanvas.parentNode) next.prepend(threeCanvas);
    if (next !== host) { host = next; beat = null; if (three) { three.shift = 0; if (host === $('fan')) three.show('home', { cards: homeCards }); } }
    $('fan').classList.toggle('live', Boolean(three) && threeCanvas.parentNode === $('fan'));
    if (host !== $('tour-stage')) return;
    const current = beats.find((b) => b.getBoundingClientRect().bottom > middle) || beats[beats.length - 1];
    if (current !== beat) {
      beat = current;
      $('tour-stage').style.background = beat.dataset.bg;
      if (three) {
        three.show(beat.dataset.scene, { meters: demoStats.km * 1000 });
        three.shift = innerWidth > 900 && !beat.classList.contains('mid') ? 0.2 : 0;
        if (!calm) threeCanvas.animate([{ opacity: 0 }, { opacity: 1 }], 450);
      }
    }
    const r = beats.find((b) => b.dataset.scene === 'tower').getBoundingClientRect(), p = Math.min(1, Math.max(0, (middle - r.top) / (r.height - middle)));
    if (three && !calm) three.seek = beat.dataset.scene === 'tower' ? p : null;
    tourText(calm ? 1 : p);
  }
  function tourText(p) {
    if (!demoStats) return;
    // Same curve as the camera, which finishes the climb a little before the scene ends.
    const seconds = Math.min(9.5, Math.max(5.5, 5.5 + (demoStats.km * 1000) / 330 / 6)), t = Math.min(1, Math.max(0, (p * (seconds + 4) - 0.9) / seconds));
    const k = t * t * t * (t * (t * 6 - 15) + 10), towers = (demoStats.km * 1000) / 330;
    $('tour-km').textContent = `${num(demoStats.km * k, 1)} km`;
    $('tour-floor').textContent = k < 1 ? `Torre ${Math.floor(towers * k) + 1} de ${Math.ceil(towers)}` : `${num(towers)} torres Eiffel`;
    $('tour-note').textContent = `Ejemplo de un año con ${num(demoStats.videos)} videos`;
  }

  // This page measures its own scroll: 96 CSS pixels per inch on desktop, about 160 on phones.
  const PER_CM = (matchMedia('(pointer: coarse)').matches ? 160 : 96) / 2.54;
  let walked = 0, lastY = scrollY, queued = false;
  addEventListener('scroll', () => {
    if (queued || state.open) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (state.open) return;
      walked += Math.abs(scrollY - lastY) / PER_CM;
      lastY = scrollY;
      const text = walked < 100 ? `${Math.round(walked)} cm` : `${num(walked / 100, 1)} m`;
      $('meter').textContent = $('walked').textContent = text;
      $('bar').classList.toggle('solid-bar', scrollY > 40);
      follow();
    });
  }, { passive: true });
  addEventListener('resize', follow);

  function gallery(slides) {
    const picks = [(x) => x.scene === 2, (x) => x.bg === '#FFC4A8', (x) => x.bg === '#38BDF8', (x) => x.cls === 'dark likes', (x) => x.bg === '#7C35EA', (x) => x.balloons === 74, (x) => x.bg === LIME, (x) => x.bg === '#120C1F'];
    const wanted = picks.map((pick) => slides.find(pick)).filter(Boolean), full = document.createElement('canvas');
    const boxes = wanted.map(() => { const c = document.createElement('canvas'); c.width = 450; c.height = 800; $('strip').append(c); return c; });
    const watch = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      watch.disconnect();
      const paint = (i) => {
        if (i === wanted.length) return;
        drawCard(full, wanted[i], demoStats);
        const ctx = boxes[i].getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(full, 0, 0, 450, 800);
        boxes[i].classList.add('ready');
        setTimeout(paint, 30, i + 1);
      };
      paint(0);
    }, { rootMargin: '500px' });
    watch.observe($('strip'));
  }

  function kind() {
    const code = ['a', 'b', 'c', 'd'].map((n) => $('kind-form').elements[n].value).join(''), old = [...$('kind-code').children].map((c) => c.textContent);
    $('kind-code').innerHTML = [...code].map((c, i) => `<i${old.length && old[i] !== c ? ' class="flip"' : ''}>${c}</i>`).join('');
    $('kind-name').textContent = Stats.typeName(code);
  }
  $('kind-form').addEventListener('change', kind);
  kind();

  // 3D arrives after the page is usable; until then, and without WebGL, the flat version stays.
  function startThree() {
    if (!window.Wrapped3D || !homeCards || three) return;
    three = window.Wrapped3D.create(threeCanvas);
    if (!three) return;
    three.still = calm;
    if (!state.open) { host = beat = null; follow(); }
  }
  window.addEventListener('wrapped3d', startThree);

  window.addEventListener('account', () => {
    const { user, recaps } = Account;
    $('enter').hidden = $('drop-locked').hidden = Boolean(user);
    $('drop-note').textContent = user ? 'El .zip o los .json, tal como los descargaste. También puedes arrastrarlos aquí.' : 'Primero entras con tu correo y un código, sin contraseña.';
    $('drop-open').hidden = !user;
    $('account').hidden = !user;
    $('account-name').textContent = user ? user.name || user.email : '';
    $('saved').hidden = !recaps.length;
    $('saved').replaceChildren(...recaps.map((year) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'solid';
      button.textContent = `Ver mi ${year}`;
      button.addEventListener('click', async () => {
        $('error').hidden = true;
        try {
          const saved = Stats.unpack(await Account.recap(year));
          await fonts();
          open(null, year, false, saved);
        } catch (error) {
          complain(error.message);
        }
      });
      return button;
    }));
  });

  requestAnimationFrame(loop);
  fonts().then(() => setTimeout(() => {
    demoStats = Stats.compute(demoData(), currentYear);
    const slides = buildSlides(demoStats);
    heroYear();
    const [left, right, front] = $('fan').querySelectorAll('.card');
    drawCard(left, slides.find((x) => x.scene === 2), demoStats);
    drawCard(right, slides.find((x) => x.cls === 'dark likes'), demoStats);
    drawCard(front, slides[slides.length - 1], demoStats);
    homeCards = [left, right, front];
    startThree();
    tourText(0);
    gallery(slides);
  }, 200));
})();
