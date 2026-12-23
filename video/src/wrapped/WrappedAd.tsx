import type { CSSProperties, ReactNode } from 'react';
import { AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { loadFont } from '@remotion/fonts';
import { FileJson, Flame, Heart, Hourglass, Upload } from 'lucide-react';
import data from './data.json';
import voice from './voice.json';

/**
 * Vertical ad for My Scroll Wrapped. Every cut lands on the song: 110 BPM, trimmed to start on a hit,
 * with the drop on beat 16 and the last hit on beat 48. All positions below are in beats.
 */
export const WRAPPED_FPS = 60;
export const WRAPPED_DURATION = 1812;
const BEAT = (60 / 110) * WRAPPED_FPS;
const asset = (name: string) => staticFile(`wrapped/${name}`);
loadFont({ family: 'Archivo', url: asset('archivo.woff2'), weight: '400 900', stretch: '62% 125%' });

const CYAN = '#25F4EE', RED = '#FE2C55', LILAC = '#CFC8FF';
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (b: number, from: number, to: number) => clamp((b - from) / (to - from));
const out = (t: number) => 1 - (1 - t) ** 4;
const inn = (t: number) => t ** 3;
const both = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
/** Damped spring from 0 to 1; x is beats since it was released. */
const spring = (x: number, k = 7, w = 9) => (x <= 0 ? 0 : 1 - Math.exp(-k * x) * Math.cos(w * x));
const punch = (b: number) => Math.exp(-6 * (b - Math.floor(b + 0.0001)));
const nf = (n: number, d = 0) => n.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: true });
const useBeat = () => useCurrentFrame() / BEAT;

const type = (size: number, stretch = 88, weight = 900): CSSProperties => ({
  fontFamily: 'Archivo', fontSize: size, fontWeight: weight, fontStretch: `${stretch}%`, lineHeight: 1, letterSpacing: '-0.02em', color: '#fff',
});

/** Text that comes into focus word by word. */
function Words({ text, at, b, style, step = 0.16 }: { text: string; at: number; b: number; style?: CSSProperties; step?: number }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 .24em', textAlign: 'center', ...style }}>
      {text.split(' ').map((word, i) => {
        const t = out(ramp(b, at + i * step, at + i * step + 0.8));
        return <span key={i} style={{ opacity: t, transform: `translateY(${(1 - t) * 46}px)`, filter: t < 1 ? `blur(${(1 - t) * 16}px)` : undefined }}>{word}</span>;
      })}
    </div>
  );
}

/** Fades and pushes a whole scene in and out so cuts read as camera moves. */
function Shot({ from, to, enter = 0.5, leave = 0.45, children }: { from: number; to: number; enter?: number; leave?: number; children: (b: number) => ReactNode }) {
  const b = useBeat();
  if (b < from || b >= to) return null;
  const i = enter ? out(ramp(b, from, from + enter)) : 1, o = leave ? inn(ramp(b, to - leave, to)) : 0, blur = (1 - i) * 22 + o * 26;
  return (
    <AbsoluteFill style={{ opacity: Math.min(i * 1.6, 1 - o), transform: `scale(${mix(0.92, 1, i) * (1 + o * 0.22)})`, filter: blur > 0.2 ? `blur(${blur}px)` : undefined }}>
      {children(b - from)}
    </AbsoluteFill>
  );
}

const Glow = ({ color, y = -10, strength = 0.35, size = 70 }: { color: string; y?: number; strength?: number; size?: number }) => (
  <AbsoluteFill style={{ opacity: strength, background: `radial-gradient(${size}% ${size * 0.55}% at 50% ${y}%, ${color}, transparent)` }} />
);

