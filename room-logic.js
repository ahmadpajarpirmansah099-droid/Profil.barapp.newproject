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
/* ---------- Floor plan (x/z), the one source for where things stand on the ground ---------- */
export const ISLAND = { x0: -8.2, x1: 8.2, z0: -8.2, z1: 8.2 };
export const SLAB = { x0: -5.3, x1: 5.0, z0: -5.3, z1: 5.0 }; // the room's floor
export const GRASS_Y = -.48;                                   // top of the grass; the room's floor is at y 0
// Footprints of the things a visitor can carry around, where they start.
export const MOVABLES = {
  stoolA: { x: -2.45, z: -3.0, r: .48 }, stoolB: { x: -2.45, z: -1.0, r: .48 },
  chair: { x: 2.0, z: -2.55, r: .7 }, plant: { x: 4.15, z: -2.3, r: .55 },
  bench: { x: -7.2, z: .4, r: .95 }, bike: { x: 6.6, z: -6.5, r: .9 },
  potA: { x: 6.5, z: 2.0, r: .36 }, potB: { x: 6.7, z: 3.3, r: .36 }, potC: { x: -6.3, z: 2.2, r: .36 },
  aBoard: { x: -6.1, z: 6.6, r: .55 },
};
// The door leaf: standing open straight out into the yard, or shut in its hole in the left wall.
export const DOOR_OPEN = { x0: -6.6, x1: -5.3, z0: 3.2, z1: 3.4 }, DOOR_SHUT = { x0: -5.3, x1: -5.0, z0: 3.3, z1: 4.6 };
// What stays put (with the door open; see obstaclesFor).
export const OBSTACLES = [
  { x0: -5.3, x1: -3.15, z0: -5.3, z1: 1.8 }, // bar counter
  { x0: .35, x1: 4.45, z0: -5.3, z1: -3.3 },  // desk
  { x: 1.1, z: 1.2, r: .8 },                   // coffee table
  { x0: -5.3, x1: -5.0, z0: -5.3, z1: 3.3 },  // left wall, behind the door
  { x0: -5.3, x1: -5.0, z0: 4.6, z1: 5.05 },  // left wall, in front of the door
  { x0: -5.3, x1: 5.05, z0: -5.3, z1: -5.0 }, // back wall
  DOOR_OPEN,                                   // the door, open outward
  { x: -2.2, z: -7.0, r: .45 },                // tree trunk
  { x: 6.9, z: 6.9, r: .25 },                  // garden lamp
];
// The obstacles with the door open (OBSTACLES itself) or shut, when its leaf fills the doorway instead.
export const obstaclesFor = doorOpen => (doorOpen ? OBSTACLES : OBSTACLES.map(o => (o === DOOR_OPEN ? DOOR_SHUT : o)));
export const PATH = [[-5.9, 3.95], [-6.6, 4.4], [-7.0, 5.1], [-7.2, 5.9], [-7.25, 6.8], [-7.2, 7.7]]; // stepping stones to the door
// How deep footprint a = {x, z, r} goes into b, a circle {x, z, r} or a box {x0, x1, z0, z1}. Above 0 means they hit.
export function overlap(a, b) {
  if ('r' in b) return a.r + b.r - Math.hypot(a.x - b.x, a.z - b.z);
  if (a.x > b.x0 && a.x < b.x1 && a.z > b.z0 && a.z < b.z1) return a.r + Math.min(a.x - b.x0, b.x1 - a.x, a.z - b.z0, b.z1 - a.z);
  return a.r - Math.hypot(a.x - clamp(a.x, b.x0, b.x1), a.z - clamp(a.z, b.z0, b.z1));
}

// The same angle as `to` (degrees, modulo 360) that is closest to `from`; a tie goes to from - 180.
export const turnToward = (from, to) => from + ((((to - from) % 360) + 540) % 360) - 180;

/* ---------- The game room: section cards, zoom, brewing ---------- */
// The sections that open as cards over the room, by element id. The URL hash names the open one.
export const CARDS = ['tentang', 'perjalanan', 'sehari-hari', 'barapp', 'kontak'];
export const cardFromHash = hash => (hash.startsWith('#') && CARDS.includes(hash.slice(1)) ? hash.slice(1) : null);
// Zoom of the whole-room view, within ZOOM: the wheel scales it (deltaY in pixels; down zooms out), or a pinch.
export const ZOOM = { min: .6, max: 2.5 };
export const zoomBy = (z, deltaY) => clamp(z * Math.exp(-deltaY * .0015), ZOOM.min, ZOOM.max);
export const pinchZoom = (z0, d0, d) => (d0 > 0 ? clamp(z0 * d / d0, ZOOM.min, ZOOM.max) : z0);
// Brewing at the espresso machine, in seconds after it starts: each beat is [start, end].
export const BREW = { grind: [0, .8], pour: [.6, 1.9], fill: [.8, 2.1] };
export const BREW_END = 2.3;
export const brewAt = s => ({ grind: span(s, ...BREW.grind), pour: span(s, ...BREW.pour), fill: span(s, ...BREW.fill) });
// How long a card waits for its thing to react before it shows, in seconds (no wait with reduced motion).
export const REACT = { tentang: .45, perjalanan: BREW_END, 'sehari-hari': .6, barapp: .7, kontak: .8 };

