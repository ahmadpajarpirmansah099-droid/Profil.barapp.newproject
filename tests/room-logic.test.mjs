// Pure logic of the 3D room (room-logic.js). Run: node --test tests/room-logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, span, easeOut, easeBack } from '../room-logic.js';
import { OPEN, OPEN_END, BUILT_AT, DROP, DROP_FROM, dropWindow, dropHeight } from '../room-logic.js';
import { ISLAND, MOVABLES, OBSTACLES, overlap } from '../room-logic.js';
import { turnToward } from '../room-logic.js';
import { settle, carryTo, groundY, pressMode, HOLD_MS, GRASS_Y, SLAB } from '../room-logic.js';
import { CARDS, cardFromHash, ZOOM, zoomBy, pinchZoom, BREW, BREW_END, brewAt, REACT, DOOR_SHUT, obstaclesFor } from '../room-logic.js';
const near = (a, b) => Math.abs(a - b) < 1e-9;
const tight = (a, b) => overlap(a, b) <= 1e-3;

test('helpers keep their old shapes', () => {
  assert.equal(span(5, 0, 10), .5);
  assert.equal(span(-1, 0, 10), 0);
  assert.equal(easeOut(1), 1);
  assert.equal(easeBack(0), 0);
  assert.equal(easeBack(1), 1);
  assert.equal(clamp(9, 0, 3), 3);
});

test('every opening beat sits inside the opening', () => {
  for (const [a, b] of Object.values(OPEN)) assert.ok(0 <= a && a < b && b <= OPEN_END);
  assert.ok(BUILT_AT < OPEN_END);
});

test('furniture drops one after another inside the items beat', () => {
  const n = 28, w = Array.from({ length: n }, (_, i) => dropWindow(i, n));
  assert.equal(w[0][0], OPEN.items[0]);
  assert.ok(Math.abs(w[n - 1][1] - OPEN.items[1]) < 1e-9);
  w.forEach(([s, e], i) => {
    assert.ok(Math.abs(e - s - DROP) < 1e-9);
    if (i) assert.ok(s > w[i - 1][0]);
  });
  assert.deepEqual(dropWindow(0, 1), [OPEN.items[0], OPEN.items[0] + DROP]);
});

test('a drop starts high and lands at zero', () => {
  assert.equal(dropHeight(0), DROP_FROM);
  assert.equal(dropHeight(1), 0);
  for (let u = 0; u <= 1; u += .05) assert.ok(dropHeight(u) >= 0);
});

test('overlap measures how deep a footprint goes into a circle or a box', () => {
  assert.ok(near(overlap({ x: 0, z: 0, r: 1 }, { x: 1.5, z: 0, r: 1 }), .5));
  assert.ok(near(overlap({ x: 0, z: 0, r: .5 }, { x0: .3, x1: 1, z0: -1, z1: 1 }), .2));
  assert.ok(near(overlap({ x: .5, z: 0, r: .5 }, { x0: .3, x1: 1, z0: -1, z1: 1 }), .7));
  assert.ok(overlap({ x: 0, z: 0, r: .5 }, { x0: 2, x1: 3, z0: 0, z1: 1 }) < 0);
});

test('everything movable starts on the island, clear of everything else', () => {
  const list = Object.entries(MOVABLES);
  for (const [name, m] of list) {
    assert.ok(m.x - m.r >= ISLAND.x0 && m.x + m.r <= ISLAND.x1 && m.z - m.r >= ISLAND.z0 && m.z + m.r <= ISLAND.z1, name);
    OBSTACLES.forEach((o, i) => assert.ok(overlap(m, o) <= 0, `${name} hits obstacle ${i}`));
  }
  list.forEach(([a, m], i) => list.slice(i + 1).forEach(([b, n]) => assert.ok(overlap(m, n) <= 0, `${a} hits ${b}`)));
});

