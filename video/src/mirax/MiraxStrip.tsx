import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { FPS, H, W, c, ease } from './kit';
import { KitScene, LogoScene, RobotScene, TrackScene, TrainScene, planeX, wordTrainX } from './scenes';

export { FPS as MIRAX_FPS, H as MIRAX_H, W as MIRAX_W } from './kit';
export const MIRAX_DURATION = 20 * FPS;

const TRACK = 2.9;
const KIT = 7;
const ROBOT = 10.05;
const LOGO = 14;
const SQ = 48;

/** Seamless loop for a 2048x384 LED strip. Each scene is pulled in by the subject of the previous one. */
export function MiraxStrip() {
  const t = useCurrentFrame() / FPS;
  const trackEdge = wordTrainX(t) - 6;
  const flag = ease(t, [KIT - 0.45, KIT + 0.35], [-SQ * 5, W + SQ], (n) => n);
  const planeEdge = Math.min(planeX(t - KIT) - 176, ease(t, [ROBOT, ROBOT + 0.5], [0, W * 2], (n) => n));
  const lid = ease(t, [LOGO, LOGO + 0.3], [0, H / 2]);
  return (
    <AbsoluteFill style={{ backgroundColor: c.paper }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <defs>
          <clipPath id="track"><rect width={Math.max(0, trackEdge)} height={H} /></clipPath>
          <clipPath id="kit"><rect width={Math.max(0, flag + SQ * 2)} height={H} /></clipPath>
          <clipPath id="robot"><rect width={Math.max(0, planeEdge)} height={H} /></clipPath>
          <clipPath id="logo"><rect y={H / 2 - lid} width={W} height={lid * 2} /></clipPath>
        </defs>
        {t < 4 && <TrainScene t={t} />}
        {t >= TRACK && t < KIT + 0.4 && <g clipPath={t < 4 ? 'url(#track)' : undefined}><TrackScene t={t - 3.3} /></g>}
        {t >= KIT - 0.45 && t < 11.4 && <g clipPath="url(#kit)"><KitScene t={t - KIT} /></g>}
        {t >= KIT - 0.45 && t < KIT + 0.4 &&
          Array.from({ length: 32 }, (_, i) => (
            <rect key={i} x={flag + (i % 4) * SQ} y={Math.floor(i / 4) * SQ} width={SQ + 0.5} height={SQ + 0.5} fill={(i + Math.floor(i / 4)) % 2 ? c.ink : c.paper} />
          ))}
        {t >= ROBOT && t < LOGO + 0.35 && (
          <g clipPath={t < 11.4 ? 'url(#robot)' : undefined}><RobotScene t={t - 11} /></g>
        )}
        {t >= LOGO && <g clipPath="url(#logo)"><LogoScene t={t - LOGO} /></g>}
      </svg>
    </AbsoluteFill>
  );
}