const Frames = ({ name, index, count, ext, style }: { name: string; index: number; count: number; ext: string; style?: CSSProperties }) => (
  <Img src={asset(`${name}/${String(clamp(Math.floor(index), 0, count - 1)).padStart(3, '0')}.${ext}`)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', ...style }} />
);

function Videos() {
  return (
    <Shot from={0} to={4} enter={0}>
      {(b) => {
        const n = 53652 * out(ramp(b, 0.9, 3.1));
        return (
          <>
            <Frames name="videos" index={b * BEAT} count={136} ext="jpg" style={{ transform: `scale(${1.02 + b * 0.02})` }} />
            <AbsoluteFill style={{ background: 'radial-gradient(75% 24% at 50% 49%, #050507 55%, #05050700)' }} />
            <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
              <Words text="¿Cuántos TikToks viste este año?" at={0.05} b={b} step={0.12} style={{ ...type(70, 92, 800), width: 760, marginBottom: 26 }} />
              <div style={{ ...type(236, 72), fontVariantNumeric: 'tabular-nums', opacity: ramp(b, 0.8, 1.1), textShadow: `0 0 ${60 * (1 - ramp(b, 2.6, 4)) + 14}px ${CYAN}88` }}>{nf(Math.round(n))}</div>
            </AbsoluteFill>
          </>
        );
      }}
    </Shot>
  );
}

const PEAK = 8, TOP = Math.max(...data.hours);
function Hours() {
  return (
    <Shot from={4} to={8}>
      {(b) => {
        const cam = both(ramp(b, 0.7, 2.5)), fill = both(ramp(b, 1.8, 3)), W = 960, H = 430, step = W / 24, x = (PEAK + 0.5) * step;
        const zoom = mix(1.02, 1.95, cam);
        return (
          <>
            <Glow color="#5b54a8" strength={0.4} />
            <AbsoluteFill style={{ perspective: 1500, perspectiveOrigin: '50% 30%' }}>
              <div style={{ position: 'absolute', left: 60, top: 770, width: W, height: H, transformOrigin: `${x}px ${H}px`, transform: `translate(${mix(0, W / 2 - x, cam)}px, ${mix(230, 330, cam)}px) rotateX(${mix(64, 12, cam)}deg) rotateZ(${mix(-7, 0, cam)}deg) scale(${zoom})` }}>
                <div style={{ position: 'absolute', inset: '-70px -50px -90px', borderRadius: 44, background: 'linear-gradient(#17161f,#0b0a10)', border: '1.5px solid #ffffff1c' }} />
                {[0, 0.5, 1].map((g) => <div key={g} style={{ position: 'absolute', left: 0, right: 0, top: H * (1 - g), borderTop: '1.5px dashed #ffffff22' }} />)}
                {data.hours.map((v, i) => {
                  const h = Math.max(6, (v / TOP) * H) * clamp(spring(b - 0.12 - i * 0.045, 5, 6), 0, 1.1), peak = i === PEAK;
                  return (
                    <div key={i} style={{ position: 'absolute', left: i * step + 5, width: step - 10, bottom: 0, height: h, borderRadius: 7, background: '#4a4759' }}>
                      {peak && <div style={{ position: 'absolute', inset: 'auto 0 0', height: `${fill * 100}%`, borderRadius: 7, background: `linear-gradient(0deg, ${CYAN} 45%, #fff 62%, ${RED})`, backgroundSize: `100% ${H}px`, backgroundPosition: 'bottom', boxShadow: `0 0 ${30 * fill}px ${CYAN}, 0 0 ${80 * fill}px ${CYAN}77, 0 -${40 * fill}px ${70 * fill}px ${RED}77` }} />}
                    </div>
                  );
                })}
                {[0, 4, 8, 12, 16, 20].map((h) => <div key={h} style={{ ...type(22, 100, 700), position: 'absolute', left: h * step, width: step, textAlign: 'center', whiteSpace: 'nowrap', top: H + 20, color: h === PEAK && cam > 0.5 ? '#fff' : '#8d89a0' }}>{h}</div>)}
              </div>
            </AbsoluteFill>
            <AbsoluteFill style={{ height: 700, background: 'linear-gradient(#050507 40%, #05050700)' }} />
            <AbsoluteFill style={{ alignItems: 'center', top: 270 }}>
              <Words text="¿A qué hora te atraparon?" at={0.1} b={b} style={{ ...type(84), width: 820 }} />
              <div style={{ ...type(170, 75), marginTop: 34, color: CYAN, opacity: ramp(b, 2.5, 2.8), transform: `scale(${mix(0.6, 1, spring(b - 2.5))})`, textShadow: `0 0 50px ${CYAN}77` }}>8:00</div>
            </AbsoluteFill>
          </>
        );
      }}
    </Shot>
  );
}

function Pill({ w, h, t, children, size }: { w: number; h: number; t: number; size: number; children: ReactNode }) {
  const r = h / 2, length = 2 * (w - h) + 2 * Math.PI * r;
  return (
    <div style={{ position: 'relative', width: w, height: h, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: size * 0.32, borderRadius: r, background: 'radial-gradient(#1c1830,#0c0a16)', boxShadow: `0 0 ${60 * t}px #9b8cff55`, ...type(size, 88, 800) }}>
      <svg width={w} height={h} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <rect x={5} y={5} width={w - 10} height={h - 10} rx={r - 5} fill="none" stroke="#3a3556" strokeWidth={9} />
        <rect x={5} y={5} width={w - 10} height={h - 10} rx={r - 5} fill="none" stroke="#efeaff" strokeWidth={9} strokeLinecap="round" strokeDasharray={`${length * 0.8 * t} ${length}`} style={{ filter: 'drop-shadow(0 0 12px #b9adff)' }} />
      </svg>
      {children}
    </div>
  );
}

function Time() {
  return (
    <Shot from={8} to={12}>
      {(b) => {
        const move = both(ramp(b, 1.5, 2.3)), wire = both(ramp(b, 2.15, 2.8)), total = spring(b - 2.5, 5, 6), t = out(ramp(b, 0.2, 1.7));
        const side = (i: number) => spring(b - 1.75 - i * 0.18, 5, 7);
        return (
          <>
            <Glow color="#6a5cd0" strength={0.5} />
            <AbsoluteFill style={{ alignItems: 'center', top: 270 }}><Words text="¿Y cuántas horas se te fueron?" at={0.1} b={b} style={{ ...type(84), width: 820 }} /></AbsoluteFill>
            <svg width={1080} height={1920} style={{ position: 'absolute', filter: 'drop-shadow(0 0 14px #b9adff)' }}>
              {['M540 960 V1045', 'M540 1002 H250 Q210 1002 210 1042 V1050', 'M540 1002 H830 Q870 1002 870 1042 V1050'].map((d) => <path key={d} d={d} pathLength={1} fill="none" stroke="#efeaff" strokeWidth={6} strokeLinecap="round" strokeDasharray={`${wire} 1`} opacity={wire > 0 ? 1 : 0} />)}
            </svg>
            <div style={{ position: 'absolute', left: 540, top: 1160, transform: `translate(-50%,-50%) translateY(${mix(-160, 0, move)}px) scale(${mix(0.2, 1, spring(b - 0.15, 6, 8)) * mix(1.9, 1, move)})` }}>
              <Pill w={310} h={170} t={t} size={74}><Hourglass size={58} color={LILAC} fill={LILAC} strokeWidth={1.6} />{Math.round(259 * t)}</Pill>
              <div style={{ ...type(38, 100, 700), textAlign: 'center', marginTop: 24, color: LILAC }}>horas</div>
            </div>
            {[{ x: 200, icon: <Heart size={42} color={LILAC} fill={LILAC} />, n: 1945, label: 'likes' }, { x: 880, icon: <Flame size={46} color={LILAC} fill={LILAC} />, n: 101, label: 'noches' }].map((p, i) => (
              <div key={p.label} style={{ position: 'absolute', left: p.x, top: 1160, opacity: clamp(side(i) * 2), transform: `translate(-50%,-50%) translateX(${(1 - side(i)) * (i ? -260 : 260)}px) scale(${side(i)})` }}>
                <Pill w={290} h={150} t={out(ramp(b, 1.9, 3))} size={60}>{p.icon}{nf(Math.round(p.n * out(ramp(b, 1.9, 3))))}</Pill>
                <div style={{ ...type(38, 100, 700), textAlign: 'center', marginTop: 24, color: LILAC }}>{p.label}</div>
              </div>
            ))}
            <div style={{ position: 'absolute', left: 0, right: 0, top: 700, textAlign: 'center', opacity: clamp(total * 1.5), transform: `translateY(${(1 - total) * 90}px)` }}>
              <div style={{ ...type(170, 75), textShadow: '0 0 50px #9b8cff88' }}>{nf(10.8 * out(ramp(b, 2.4, 3.2)), 1)}</div>
              <div style={{ ...type(46, 100, 700), color: LILAC, marginTop: 8 }}>días completos</div>
            </div>
          </>
        );
      }}
    </Shot>
  );
}

function Moon() {
  return (
    <Shot from={12} to={16} leave={0.12}>
      {(b) => {
        const gone = inn(ramp(b, 1.5, 2.2)), beam = inn(ramp(b, 2.6, 3.85));
        return (
          <>
            <Glow color="#8a7bd8" y={26} strength={0.42 * (1 - gone)} size={90} />
            <Frames name="moon" index={b * BEAT * 1.6} count={150} ext="webp" style={{ opacity: 1 - gone, transform: `translateY(${gone * -500}px) scale(${1.15 + b * 0.05})` }} />
            <AbsoluteFill style={{ alignItems: 'center', top: 1040, opacity: 1 - gone, transform: `translateY(${gone * -400}px)` }}><Words text="Y tu pulgar…" at={0.15} b={b} style={type(130, 80)} /></AbsoluteFill>
            <div style={{ position: 'absolute', left: 536, width: 8, bottom: 0, height: `${beam * 100}%`, borderRadius: 9, background: `linear-gradient(#fff, ${CYAN} 30%, ${CYAN}00)`, boxShadow: `0 0 40px ${CYAN}, 0 0 120px ${CYAN}`, opacity: beam > 0 ? 1 : 0 }} />
            <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}><Words text="¿hasta dónde subió?" at={1.9} b={b} step={0.2} style={{ ...type(150, 80), width: 800 }} /></AbsoluteFill>
          </>
        );
      }}
    </Shot>
  );
}

