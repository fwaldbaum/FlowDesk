import { Easing, staticFile } from 'remotion';
import { LetterBox, Rails, Train, trainLength, trainX, type Car } from './Train';
import { H, W, c, ease, font } from './kit';

// Trenes: the wagons spell the word.
const paints = [
  [c.blue, c.paper],
  [c.yellow, c.ink],
  [c.red, c.paper],
  [c.ink, c.paper],
  [c.yellow, c.ink],
  [c.blue, c.paper],
];
const wordCars: Car[] = [...'TRENES'].map((letter, i) => ({
  width: 226,
  body: (
    <LetterBox width={226} fill={paints[i][0]} color={paints[i][1]}>
      {letter}
    </LetterBox>
  ),
}));
export const wordTrainX = (t: number) => trainX(t, trainLength(wordCars), [0, 1, 2.8, 3.7], 70);

export function TrainScene({ t }: { t: number }) {
  return (
    <g>
      <rect width={W} height={H} fill={c.paper} />
      <Rails />
      <Train t={t} cars={wordCars} xAt={wordTrainX} />
    </g>
  );
}

// Autopistas: a slot-car oval that uses the whole strip, seen from above.
const trackBox = (inset: number) => ({ x: inset, y: inset, width: W - inset * 2, height: H - inset * 2, rx: H / 2 - inset });

function onLane(inset: number, distance: number) {
  const r = H / 2 - inset;
  const straight = W - H;
  const arc = Math.PI * r;
  const lap = 2 * (straight + arc);
  let d = ((distance % lap) + lap) % lap;
  if (d < straight) return { x: H / 2 + d, y: inset, a: 0 };
  d -= straight;
  if (d < arc) {
    const a = d / r;
    return { x: W - H / 2 + Math.sin(a) * r, y: H / 2 - Math.cos(a) * r, a };
  }
  d -= arc;
  if (d < straight) return { x: W - H / 2 - d, y: H - inset, a: Math.PI };
  const a = (d - straight) / r;
  return { x: H / 2 - Math.sin(a) * r, y: H / 2 + Math.cos(a) * r, a: a + Math.PI };
}

function SlotCar({ inset, distance, color, stripe }: { inset: number; distance: number; color: string; stripe: string }) {
  const p = onLane(inset, distance);
  return (
    <g>
      {Array.from({ length: 9 }, (_, i) => {
        const q = onLane(inset, distance - 46 - i * 15);
        return <circle key={i} cx={q.x} cy={q.y} r={9 - i * 0.9} fill={color} opacity={0.5 - i * 0.05} />;
      })}
      <g transform={`translate(${p.x} ${p.y}) rotate(${(p.a * 180) / Math.PI})`}>
        {[-30, 20].map((x) => [-22, 14].map((y) => <rect key={`${x}${y}`} x={x} y={y} width={19} height={8} rx={2} fill="#000" />))}
        <path d="M-46 -16h58l26 6q10 4 10 10t-10 10l-26 6h-58q-4 0-4-4v-24q0-4 4-4z" fill={color} />
        <rect x={-46} y={-4} width={92} height={8} fill={stripe} />
        <path d="M-20 -12h26q8 12 0 24h-26q-6-12 0-24z" fill={c.ink} />
        <rect x={-54} y={-19} width={9} height={38} rx={2} fill={stripe} />
      </g>
    </g>
  );
}

export function TrackScene({ t }: { t: number }) {
  const swap = ease(t, [1.65, 2], [0, 1]);
  const label = { x: W / 2, textAnchor: 'middle' as const, fontFamily: font, fontSize: 128, fill: c.ink };
  return (
    <g>
      <clipPath id="infield">
        <rect {...trackBox(106)} />
      </clipPath>
      <rect width={W} height={H} fill={c.red} />
      <rect {...trackBox(12)} fill="#2A2D35" stroke={c.paper} strokeWidth={12} />
      <rect {...trackBox(12)} fill="none" stroke={c.ink} strokeWidth={12} strokeDasharray="34 34" />
      <rect {...trackBox(40)} fill="none" stroke={c.steel} strokeWidth={4} />
      <rect {...trackBox(82)} fill="none" stroke={c.steel} strokeWidth={4} />
      <rect {...trackBox(108)} fill={c.yellow} stroke={c.paper} strokeWidth={6} />
      <g clipPath="url(#infield)">
        <text {...label} y={238 - swap * 180}>
          AUTOPISTAS
        </text>
        <text {...label} y={238 + (1 - swap) * 180}>
          RADIO CONTROL
        </text>
      </g>
      <SlotCar inset={40} distance={t * 1720 + 500} color={c.red} stripe={c.paper} />
      <SlotCar inset={82} distance={t * 1560 + 760 + Math.sin(t * 2) * 120} color={c.blue} stripe={c.yellow} />
    </g>
  );
}

