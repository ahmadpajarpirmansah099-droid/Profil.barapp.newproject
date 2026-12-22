// "Buka Bar", the game in the room (room.js). The bar is still shut and the visitor helps open it: four jobs in any order,
// then the sign, then three orders to pour. The rules are in bar-logic.js; this runs them: the ticket with the jobs, the
// panel beside a close-up, and the things that only move for the game (jars, jug, glasses, rings, paper). Nothing on the
// page waits for it: every card still opens right away, and the clock stops while there is something to read.
import { lerp, span, easeBack } from './room-logic.js?v=3';
import { GLASS, SPOUT, PAPER_END } from './room-props.js?v=5';
import { JOBS, isLocked, nextJob, newStock, RATES, emptyGlass, pour, judge, neatness, isSteady, beats, readRecord, timeText,
  RINGS, MESS, magnet, inRings } from './bar-logic.js?v=1';
import { mountSound } from './bar-sound.js?v=1';

// One glass for each place Pajar has worked, as the page tells it.
const ORDERS = [
  { drink: 'Soda', place: 'Steak Si Mantan', role: 'Barista', story: 'Di sini gua banyak bikin minuman soda.' },
  { drink: 'Kopitiam', place: 'Rumah Sejoli', role: 'Bar Crew', story: 'Di sini gua kenalan sama minuman kopitiam khas peranakan Singapura.' },
  { drink: 'Kopi', place: 'Lazy Jennie', role: 'Sekarang, Head Bar', story: 'Pas shift rame, gua tetap pengin gelas terakhir keluar serapi gelas pertama.' },
];
const VERDICTS = { pas: 'Pas!', kurang: 'Kurang penuh', lebih: 'Kepenuhan', luber: 'Luber!' };
// After the sign is clicked, in seconds: it turns, the lamps come on (and paper falls), the door opens as the last one
// stays on, and the camera goes back to the whole room.
const TURN = [.7, 1.3], LIGHTS = [1.2, 2], BACK = 2.8;
const OVER = 1.06; // how high above the counter the jug's spout hangs
const RECORD = 'buka-bar-rekor';
// Storage can be blocked; then the record and the mute last as long as the page does.
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* not kept */ } },
};

