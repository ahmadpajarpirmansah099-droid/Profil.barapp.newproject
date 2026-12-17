// Pure logic of the 3D room (room-logic.js). Run: node --test tests/room-logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, span, easeOut, easeBack } from '../room-logic.js';
import { OPEN, OPEN_END, BUILT_AT, DROP, DROP_FROM, dropWindow, dropHeight } from '../room-logic.js';
import { ISLAND, MOVABLES, OBSTACLES, overlap } from '../room-logic.js';
import { turnToward } from '../room-logic.js';
import { settle, carryTo, groundY, pressMode, HOLD_MS, GRASS_Y, SLAB } from '../room-logic.js';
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