function Tower() {
  return (
    <Shot from={16} to={24} enter={0} leave={0.35}>
      {(b) => {
        const i = clamp(Math.floor(b * BEAT), 0, data.climb.length - 1), k = data.climb[i], n = Math.max(1, Math.ceil((4829 * k) / 330)), done = spring(b - 5.3, 5, 7);
        return (
          <>
            <Frames name="tower" index={i} count={264} ext="jpg" style={{ transform: `scale(${1.02 + 0.035 * punch(b)})` }} />
            <AbsoluteFill style={{ background: 'linear-gradient(#05050700 52%, #050507dd 72%, #050507)' }} />
            <AbsoluteFill style={{ alignItems: 'center', top: 1130 }}>
              <div style={{ ...type(260, 72), fontVariantNumeric: 'tabular-nums', textShadow: '0 8px 40px #000a' }}>{nf(4.83 * k, 1)}<span style={{ fontSize: 120 }}> km</span></div>
              <div style={{ ...type(76, 90, 800), color: CYAN, marginTop: 16, transform: `scale(${1 + 0.16 * (b > 5.3 ? Math.exp(-3 * (b - 5.3)) * done : 0.25 * punch(b))})`, textShadow: `0 0 34px ${CYAN}66` }}>{b > 5.3 ? '15 torres Eiffel' : `Torre ${n}`}</div>
            </AbsoluteFill>
          </>
        );
      }}
    </Shot>
  );
}