export function mountGame({ things, cards, menu, play, setOpen, flyHome, tidy, redraw, still }) {
  const { apron, shelf, stools, laptop, sign, glassRow, pitcher, rings, paper } = things;
  const root = document.documentElement, $ = s => document.querySelector(s);
  const ticket = $('.bar-ticket'), clock = $('.bar-time'), panel = $('.bar-panel'), body = $('.bar-body'), toast = $('.bar-toast');
  const spot = id => $(`.spot[data-spot="${id}"]`), markSpot = spot('misi');
  const rows = new Map([...ticket.querySelectorAll('[data-job]')].map(b => [b.dataset.job, b]));
  const sound = mountSound($('.sound-toggle'), store);
  const { glasses, stream } = glassRow.userData, { jug } = pitcher.userData, { jars } = shelf.userData;
  // What a job is done on. Two of them open their section's card, and have its numbered spot already.
  const thing = { apron, stok: shelf, bangku: stools[0], laptop, papan: sign, ramai: glassRow };
  const cardOf = { apron: 'tentang', laptop: 'barapp' };

  const done = new Set();
  let stock, round = 0, record = readRecord(store.get(RECORD));
  let view = null;                    // the close-up the game is in: 'stok', 'bangku', 'papan', 'ramai', 'hasil', or none
  let secs = 0, running = false;      // the clock, from the first job to the last glass
  let openedAt = null, barWas = -1;   // when the sign was clicked, and how long ago that was in the last frame
  let order = 0, glass = emptyGlass(), points = [], holding = false; // the rush
  let neat = 0, best = false;         // the result, and whether it is a new record
  let timer = 0, toastTimer = 0, refocus = false;

  function reset() {
    done.clear();
    Object.assign(glass, emptyGlass());
    stock = newStock();
    points = [];
    order = secs = 0;
    running = holding = false;
    openedAt = null;
    barWas = -1;
    clock.textContent = timeText(0);
    jars.forEach((jar, i) => { jar.visible = stock.slots.includes(i); });
    for (const { drink, puddle } of glasses) { drink.scale.y = .001; puddle.scale.set(.001, 1, .001); }
  }

  /* ---------- Ticket, toast, panel ---------- */
  function draw() {
    const next = nextJob(done);
    for (const [job, b] of rows) {
      b.disabled = done.has(job);
      b.parentElement.className = done.has(job) ? 'is-done' : job === next ? 'is-next' : isLocked(job, done) ? 'is-locked' : '';
    }
    $('.bar-count').textContent = `${done.size}/${JOBS.length}`;
    ticket.classList.toggle('is-done', !next);
    $('.bar-foot').hidden = !!next && !record;
    $('.bar-best').textContent = record ? `Rekor ${record.neat} · ${timeText(record.secs)}` : '';
    $('.bar-again').hidden = !!next;
    for (const job in cardOf) spot(cardOf[job])?.classList.toggle('is-next', job === next);
    if (next) markSpot.querySelector('span').textContent = rows.get(next).textContent;
    redraw();
  }
  function say(text) {
    clearTimeout(toastTimer);
    toast.textContent = text;
    toastTimer = setTimeout(() => { toast.textContent = ''; }, 3000);
  }
  const PANELS = {
    stok: () => `<p class="label">Cek stok</p><h2 id="bar-title">Ada berapa toples di rak?</h2>
      <p class="bar-text" role="status">Di catatan ada <b>${stock.note}</b>. Sama nggak sama yang ada di rak?</p>
      <div class="bar-choices">${stock.choices.map(n => `<button type="button" data-count="${n}">${n}</button>`).join('')}</div>`,
    bangku: () => `<p class="label">Rapiin bangku</p><h2 id="bar-title">Dua bangku ini salah tempat</h2>
      <p>Geser bangkunya ke lingkaran lime di depan bar.</p>
      <p class="bar-text" role="status">${standing()} dari 2 beres</p>
      <button class="btn" type="button" data-do="place">Pindahin aja <span aria-hidden="true">→</span></button>`,
    ramai: () => (glass.served ? served() : `<p class="label">Pesanan ${order + 1} dari ${ORDERS.length}</p><h2 id="bar-title">${ORDERS[order].drink}</h2>
      <p>Tahan buat nuang, lepas pas di garis lime.${order ? ' Yang ini lebih cepat.' : ' Masih netes dikit habis dilepas.'}</p>
      <button class="bar-pour" type="button" data-focus>Tahan buat nuang</button>`),
    hasil: () => `<p class="label">${best ? 'Rekor baru' : 'Bar udah buka'}</p><h2 id="bar-title">Kerapian <span class="bar-points">${neat}</span></h2>
      <p>${isSteady(points) ? 'Gelas terakhir lu serapi gelas pertama.' : 'Gelas terakhir lu belum serapi gelas pertama.'}</p>
      <dl class="bar-score"><div><dt>Waktu</dt><dd>${timeText(secs)}</dd></div><div><dt>Rekor</dt><dd>${record.neat} · ${timeText(record.secs)}</dd></div></dl>
      <div class="bar-links"><button class="btn" type="button" data-do="again" data-focus>Main lagi <span aria-hidden="true">↺</span></button><span><a href="#perjalanan">Pengalaman</a><a href="#kontak">Kontak</a></span></div>`,
  };
  function served() {
    const { drink, place, role, story } = ORDERS[order], { points: p, verdict } = judge(glass), last = order === ORDERS.length - 1;
    return `<p class="label">${drink} ${order + 1} dari ${ORDERS.length}</p><h2 id="bar-title">${VERDICTS[verdict]} <span class="bar-points">${p}</span></h2>
      <p><b>${place}</b> · ${role}<br>${story}</p>
      <button class="btn" type="button" data-do="${last ? 'result' : 'next'}" data-focus>${last ? 'Lihat hasilnya' : 'Pesanan berikutnya'} <span aria-hidden="true">→</span></button>`;
  }
  // Into close-up v (room.js flies the camera there), with its panel if it has one.
  function show(v) {
    clearTimeout(timer);
    view = v;
    root.classList.toggle('is-pouring', v === 'ramai');
    panel.hidden = !PANELS[v];
    if (PANELS[v]) {
      body.innerHTML = PANELS[v]();
      panel.scrollTop = 0;
      (body.querySelector('[data-focus]') ?? panel).focus({ preventScroll: true });
    }
    redraw();
  }
  // Back to the whole room. The keyboard goes back to the ticket once that shows again (update).
  function leave() {
    if (!view) return;
    holding = false;
    refocus = true;
    show(null);
  }

  /* ---------- Jobs ---------- */
  // Goes to a job, from the ticket, the "!" or a click on its thing.
  function start(job) {
    play();
    if (isLocked(job, done)) { // not yet: it shakes its head
      const left = JOBS.indexOf('papan') - done.size;
      thing[job].userData.hit = performance.now() / 1000;
      sound.play('no');
      say(job === 'papan' ? `Belum siap, masih ada ${left} misi lagi` : 'Bar-nya belum buka. Balik papannya dulu');
      redraw();
      return;
    }
    running = true;
    if (job in cardOf && !round) cards.go(cardOf[job]); // its thing reacts, which does the job (did)
    else if (job in cardOf) { // played before: no need to read the card again
      thing[job].userData.hit = performance.now() / 1000;
      if (job === 'laptop') setOpen('laptop', true);
      finish(job);
    } else if (job === 'papan') {
      openedAt = performance.now() / 1000;
      show('papan');
      finish(job);
    } else show(job);
  }
  function finish(job) {
    if (done.has(job)) return;
    done.add(job);
    sound.play('done');
    if (job !== 'ramai') say(`${rows.get(job).textContent}: beres`);
    draw();
  }
  // Card id's thing has reacted (room.js), however the card was opened. For two of them that is the job.
  function did(id) {
    const job = Object.keys(cardOf).find(j => cardOf[j] === id);
    if (!job || done.has(job)) return;
    running = true;
    finish(job);
  }
  function count(n, b) {
    const text = body.querySelector('.bar-text');
    if (n !== stock.real) {
      b.disabled = true;
      b.classList.add('is-wrong');
      sound.play('no');
      text.textContent = 'Belum pas. Coba hitung sekali lagi.';
      return;
    }
    for (const c of body.querySelectorAll('[data-count]')) c.disabled = true;
    b.classList.add('is-right');
    text.textContent = n === stock.note ? `Cocok. Di rak ${n}, di catatan juga ${n}.` : `Di rak ${n}, di catatan ${stock.note}. Selisih 1, catatannya dibetulin.`;
    finish('stok');
    timer = setTimeout(() => (round ? leave() : cards.go('sehari-hari')), 2000); // on to the notebook
  }
  const standing = () => inRings(stools.map(s => s.position), RINGS);
  // Where a carried thing goes that is on its way to p: a stool is drawn onto a free ring, once it is near it or the
  // pointer (its spot on the floor) is. Held by the seat, a stool's feet are well below the pointer.
  function pull(obj, p, pointer) {
    if (done.has('bangku') || !stools.includes(obj)) return p;
    running = true;
    const others = stools.filter(s => s !== obj).map(s => s.position), to = magnet(pointer, RINGS, others);
    return to === pointer ? magnet(p, RINGS, others) : to;
  }
  function dropped() {
    sound.play('thud');
    if (done.has('bangku')) return;
    const n = standing(), text = view === 'bangku' && body.querySelector('.bar-text');
    if (text) text.textContent = `${n} dari 2 beres`;
    if (n < 2) return;
    for (const s of stools) s.userData.home = { x: s.position.x, z: s.position.z };
    stoolsDone();
  }
  function stoolsDone() {
    finish('bangku');
    if (view === 'bangku') timer = setTimeout(leave, 1300);
  }

  /* ---------- The rush ---------- */
  // Held: the pour button, Space or Enter on it, or the pointer on the canvas (room.js). Not behind the open menu.
  function hold(on) {
    if (on && (view !== 'ramai' || glass.served || menu.isOpen())) return;
    holding = on;
    body.querySelector('.bar-pour')?.classList.toggle('is-held', on);
    redraw();
  }
  function serve() {
    const { points: p, verdict } = judge(glass);
    holding = false;
    points.push(p);
    sound.play(verdict === 'luber' ? 'no' : 'clink');
    if (points.length === ORDERS.length) {
      running = false;
      neat = neatness(points);
      best = beats({ neat, secs }, record);
      if (best) { record = { neat, secs }; store.set(RECORD, JSON.stringify(record)); }
      finish('ramai');
    }
    if (view === 'ramai') show('ramai');
  }
  const DO = {
    place() { // no dragging needed: the stools fly there
      stools.forEach((s, i) => { s.userData.home = { ...RINGS[i] }; });
      flyHome();
      stoolsDone();
    },
    next() { order++; glass = emptyGlass(); sound.play('bell'); show('ramai'); },
    result() { sound.play(best ? 'open' : 'done'); show('hasil'); },
    again() {
      round++;
      reset();
      for (const [i, m] of [MESS.stoolA, MESS.stoolB].entries()) stools[i].userData.home = { ...m };
      leave();
      tidy(); // everything back to where it started, the bar shut again
      draw();
    },
  };

  /* ---------- Input ---------- */
  ticket.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    refocus = true;
    if (b.dataset.job) start(b.dataset.job); else DO.again();
  });
  markSpot.addEventListener('click', () => start(nextJob(done)));
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.classList.contains('card-close')) leave();
    else if (b?.dataset.count) count(+b.dataset.count, b);
    else if (b?.dataset.do) DO[b.dataset.do]();
  });
  const onPour = e => e.target.closest?.('.bar-pour');
  panel.addEventListener('pointerdown', (e) => { if (onPour(e) && e.button === 0) { e.target.setPointerCapture(e.pointerId); hold(true); } });
  for (const up of ['pointerup', 'pointercancel']) panel.addEventListener(up, () => hold(false));
  panel.addEventListener('contextmenu', (e) => { if (onPour(e)) e.preventDefault(); }); // a long press pours
  panel.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (e.repeat) e.preventDefault(); // a key still held from pouring must not press the button that comes next
    else if (onPour(e)) { e.preventDefault(); hold(true); }
  });
  // Let go anywhere: the focus may have moved off the button by then.
  addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') hold(false); });
  addEventListener('blur', () => hold(false));
  // Esc leaves the close-up, unless the menu lies over it: capture, so this runs before script.js closes the menu.
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden && !menu.isOpen()) leave(); }, true);

  /* ---------- Per frame. Returns whether anything moved. ---------- */
  let out = 0, tilt = 0, jugZ = glasses[0].z, spill = 0;
  function update(t, dt, built) {
    const rate = still() ? 1 : 1 - Math.pow(.8, dt * 60), ease = (a, b) => (Math.abs(b - a) < 1e-3 ? b : a + (b - a) * rate);
    let moving = false;
    if (running && !cards.current() && !menu.isOpen() && !(view === 'ramai' && glass.served)) {
      secs += dt;
      if (clock.textContent !== timeText(secs)) clock.textContent = timeText(secs);
    }
    // The bar opens, cue by cue.
    const bar = openedAt === null ? -1 : t - openedAt, cue = at => barWas < at && bar >= at;
    if (cue(TURN[0])) sound.play('open');
    if (cue(LIGHTS[1])) setOpen('door', true);
    if (cue(BACK)) { if (view === 'papan') leave(); say('Bar buka! Pesanan pertama udah nunggu'); }
    if (bar >= 0 && bar < LIGHTS[0] + PAPER_END) moving = true;
    paper.userData.fall(still() ? -1 : bar - LIGHTS[0]);
    barWas = bar;
    const ringSize = 1 + (still() ? 0 : .05 * Math.sin(t * 5));
    for (const r of rings) { r.visible = built && !done.has('bangku'); r.scale.set(ringSize, ringSize, 1); }

    // The jug comes over to the glass being filled, tips while it pours, and goes back when the rush is left or over.
    const active = glasses[order], pouring = view === 'ramai' && points.length < ORDERS.length;
    const was = [out, tilt, jugZ];
    out = ease(out, pouring ? 1 : 0);
    tilt = ease(tilt, holding ? 1.45 : .35);
    jugZ = ease(jugZ, active.z);
    if (out !== was[0] || (out && (tilt !== was[1] || jugZ !== was[2]))) moving = true;
    const a = tilt * out, up = SPOUT.y * Math.cos(a) - SPOUT.z * Math.sin(a), along = SPOUT.y * Math.sin(a) + SPOUT.z * Math.cos(a);
    jug.rotation.x = a;
    jug.position.set(lerp(0, glassRow.position.x - pitcher.position.x, out), lerp(0, OVER - up, out),
      lerp(0, glassRow.position.z + jugZ - pitcher.position.z - along, out));
    if (!glass.served && points.length < ORDERS.length) {
      pour(glass, RATES[order], holding, dt);
      if (glass.flow || holding) moving = true;
    }
    sound.pour(glass.flow, glass.level);
    active.drink.scale.y = Math.max(glass.level, .001);
    stream.visible = glass.flow > 0;
    if (stream.visible) {
      stream.material = active.drink.material;
      stream.position.set(0, OVER, active.z);
      stream.scale.set(glass.flow, OVER - GLASS.foot - glass.level * GLASS.deep, glass.flow);
    }
    const pool = ease(spill, glass.spilled ? 1 : 0);
    if (pool !== spill) moving = true;
    spill = pool;
    if (glass.spilled) active.puddle.scale.set(Math.max(spill, .001), 1, Math.max(spill, .001));
    if (glass.served && points.length <= order) { serve(); moving = true; }

    // The ticket shows again: the keyboard goes back to it, unless it has moved on by itself.
    if (refocus && built && !view && !cards.current() && !root.classList.contains('is-close')) {
      refocus = false;
      const at = document.activeElement;
      if (!at || at === document.body || at.closest('.spot, .bar-ticket')) (rows.get(nextJob(done)) ?? $('.bar-again')).focus({ preventScroll: true });
    }
    return moving;
  }

  reset();
  draw();
  return {
    update, did, pull, dropped, hold,
    view: () => view,
    leave,
    // The thing the "!" stands on; none while the next job has a numbered spot (or there is none left).
    mark() {
      const job = nextJob(done);
      if (!job || job in cardOf) return null;
      return job === 'bangku' ? stools.find(s => inRings([s.position], RINGS) === 0) ?? stools[0] : thing[job];
    },
    // A click on obj in the room. True: it was for the game.
    tap(obj) {
      const job = stools.includes(obj) ? 'bangku' : JOBS.find(j => thing[j] === obj);
      if (!job || done.has(job)) return false;
      start(job);
      return true;
    },
    // How far the sign has turned to BUKA, and whether the lamps are lit: they flicker twice, then stay on.
    sign: t => (openedAt === null ? 0 : easeBack(span(t - openedAt, ...TURN))),
    lamps(t) {
      const u = openedAt === null ? 0 : span(t - openedAt, ...LIGHTS);
      return u > 0 ? [1, 0, 1, 0][Math.floor(u * 10)] ?? 1 : 0;
    },
  };
}