/* ---------- Carrying things around ---------- */
// Height of the ground at (x, z): the room's floor, or the grass around it.
export const groundY = (x, z) => (x >= SLAB.x0 && x <= SLAB.x1 && z >= SLAB.z0 && z <= SLAB.z1 ? 0 : GRASS_Y);
export const HOLD_MS = 330; // how long a finger rests on a thing before it picks it up
// What a press on a movable thing has turned into. A mouse carries as soon as it moves; a finger has to
// rest first, and one that moves before that is scrolling the page (or turning the room).
export function pressMode({ touch, ms, dist }) {
  if (!touch) return dist > 6 ? 'carry' : 'wait';
  if (dist > 10) return 'cancel';
  return ms >= HOLD_MS ? 'carry' : 'wait';
}
// Unit vector from a to b, or +x when they sit on the same spot.
function apart(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  return len ? [dx / len, dz / len] : [1, 0];
}
// Moves footprint a out of b (a circle or a box) along the line that separates them.
function pushOut(a, b) {
  const d = overlap(a, b);
  if (d <= 0) return;
  const near = 'r' in b ? b : { x: clamp(a.x, b.x0, b.x1), z: clamp(a.z, b.z0, b.z1) };
  if ('r' in b || near.x !== a.x || near.z !== a.z) {
    const [nx, nz] = apart(near, a);
    a.x += nx * d; a.z += nz * d;
    return;
  }
  // Center inside (or on the edge of) a box: out through the nearest side.
  const [, sx, sz] = [[a.x - b.x0, -1, 0], [b.x1 - a.x, 1, 0], [a.z - b.z0, 0, -1], [b.z1 - a.z, 0, 1]].reduce((m, s) => (s[0] < m[0] ? s : m));
  a.x += sx * d; a.z += sz * d;
}
// Pushes footprints {x, z, r} apart, out of the obstacles and onto the island, in place. The held one
// (an index, or -1) stays where the pointer put it and shoves the others; if they are stuck, it stops short.
// The room's floor is a step up from the grass: a footprint centred on the grass stays clear of it (it cannot be
// shoved up, and one let go across the edge slides off), except the held one, which is lifted over it.
export function settle(items, held, obstacles = OBSTACLES, bounds = ISLAND) {
  const place = (a, i) => {
    for (const o of obstacles) pushOut(a, o);
    if (i !== held && groundY(a.x, a.z) < 0) pushOut(a, SLAB);
    a.x = clamp(a.x, bounds.x0 + a.r, bounds.x1 - a.r);
    a.z = clamp(a.z, bounds.z0 + a.r, bounds.z1 - a.r);
  };
  for (let round = 0; round < 6; round++) {
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j], d = overlap(a, b);
      if (d <= 0) continue;
      const [nx, nz] = apart(a, b), ka = i === held ? 0 : j === held ? 1 : .5; // ka: a's share of the push
      a.x -= nx * d * ka; a.z -= nz * d * ka;
      b.x += nx * d * (1 - ka); b.z += nz * d * (1 - ka);
    }
    items.forEach(place);
  }
  if (held < 0) return;
  const h = items[held];
  items.forEach((b, k) => {
    const d = k === held ? 0 : overlap(h, b);
    if (d <= 0) return;
    const [nx, nz] = apart(b, h); // stuck: back off
    h.x += nx * d; h.z += nz * d;
  });
  place(h, held);
}

// Moves the held item toward (x, z), shoving the others (see settle), in steps of at most STEP with a settle
// after each. settle pushes a footprint out through the nearest side, so one long jump could land it past the
// middle of a wall and out the far side; STEP stays below the shallowest such depth (pot .36 + door leaf .1).
// settle alone can still leave a shoved item inside a pinned neighbour, or wedged between two fixed things,
// so a step that makes any overlap deeper than before is undone and the held item stops short there.
export const STEP = .2;
const deepest = (items, obstacles) => items.reduce((m, a, i) =>
  Math.max(m, ...obstacles.map(o => overlap(a, o)), ...items.slice(i + 1).map(b => overlap(a, b))), 0);
export function carryTo(items, held, x, z, obstacles = OBSTACLES, bounds = ISLAND) {
  const h = items[held];
  x = clamp(x, bounds.x0 + h.r, bounds.x1 - h.r); // a pointer past the edge holds it at the edge, at no extra cost
  z = clamp(z, bounds.z0 + h.r, bounds.z1 - h.r);
  let allowed = Math.max(deepest(items, obstacles), 1e-3);
  for (let n = Math.ceil(Math.hypot(x - h.x, z - h.z) / STEP); n > 0; n--) {
    const was = items.map(a => [a.x, a.z]), dx = x - h.x, dz = z - h.z, k = Math.min(1, STEP / (Math.hypot(dx, dz) || 1));
    h.x += dx * k;
    h.z += dz * k;
    settle(items, held, obstacles, bounds);
    const now = deepest(items, obstacles);
    if (now > allowed) { items.forEach((a, i) => { [a.x, a.z] = was[i]; }); return; } // wedged: stop short
    if (Math.hypot(h.x - was[held][0], h.z - was[held][1]) < 1e-4) return;          // blocked: more steps change nothing
    allowed = Math.max(now, 1e-3);
  }
}