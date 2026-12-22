// Short sound effects for the game (bar-game.js), made with Web Audio instead of files. The button in the header turns
// them off.
const KEY = 'buka-bar-suara', VOLUME = .7;

export function mountSound(btn, store) {
  let on = store.get(KEY) !== 'mati', ctx = null, out = null, water = null, flowing = 0;

  // Ready to make a sound? Not while it is off, nor in a browser without Web Audio, nor before the first click or key
  // press: browsers let nothing sound until then, and iOS only if the audio starts in that very moment.
  function ready() {
    if (!on || !window.AudioContext) return false;
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = VOLUME;
      out.connect(ctx.destination);
    }
    if (ctx.state === 'running') return true;
    ctx.resume();
    return false;
  }
  for (const type of ['click', 'keydown']) addEventListener(type, ready, true);
  // One note, `at` seconds from now: up to vol at once, then dying away over len seconds as it glides from freq to `to`.
  function note(freq, at, len, vol, type = 'sine', to = freq) {
    const t = ctx.currentTime + at, osc = ctx.createOscillator(), env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + len);
    env.gain.setValueAtTime(.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + .01);
    env.gain.exponentialRampToValueAtTime(vol / 200, t + len);
    osc.connect(env).connect(out);
    osc.start(t);
    osc.stop(t + len);
  }
  // The speakers of a phone or laptop play next to nothing below 250 Hz, so each effect has a note above that.
  const SOUNDS = {
    thud() { note(130, 0, .2, .35, 'sine', 55); note(520, 0, .16, .6, 'triangle', 260); }, // something is put down
    done() { note(659, 0, .3, .4, 'triangle'); note(988, .1, .5, .4, 'triangle'); }, // a job is done
    no() { note(392, 0, .25, .5, 'triangle', 330); note(311, .13, .35, .5, 'triangle', 262); }, // wrong, or not yet
    bell() { note(1760, 0, 1.2, .2); note(3520, 0, .6, .06); }, // an order comes in
    clink() { note(2093, 0, .5, .26); note(2960, .03, .5, .16); }, // a glass is served
    open() { [523, 659, 784, 1047].forEach((f, i) => note(f, i * .12, .8, .3, 'triangle')); }, // the bar opens, or a new record
  };
  // The pour, called every frame: noise through a narrow filter, as loud as the flow (0 to 1). It climbs in pitch as the
  // glass fills, like a real one, so the line can be heard coming.
  function pour(flow, level) {
    if (!flow && !flowing) return;
    flowing = flow;
    if (!water && !ready()) return; // once it runs it follows the pour even when muted, or it would be stuck at the last flow
    if (!water) {
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      water = { band: ctx.createBiquadFilter(), gain: ctx.createGain() };
      Object.assign(src, { buffer: noise, loop: true });
      water.band.type = 'bandpass';
      water.band.Q.value = 3;
      water.gain.gain.value = 0;
      src.connect(water.band).connect(water.gain).connect(out);
      src.start();
    }
    water.gain.gain.setTargetAtTime(flow * .8, ctx.currentTime, .02);
    water.band.frequency.setTargetAtTime(450 + 1500 * level, ctx.currentTime, .03);
  }

  const show = () => { btn.setAttribute('aria-pressed', String(on)); btn.title = on ? 'Matiin suara' : 'Nyalain suara'; };
  btn.addEventListener('click', () => {
    on = !on;
    store.set(KEY, on ? 'nyala' : 'mati');
    if (out) out.gain.value = on ? VOLUME : 0; // cuts off what is sounding now
    show();
    play('done');
  });
  show();
  const play = name => { if (ready()) SOUNDS[name](); };
  return { play, pour };
}