test('turnToward goes the short way round', () => {
  assert.equal(turnToward(350, 10), 370);
  assert.equal(turnToward(10, 350), -10);
  assert.equal(turnToward(765, 30), 750);
  assert.equal(turnToward(45, 45), 45);
  assert.equal(turnToward(0, 180), -180);
});

test('a carried item stays on the island', () => {
  const items = [{ x: 9, z: 0, r: .5 }];
  settle(items, 0, [], ISLAND);
  assert.ok(near(items[0].x, ISLAND.x1 - .5));
});

test('a carried item is pushed out of the bar counter', () => {
  const items = [{ x: -3.3, z: 0, r: .48 }];
  settle(items, 0);
  OBSTACLES.forEach(o => assert.ok(tight(items[0], o)));
});

test('a carried stool shoves the other one and stays under the pointer', () => {
  const items = [{ x: 0, z: 0, r: .5 }, { x: .6, z: 0, r: .5 }];
  settle(items, 0, [], ISLAND);
  assert.deepEqual([items[0].x, items[0].z], [0, 0]);
  assert.ok(near(items[1].x, 1));
});

test('if the shoved item is stuck against a wall, the carried one stops short', () => {
  const wall = { x0: 1, x1: 2, z0: -5, z1: 5 };
  const items = [{ x: 0, z: 0, r: .5 }, { x: .4, z: 0, r: .5 }];
  settle(items, 0, [wall], ISLAND);
  items.forEach(it => assert.ok(tight(it, wall)));
  assert.ok(tight(items[0], items[1]));
});

test('a chain push at the island edge keeps everyone on the island and apart', () => {
  const items = [{ x: 7.0, z: 0, r: .5 }, { x: 7.6, z: 0, r: .5 }, { x: 7.7, z: .9, r: .5 }];
  settle(items, 0);
  for (const it of items) assert.ok(it.x + it.r <= ISLAND.x1 + 1e-9 && it.x - it.r >= ISLAND.x0 - 1e-9);
  items.forEach((a, i) => items.slice(i + 1).forEach(b => assert.ok(tight(a, b))));
});

test('the start layout is already settled', () => {
  const items = Object.values(MOVABLES).map(m => ({ ...m }));
  settle(items, -1);
  assert.deepEqual(items, Object.values(MOVABLES));
});

test('a stool fits through the door', () => {
  const items = [{ x: -5.15, z: 3.95, r: .48 }];
  settle(items, 0);
  assert.deepEqual(items[0], { x: -5.15, z: 3.95, r: .48 });
});

test('the room floor sits above the grass', () => {
  assert.equal(groundY(0, 0), 0);
  assert.equal(groundY(SLAB.x1 + 1, 0), GRASS_Y);
  assert.equal(groundY(-6, 0), GRASS_Y);
});

test('a stool let go across the edge of the floor rests on the level under its centre', () => {
  const off = [{ x: SLAB.x1 + .2, z: 0, r: .48 }], on = [{ x: SLAB.x1 - .2, z: 0, r: .48 }];
  settle(off, -1);
  settle(on, -1);
  assert.ok(off[0].x >= SLAB.x1 + .48 - 1e-9, `the one over the grass ended at x ${off[0].x}`);
  assert.equal(on[0].x, SLAB.x1 - .2); // over the floor: it may hang over the edge
});

test('a pot shoved toward the floor from the grass stops at its edge', () => {
  const pot = { x: 5.6, z: 0, r: .36 }, stool = { x: 6.5, z: 0, r: .48 };
  carryTo([pot, stool], 1, 4.5, 0);
  assert.ok(pot.x >= SLAB.x1 + pot.r - 1e-3, `pot ended at x ${pot.x.toFixed(2)}`);
});

test('a stool can still be carried from the grass up onto the floor', () => {
  const items = [{ x: 6.5, z: 0, r: .48 }];
  carryTo(items, 0, 3, 0);
  assert.ok(near(items[0].x, 3), `ended at x ${items[0].x}`);
});

