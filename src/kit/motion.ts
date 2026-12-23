import type {V3, Word} from './types';

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const mix3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const smooth = (k: number) => k * k * (3 - 2 * k);

/** 0 before `from`, 1 after `from + length`, eased in between. Times are seconds. */
export const ramp = (t: number, from: number, length = 0.5) => smooth(clamp01((t - from) / length));

/** Like ramp, but overshoots a little and settles. Good for things that pop in. */
export const pop = (t: number, from: number, length = 0.45) => {
  const k = clamp01((t - from) / length);
  if (k === 0 || k === 1) return k;
  return 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
};

/** Small repeatable shake, for strain. The same frame always gives the same value. */
export const tremble = (t: number, amount: number) => amount * (Math.sin(t * 47) * 0.6 + Math.sin(t * 71 + 1) * 0.4);

/** The second a word is spoken inside a scene, or `fallback` if it isn't there. */
export const when = (words: Word[], word: string, fallback = 0) => {
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  return words.find((w) => clean(w.text) === clean(word))?.start ?? fallback;
};