const LETTERS = [
  { c: 'N', word: 'Nocturno', bg: '#3416a8' }, { c: 'M', word: 'Maratonista', bg: '#c01640' },
  { c: 'R', word: 'Rápido', bg: '#0b8f93' }, { c: 'S', word: 'Sociable', bg: '#7c35ea' },
];
function Kind() {
  return (
    <Shot from={24} to={32} enter={0}>
      {(b) => {
        // One letter per beat, moving like the feed: each one snaps up into place.
        const s = b + 0.14, page = Math.min(3, Math.floor(s) + out(ramp(s % 1, 0, 0.5)) - 1), all = b >= 4;
        return (
          <>
            {!all && LETTERS.map((l, i) => {
              const y = (i - page) * 1920, speed = Math.abs(y) > 2 && Math.abs(y) < 1920 ? Math.min(18, Math.abs(y) / 40) : 0;
              return Math.abs(y) >= 1920 ? null : (
                <AbsoluteFill key={l.c} style={{ transform: `translateY(${y}px)`, background: `radial-gradient(70% 45% at 50% 42%, ${l.bg}, #08070d)`, alignItems: 'center', justifyContent: 'center', filter: speed > 1 ? `blur(${speed}px)` : undefined }}>
                  <Img src={asset(`${l.c}.png`)} style={{ height: 760, transform: `rotate(${[-6, 4, -4, 6][i]}deg) scale(${1 + 0.05 * punch(b)})`, filter: 'drop-shadow(0 40px 60px #0009)' }} />
                  <div style={{ ...type(120, 80), marginTop: 30, position: 'relative' }}>{l.word}</div>
                </AbsoluteFill>
              );
            })}
            {all && (
              <>
                <Glow color="#7c35ea" y={36} strength={0.6} size={95} />
                <AbsoluteFill style={{ alignItems: 'center', top: 300 }}><Words text="¿Qué tipo de TikTok eres?" at={4.05} b={b} step={0.1} style={{ ...type(84, 92, 800), width: 560 }} /></AbsoluteFill>
                <div style={{ position: 'absolute', left: 40, right: 40, top: 620, height: 420, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  {LETTERS.map((l, i) => { const s = spring(b - 4.05 - i * 0.12, 5, 9); return <Img key={l.c} src={asset(`${l.c}.png`)} style={{ height: 268, margin: '0 -4px', opacity: clamp(s * 3), transform: `translateY(${(1 - s) * -420 + Math.sin(b * 1.4 + i) * 9}px) rotate(${[-7, 4, -4, 7][i]}deg) scale(${1 + 0.05 * punch(b)})`, filter: 'drop-shadow(0 24px 34px #0009)' }} />; })}
                </div>
                <AbsoluteFill style={{ alignItems: 'center', top: 1090 }}><Words text="Búho desatado" at={5} b={b} step={0.3} style={{ ...type(168, 74), width: 900 }} /></AbsoluteFill>
              </>
            )}
          </>
        );
      }}
    </Shot>
  );
}

function Cards() {
  return (
    <Shot from={32} to={40}>
      {(b) => {
        const at = Math.min(7, Math.floor(b) + both(ramp(b % 1, 0.35, 1)));
        return (
          <>
            <Glow color={RED} y={52} strength={0.3 + 0.14 * punch(b)} size={110} />
            <AbsoluteFill style={{ perspective: 1900 }}>
              {Array.from({ length: 8 }, (_, i) => {
                const d = i - at, near = Math.min(1, Math.abs(d));
                if (Math.abs(d) > 2.4) return null;
                return <Img key={i} src={asset(`card${i}.jpg`)} style={{ position: 'absolute', left: 225, top: 480, width: 630, height: 1120, borderRadius: 54, zIndex: 10 - Math.round(Math.abs(d) * 3), border: '2px solid #ffffff2e', boxShadow: '0 50px 110px #000c', filter: near > 0.02 ? `brightness(${1 - near * 0.5})` : undefined, transform: `translateX(${Math.sign(d) * near * 400 + d * 170}px) translateZ(${-near * 330}px) rotateY(${clamp(d, -1, 1) * -38}deg) scale(${1 + 0.03 * punch(b) * (1 - near)})` }} />;
              })}
            </AbsoluteFill>
            <AbsoluteFill style={{ alignItems: 'center', top: 215 }}><Words text="Comparte cada historia" at={0.15} b={b} style={{ ...type(104, 80), width: 900 }} /></AbsoluteFill>
          </>
        );
      }}
    </Shot>
  );
}

function Drop() {
  return (
    <Shot from={40} to={44} leave={0}>
      {(b) => {
        const fall = both(ramp(b, 0.7, 1.75)), land = b > 1.75 ? Math.exp(-5 * (b - 1.75)) : 0, count = ramp(b, 2, 3.2), shut = both(ramp(b, 3.25, 3.95)), busy = b > 2;
        return (
          <>
            <Glow color={CYAN} y={48} strength={0.16 + 0.4 * land} size={100} />
            <AbsoluteFill style={{ alignItems: 'center', top: 400, opacity: 1 - shut }}><Words text="Solo sube tus datos" at={0.1} b={b} style={{ ...type(118, 80), width: 860 }} /></AbsoluteFill>
            <div style={{ position: 'absolute', left: 540, top: 960, width: mix(900, 14, shut), height: mix(440, 14, shut), transform: `translate(-50%,-50%) scale(${1 - 0.05 * land})`, borderRadius: mix(56, 7, shut), overflow: 'hidden', background: '#fff', boxShadow: `0 0 ${40 + 160 * land + 120 * shut}px ${CYAN}${shut > 0 ? 'ff' : '99'}` }}>
              <div style={{ position: 'absolute', left: '50%', top: '50%', width: 900, height: 440, transform: 'translate(-50%,-50%)', opacity: 1 - ramp(shut, 0, 0.4), color: '#15121c', display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 26, textAlign: 'center' }}>
                <div style={{ position: 'absolute', inset: 20, border: '5px dashed #15121c44', borderRadius: 40 }} />
                {busy ? (
                  <>
                    <div style={{ ...type(58, 90, 800), color: '#15121c' }}>Contando tus videos…</div>
                    <div style={{ width: 620, height: 26, borderRadius: 13, background: '#e8e5ee', overflow: 'hidden' }}><div style={{ width: `${count * 100}%`, height: '100%', borderRadius: 13, background: '#D91743' }} /></div>
                  </>
                ) : (
                  <>
                    <Upload size={92} color="#D91743" strokeWidth={2.4} style={{ opacity: 1 - ramp(fall, 0.75, 1), transform: `translateY(${Math.sin(b * 6) * 8}px)` }} />
                    <div style={{ ...type(60, 90, 800), color: '#15121c', lineHeight: 1.1, opacity: 1 - ramp(fall, 0.6, 0.95) }}>Arrastra aquí<br />o sube tus archivos</div>
                  </>
                )}
              </div>
            </div>
            {b < 2 && (
              <div style={{ position: 'absolute', left: 540, top: mix(1800, 960, fall), opacity: ramp(b, 0.7, 0.85) * (1 - ramp(b, 1.8, 2)), transform: `translate(-50%,-50%) rotate(${mix(16, 0, fall)}deg) scale(${mix(1.25, 0.9, fall)})`, display: 'flex', alignItems: 'center', gap: 20, padding: '30px 40px', borderRadius: 32, background: '#15121c', border: '2px solid #ffffff30', boxShadow: '0 40px 80px #000a', whiteSpace: 'nowrap', ...type(44, 96, 700) }}>
                <FileJson size={58} color={CYAN} />user_data_tiktok.json
              </div>
            )}
          </>
        );
      }}
    </Shot>
  );
}

function Mark() {
  return (
    <Shot from={44} to={48} enter={0} leave={0.3}>
      {(b) => {
        const s = mix(0.02, 1, spring(b, 4, 6)), y = mix(-60, 160, both(ramp(b % 2, 0.15, 1.9)));
        const mask = `url(${asset('s.webp')}) center/100% 100% no-repeat`;
        return (
          <>
            <Glow color={CYAN} y={50} strength={0.16 + 0.24 * punch(b)} size={80} />
            <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ position: 'relative', width: 598, height: 1000, transform: `scale(${s * (0.92 + b * 0.05 + 0.04 * punch(b))}) rotate(${mix(-14, 0, out(ramp(b, 0, 1)))}deg)`, filter: `drop-shadow(0 0 50px ${CYAN}44)` }}>
                <Img src={asset('s.webp')} style={{ width: '100%', height: '100%' }} />
                <div style={{ position: 'absolute', inset: 0, mixBlendMode: 'screen', WebkitMask: mask, mask, background: `linear-gradient(0deg, transparent ${y - 34}%, ${CYAN} ${y - 8}%, #fff ${y}%, ${RED}00 ${y + 14}%)` }} />
              </div>
            </AbsoluteFill>
          </>
        );
      }}
    </Shot>
  );
}