// Maquetas: a kit sprue; the parts snap off, build a plane and it takes off.
const FRAME = 22;
const parts = [
  { d: 'M-150 -7L-128 -17H70Q146 -14 158 0Q146 14 70 17H-128L-150 7Z', from: [340, 192, 0], at: 1 },
  { d: 'M-34 0H38L20 -128Q18 -138 6 -138H-14Q-22 -138 -23 -130Z', from: [150, 164, 0], at: 1.12 },
  { d: 'M-34 0H38L20 128Q18 138 6 138H-14Q-22 138 -23 130Z', from: [540, 214, 0], at: 1.24 },
  { d: 'M-18 -52Q-16 -58 -8 -58H0Q6 -58 8 -52L16 0L8 52Q6 58 0 58H-8Q-16 58 -18 52L-12 0Z', from: [340, 92, 90], at: 1.36 },
  { d: 'M-5 -56Q0 -62 5 -56L7 0L5 56Q0 62 -5 56L-7 0Z', from: [340, 292, 90], at: 1.48 },
];
const seats = [
  [0, 0],
  [28, -12],
  [28, 12],
  [-126, 0],
  [162, 0],
];
const TAKEOFF = 2.75;
export const planeX = (t: number) =>
  t < TAKEOFF + 0.3
    ? ease(t, [TAKEOFF, TAKEOFF + 0.3], [340, 250], Easing.out(Easing.quad))
    : ease(t, [TAKEOFF + 0.3, TAKEOFF + 1.25], [250, W + 420], Easing.in(Easing.quad));

export function KitScene({ t }: { t: number }) {
  const plastic = '#D9DEE8';
  const pop = Easing.out(Easing.back(1.4));
  const slide = ease(t, [0, 0.55], [60, 0], Easing.out(Easing.cubic));
  const painted = ease(t, [2.05, 2.4], [0, 1]);
  const flying = t > 2.1;
  const x = planeX(t);
  const y = 192 - ease(t, [TAKEOFF + 0.3, TAKEOFF + 1.2], [0, 12]);
  const letters = [...'MAQUETAS'];
  return (
    <g>
      <rect width={W} height={H} fill={c.blue} />
      <g transform={`translate(${slide} 0)`}>
        <g fill="none" stroke={plastic} strokeWidth={13}>
          <rect x={FRAME} y={FRAME} width={W - FRAME * 2} height={H - FRAME * 2} rx={14} />
          <path d={`M664 ${FRAME}V${H - FRAME}`} />
        </g>
        <g stroke={plastic} strokeWidth={9}>
          {letters.map((_, i) => {
            const lx = 760 + i * 166;
            return <path key={i} d={`M${lx} ${FRAME}V126M${lx} 262V${H - FRAME}`} />;
          })}
          <path d={`M150 ${FRAME}V40M150 158V${H - FRAME}M540 ${FRAME}V220M540 344V${H - FRAME}M340 ${FRAME}V80M340 100V180M340 204V286M340 298V${H - FRAME}`} />
        </g>
        {letters.map((letter, i) => (
          <text key={i} x={760 + i * 166} y={246} textAnchor="middle" fontFamily={font} fontSize={152} fill={c.paper}>
            {letter}
          </text>
        ))}
        {parts.map((part, i) => {
          const k = ease(t, [part.at, part.at + 0.5], [0, 1], pop);
          const [fx, fy, fr] = part.from;
          const [sx, sy] = seats[i];
          const spin = i === 4 && flying ? Math.cos(t * 47) : 1;
          return (
            <g key={i} transform={`translate(${fx + (x + sx - fx) * k} ${fy + (y + sy - fy) * k}) rotate(${fr * (1 - k)}) scale(1 ${spin})`}>
              <path d={part.d} fill={plastic} stroke={c.ink} strokeWidth={5 * k} strokeLinejoin="round" />
              <path d={part.d} fill={i === 0 || i === 3 ? c.red : c.yellow} opacity={painted} stroke={c.ink} strokeWidth={5} strokeLinejoin="round" />
            </g>
          );
        })}
        <path d="M-14 -11H26Q42 0 26 11H-14Q-22 0 -14 -11Z" fill={c.ink} opacity={painted} transform={`translate(${x + 40} ${y})`} />
      </g>
    </g>
  );
}

