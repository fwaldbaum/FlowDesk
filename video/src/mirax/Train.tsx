import { Easing } from 'remotion';
import type { ReactNode } from 'react';
import { H, W, c, ease, font } from './kit';

export const RAIL_Y = 340;
const LOCO = 330;
const GAP = 18;

export type Car = { width: number; body: ReactNode };

export const trainLength = (cars: Car[]) => LOCO + cars.reduce((sum, car) => sum + car.width + GAP, 0);

/** Left edge of the train: rolls in, creeps through the hold, pulls away. */
export const trainX = (t: number, length: number, [enter, stop, go, exit]: number[], creep: number) => {
  const rest = (W - length) / 2;
  if (t < stop) return ease(t, [enter, stop], [-length - 60, rest - creep / 2], Easing.out(Easing.cubic));
  if (t < go) return ease(t, [stop, go], [rest - creep / 2, rest + creep / 2], Easing.linear);
  return ease(t, [go, exit], [rest + creep / 2, W + 260], Easing.in(Easing.cubic));
};

function Wheel({ x, r, roll }: { x: number; r: number; roll: number }) {
  return (
    <g transform={`translate(${x} ${RAIL_Y - r}) rotate(${(roll / r) * 57.3})`}>
      <circle r={r} fill={c.ink} />
      <circle r={r * 0.68} fill={c.steel} />
      <path d={`M0 ${-r * 0.68}V${r * 0.68}M${-r * 0.68} 0H${r * 0.68}`} stroke={c.ink} strokeWidth={r * 0.2} />
      <circle r={r * 0.24} fill={c.ink} />
    </g>
  );
}

function Loco({ roll }: { roll: number }) {
  const rod = (roll / 40) % (Math.PI * 2);
  const ry = Math.sin(rod) * 18;
  const rx = Math.cos(rod) * 18;
  return (
    <g>
      <path d="M306 300h22l16 34h-38z" fill={c.ink} />
      <rect x={6} y={282} width={308} height={20} rx={4} fill={c.ink} />
      <rect x={112} y={168} width={196} height={116} rx={22} fill={c.red} />
      <rect x={160} y={168} width={14} height={116} fill={c.yellow} />
      <rect x={228} y={168} width={14} height={116} fill={c.yellow} />
      <rect x={14} y={112} width={112} height={172} rx={8} fill={c.red} />
      <rect x={0} y={96} width={140} height={22} rx={8} fill={c.ink} />
      <rect x={36} y={136} width={66} height={58} rx={6} fill={c.yellow} />
      <path d="M252 170v-46h-12v-24h60v24h-12v46z" fill={c.ink} />
      <path d="M178 170v-14a22 22 0 0 1 44 0v14z" fill={c.yellow} />
      <circle cx={312} cy={206} r={16} fill={c.yellow} />
      <Wheel x={66} r={40} roll={roll} />
      <Wheel x={164} r={40} roll={roll} />
      <Wheel x={258} r={27} roll={roll} />
      <rect x={66 + rx - 8} y={RAIL_Y - 40 + ry - 6} width={114} height={12} rx={6} fill={c.paper} stroke={c.ink} strokeWidth={3} />
    </g>
  );
}

export function Rails() {
  return (
    <g>
      {Array.from({ length: 44 }, (_, i) => (
        <rect key={i} x={i * 48 + 4} y={RAIL_Y + 8} width={26} height={14} fill={c.steel} />
      ))}
      <rect x={0} y={RAIL_Y} width={W} height={9} fill={c.ink} />
      <rect x={0} y={RAIL_Y + 22} width={W} height={H - RAIL_Y - 22} fill={c.ink} />
    </g>
  );
}

/** Puffs stay where they were released, so they trail behind a moving engine. */
function Steam({ t, xAt }: { t: number; xAt: (t: number) => number }) {
  const step = 0.13;
  const puffs = [];
  for (let i = Math.max(0, Math.ceil((t - 1.3) / step)); i * step <= t; i++) {
    const age = t - i * step;
    const x = xAt(i * step) + 270 - age * 50 + Math.sin(i * 2.4) * 8;
    puffs.push(<circle key={i} cx={x} cy={88 - age * 62} r={12 + age * 30} fill="#CFCAC0" opacity={Math.max(0, 1 - age / 1.3)} />);
  }
  return <g>{puffs}</g>;
}

export function Train({ t, cars, xAt, steam = 1 }: { t: number; cars: Car[]; xAt: (t: number) => number; steam?: number }) {
  const x = xAt(t);
  const locoAt = trainLength(cars) - LOCO;
  let cursor = 0;
  return (
    <g>
      <g opacity={steam}>
        <Steam t={t} xAt={(s) => xAt(s) + locoAt} />
      </g>
      <g transform={`translate(${x} 0)`}>
        {cars.map((car, i) => {
          const left = cursor;
          cursor += car.width + GAP;
          return (
            <g key={i} transform={`translate(${left} 0)`}>
              <rect x={car.width - 6} y={292} width={GAP + 14} height={9} fill={c.ink} />
              {car.body}
              <rect x={0} y={284} width={car.width} height={18} rx={4} fill={c.ink} />
              <Wheel x={46} r={25} roll={x} />
              <Wheel x={car.width - 46} r={25} roll={x} />
            </g>
          );
        })}
        <g transform={`translate(${locoAt} 0)`}>
          <Loco roll={x} />
        </g>
      </g>
    </g>
  );
}

export function LetterBox({ width, fill, color, children, size = 150 }: { width: number; fill: string; color: string; children: string; size?: number }) {
  return (
    <g>
      <rect x={4} y={92} width={width - 8} height={194} rx={12} fill={fill} />
      <text x={width / 2} y={189 + size * 0.36} textAnchor="middle" fontFamily={font} fontSize={size} fill={color}>
        {children}
      </text>
    </g>
  );
}