test('touch needs a hold; a swipe stays a scroll', () => {
  assert.equal(pressMode({ touch: false, ms: 50, dist: 7 }), 'carry');
  assert.equal(pressMode({ touch: false, ms: 900, dist: 3 }), 'wait');
  assert.equal(pressMode({ touch: true, ms: 200, dist: 2 }), 'wait');
  assert.equal(pressMode({ touch: true, ms: HOLD_MS, dist: 2 }), 'carry');
  assert.equal(pressMode({ touch: true, ms: 120, dist: 14 }), 'cancel');
});

test('a carried stool cannot be pulled through a wall, however far the pointer jumps', () => {
  const items = [{ x: -6.3, z: 2.6, r: .48 }];
  carryTo(items, 0, -4.6, 1.6);
  assert.ok(items[0].x <= -5.3 - .48 + 1e-9, `ended at x ${items[0].x}`);
  OBSTACLES.forEach(o => assert.ok(tight(items[0], o)));
});

test('a stool shoved against a wall is not pushed through it by a sudden jump', () => {
  const items = [{ x: -3.5, z: 2.5, r: .48 }, { x: -4.52, z: 2.5, r: .48 }];
  carryTo(items, 0, -4.4, 2.5);
  assert.ok(items[1].x >= -5.0 + .48 - 1e-9, `shoved one ended at x ${items[1].x}`);
  assert.ok(tight(items[0], items[1]));
});

test('carryTo goes all the way when nothing is in the way', () => {
  const items = [{ x: -1, z: 2.5, r: .48 }]; // passes 1.8 from the coffee table, clear of it
  carryTo(items, 0, 3, 3.5);
  assert.ok(near(items[0].x, 3) && near(items[0].z, 3.5), `ended at ${items[0].x}, ${items[0].z}`);
});

test('pushing the plant up the island edge does not stack the two stools behind it', () => {
  // room.js lists the stools before the plant, so the held plant comes after the pair it squeezes
  const stoolA = { x: 7.72, z: 6.76, r: .48 }, stoolB = { x: 7.72, z: 7.72, r: .48 }, plant = { x: 7.45, z: 5.6, r: .55 };
  const items = [stoolA, stoolB, plant];
  for (let k = 1; k <= 20; k++) carryTo(items, 2, 7.45, 5.6 + k * .05);
  assert.ok(tight(stoolA, stoolB), `stools overlap ${overlap(stoolA, stoolB).toFixed(3)}`);
  assert.ok(tight(plant, stoolA));
});

test('a bench shoved along the back of the house never goes into the wall or the tree', () => {
  const bench = { x: -3.6, z: -6.25, r: .95 }, pot = { x: -5.0, z: -6.25, r: .36 };
  let worst = 0;
  for (let k = 1; k <= 30; k++) {
    carryTo([bench, pot], 1, -5.0 + k * .1, -6.25);
    worst = Math.max(worst, ...OBSTACLES.map(o => overlap(bench, o)));
  }
  assert.ok(worst <= 1e-3, `bench went ${worst.toFixed(3)} into something fixed`);
});

test('a stool carried into the gap between the tree and the island edge stays out of the trunk', () => {
  const stool = { x: -.5, z: -7.72, r: .48 }; // the gap between the trunk and the edge is .75, the stool .96
  carryTo([stool], 0, -4, -7.72);
  assert.ok(stool.x > -2.2, `ended at x ${stool.x.toFixed(2)}, past the trunk`);
  OBSTACLES.forEach(o => assert.ok(tight(stool, o)));
});

// How much work carryTo does, counted as reads of the island's bounds (settle reads them for every footprint it places).
function cost(items, x, z) {
  let reads = 0;
  const bounds = new Proxy(ISLAND, { get: (o, k) => { reads++; return o[k]; } });
  carryTo(items, 0, x, z, OBSTACLES, bounds);
  return reads;
}

