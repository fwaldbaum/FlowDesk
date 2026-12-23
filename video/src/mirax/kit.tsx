import { loadFont } from '@remotion/fonts';
import { Easing, interpolate, staticFile } from 'remotion';

export const W = 2048;
export const H = 384;
export const FPS = 60;

export const font = 'Dela Gothic One';
loadFont({ family: font, url: staticFile('fonts/DelaGothicOne-Latin.woff2') });

export const c = {
  red: '#E2001A',
  ink: '#16181D',
  paper: '#F4F1EA',
  yellow: '#FFC400',
  blue: '#0B4FD0',
  steel: '#8C909A',
};

/** Clamped interpolate over seconds. */
export const ease = (t: number, input: number[], output: number[], easing: (n: number) => number = Easing.inOut(Easing.cubic)) =>
  interpolate(t, input, output, { easing, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
