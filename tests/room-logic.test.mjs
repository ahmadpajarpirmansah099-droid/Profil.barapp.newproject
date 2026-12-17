// Pure logic of the 3D room (room-logic.js). Run: node --test tests/room-logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, span, easeOut, easeBack } from '../room-logic.js';
import { OPEN, OPEN_END, BUILT_AT, DROP, DROP_FROM, dropWindow, dropHeight } from '../room-logic.js';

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