test('a pointer far past the island edge costs no more than one at the edge', () => {
  const far = cost([{ x: 7, z: -3, r: .48 }], 400, -3), edge = cost([{ x: 7, z: -3, r: .48 }], 7.72, -3);
  assert.ok(far <= edge, `far: ${far} reads, edge: ${edge}`);
});

test('a carry blocked by the bar counter stops trying, however deep the pointer goes', () => {
  const deep = cost([{ x: -2.67, z: -1, r: .48 }], -8, -1), shallow = cost([{ x: -2.67, z: -1, r: .48 }], -3.1, -1);
  assert.ok(deep <= shallow, `deep: ${deep} reads, shallow: ${shallow}`);
});

/* ---------- The game room: cards, zoom, brewing, the door ---------- */
test('only the five section ids open a card', () => {
  for (const id of CARDS) assert.equal(cardFromHash('#' + id), id);
  for (const h of ['', '#', '#top', '#main', '#menu', 'kontak', '#Kontak']) assert.equal(cardFromHash(h), null);
});

test('scrolling down zooms out and up zooms in, inside the limits', () => {
  assert.deepEqual(ZOOM, { min: .6, max: 2.5 });
  assert.ok(zoomBy(1, 100) < 1);
  assert.ok(zoomBy(1, -100) > 1);
  assert.equal(zoomBy(1.3, 0), 1.3);
  assert.equal(zoomBy(1, 1e6), ZOOM.min);
  assert.equal(zoomBy(1, -1e6), ZOOM.max);
  assert.ok(Math.abs(zoomBy(zoomBy(1.3, 120), -120) - 1.3) < 1e-9);
});

test('a pinch scales the zoom by how far the fingers spread', () => {
  assert.ok(Math.abs(pinchZoom(1, 100, 150) - 1.5) < 1e-9);
  assert.equal(pinchZoom(2, 100, 400), ZOOM.max);
  assert.equal(pinchZoom(1, 100, 10), ZOOM.min);
  assert.equal(pinchZoom(1.2, 0, 50), 1.2);
});

test('brewing grinds, pours and fills the cup, all done by BREW_END', () => {
  assert.deepEqual(brewAt(-1), { grind: 0, pour: 0, fill: 0 });
  assert.deepEqual(brewAt(BREW_END), { grind: 1, pour: 1, fill: 1 });
  assert.ok(BREW.grind[0] <= BREW.pour[0] && BREW.pour[0] <= BREW.fill[0]);
  for (const [a, b] of Object.values(BREW)) assert.ok(0 <= a && a < b && b <= BREW_END);
});

test('every card waits for its reaction, the coffee one for the whole brew', () => {
  for (const id of CARDS) assert.ok(REACT[id] > 0 && REACT[id] <= 2.5, id);
  assert.equal(REACT.perjalanan, BREW_END);
});

test('a shut door blocks the doorway and an open one lets a stool through', () => {
  assert.equal(obstaclesFor(true), OBSTACLES);
  const shut = [{ x: -4.2, z: 3.95, r: .48 }];
  carryTo(shut, 0, -6.2, 3.95, obstaclesFor(false));
  assert.ok(shut[0].x >= -4.52 - 1e-6, `went to x ${shut[0].x}`);
  const open = [{ x: -4.2, z: 3.95, r: .48 }];
  carryTo(open, 0, -6.2, 3.95, obstaclesFor(true));
  assert.ok(Math.abs(open[0].x + 6.2) < 1e-9 && Math.abs(open[0].z - 3.95) < 1e-9);
});

test('the start layout is settled with the door shut too', () => {
  assert.ok(obstaclesFor(false).includes(DOOR_SHUT));
  const items = Object.values(MOVABLES).map(m => ({ ...m }));
  settle(items, -1, obstaclesFor(false));
  assert.deepEqual(items, Object.values(MOVABLES));
});