function End() {
  const b = useBeat() - 48;
  if (b < 0) return null;
  const s = spring(b, 5, 6), x = mix(-30, 135, both(ramp(b, 0.1, 2.4))), mask = `url(${asset('logo.webp')}) center/100% 100% no-repeat`;
  return (
    <AbsoluteFill style={{ opacity: 1 - ramp(b, 6.6, 7.25), alignItems: 'center', justifyContent: 'center' }}>
      <Glow color="#6a3df0" y={42} strength={0.55} size={110} />
      <div style={{ position: 'relative', width: 980, height: 156, transform: `scale(${mix(1.5, 1, clamp(s, 0, 1.05)) + b * 0.008})`, filter: b < 0.4 ? `blur(${(0.4 - b) * 40}px)` : undefined }}>
        <Img src={asset('logo.webp')} style={{ width: '100%', height: '100%' }} />
        <div style={{ position: 'absolute', inset: 0, mixBlendMode: 'screen', WebkitMask: mask, mask, background: `linear-gradient(100deg, transparent ${x - 22}%, ${CYAN} ${x - 8}%, #fff ${x}%, ${RED} ${x + 9}%, transparent ${x + 22}%)` }} />
      </div>
      <Words text="Tu año, completo." at={2.5} b={b} style={{ ...type(78, 88, 800), marginTop: 74 }} />
      <div style={{ ...type(38, 96, 700), marginTop: 60, padding: '26px 40px', borderRadius: 99, background: '#fff', color: '#15121c', letterSpacing: 0, opacity: ramp(b, 3.3, 3.7), transform: `translateY(${(1 - out(ramp(b, 3.3, 4.1))) * 50}px)` }}>myscrollwraped.zerosolutions.cl</div>
    </AbsoluteFill>
  );
}