// Robótica: the LED strip becomes the robot's visor.
const CELL = 16;
const glyphs: Record<string, string[]> = {
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
};
const wordLit = (col: number, row: number) => {
  const x = col - 17;
  const i = Math.floor(x / 12);
  if (x < 0 || i > 7) return false;
  const gx = Math.floor((x % 12) / 2);
  if (gx > 4) return false;
  const accent = (x % 12) - (5 - row);
  if (i === 3 && row >= 2 && row <= 5 && accent >= 3 && accent <= 5) return true;
  const gy = Math.floor((row - 7) / 2);
  return gy >= 0 && gy < 7 && glyphs['ROBOTICA'[i]][gy][gx] === '1';
};
const eyeLit = (col: number, row: number, open: number, look: number) =>
  [42, 85].some((cx) => {
    const dx = Math.abs(col - cx - look);
    const h = Math.max(0.6, 8.5 * open);
    const dy = Math.abs(row - 11.5);
    if (dx > 10 || dy > h) return false;
    return !(open > 0.5 && dx + (dy - h) > 8.5 && dx > 7);
  });

export function RobotScene({ t }: { t: number }) {
  const look = Math.round(ease(t, [0.45, 0.6, 0.9, 1.05, 1.25, 1.35], [-9, -9, -9, 9, 9, 0]));
  const open = ease(t, [0.2, 0.42, 1.3, 1.4, 1.5], [0, 1, 1, 0, 0]);
  const word = ease(t, [1.45, 1.65], [0, 1]);
  let on = '';
  let off = '';
  for (let row = 0; row < H / CELL; row++) {
    for (let col = 0; col < W / CELL; col++) {
      const lit = word > 0 ? wordLit(col, Math.round(11.5 + (row - 11.5) / word)) : eyeLit(col, row, open, look);
      const dot = `M${col * CELL + 2} ${row * CELL + 8}a6 6 0 1 0 12 0a6 6 0 1 0-12 0`;
      if (lit) on += dot;
      else off += dot;
    }
  }
  return (
    <g>
      <rect width={W} height={H} fill="#0A0B0E" />
      <path d={off} fill="#20232B" />
      <path d={on} fill={c.yellow} />
    </g>
  );
}

// Close: the engine hauls the logo in, waits, and leaves the track empty for the loop.
const LOGO_W = 690;
const LOGO_H = (LOGO_W * 140) / 407;
const logoCars: Car[] = [
  {
    width: 640,
    body: (
      <LetterBox width={640} fill={c.yellow} color={c.ink} size={118}>
        mirax.cl
      </LetterBox>
    ),
  },
  {
    width: 716,
    body: <image href={staticFile('mirax/logo.svg')} x={13} y={280 - LOGO_H} width={LOGO_W} height={LOGO_H} />,
  },
];
export const logoTrainX = (t: number) => trainX(t, trainLength(logoCars), [0.15, 1.3, 4.7, 5.6], 0);

export function LogoScene({ t }: { t: number }) {
  return (
    <g>
      <rect width={W} height={H} fill={c.paper} />
      <Rails />
      <Train t={t} cars={logoCars} xAt={logoTrainX} steam={ease(t, [5.3, 5.95], [1, 0])} />
    </g>
  );
}
