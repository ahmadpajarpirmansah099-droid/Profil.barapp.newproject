// Plain math for the 3D room: no three.js and no DOM, so node --test can check it (tests/room-logic.test.mjs).
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const clamp01 = v => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = t => 1 - Math.pow(1 - t, 3);
export const easeBack = t => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2));
export const span = (p, a, b) => clamp01((p - a) / (b - a)); // 0 before a, 1 after b