const VOICE = voice as { file: string; at: number; seconds: number }[];
/** The song steps back while the narrator speaks. */
const songVolume = (frame: number) => {
  let duck = 0;
  for (const v of VOICE) {
    const t = frame / WRAPPED_FPS;
    duck = Math.max(duck, Math.min(clamp((t - v.at + 0.12) / 0.12), clamp((v.at + v.seconds + 0.25 - t) / 0.25)));
  }
  return 0.8 * (1 - 0.62 * duck);
};

export function WrappedAd() {
  const b = useBeat(), flash = [0, 16, 48].reduce((m, h) => Math.max(m, b >= h ? Math.exp(-5 * (b - h)) : 0), 0);
  return (
    <AbsoluteFill style={{ background: '#050507', overflow: 'hidden' }}>
      <Videos /><Hours /><Time /><Moon /><Tower /><Kind /><Cards /><Drop /><Mark /><End />
      {b < 32 && !(b > 13.4 && b < 16) && <div style={{ ...type(26, 100, 600), letterSpacing: 0, position: 'absolute', left: 0, right: 0, top: 170, textAlign: 'center', color: '#ffffff99' }}>Datos de ejemplo</div>}
      <AbsoluteFill style={{ background: '#fff', opacity: flash * 0.85, pointerEvents: 'none' }} />
      <Audio src={asset('song.wav')} volume={songVolume} />
      {VOICE.map((v) => <Sequence key={v.file} from={Math.round(v.at * WRAPPED_FPS)}><Audio src={asset(v.file)} /></Sequence>)}
    </AbsoluteFill>
  );
}
