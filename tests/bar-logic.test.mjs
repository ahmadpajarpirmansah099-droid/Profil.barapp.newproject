// Rules of the game in the room (bar-logic.js). Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { JOBS, PREP, isLocked, nextJob } from '../bar-logic.js';
import { JAR_SLOTS, newStock } from '../bar-logic.js';
import { LINE, RATES, SERVE_MIN, emptyGlass, pour, judge, neatness, isSteady } from '../bar-logic.js';
import { beats, readRecord, timeText } from '../bar-logic.js';
import { RINGS, MESS, magnet, inRings } from '../bar-logic.js';
import { MOVABLES, OBSTACLES, SLAB, overlap, obstaclesFor, carryTo } from '../room-logic.js';

// A repeatable stand-in for Math.random.
const seeded = s => () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;

/* ---------- Jobs ---------- */
test('the sign waits for the four opening jobs and the rush waits for the sign', () => {
  const done = new Set();
  for (const job of PREP) assert.equal(isLocked(job, done), false, job);
  assert.equal(isLocked('papan', done), true);
  PREP.slice(1).forEach(j => done.add(j));
  assert.equal(isLocked('papan', done), true); // one is still missing
  done.add(PREP[0]);
  assert.equal(isLocked('papan', done), false);
  assert.equal(isLocked('ramai', done), true);
  done.add('papan');
  assert.equal(isLocked('ramai', done), false);
});

test('the next job is the first one not done yet, whatever order they were done in', () => {
  assert.equal(nextJob(new Set()), 'apron');
  assert.equal(nextJob(new Set(['laptop', 'apron'])), 'stok');
  assert.equal(nextJob(new Set(JOBS)), null);
});

/* ---------- Counting the stock ---------- */
test('every stock count can be answered: the jars fit the shelf and the choices hold the right number', () => {
  const rand = seeded(5), seen = new Set();
  for (let i = 0; i < 500; i++) {
    const { real, note, slots, choices } = newStock(rand);
    assert.ok(real >= 4 && real <= 7, `real ${real}`);
    assert.equal(slots.length, real);
    assert.equal(new Set(slots).size, real, 'two jars in one slot');
    assert.ok(slots.every(s => Number.isInteger(s) && s >= 0 && s < JAR_SLOTS));
    assert.ok(Math.abs(note - real) <= 1);
    assert.equal(choices.length, 4);
    choices.forEach((c, k) => assert.equal(c, choices[0] + k));
    assert.ok(choices[0] >= 1 && choices.includes(real) && choices.includes(note), `${choices} for ${real}, note ${note}`);
    seen.add(`${note - real}`);
  }
  assert.deepEqual([...seen].sort(), ['-1', '0', '1']); // the note is sometimes right, sometimes off either way
});

/* ---------- Pouring ---------- */
// Holds for `secs`, lets go, and keeps stepping until the glass is served (or 2 s pass).
function pourFor(secs, rate, step = 1 / 60) {
  const g = emptyGlass();
  for (let t = 0; t < secs - 1e-9; t += step) pour(g, rate, true, Math.min(step, secs - t));
  const atRelease = g.level;
  for (let t = 0; t < 2 && !g.served; t += step) pour(g, rate, false, step);
  return { ...g, atRelease };
}

test('each order pours faster than the one before', () => {
  assert.equal(RATES.length, 3);
  const levels = RATES.map(rate => pourFor(.6, rate).level);
  assert.ok(levels[0] < levels[1] && levels[1] < levels[2], levels.join(' '));
});

test('a little more falls in after letting go, then the glass is served', () => {
  for (const rate of RATES) {
    const g = pourFor(.7 / rate, rate), extra = g.level - g.atRelease;
    assert.ok(g.served);
    assert.ok(extra > .005 && extra < .08, `rate ${rate}: ${extra.toFixed(3)} more`);
  }
});

test('a glass let go of too early to score is not served yet, and pouring can go on', () => {
  for (const rate of RATES) {
    const g = emptyGlass();
    pour(g, rate, true, .5); // a click instead of a hold
    for (let i = 0; i < 60; i++) pour(g, rate, false, 1 / 60);
    assert.ok(g.level > 0 && !g.served, `rate ${rate}: served at ${g.level.toFixed(2)}`);
    while (g.level < LINE - .04) pour(g, rate, true, 1 / 60);
    for (let i = 0; i < 60; i++) pour(g, rate, false, 1 / 60);
    assert.ok(g.served && judge(g).points > 80, `rate ${rate}: ${g.level.toFixed(2)}`);
  }
  assert.equal(judge({ level: SERVE_MIN, spilled: false }).points, 0); // so nobody is kept from points
});

test('pouring comes out the same at 60 and at 15 frames a second', () => {
  for (const rate of RATES) {
    const smooth = pourFor(.8, rate, 1 / 60).level, choppy = pourFor(.8, rate, 1 / 15).level;
    assert.ok(Math.abs(smooth - choppy) < .01, `rate ${rate}: ${smooth.toFixed(3)} and ${choppy.toFixed(3)}`);
  }
});

test('holding on past the rim spills, and serves the glass by itself', () => {
  const g = emptyGlass();
  for (let i = 0; i < 600; i++) pour(g, RATES[2], true, 1 / 60);
  assert.deepEqual([g.level, g.spilled, g.served], [1, true, true]);
});

test('a served glass takes no more', () => {
  const g = pourFor(.7 / RATES[1], RATES[1]), { level } = g;
  assert.ok(g.served);
  pour(g, RATES[1], true, .5);
  assert.equal(g.level, level);
});

