// Rules of "Buka Bar", the game in the room (bar-game.js): no three.js and no DOM, so node --test can check them
// (tests/bar-logic.test.mjs).
import { clamp01, MOVABLES } from './room-logic.js?v=3';

/* ---------- Jobs: open the bar, then get through the rush ---------- */
export const JOBS = ['apron', 'stok', 'bangku', 'laptop', 'papan', 'ramai'];
export const PREP = JOBS.slice(0, 4); // in any order; the sign can only be turned once all four are done
export const isLocked = (job, done) => (job === 'papan' && !PREP.every(j => done.has(j))) || (job === 'ramai' && !done.has('papan'));
export const nextJob = done => JOBS.find(j => !done.has(j)) ?? null;

/* ---------- Counting the stock ---------- */
export const JAR_SLOTS = 8; // places for a jar on the shelves (room-props.js)
// A new count: how many jars stand on the shelves and where, what the notebook says (sometimes one off), and four
// numbers in a row to choose from, holding both.
export function newStock(rand = Math.random) {
  const pick = n => Math.floor(rand() * n);
  const real = 4 + pick(4), note = real + pick(3) - 1;
  const slots = Array.from({ length: JAR_SLOTS }, (_, i) => i);
  while (slots.length > real) slots.splice(pick(slots.length), 1);
  const first = Math.min(real, note) - pick(4 - Math.abs(real - note));
  return { real, note, slots, choices: [0, 1, 2, 3].map(i => first + i) };
}

/* ---------- The rush: three glasses, each filled to the line ---------- */
export const LINE = .8;              // where the line sits, as a share of the glass
export const RATES = [.38, .55, .8]; // how fast each order fills, in glasses per second
export const SERVE_MIN = .5;         // let go below this, where it would score nothing, and the glass is not served yet
const TICK = 1 / 240, FLOW_IN = .15, FLOW_OUT = .12; // seconds for the stream to swell, and to run dry after letting go
export const emptyGlass = () => ({ level: 0, flow: 0, spilled: false, served: false });
// Pours for dt seconds, in small ticks so the frame rate does not matter. Letting go serves the glass once the stream
// has run dry (unless it is hardly half full); at the rim it spills and is served as it is.
export function pour(g, rate, holding, dt) {
  for (let left = dt; left > 1e-9 && !g.served; left -= TICK) {
    const s = Math.min(TICK, left), open = holding && !g.spilled;
    g.flow = clamp01(g.flow + (open ? s / FLOW_IN : -s / FLOW_OUT));
    g.level += rate * g.flow * s;
    if (g.level >= 1) Object.assign(g, { level: 1, spilled: true });
    if (!open && !g.flow && g.level >= SERVE_MIN) g.served = true;
  }
  return g;
}
// 100 points on the line, none a quarter of a glass off it, or spilled.
export function judge({ level, spilled }) {
  if (spilled) return { points: 0, verdict: 'luber' };
  const off = level - LINE, points = Math.round(100 * clamp01(1 - Math.max(0, Math.abs(off) - .01) / .25));
  return { points, verdict: points >= 90 ? 'pas' : off < 0 ? 'kurang' : 'lebih' };
}
// The last glass should be as neat as the first: the average, less half of what the last one lost on it.
export const neatness = pts => Math.max(0, Math.round(pts.reduce((a, b) => a + b, 0) / pts.length - Math.max(0, pts[0] - pts.at(-1)) / 2));
export const isSteady = pts => pts.at(-1) >= pts[0] - 3;

/* ---------- The record, kept in the visitor's browser ---------- */
export const beats = (a, b) => !b || a.neat > b.neat || (a.neat === b.neat && a.secs < b.secs);
export function readRecord(text) {
  try {
    const { neat, secs } = JSON.parse(text);
    return Number.isInteger(neat) && neat >= 0 && neat <= 100 && Number.isFinite(secs) && secs > 0 ? { neat, secs } : null;
  } catch { return null; } // nothing stored yet, or not by this game
}
export const timeText = secs => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;

/* ---------- The stools: from where they were left to the rings at the bar ---------- */
export const RINGS = [MOVABLES.stoolA, MOVABLES.stoolB].map(({ x, z }) => ({ x, z }));
export const MESS = { stoolA: { x: -1.2, z: 2.9 }, stoolB: { x: 2.9, z: -.6 } };
const REACH = .75, IN_RING = .3; // how near a ring pulls a carried stool in, and how near counts as standing in it
const gap = (p, ring) => Math.hypot(p.x - ring.x, p.z - ring.z);
// Where a stool carried to p goes: onto the nearest ring in reach that no other stool stands in, or just to p.
export function magnet(p, rings, others) {
  const [ring] = rings.filter(r => others.every(o => gap(o, r) > IN_RING)).sort((a, b) => gap(p, a) - gap(p, b));
  return ring && gap(p, ring) <= REACH ? { x: ring.x, z: ring.z } : p;
}
export const inRings = (stools, rings) => rings.filter(r => stools.some(s => gap(s, r) <= IN_RING)).length;
