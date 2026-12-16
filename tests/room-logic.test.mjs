// Pure logic of the 3D room (room-logic.js). Run: node --test tests/room-logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, span, easeOut, easeBack } from '../room-logic.js';

test('helpers keep their old shapes', () => {
  assert.equal(span(5, 0, 10), .5);
  assert.equal(span(-1, 0, 10), 0);
  assert.equal(easeOut(1), 1);
  assert.equal(easeBack(0), 0);
  assert.equal(easeBack(1), 1);
  assert.equal(clamp(9, 0, 3), 3);
});
