// Pure logic of the 3D room (room-logic.js). Run: node --test tests/room-logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, span, easeOut, easeBack } from '../room-logic.js';
import { OPEN, OPEN_END, BUILT_AT, DROP, DROP_FROM, dropWindow, dropHeight } from '../room-logic.js';
import { ISLAND, MOVABLES, OBSTACLES, overlap } from '../room-logic.js';
import { turnToward } from '../room-logic.js';
const near = (a, b) => Math.abs(a - b) < 1e-9;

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