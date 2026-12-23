/* Visual and sound effects: WebGL background, chrome balloon numbers, confetti and an original music loop. */
(function (root) {
  'use strict';

  // ---------- Background ----------

  const FRAGMENT = `
precision highp float;
uniform vec2 size; uniform float time, blend; uniform int modeA, modeB;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
vec3 heat(float v){
  vec3 c = vec3(.063,.063,.071);
  c = mix(c, vec3(.13,.07,.45), smoothstep(.04,.2,v));
  c = mix(c, vec3(.25,.15,.93), smoothstep(.18,.38,v));
  c = mix(c, vec3(.15,.95,.96), smoothstep(.42,.56,v));
  c = mix(c, vec3(1.,.17,.33), smoothstep(.6,.7,v));
  c = mix(c, vec3(1.,.6,.29), smoothstep(.74,.86,v));
  return mix(c, vec3(1.,.87,.66), smoothstep(.9,1.,v));
}
float crest(float phase){ return pow(.5+.5*cos(phase), 1.25); }
float spiral(vec2 p, vec2 c, float turn, float k){
  vec2 d = p-c; float r = length(d);
  return crest(r*k - turn*atan(d.y,d.x) - time*1.5) * smoothstep(1.05,.12,r);
}
float waves(int mode, vec2 p){
  if (mode == 0) {
    float r = min(length(p-vec2(0.,1.45)), length(p-vec2(0.,-1.45)));
    return crest(r*22. - time*1.6) * smoothstep(.34,.86,abs(p.y) - p.x*p.x*.25);
  }
  if (mode == 1) {
    float s = sign(p.y);
    float y = p.y + .075*sin(p.x*5.2 + time*.8 + s) + .035*sin(p.x*9. - time*.6);
    return crest(y*24. - s*time*1.2) * smoothstep(.33,.85,abs(y) + .16*(noise(vec2(p.x*2.6+time*.25, s*4.))-.5));
  }
  if (mode == 2) {
    float v = spiral(p, vec2(-.38,.86), 1., 15.);
    v = max(v, spiral(p, vec2(.56,.5), -1., 21.)*.92);
    v = max(v, spiral(p, vec2(-.6,-.46), -1., 21.)*.92);
    v = max(v, spiral(p, vec2(.36,-.92), 1., 14.));
    return v * smoothstep(.4,.74,length(p*vec2(1.05,1.)));
  }
  vec2 q = mat2(.86,.5,-.5,.86)*p;
  float f = noise(vec2(q.x*7. + time*.35, q.y*1.1 - time*.5));
  return smoothstep(.34,.95,f) * smoothstep(.42,1.02,abs(p.y + p.x*.35));
}
vec3 aurora(vec2 p){
  float fit = min(1., .62*size.y/size.x);
  vec2 q = p*vec2(fit,1.) + .13*vec2(noise(p*1.7+time*.16), noise(p*1.7-time*.13)) - .06;
  vec3 c = vec3(.035,.03,.05);
  c += vec3(.36,.07,.98)*smoothstep(.62,0.,length((q-vec2(-.62,.12))*vec2(1.25,.62)));
  c += vec3(.93,.12,.32)*smoothstep(.86,0.,length((q-vec2(.6,.38))*vec2(1.,.66)));
  c += vec3(.5,.06,.2)*smoothstep(.7,0.,length(q-vec2(.05,1.)));
  c += vec3(.03,.52,.52)*smoothstep(.75,0.,length((q-vec2(-.5,-.8))*vec2(1.,.72)));
  c += vec3(.3,.06,.62)*smoothstep(.6,0.,length(q-vec2(.6,-.72)));
  for (int i = 0; i < 16; i++) {
    float n = float(i); vec2 s = vec2(hash(vec2(n,1.))-.5, 0.)*1.15/fit;
    s.y = fract(hash(vec2(n,2.)) + time*.012*(1.+hash(vec2(n,3.))))*2.-1.;
    c += .22*smoothstep(.022*(.4+hash(vec2(n,4.))),0.,length(p-s));
  }
  return c;
}
vec3 paint(int mode, vec2 p){ return mode == 4 ? aurora(p) : heat(waves(mode, p)); }
void main(){
  vec2 p = (gl_FragCoord.xy*2.-size)/size.y;
  float storm = sin(blend*3.14159);
  p += storm*.16*(vec2(noise(p*5.+time), noise(p*5.-time+9.))-.5);
  vec3 c = blend >= 1. ? paint(modeB,p) : mix(paint(modeA,p), paint(modeB,p), smoothstep(.15,.85,blend));
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy)-.5)*.018, 1.);
}`;

  function createScene(canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return null;
    const program = gl.createProgram();
    const sources = [[gl.VERTEX_SHADER, 'attribute vec2 at; void main(){ gl_Position = vec4(at,0.,1.); }'], [gl.FRAGMENT_SHADER, FRAGMENT]];
    for (const [type, source] of sources) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(shader)); return null; }
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program, 0, 'at');
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'at'), 2, gl.FLOAT, false, 0, 0);
    const at = Object.fromEntries(['size', 'time', 'blend', 'modeA', 'modeB'].map((n) => [n, gl.getUniformLocation(program, n)]));

    let from = 0, to = 0, changed = -1e9, clock = 12, last = 0;
    return {
      still: false,
      show(mode) {
        if (mode === to) return;
        from = to; to = mode; changed = performance.now();
      },
      // The bands are soft, so a small buffer looks the same and keeps phones cool.
      draw(now) {
        const scale = Math.min(1, 620 / canvas.clientHeight);
        const w = Math.max(1, Math.round(canvas.clientWidth * scale)), h = Math.max(1, Math.round(canvas.clientHeight * scale));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        if (!this.still) clock += Math.min(0.05, (now - last) / 1000);
        last = now;
        gl.uniform2f(at.size, w, h);
        gl.uniform1f(at.time, clock);
        gl.uniform1f(at.blend, this.still ? 1 : Math.min(1, (now - changed) / 900));
        gl.uniform1i(at.modeA, from);
        gl.uniform1i(at.modeB, to);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }

  // ---------- Chrome balloon numbers ----------

  const STUDIO = [[-1, 92, 100, 122], [-0.62, 214, 221, 234], [-0.3, 128, 138, 158], [-0.1, 58, 65, 82], [0.04, 128, 138, 156], [0.3, 250, 252, 255], [0.56, 176, 185, 203], [0.8, 226, 231, 242], [1, 246, 248, 253]];
  function studio(e) {
    let i = 1;
    while (i < STUDIO.length - 1 && STUDIO[i][0] < e) i++;
    const a = STUDIO[i - 1], b = STUDIO[i];
    let t = Math.max(0, Math.min(1, (e - a[0]) / (b[0] - a[0])));
    t = t * t * (3 - 2 * t);
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
  }

  // Inflates a glyph by solving the shape of a membrane pinned at its outline, then shades it with a studio reflection.
  function balloonGlyph(char, px, font) {
    const pad = Math.ceil(px * 0.12);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const face = `700 ${px}px ${font}`;
    ctx.font = face;
    const advance = ctx.measureText(char).width;
    const w = (canvas.width = Math.ceil(advance + pad * 2));
    const h = (canvas.height = Math.ceil(px * 1.12 + pad));
    ctx.font = face;
    ctx.lineJoin = 'round';
    ctx.lineWidth = px * 0.045;
    ctx.fillText(char, pad, px * 0.92);
    ctx.strokeText(char, pad, px * 0.92);
    const image = ctx.getImageData(0, 0, w, h);
    const alpha = image.data;

    let u = null, uw = 0, uh = 0;
    for (const step of [8, 4, 2, 1]) {
      const cw = Math.ceil(w / step), ch = Math.ceil(h / step);
      const next = new Float32Array(cw * ch), inside = new Uint8Array(cw * ch);
      for (let y = 1; y < ch - 1; y++) for (let x = 1; x < cw - 1; x++) {
        const sx = Math.min(w - 1, x * step), sy = Math.min(h - 1, y * step), i = y * cw + x;
        inside[i] = alpha[(sy * w + sx) * 4 + 3] > 127 ? 1 : 0;
        if (inside[i] && u) next[i] = u[Math.min(uh - 1, y >> 1) * uw + Math.min(uw - 1, x >> 1)];
      }
      const load = 4 * step * step;
      for (let k = 0; k < (step === 1 ? 24 : 60); k++) for (let y = 1; y < ch - 1; y++) for (let x = 1; x < cw - 1; x++) {
        const i = y * cw + x;
        if (inside[i]) next[i] += 1.6 * ((next[i - 1] + next[i + 1] + next[i - cw] + next[i + cw] + load) / 4 - next[i]);
      }
      u = next; uw = cw; uh = ch;
    }
    const height = u.map((v) => Math.sqrt(Math.max(0, v)));
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const i = y * w + x, a = i * 4;
      if (!alpha[a + 3]) continue;
      let nx = (height[i - 2] - height[i + 2]) / 4, ny = (height[i - 2 * w] - height[i + 2 * w]) / 4;
      const rim = Math.min(1, Math.hypot(nx, ny));
      nx += rim * 0.1 * Math.sin((x * 0.9 + y * 1.7) * (16 / px) * 2.2);
      const len = Math.hypot(nx, ny, 1);
      nx /= len; ny /= len;
      const nz = 1 / len;
      const c = studio(-2 * nz * ny + 0.24 * nx * nz + 0.07 * Math.sin(nx * 7));
      const shine = 255 * Math.pow(Math.max(0, nx * -0.38 + ny * -0.55 + nz * 0.74), 46);
      const dim = 0.58 + 0.42 * Math.min(1, nz * 1.7);
      for (let k = 0; k < 3; k++) alpha[a + k] = c[k] * dim + shine;
    }
    ctx.putImageData(image, 0, 0);
    return { canvas, advance: advance + px * 0.02, pad };
  }

  function balloons(text, px, font) {
    let x = 0;
    const glyphs = [...text].map((char, i) => {
      const g = balloonGlyph(char, px, font);
      const item = { canvas: g.canvas, x, y: ((i * 37) % 5 - 2) * px * 0.012, tilt: ((i * 53) % 7 - 3) * 1.3 };
      x += g.advance;
      return item;
    });
    const pad = Math.ceil(px * 0.12);
    return { glyphs, width: x + pad * 2, height: Math.ceil(px * 1.12 + pad) };
  }

  // ---------- Confetti ----------

  function confetti(canvas) {
    const ctx = canvas.getContext('2d');
    const w = (canvas.width = canvas.clientWidth * 2), h = (canvas.height = canvas.clientHeight * 2);
    const colors = ['#25F4EE', '#FE2C55', '#FFC857', '#8B2CF5', '#FFFFFF', '#FF6FA5'];
    const bits = Array.from({ length: 130 }, (_, i) => ({
      x: w * (0.1 + 0.8 * Math.random()), y: h * 0.42, vx: (Math.random() - 0.5) * w * 0.9, vy: -h * (0.1 + Math.random() * 0.42),
      size: w * (0.009 + Math.random() * 0.012), spin: Math.random() * 9, color: colors[i % colors.length],
    }));
    const start = performance.now();
    let frame = 0;
    const tick = (now) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      if (t > 4.5) return;
      for (const b of bits) {
        const drag = (1 - Math.exp(-2.2 * t)) / 2.2;
        ctx.save();
        ctx.translate(b.x + b.vx * drag + Math.sin(t * 3 + b.spin) * 8, b.y + b.vy * drag * 1.6 + h * 0.085 * t * t);
        ctx.rotate(b.spin + t * 3);
        ctx.scale(1, Math.cos(t * 6 + b.spin));
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66);
        ctx.restore();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); ctx.clearRect(0, 0, w, h); };
  }

  // ---------- Music ----------

  // Original two-step loop, synthesized live so the site ships no recordings. The person can swap it for a song from
  // their device, which plays from a local object URL and never leaves the browser.
  function createMusic() {
    // One element for every song: phones only let an element play later if a tap has already played it.
    const song = new Audio();
    let file = null, from = 0, url = '';
    song.preload = 'auto';
    song.volume = 0.85;
    song.addEventListener('ended', () => { if (!file) return; song.currentTime = from; song.play().catch(() => {}); });
    let audio = null, master = null, noiseBuffer = null, timer = 0, step = 0, next = 0;
    const STEP = 60 / 126 / 4;
    const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 69]];
    const hz = (note) => 440 * 2 ** ((note - 69) / 12);
    const voice = (type, freq, t, length, volume, cutoff) => {
      const osc = audio.createOscillator(), gain = audio.createGain(), filter = audio.createBiquadFilter();
      osc.type = type; osc.frequency.setValueAtTime(freq, t);
      filter.frequency.setValueAtTime(cutoff, t); filter.frequency.exponentialRampToValueAtTime(cutoff / 4, t + length);
      gain.gain.setValueAtTime(volume, t); gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
      osc.connect(filter).connect(gain).connect(master);
      osc.start(t); osc.stop(t + length);
      return osc;
    };
    const hit = (t, length, volume, cutoff) => {
      const source = audio.createBufferSource(), gain = audio.createGain(), filter = audio.createBiquadFilter();
      source.buffer = noiseBuffer; filter.type = 'highpass'; filter.frequency.value = cutoff;
      gain.gain.setValueAtTime(volume, t); gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
      source.connect(filter).connect(gain).connect(master);
      source.start(t); source.stop(t + length);
    };
    const play = (i, t) => {
      const beat = i % 16, chord = CHORDS[Math.floor(i / 16) % 4];
      if (beat === 0 || beat === 10) voice('sine', 130, t, 0.24, 0.8, 900).frequency.exponentialRampToValueAtTime(42, t + 0.12);
      if (beat === 4 || beat === 12) hit(t, 0.15, 0.24, 1500);
      if (beat % 2 === 0 || beat === 7) hit(t + (beat % 4 === 2 ? 0.014 : 0), 0.045, 0.09, 7500);
      if ([0, 3, 6, 11].includes(beat)) voice('triangle', hz(chord[0] - 12), t, 0.26, 0.34, 700);
      if ([2, 5, 8, 14].includes(beat)) chord.forEach((n) => voice('sawtooth', hz(n), t, 0.3, 0.045, 2600));
      if (i % 64 >= 32 && beat % 3 === 0) voice('square', hz(chord[(beat / 3) % 4] + 12), t, 0.14, 0.03, 3200);
    };
    const pump = () => {
      while (next < audio.currentTime + 0.25) { play(step++, next); next += STEP; }
    };
    return {
      get file() { return file; },
      get duration() { return song.duration || 0; },
      get from() { return from; },
      set from(seconds) { from = seconds; song.currentTime = seconds; },
      use(next) {
        this.clear();
        url = URL.createObjectURL(next);
        return new Promise((resolve, reject) => {
          song.onloadedmetadata = () => { if (Number.isFinite(song.duration)) { file = next; resolve(); } else song.onerror(); };
          song.onerror = () => { this.clear(); reject(new Error('unplayable')); };
          song.src = url;
          song.load();
        });
      },
      // Called inside a tap, before the song is ready: phones then let this element play later.
      unlock() {
        if (file || song.src) return;
        const wav = new Uint8Array(844).fill(128), view = new DataView(wav.buffer);
        [[0, 0x52494646], [8, 0x57415645], [12, 0x666d7420], [36, 0x64617461]].forEach(([at, tag]) => view.setUint32(at, tag));
        view.setUint32(4, 836, true); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
        view.setUint32(24, 8000, true); view.setUint32(28, 8000, true); view.setUint16(32, 1, true); view.setUint16(34, 8, true); view.setUint32(40, 800, true);
        url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
        song.src = url;
        song.play().catch(() => {});
      },
      clear() {
        this.stop();
        song.onerror = song.onloadedmetadata = null;
        song.removeAttribute('src');
        if (url) URL.revokeObjectURL(url);
        file = null; url = ''; from = 0;
      },
      rewind() { if (file) song.currentTime = from; },
      start() {
        if (file) { if (song.paused) song.play().catch(() => {}); return; }
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        if (timer) { if (audio.state === 'suspended') audio.resume().catch(() => {}); return; }
        if (!audio) {
          audio = new Context();
          master = audio.createGain(); master.gain.value = 0.32;
          const squash = audio.createDynamicsCompressor();
          master.connect(squash).connect(audio.destination);
          noiseBuffer = audio.createBuffer(1, audio.sampleRate / 4, audio.sampleRate);
          const samples = noiseBuffer.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        audio.resume().catch(() => {});
        next = audio.currentTime + 0.06;
        timer = setInterval(pump, 60);
      },
      stop() {
        song.pause();
        clearInterval(timer);
        timer = 0;
        if (audio) audio.suspend().catch(() => {});
      },
    };
  }

  root.WrappedFx = { createScene, balloons, confetti, createMusic };
})(window);