test('every order can be poured to the line', () => {
  for (const rate of RATES) {
    let best = 0;
    for (let s = .1; s < 3; s += .01) best = Math.max(best, judge(pourFor(s, rate)).points);
    assert.equal(best, 100, `rate ${rate} tops out at ${best}`);
  }
});

/* ---------- Marks ---------- */
test('on the line scores 100, and the score falls evenly on both sides', () => {
  assert.deepEqual(judge({ level: LINE, spilled: false }), { points: 100, verdict: 'pas' });
  const under = judge({ level: LINE - .1, spilled: false }), over = judge({ level: LINE + .1, spilled: false });
  assert.equal(under.points, over.points);
  assert.ok(under.points > 40 && under.points < 80, `${under.points}`);
  assert.equal(under.verdict, 'kurang');
  assert.equal(over.verdict, 'lebih');
  // A few pixels off still looks like it is on the line, so it counts as that.
  for (const off of [-.03, .03]) assert.equal(judge({ level: LINE + off, spilled: false }).verdict, 'pas');
  for (const off of [-.05, .05]) assert.notEqual(judge({ level: LINE + off, spilled: false }).verdict, 'pas');
  assert.equal(judge({ level: .2, spilled: false }).points, 0);
});

test('a spilled glass scores nothing', () => {
  assert.deepEqual(judge({ level: 1, spilled: true }), { points: 0, verdict: 'luber' });
});

test('neatness is the average, less half of what the last glass lost on the first', () => {
  assert.equal(neatness([100, 100, 100]), 100);
  assert.equal(neatness([90, 80, 70]), 70);
  assert.equal(neatness([70, 80, 90]), 80); // getting better costs nothing
  assert.equal(neatness([100, 0, 0]), 0);   // never below zero
});

test('the last glass counts as neat as the first when it is about as good or better', () => {
  assert.equal(isSteady([90, 40, 88]), true);
  assert.equal(isSteady([60, 40, 95]), true);
  assert.equal(isSteady([90, 95, 80]), false);
});

/* ---------- Record ---------- */
test('a neater shift beats the record, and at the same neatness a faster one', () => {
  const old = { neat: 80, secs: 100 };
  assert.equal(beats({ neat: 81, secs: 300 }, old), true);
  assert.equal(beats({ neat: 79, secs: 10 }, old), false);
  assert.equal(beats({ neat: 80, secs: 99 }, old), true);
  assert.equal(beats({ neat: 80, secs: 100 }, old), false);
  assert.equal(beats({ neat: 0, secs: 500 }, null), true);
});

test('a stored record is read back, and junk in its place counts as none', () => {
  assert.deepEqual(readRecord('{"neat":92,"secs":107.5}'), { neat: 92, secs: 107.5 });
  for (const junk of [null, '', 'x', '5', 'null', '[]', '{}', '{"neat":"92","secs":10}', '{"neat":101,"secs":10}', '{"neat":-1,"secs":10}', '{"neat":50,"secs":0}', '{"neat":50,"secs":null}']) {
    assert.equal(readRecord(junk), null, String(junk));
  }
});

test('times read as minutes and seconds', () => {
  assert.deepEqual([0, 9.4, 59.6, 60, 65, 600].map(timeText), ['0:00', '0:09', '0:59', '1:00', '1:05', '10:00']);
});

/* ---------- The stools ---------- */
test('the messy stools start on the floor, clear of everything, and out of the rings', () => {
  const others = Object.entries(MOVABLES).filter(([name]) => !(name in MESS)).map(([, m]) => m);
  const stools = Object.entries(MESS).map(([name, p]) => ({ ...p, r: MOVABLES[name].r }));
  for (const s of stools) {
    assert.ok(s.x - s.r > SLAB.x0 && s.x + s.r < SLAB.x1 && s.z - s.r > SLAB.z0 && s.z + s.r < SLAB.z1);
    for (const o of [...OBSTACLES, ...obstaclesFor(false), ...others]) assert.ok(overlap(s, o) < 0);
  }
  assert.ok(overlap(...stools) < 0);
  assert.equal(inRings(stools, RINGS), 0);
});

test('the magnet pulls a stool onto a free ring nearby and leaves it alone elsewhere', () => {
  const [a, b] = RINGS;
  assert.deepEqual(magnet({ x: a.x + .4, z: a.z - .3 }, RINGS, []), { x: a.x, z: a.z });
  assert.deepEqual(magnet({ x: 2, z: 2 }, RINGS, []), { x: 2, z: 2 });
  const taken = magnet({ x: a.x + .4, z: a.z }, RINGS, [{ x: a.x, z: a.z }]); // the other stool stands there
  assert.deepEqual(taken, { x: a.x + .4, z: a.z });
  const between = magnet({ x: a.x, z: (a.z + b.z) / 2 + .5 }, RINGS, []); // the nearer one wins
  assert.deepEqual(between, { x: b.x, z: b.z });
});

test('both stools can be dragged straight from where they start into either ring', () => {
  for (const order of [[0, 1], [1, 0]]) {
    const names = Object.keys(MOVABLES), items = names.map(n => ({ ...MOVABLES[n], ...MESS[n] }));
    ['stoolA', 'stoolB'].forEach((name, k) => {
      const i = names.indexOf(name), from = { ...items[i] }, to = RINGS[order[k]];
      for (let u = 0; u <= 1.0001; u += .02) carryTo(items, i, from.x + (to.x - from.x) * u, from.z + (to.z - from.z) * u, obstaclesFor(false));
    });
    assert.equal(inRings([items[names.indexOf('stoolA')], items[names.indexOf('stoolB')]], RINGS), 2, `order ${order}`);
  }
});
