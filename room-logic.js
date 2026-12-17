// Plain math for the 3D room: no three.js and no DOM, so node --test can check it (tests/room-logic.test.mjs).
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const clamp01 = v => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = t => 1 - Math.pow(1 - t, 3);
export const easeBack = t => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2));
export const span = (p, a, b) => clamp01((p - a) / (b - a)); // 0 before a, 1 after b

// The opening after the cube is clicked, in seconds: each beat is [start, end].
export const OPEN = {
  crouch: [0, .3], jump: [.3, .95], land: [.95, 1.2], spread: [1.1, 1.8], grass: [1.3, 2.2],
  wallL: [1.7, 2.3], wallB: [1.9, 2.5], items: [2.1, 4.0], finale: [3.7, 4.5],
};
export const OPEN_END = 4.5, BUILT_AT = 4.1;
export const SKIP_AFTER = .6; // a click this soon after the first one is a double-click, not a skip
export const DROP = .45, DROP_FROM = 3; // how long one piece of furniture falls, and from how high
// Piece i of n falls during [start, start + DROP]; the falls are spread evenly over OPEN.items.
export function dropWindow(i, n) {
  const [a, b] = OPEN.items, s = a + (n > 1 ? (b - a - DROP) * i / (n - 1) : 0);
  return [s, s + DROP];
}
// Height above the landing spot while falling (u: 0 → 1), speeding up like a real fall.
export const dropHeight = u => DROP_FROM * (1 - clamp01(u) ** 2);