// Pajar's room in 3D, the whole page once it runs. The intro shows a closed cube; a click on it (or the
// "Buka ruangan" button) unfolds it into the room: coffee bar on the left wall, Barapp desk on the back wall.
// Five objects open the page's sections as cards (room-cards.js; canvas click or the HTML hotspots): the camera
// flies to the object (SHOTS), it reacts, then its card shows. The menu board opens the menu, a few other things
// react when clicked, and the room can be dragged to turn it. The bar starts shut: the game (bar-game.js) opens it.
import * as THREE from 'three';
import { clamp, lerp, easeOut, easeBack, span, OPEN, OPEN_END, BUILT_AT, SKIP_AFTER, dropWindow, dropHeight,
  GRASS_Y, MOVABLES, PATH, turnToward, groundY, settle, carryTo, pressMode, HOLD_MS, REACT, BREW, BREW_END, brewAt, obstaclesFor,
  zoomBy, pinchZoom } from './room-logic.js?v=3';
import { LINE, RINGS, MESS } from './bar-logic.js?v=1';
import { mountCards } from './room-cards.js?v=1';
import { mountGame } from './bar-game.js?v=1';
import { C, DEG, mat, part, font, menuTexture, screenTexture, posterLime, posterInk, tagTexture, signTexture, notesTexture } from './room-kit.js?v=2';
import { H, WINDOW, walls, barCounter, espressoMachine, grinder, cupsAndBags, pitcher, glassRow, stoolRing, paperBits, shelves, menuBoard, windowFrame, clock, apron, posters, openSign,
  desk, laptop, deskThings, chair, stool, plant, rugAndTable, notebook, pendantLamps, sunShafts, dustMotes, sunDisc,
  island, stonePath, grassTufts, tree, bench, bike, gardenLamp, flowerPot, aBoard, door, canopy, wallLamp, LID, DOOR_ANGLE, SASH_OPEN } from './room-props.js?v=5';

/* ---------- Camera shots ---------- */
// What the camera looks at while a card, the menu or one of the game's jobs is open. r: half the size of the area to
// frame (world units); az: camera azimuth from +x toward +z; el: elevation (degrees); full: nothing lies beside it;
// tall: its place on a tall screen, when what lies below it is lower than a card.
const SHOTS = {
  tentang: { target: [-4.8, 3.15, 2.6], r: 1.9, az: 16, el: 16 },
  perjalanan: { target: [-4.0, 2.85, -2.95], r: 1.9, az: 30, el: 22 },
  'sehari-hari': { target: [1.0, .95, 1.2], r: 1.2, az: 52, el: 60 },
  barapp: { target: [2.05, 2.25, -4.35], r: 1.3, az: 72, el: 14 },
  kontak: { target: [-5.2, 1.6, 3.95], r: 1.8, az: 20, el: 16 },
  menu: { target: [-4.95, 4.27, .75], r: 1.3, az: 10, el: 10 },
  stok: { target: [-4.7, 4.75, -2.65], r: 2.3, az: 18, el: 9 },
  bangku: { target: [-.9, .8, -.6], r: 3.4, az: 45, el: 40 },
  papan: { target: [-2.2, 3.9, -4.2], r: 2.2, az: 62, el: 10, full: true },
  ramai: { target: [-3.5, 2.85, -.45], r: .85, az: 16, el: 12, tall: { ay: .36, zoneH: .46 } }, // the glasses as big as fits: the line has to be hit
};
SHOTS.hasil = { ...SHOTS.ramai, tall: null }; // the result, over the three glasses
const FULL = { ax: .5, ay: .5, zoneW: .9, zoneH: .8 };
const ISO_DIR = new THREE.Vector3(1, .86, 1).normalize();
// Where the sun sits on screen, right of and above the room's center, in world units (see applyCamera).
const SUN = { x: 2.5, y: 6.3, r: 1.3 };
const KEYS = ['x', 'y', 'z', 'logT', 'az', 'el', 'ax', 'ay'];

/* ---------- Mount ---------- */
export async function mountRoom({ reduceMotion, menu }) {
  const root = document.documentElement;
  const holder = document.querySelector('.room-canvas');
  const openBtn = document.querySelector('.room-open'), intro = document.querySelector('.room-intro'), title = document.querySelector('.room-title');
  const spots = new Map([...document.querySelectorAll('.spot')].map(s => [s.dataset.spot, s]));
  // Canvas textures draw text once, so the page fonts must be loaded first.
  await Promise.all([font(700, 40, '--display'), font(600, 40, '--body'), font('italic 400', 40, '--serif')]
    .map(f => document.fonts.load(f))).catch(() => {});

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const small = Math.min(innerWidth, innerHeight) < 600;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  holder.append(renderer.domElement);

  const scene = new THREE.Scene();
  // A bright ground color lifts the walls toward white; the fill comes more from +x so the two
  // walls (and the cube's sides) get clearly different shades.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdedfd2, 1.7));
  const fill = new THREE.DirectionalLight(0xffffff, 1.5);
  fill.position.set(8, 12, 5);
  // The sun is warm and low behind the back wall: inside, it only lands where it comes through the window.
  const sun = new THREE.DirectionalLight(0xffe2a8, 2.6);
  sun.position.set(-3.5, 17, -18);
  sun.target.position.set(-1.2, 0, .5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.radius = 4; // soft edges (PCFShadowMap, the default type)
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .03;
  scene.add(fill, sun, sun.target);
  renderer.shadowMap.autoUpdate = false; // redrawn only on frames where something moved (tick)
  const sunDir = sun.target.position.clone().sub(sun.position).normalize();
  const shafts = sunShafts(WINDOW, sunDir), dust = dustMotes(WINDOW, sunDir), sunBall = sunDisc();
  const lamps = pendantLamps(), lampLight = new THREE.PointLight(0xfff0c0, 0, 7, 2);
  lampLight.position.set(-3.75, 4.3, -1.6);
  scene.add(shafts, dust, sunBall, lampLight); // in scene, not world, so clicks go through them

  const world = new THREE.Group();
  scene.add(world);

  // Floor slab doubles as the opening cube: lime top, white left side, ink right side;
  // as it flattens into the floor the top and the white side fade to the floor colors.
  const slabGeo = new THREE.BoxGeometry(1, 1, 1);
  slabGeo.translate(0, -.5, 0);
  const slabTop = new THREE.MeshStandardMaterial({ color: C.lime, roughness: .85 });
  const slabFront = new THREE.MeshStandardMaterial({ color: C.white, roughness: .85 });
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (+z faces the camera's left once the cube has turned into the floor)
  const slab = new THREE.Mesh(slabGeo, [mat(C.ink), mat(C.ink), slabTop, mat(C.ink), slabFront, mat(C.ink)]);
  slab.receiveShadow = slab.castShadow = true;
  world.add(slab);
  // A thin frame of light in the lid's seam while the pointer is on the closed cube. It lives in the slab's
  // unit box (y -1..0), so it follows the cube's size.
  const crackMat = new THREE.MeshBasicMaterial({ color: 0xfff6c8, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const crack = new THREE.Group();
  for (const [w, d, x, z] of [[1.02, .012, 0, .505], [1.02, .012, 0, -.505], [.012, 1.02, .505, 0], [.012, 1.02, -.505, 0]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, .016, d), crackMat);
    bar.position.set(x, -.12, z);
    crack.add(bar);
  }
  crack.visible = false;
  slab.add(crack);
  // Clicks anywhere around the closed cube count: an invisible ball bigger than the cube (rays still hit it).
  const cubeHit = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 8), new THREE.MeshBasicMaterial());
  cubeHit.position.set(0, 2.8, 0);
  cubeHit.visible = false;
  cubeHit.updateMatrixWorld();
  const floorColor = new THREE.Color(C.floor), cubeColor = new THREE.Color(C.lime);
  const inkColor = new THREE.Color(C.ink), whiteColor = new THREE.Color(C.white);

  const { leftWall, backWall, trims } = walls();
  world.add(leftWall, backWall, trims);
  // The grass island grows out from under the cube; its stones, grass and flowers sit on it (decor, at GRASS_Y).
  const isle = island(), decor = part(0, GRASS_Y, 0, stonePath(PATH), ...grassTufts());
  isle.add(decor);
  world.add(isle);
  // Invisible ground that only shows shadows, so the floating cube sits on something.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .12 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.52;
  ground.receiveShadow = true;
  scene.add(ground);

  // Objects. nav: a click (or its hotspot) opens that section's card; the menu board opens the menu; pokes only react.
  const machine = espressoMachine(), lap = laptop(screenTexture()), apronObj = apron(tagTexture());
  const notes = notebook(notesTexture()), sign = openSign(signTexture(), signTexture('TUTUP')), doorObj = door();
  const stoolA = stool(-3.0), stoolB = stool(-1.0), seat = chair(), pot = plant(), mill = grinder();
  const menuTex = menuTexture(), win = windowFrame(), menuObj = menuBoard(menuTex);
  // For the game: the shelf with jars to count, glasses and the jug to fill them, rings for the stools, falling paper.
  const shelf = shelves(), glasses = glassRow(LINE), jug = pitcher(), rings = RINGS.map(stoolRing), paper = paperBits();
  scene.add(...rings, paper);
  // Everything a visitor can carry around, by its MOVABLES name, standing where MOVABLES says (the stools: MESS).
  const movable = { stoolA, stoolB, chair: seat, plant: pot, bench: bench(), bike: bike(),
    potA: flowerPot(), potB: flowerPot(), potC: flowerPot(), aBoard: aBoard(menuTex) };
  for (const [name, obj] of Object.entries(movable)) {
    const { x, z, r } = { ...MOVABLES[name], ...MESS[name] };
    obj.position.set(x, obj.position.y, z); // y is already the ground there: groundY(x, z)
    Object.assign(obj.userData, { r, home: { x, z } });
  }
  const carryable = Object.values(movable);
  // [object, section id, hotspot anchor in the object's own coordinates]. The door's group sits at the room's
  // origin, so its anchor is in room coordinates: just inside the wall, so the wall does not hide it. The menu
  // board's spot opens the menu, not a card.
  const nav = [[menuObj, 'menu', [.12, 2.2, -.6]], [apronObj, 'tentang', [0, .15, .1]], [machine, 'perjalanan', [.3, 1.75, 0]],
    [notes, 'sehari-hari', [0, .3, 0]], [lap, 'barapp', [0, 1.35, -.4]], [doorObj, 'kontak', [-4.9, 2.2, 3.95]]];
  for (const [obj, id, a] of nav) Object.assign(obj.userData, { spot: id, anchor: new THREE.Vector3(...a) });
  // Where the game's "!" stands on the things of its own jobs: clear of the numbered spots and their names.
  for (const [obj, y, z] of [[shelf, 1.25, -1.2], [sign, -.5, 0], [glasses, -.05, 0], [stoolA, 2.15, 0], [stoolB, 2.15, 0]]) obj.userData.anchor = new THREE.Vector3(0, y, z);
  const { bench: benchObj, bike: bikeObj, potA, potB, potC, aBoard: board } = movable;
  const pokes = new Map([[stoolA, 'spin'], [stoolB, 'spin'], [seat, 'spin'], [pot, 'wiggle'], [mill, 'wiggle'], [sign, 'flip'],
    [apronObj, 'wiggle'], ...[shelf, glasses, benchObj, bikeObj, potA, potB, potC, board].map(obj => [obj, 'wiggle'])]);
  // The things that open and shut (opened in update). The door and the window sit in the walls: no hover lift, no squash.
  const opens = new Map([[lap, 'laptop'], [doorObj, 'door'], [win, 'window']]), rooted = [doorObj, win];
  const clickable = [...nav.map(([obj]) => obj), win, ...pokes.keys()];
  // The menu board's picture lights up while the menu is open (update); its glow is the menu itself.
  const menuPic = menuObj.children[1].material, menuX = menuObj.position.x;
  Object.assign(menuPic, { emissiveMap: menuTex, emissiveIntensity: 0 });
  menuPic.emissive.set(0xffffff);
  const clockObj = clock();
  // [object, how it arrives], in the order they arrive: 'drop' falls from above, 'grow' scales up in place.
  const items = [
    barCounter(), desk(), shelf, menuObj, win, apronObj,
    posters(posterLime(), posterInk()), sign, clockObj, machine, mill, cupsAndBags(), jug, glasses, lamps, stoolA, stoolB, lap,
    deskThings(), seat, rugAndTable(), notes, pot,
  ].map(obj => [obj, 'drop']);
  items.push([tree(), 'grow'], ...[benchObj, bikeObj, gardenLamp(), potA, potB, potC, board, doorObj, canopy(), wallLamp()].map(obj => [obj, 'drop']));
  for (const [obj] of items) { obj.userData.base = obj.position.y; obj.userData.rot = obj.rotation.y; world.add(obj); }
  trims.visible = false;

  // Steam from the cup under the group head, only once the room is built.
  const steam = [0, 1, 2].map(i => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    s.userData.phase = i / 3;
    machine.add(s);
    return s;
  });
  // Dust puffs where things land: a small pool, each new puff takes the oldest ball.
  const puffGeo = new THREE.SphereGeometry(.2, 10, 8);
  const puffs = Array.from({ length: 16 }, () => {
    const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    m.userData.t0 = -9;
    m.visible = false;
    scene.add(m);
    return m;
  });
  let nextPuff = 0;
  function puff(x, y, z, size) {
    const m = puffs[nextPuff];
    nextPuff = (nextPuff + 1) % puffs.length;
    m.position.set(x, y + .1, z);
    Object.assign(m.userData, { t0: performance.now() / 1000, size });
  }

  /* ---------- Camera: orthographic, its state glides between shots ---------- */
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
  const isoCam = new THREE.OrthographicCamera();
  const isoTarget = new THREE.Vector3(-.15, 2.6, -.15);
  isoCam.position.copy(isoTarget).addScaledVector(ISO_DIR, 60);
  isoCam.lookAt(isoTarget);
  isoCam.updateMatrixWorld();
  const corners = [];
  for (const x of [-8.35, 8.35]) for (const y of [-1.7, H + .1]) for (const z of [-8.35, 8.35]) corners.push(new THREE.Vector3(x, y, z));
  let layout;
  const cam = {};

  // Overview framing (whole room) and where close-ups sit on screen, for the current canvas size.
  function fit() {
    const { width, height } = holder.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const aspect = width / height;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const c of corners) {
      const v = c.clone().applyMatrix4(isoCam.matrixWorldInverse);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    }
    // The sun, in this view, sits at (SUN.x, SUN.y) from the room's center.
    minX = Math.min(minX, SUN.x - SUN.r); maxX = Math.max(maxX, SUN.x + SUN.r); maxY = Math.max(maxY, SUN.y + SUN.r);
    // Wide screens: the room sits right of the intro text (38% → 96%).
    // Narrower ones: the room sits on top, down to where the text starts. style.css switches at the same 6/5 ratio.
    const wide = aspect > 1.2;
    const topBand = wide ? .09 : Math.max(.1, 84 / height), bottomBand = wide ? .06 : clamp(1 - title.offsetTop / height, .34, .5), avail = 1 - topBand - bottomBand;
    const T = Math.max((maxY - minY) / avail, (maxX - minX) / aspect / (wide ? .58 : .94)) * 1.04;
    const c = new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2, -60).applyMatrix4(isoCam.matrixWorld);
    layout = {
      width, height, aspect, wide,
      // Close-ups: wide screens frame the object left of the card (5% → 55%), tall ones above it.
      ax: wide ? .3 : .5, ay: wide ? .5 : .28, zoneW: wide ? .5 : .9, zoneH: wide ? .8 : .38,
      overview: { x: c.x, y: c.y, z: c.z, logT: Math.log(T), el: Math.asin(ISO_DIR.y) / DEG, ax: wide ? .67 : .5, ay: topBand + avail / 2 },
    };
    // The closed cube gets its own, much closer framing, in the spot where the room will appear.
    const Tc = Math.max(2 * 2.6 / (avail * .8), 2 * 2.6 / ((wide ? .5 : .9) * aspect));
    layout.closed = { ...layout.overview, x: 0, y: 2.8, z: 0, logT: Math.log(Tc) };
  }
  // A card's (or the menu's) close-up, or else the overview (or the closed cube) at the angle the visitor last turned it to.
  // Only the overview zooms (wheel, pinch), so it comes back at the same zoom after a close-up.
  let zoom = 1;
  function shotFor(id) {
    const s = SHOTS[id];
    if (id === 'closed') return { ...layout.closed, az: userAz };
    if (!s) return { ...layout.overview, logT: layout.overview.logT - Math.log(zoom), az: userAz };
    const { ax, ay, zoneW, zoneH } = s.full ? FULL : { ...layout, ...(layout.wide ? null : s.tall) }, T = Math.max(2 * s.r / zoneH, 2 * s.r / (zoneW * layout.aspect));
    return { x: s.target[0], y: s.target[1], z: s.target[2], logT: Math.log(T), az: s.az, el: s.el, ax, ay };
  }
  const dir = new THREE.Vector3(), axis = new THREE.Vector3();
  let sunUp = 0; // how far the sun has come up in the finale (update), 0 → 1
  function applyCamera() {
    const az = (cam.az + shownLook.x * 4) * DEG; // any angle: the room turns all the way round
    const el = clamp(cam.el - shownLook.y * 3, 8, 75) * DEG;
    dir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    camera.position.set(cam.x, cam.y, cam.z).addScaledVector(dir, 60);
    camera.lookAt(cam.x, cam.y, cam.z);
    const T = Math.exp(cam.logT), W = T * layout.aspect;
    camera.left = -cam.ax * W; camera.right = (1 - cam.ax) * W;
    camera.top = cam.ay * T; camera.bottom = (cam.ay - 1) * T;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // The sun sits in the sky behind the room, at the same place on screen, while the room faces it. Turned away
    // from it, the sun shrinks away: gone once it is off to the side of the camera (face 0).
    sunBall.position.copy(isoTarget).addScaledVector(dir, -30)
      .addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld, 0), SUN.x)
      .addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld, 1), SUN.y);
    sunBall.quaternion.copy(camera.quaternion);
    const face = (dir.x * sunDir.x + dir.z * sunDir.z) / Math.hypot(dir.x, dir.z) / Math.hypot(sunDir.x, sunDir.z);
    sunBall.scale.setScalar(Math.max(sunUp * span(face, 0, .35), .001));
  }

  /* ---------- Pointer: hover, click, poke, drag to turn the room, parallax ---------- */
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const look = { x: 0, y: 0 }, shownLook = { x: 0, y: 0 };
  let hovered = null, built = false, drag = null, dragged = false, dirty = true;
  let userAz = 45, spin = 0; // userAz: the overview angle the visitor turned to; spin: coasting speed after a drag (deg/s)
  let cubeHover = false, openAt = null; // openAt: when the cube was clicked (seconds), null while closed
  const play = () => root.classList.add('has-played'); // the first thing clicked or carried, or card opened: the hint goes

  function aim(e) {
    const r = holder.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(ndc, camera);
  }
  function pick(e) {
    aim(e);
    // Hit-test the whole room so a counter in front of a stool blocks the stool.
    let o = ray.intersectObject(world, true)[0]?.object;
    while (o && !clickable.includes(o)) o = o.parent;
    return o ?? null;
  }
  const pickCube = e => { aim(e); return ray.intersectObject(cubeHit).length > 0; };
  function setHover(obj) {
    if (hovered === obj) return;
    hovered = obj;
    holder.classList.toggle('is-hover', !!obj);
    holder.classList.toggle('is-grab', carryable.includes(obj));
    for (const [id, s] of spots) s.classList.toggle('is-hot', !!obj && obj.userData.spot === id);
  }
  function setCubeHover(on) {
    if (cubeHover === on) return;
    cubeHover = on;
    holder.classList.toggle('is-hover', on);
    dirty = true;
  }
  // A press on something movable may become a carry (see pressMode); anywhere else, a drag turns the room.
  let press = null, carry = null, holdTimer = 0;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), grabbed = new THREE.Vector3();
  // Touch fingers on the canvas, for the pinch. A second finger that lands while the first turns the room pinches
  // it to zoom (overview only, no card or menu open); a third one, or a second while the first presses or carries,
  // is ignored.
  const touches = new Map();
  let pinch = null;
  const gap = () => { const [a, b] = pinch.ids.map(id => touches.get(id)); return Math.hypot(a.x - b.x, a.y - b.y); };
  const other = e => { const own = carry ?? press ?? drag; return !!own && e.pointerId !== own.id; };
  const busy = () => !!(cards.current() || menu.isOpen() || game.view()); // in a close-up
  holder.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) return;
    // The first finger turns the room, or rests on something movable that it has not picked up yet.
    const first = drag?.touch ? drag : press?.touch ? press : null;
    if (first && e.pointerType === 'touch' && e.pointerId !== first.id && !busy()) {
      pinch = { ids: [first.id, e.pointerId], z0: zoom };
      pinch.d0 = gap();
      if (first === press) { clearTimeout(holdTimer); press = null; } else endDrag();
      dragged = true; // letting go is not a click
      spin = 0;
      return;
    }
    if (!built || e.button !== 0 || other(e)) return;
    if (carry) dropCarry(); // its release went unseen: the mouse was let go outside the window
    dragged = false;
    spin = 0;
    if (game.view() === 'ramai') { holder.setPointerCapture(e.pointerId); game.hold(true); return; } // the whole room pours
    const obj = pick(e);
    if (carryable.includes(obj) && tidyAt === null) { // nothing is picked up while Rapikan flies things home
      press = { obj, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, t0: e.timeStamp, touch: e.pointerType === 'touch', id: e.pointerId };
      clearTimeout(holdTimer);
      if (press.touch) holdTimer = setTimeout(() => press && decide(HOLD_MS), HOLD_MS); // a resting finger sends no pointermove
      return;
    }
    drag = { x: e.clientX, id: e.pointerId, trail: [], touch: e.pointerType === 'touch' };
  });
  function decide(ms) {
    // In the stools' close-up a finger picks up right away, like a mouse: there is nothing else to drag for.
    const mode = pressMode({ touch: press.touch && game.view() !== 'bangku', ms, dist: Math.hypot(press.cx - press.x, press.cy - press.y) });
    if (mode === 'carry') startCarry();
    if (mode === 'cancel') { // a finger that slid off before resting: it turns the room (or scrolls the page)
      drag = { x: press.x, id: press.id, trail: [], touch: true };
      press = null;
      clearTimeout(holdTimer);
    }
  }
  function startCarry() {
    const { obj, id, cx, cy } = press;
    press = null;
    play();
    clearTimeout(holdTimer);
    holder.setPointerCapture(id);
    holder.classList.add('is-carrying');
    setHover(null);
    dragged = true; // the click that ends a carry does nothing else
    // Where the pointer meets the ground plane under the thing, and how far that is from its center.
    plane.constant = -obj.userData.base;
    aim({ clientX: cx, clientY: cy });
    if (!ray.ray.intersectPlane(plane, grabbed)) grabbed.copy(obj.position);
    carry = { obj, id, dx: obj.position.x - grabbed.x, dz: obj.position.z - grabbed.z, vx: 0, vz: 0, t: performance.now() };
  }
  const footprints = () => carryable.map(o => ({ x: o.position.x, z: o.position.z, r: o.userData.r }));
  let obstacles = obstaclesFor(false); // the door starts shut
  // Opens or shuts the laptop, door or window (target 0/1; update eases them there). The door's leaf moves what
  // is in the way: open, it stands out in the yard; shut, it fills the doorway. Whatever it lands on is shoved off.
  const opened = { laptop: 0, door: 0, window: 0 }, shownOpen = { ...opened };
  function setOpen(k, on) {
    opened[k] = on ? 1 : 0;
    if (k !== 'door') return;
    obstacles = obstaclesFor(on);
    const feet = footprints();
    settle(feet, -1, obstacles);
    moveTo(feet, -1);
    for (const o of carryable) o.userData.pushed = false;
    dirty = true;
  }
  // Moves everything to where its footprint ended up. Whatever moved other than the held one (index i) was shoved.
  function moveTo(feet, i) {
    const now = performance.now() / 1000;
    feet.forEach((f, k) => {
      const o = carryable[k], d = o.userData, pushed = k !== i && Math.hypot(f.x - o.position.x, f.z - o.position.z) > 1e-4;
      if (pushed && !d.pushed) d.shoved = now; // a little squash where a push starts
      if (pushed) d.base = groundY(f.x, f.z);
      d.pushed = pushed;
      o.position.x = f.x;
      o.position.z = f.z;
    });
  }
  function moveCarry(e) {
    aim(e);
    if (!ray.ray.intersectPlane(plane, grabbed)) return;
    const i = carryable.indexOf(carry.obj), { x, z } = carry.obj.position, feet = footprints();
    const to = game.pull(carry.obj, { x: grabbed.x + carry.dx, z: grabbed.z + carry.dz }, grabbed);
    carryTo(feet, i, to.x, to.z, obstacles);
    const s = Math.max(.008, (e.timeStamp - carry.t) / 1000);
    carry.vx = lerp(carry.vx, (feet[i].x - x) / s, .5);
    carry.vz = lerp(carry.vz, (feet[i].z - z) / s, .5);
    carry.t = e.timeStamp;
    moveTo(feet, i);
    dirty = true;
  }
  // Let go (or interrupted): it falls from where it was carried to the ground under it, sliding off the floor's
  // edge onto the grass if it was let go across it (settle).
  function dropCarry() {
    const { obj } = carry, d = obj.userData, feet = footprints();
    carry = null;
    holder.classList.remove('is-carrying');
    settle(feet, -1, obstacles);
    moveTo(feet, carryable.indexOf(obj));
    d.base = groundY(obj.position.x, obj.position.z);
    if (!reduceMotion.matches) Object.assign(d, { letGo: performance.now() / 1000, dropH: obj.position.y - d.base });
    for (const o of carryable) o.userData.pushed = false;
    game.dropped();
    dirty = true;
  }
  holder.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) {
      if (pinch.ids.includes(e.pointerId)) { zoom = pinchZoom(pinch.z0, pinch.d0, gap()); dirty = true; }
      return;
    }
    if (other(e)) return;
    if (carry) { if (e.buttons || e.pointerType === 'touch') moveCarry(e); else dropCarry(); return; } // no button: let go outside the window
    if (press && !press.touch && !e.buttons) press = null; // released outside the canvas
    if (press) {
      press.cx = e.clientX;
      press.cy = e.clientY;
      decide(e.timeStamp - press.t0);
      if (carry) moveCarry(e);
      if (carry || press) return;
    }
    if (drag && !e.buttons) endDrag(); // released outside the canvas before the drag took the pointer
    if (drag) {
      const dx = e.clientX - drag.x;
      if (!dragged && Math.abs(dx) > 6) {
        dragged = true;
        holder.setPointerCapture(drag.id);
        holder.classList.add('is-dragging');
        setHover(null);
      }
      // Raising az moves the camera left, so the room turns the way the pointer drags it.
      if (dragged) {
        cam.az += dx * .35;
        drag.x = e.clientX;
        drag.trail.push([e.timeStamp, cam.az]); // the last ~80 ms, for the speed it is let go at
        while (e.timeStamp - drag.trail[0][0] > 80) drag.trail.shift();
        dirty = true;
        return;
      }
    }
    if (fine.matches && !reduceMotion.matches) {
      look.x = e.clientX / layout.width - .5;
      look.y = e.clientY / layout.height - .5;
    }
    if (built) { const obj = pick(e); setHover(!game.view() || (game.view() === 'bangku' && carryable.includes(obj)) ? obj : null); }
    else setCubeHover(openAt === null && pickCube(e));
  });
  const endDrag = (e) => {
    if (e?.type === 'pointerup' && drag && dragged && !reduceMotion.matches) { // a flick keeps the room turning a little
      const [t0, az0] = drag.trail.find(([t]) => e.timeStamp - t <= 80) ?? [];
      spin = t0 !== undefined && e.timeStamp > t0 ? (cam.az - az0) / (e.timeStamp - t0) * 1000 : 0;
    }
    drag = null;
    holder.classList.remove('is-dragging');
  };
  const endPress = () => { clearTimeout(holdTimer); press = null; if (carry) dropCarry(); };
  const fingerUp = (e) => { touches.delete(e.pointerId); if (pinch?.ids.includes(e.pointerId)) pinch = null; }; // either finger ends a pinch
  holder.addEventListener('pointerup', (e) => { game.hold(false); fingerUp(e); if (!other(e)) { endPress(); endDrag(e); } });
  holder.addEventListener('pointercancel', (e) => { game.hold(false); fingerUp(e); if (!other(e)) { endPress(); endDrag(); dragged = false; } });
  // The wheel zooms the overview; the first turn of it opens the cube. In a close-up it does nothing (the card, menu or
  // panel scrolls). Heard on the window: the hotspots sit over the canvas and would keep it from the canvas.
  addEventListener('wheel', (e) => {
    if (openAt === null) { open(); return; }
    if (!built || busy()) return;
    e.preventDefault();
    zoom = zoomBy(zoom, e.deltaY * (e.deltaMode === 1 ? 16 : 1)); // deltaMode 1: lines
    dirty = true;
  }, { passive: false });
  holder.addEventListener('touchmove', (e) => { if (carry) e.preventDefault(); }, { passive: false }); // carrying, not scrolling
  holder.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press picks things up instead
  holder.addEventListener('pointerleave', () => { look.x = look.y = 0; setHover(null); setCubeHover(false); });
  // A nav object opens its card, the menu board the menu, a poke reacts; the thing of a job still to do starts that job
  // (game.tap), unless a card is open. An open laptop or door shuts instead (and its card with it), the window opens and
  // shuts. Empty room puts the menu away, or else the card. A close-up of the game only listens to its panel.
  holder.addEventListener('click', (e) => {
    if (dragged) { dragged = false; return; }
    if (!built) { if (openAt !== null || pickCube(e)) open(); return; } // while it opens, any click skips ahead
    if (game.view()) { if (menu.isOpen()) menu.set(false); return; }
    const obj = pick(e), t = performance.now() / 1000, menuWasOpen = menu.isOpen(), k = opens.get(obj);
    if (obj) play();
    if (obj === menuObj) { menu.set(true); react('menu', t); return; }
    if (menuWasOpen) menu.set(false);
    if (obj === win || opened[k]) {
      if (cards.current() === obj.userData.spot) cards.close();
      setOpen(k, !opened[k]);
    } else if (!cards.current() && game.tap(obj)) return;
    else if (obj?.userData.spot) cards.go(obj.userData.spot);
    else if (obj) obj.userData.hit = t;
    else if (!menuWasOpen) cards.close();
  });

  /* ---------- Opening: a click on the cube or the button ---------- */
  // The first call opens the room. A later one skips the rest of the opening, unless it comes so soon
  // that it is the second click of a double-click.
  function open() {
    const now = performance.now() / 1000;
    if (openAt === null) {
      openAt = now;
      setCubeHover(false);
      if (document.activeElement === openBtn) { intro.tabIndex = -1; intro.focus({ preventScroll: true }); } // not lost to the page
      if (openBtn) openBtn.hidden = true;
    } else if (now - openAt >= SKIP_AFTER && now - openAt < OPEN_END) {
      openAt = now - OPEN_END;
    }
    dirty = true;
  }
  openBtn?.addEventListener('click', open);
  // Everything a visitor carried around goes back home (it flies there in update()).
  let tidyAt = null;
  function flyHome() {
    if (carry) dropCarry();
    for (const o of carryable) {
      const d = o.userData, { x, z } = o.position;
      if (Math.hypot(x - d.home.x, z - d.home.z) <= .05) continue;
      Object.assign(d, { from: { x, z }, base: groundY(d.home.x, d.home.z), letGo: undefined });
    }
    tidyAt = performance.now() / 1000;
  }
  // Rapikan also shuts what was opened.
  const tidyBtn = document.querySelector('.room-tidy');
  function tidy() {
    for (const k in opened) setOpen(k, false); // first: the shutting door may shove something
    flyHome();
  }
  tidyBtn?.addEventListener('click', tidy);

  /* ---------- Cards: a card asked for (want) flies the camera to its thing, which reacts, then the card shows ---------- */
  // wantAt: when its reaction started (update), null until then; wantWait: how long the card waits for it.
  let want = null, wantAt = null, wantWait = 0, wantShown = false;
  const cards = mountCards({ onChange(id) { want = id; wantAt = null; wantShown = false; if (id) { play(); game.leave(); } if (carry) dropCarry(); dirty = true; } });
  const game = mountGame({ things: { apron: apronObj, shelf, stools: [stoolA, stoolB], laptop: lap, sign, glassRow: glasses, pitcher: jug, rings, paper },
    cards, menu, play, setOpen, flyHome, tidy, redraw() { dirty = true; }, still: () => reduceMotion.matches });
  const reactor = new Map(nav.map(([obj, id]) => [id, obj]));
  // The Menu spot is a button (the menu is no card): it opens the menu like a click on the board.
  spots.get('menu')?.addEventListener('click', () => { play(); menu.set(true); react('menu', performance.now() / 1000); });
  // Brewing, the notebook's page, the laptop's screen and the menu board stepping out (update).
  let brewT0 = null, pageTurned = false, pageShown = 0, bootAt = null, menuOut = 0;
  // The thing behind card id (or the menu board, 'menu') starts its reaction at t: a squash (the apron wiggles),
  // and the machine brews, the notebook's page turns over, the laptop or the door opens.
  function react(id, t) {
    if (id === 'perjalanan') { brewT0 = t; mill.userData.hit = t; }
    if (id === 'sehari-hari') pageTurned = !pageTurned;
    if (id === 'barapp') setOpen('laptop', true);
    if (id === 'kontak') setOpen('door', true);
    else reactor.get(id).userData.hit = t;
    game.did(id);
  }

  /* ---------- Per frame: the opening, object reactions, camera. Returns whether anything moved. ---------- */
  let snap = true, ambient = false, shot = 'closed', cubeLanded = false, shaded = true; // shaded: things moved, so shadows did
  let away = false; // in a close-up, or not yet back from one: the title is hidden
  const box3 = new THREE.Box3();
  function update(t, dt) {
    const still = reduceMotion.matches;
    const ot = openAt === null ? -1 : t - openAt; // seconds since the click; -1 while the cube is closed
    let moving = ot >= 0 && ot < OPEN_END + 1;
    // The cube bobs while closed, crouches, jumps with a spin, lands with a squash and spreads into the floor slab.
    const bob = still ? 0 : Math.sin(t * 1.6) * .12 * (1 - span(ot, ...OPEN.crouch));
    if (bob) moving = true;
    const j = span(ot, ...OPEN.jump), sp = span(ot, ...OPEN.spread);
    const crouch = easeOut(span(ot, ...OPEN.crouch)) * (1 - span(ot, OPEN.jump[0], OPEN.jump[0] + .12));
    const squash = .25 * crouch + .22 * Math.sin(Math.PI * span(ot, ...OPEN.land));
    const side = lerp(2.2, 10.3, easeBack(sp)) * (1 + squash / 2), tall = lerp(2.2, .5, easeOut(sp)) * (1 - squash);
    const bottom = lerp(1.7, -.5, j) + 9.6 * j * (1 - j) + bob; // up in an arc, then down onto the ground
    slab.scale.set(side, tall, side);
    slab.position.set(lerp(0, -.15, sp), bottom + tall, lerp(0, -.15, sp));
    slab.rotation.y = -Math.PI * (1.5 + 2.5 * easeOut(j)); // ends at -4π, square with the room
    slab.rotation.z = cubeHover && !still ? Math.sin(t * 38) * .025 : 0; // trembles under the pointer
    if (cubeHover && !still) moving = true;
    slabTop.color.lerpColors(cubeColor, floorColor, sp);
    slabFront.color.lerpColors(whiteColor, inkColor, sp);
    ground.material.opacity = .12 * (1 - sp); // the floating cube needs a shadow under it, the room does not
    // Just under the closed cube, so the low sun from behind lays its shadow close in front of it, not off screen.
    ground.position.y = lerp(1, -.52, j);
    trims.visible = sp >= 1;
    if (ot >= OPEN.land[0] && !cubeLanded) {
      cubeLanded = true;
      // No dust when the landing was skipped over (a second click jumps to the end).
      if (!still && ot - OPEN.land[0] < .2) for (const [x, z] of [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4], [1, 1], [-1, -1]]) puff(x, -.45, z, 1.4);
    }
    const glow = cubeHover ? .9 : 0; // light in the lid's seam
    crackMat.opacity = Math.abs(glow - crackMat.opacity) < .01 ? glow : crackMat.opacity + (glow - crackMat.opacity) * .25;
    crack.visible = crackMat.opacity > 0;
    if (crackMat.opacity !== glow) moving = true;
    for (const [wall, beat] of [[leftWall, OPEN.wallL], [backWall, OPEN.wallB]]) {
      const s = easeBack(span(ot, ...beat));
      wall.visible = s > .002;
      wall.scale.y = Math.max(s, .002);
    }
    // The island spreads out from under the landing cube, then its grass, flowers and stones pop up.
    const gr = easeBack(span(ot, ...OPEN.grass));
    isle.visible = ot >= OPEN.grass[0];
    isle.scale.set(lerp(.12, 1, gr), 1, lerp(.12, 1, gr));
    decor.scale.y = Math.max(gr, .001);
    // Rapikan: whatever was moved leaps up over the walls (a straight glide could pass through one), flies
    // home and drops into place with a thud.
    if (tidyAt !== null) {
      const s = t - tidyAt, u = still ? 1 : easeOut(span(s, .15, .55)), hop = still ? 0 : (H + .5) * easeOut(span(s, 0, .15));
      for (const o of carryable) {
        const d = o.userData;
        if (!d.from) continue; // it never left home
        o.position.x = lerp(d.from.x, d.home.x, u);
        o.position.z = lerp(d.from.z, d.home.z, u);
        d.hop = hop;
        if (u >= 1) Object.assign(d, { from: null, hop: 0 }, still ? {} : { letGo: t, dropH: hop });
      }
      if (u >= 1) tidyAt = null;
      moving = true;
    }
    if (carry) { carry.vx *= Math.exp(-dt * 6); carry.vz *= Math.exp(-dt * 6); } // held still, it straightens up
    if (game.update(t, dt, built)) moving = true;
    // Furniture falls in one piece at a time and squashes as it lands. Later a hover lifts it, and a click
    // squashes the nav objects and spins or wiggles the pokes. Carried things float, lean into the way they
    // move, squash what they shove, and drop back to the ground when let go.
    const fin = span(ot, ...OPEN.finale);
    const thud = s => (!still && s >= 0 && s < 1 ? -.22 * Math.sin(s * 18) * Math.exp(-s * 7) : 0); // landing squash
    // A fifth of the way each 60th of a second, whatever the frame rate (hidden tabs draw slower).
    const rate = still ? 1 : 1 - Math.pow(.8, dt * 60), ease = (a, b) => (Math.abs(b - a) < 1e-3 ? b : a + (b - a) * rate);
    items.forEach(([obj, kind], i) => {
      const d = obj.userData, [s, e] = dropWindow(i, items.length), u = span(ot, s, e), down = ot - e;
      if (down >= 0 && !d.landed) {
        d.landed = true;
        if (kind === 'drop' && !still && down < .2) {
          box3.setFromObject(obj);
          puff((box3.min.x + box3.max.x) / 2, box3.min.y, (box3.min.z + box3.max.z) / 2, clamp(box3.max.x - box3.min.x, .6, 1.6));
        }
      }
      let fall = (kind === 'drop' ? dropHeight(u) : 0) + (d.hop ?? 0);
      if (d.letGo !== undefined) { // let go of: a quarter second down to the ground, then it lands
        const v = span(t, d.letGo, d.letGo + .25);
        fall += d.dropH * (1 - v * v);
        if (v >= 1) {
          d.letGo = undefined;
          d.landT = t;
          obj.position.y = d.base; // hit the ground now, not eased down from the last falling frame
          puff(obj.position.x, d.base, obj.position.z, clamp(d.r * 2, .6, 1.6));
        }
      }
      const grow = kind === 'grow' ? Math.max(easeBack(u), .002) : 1;
      const bump = thud(kind === 'drop' ? down : -1) + thud(t - (d.landT ?? -9));
      const shoved = t - (d.shoved ?? -9), shove = !still && shoved < .6 ? .1 * Math.sin(shoved * 20) * Math.exp(-shoved * 8) : 0;
      const since = t - (d.hit ?? -9), poke = obj === sign && !game.sign(t) ? 'wiggle' : pokes.get(obj), live = !still && since < (poke === 'flip' ? 1.6 : 1.2);
      // The door (origin at the room's) and the apron (origin on its hook) would squash away from their feet: they don't.
      const sq = obj === doorObj || obj === apronObj ? 0 : bump + shove + (live && !poke ? .16 * Math.sin(since * 16) * Math.exp(-since * 5) : 0);
      obj.visible = ot >= s;
      obj.scale.set(grow * (1 - sq / 2), grow * (1 + sq), grow * (1 - sq / 2));
      obj.rotation.y = d.rot + (live && poke === 'spin' ? Math.PI * 2 * easeOut(Math.min(1, since / .9)) : 0)
        // a flip: half a turn to TUTUP, a moment, half a turn back to BUKA
        + (live && poke === 'flip' ? Math.PI * (easeBack(span(since, 0, .5)) + easeBack(span(since, 1.1, 1.6))) : 0)
        + (obj === sign ? Math.PI * (1 - game.sign(t)) : 0); // TUTUP in front until the bar opens
      const carried = carry?.obj === obj, lean = carried && !still;
      if (d.r !== undefined) { // movable: leans up to .25 rad toward where it is carried
        d.tx = ease(d.tx ?? 0, lean ? clamp(carry.vz * .05, -.25, .25) : 0);
        d.tz = ease(d.tz ?? 0, lean ? clamp(-carry.vx * .05, -.25, .25) : 0);
        obj.rotation.x = d.tx;
      }
      obj.rotation.z = (live && poke === 'wiggle' ? Math.sin(since * 24) * .14 * Math.exp(-since * 4) : 0) + (d.tz ?? 0);
      const lift = carried ? (still ? 0 : .6) : obj === hovered && !rooted.includes(obj) ? .16 : 0;
      const y = (carried ? groundY(obj.position.x, obj.position.z) : d.base) + fall + lift;
      if (live || bump || shove || carried || d.tx || d.tz || Math.abs(y - obj.position.y) > .001) moving = true;
      obj.position.y = fall ? y : obj.position.y + (y - obj.position.y) * (still ? 1 : .2);
    });
    // What opens and shuts eases there: the laptop's lid (its screen boots once the lid is nearly up: black, a white
    // flash, Barapp; its hotspot rides on the lid), the door's leaf, the window's sashes (and more sun comes in).
    for (const k in opened) {
      const o = ease(shownOpen[k], opened[k]);
      if (o !== shownOpen[k]) moving = true;
      shownOpen[k] = o;
    }
    const { laptop: lo, door: dO, window: wo } = shownOpen;
    lap.userData.lid.rotation.x = lerp(LID.shut, LID.open, lo);
    lap.userData.anchor.set(0, lerp(.35, 1.35, lo), lerp(0, -.4, lo));
    if (lo < .95) bootAt = null; else if (bootAt === null) bootAt = t;
    const boot = bootAt === null ? -1 : still ? 1 : t - bootAt, scr = lap.userData.screen.material.color;
    const shine = boot < .2 ? 0 : boot < .35 ? 2.5 : 1;
    if (scr.r !== shine) { scr.setScalar(shine); moving = true; }
    doorObj.userData.leaf.rotation.y = lerp(DOOR_ANGLE.shut, DOOR_ANGLE.open, dO);
    win.userData.sashes.forEach((sash, i) => { sash.rotation.y = (i ? -1 : 1) * SASH_OPEN * wo; });
    sun.intensity = 2.6 + 1.2 * wo;
    // The notebook's page turns over; the menu board steps out from the wall and lights up while the menu is open.
    const page = ease(pageShown, pageTurned ? 1 : 0), out = ease(menuOut, menu.isOpen() ? 1 : 0);
    if (page !== pageShown || out !== menuOut) moving = true;
    pageShown = page;
    menuOut = out;
    notes.userData.page.rotation.z = Math.PI * page;
    menuObj.position.x = menuX + .12 * out;
    menuPic.emissiveIntensity = .25 * out;
    // Finale: the clock hands race round to the time.
    const [hourHand, minuteHand] = clockObj.userData.hands, [ha, ma] = clockObj.userData.angles;
    hourHand.rotation.x = -ha * easeOut(fin);
    minuteHand.rotation.x = -(ma + Math.PI * 4) * easeOut(fin);
    // The sun comes up and its light fades in through the window. The lamps stay off until the bar opens.
    const lit = game.lamps(t);
    for (const b of lamps.userData.bulbs) b.material.emissiveIntensity = 1.4 * lit;
    lampLight.intensity = 6 * lit;
    shafts.visible = dust.visible = sunBall.visible = fin > 0;
    for (const m of shafts.userData.mats) m.opacity = m.userData.target * easeOut(fin) * (1 + .5 * wo);
    dust.material.opacity = .7 * easeOut(fin);
    sunUp = easeBack(fin); // applyCamera sizes the sun
    if (dust.visible) dust.userData.move(t);
    built = ot >= BUILT_AT;
    root.classList.toggle('is-built', built);
    root.classList.toggle('is-opening', ot >= 0 && !built);
    if (!built) setHover(null);
    if (built && want && !wantShown) { // the card shows once its thing has had time to react (a moment, if it is open already)
      if (wantAt === null) {
        wantAt = t;
        wantWait = opened[opens.get(reactor.get(want))] ? .25 : REACT[want];
        react(want, t);
      }
      if (t - wantAt >= (still ? 0 : wantWait)) { wantShown = true; cards.reveal(want); }
    }
    shot = built ? (menu.isOpen() ? 'menu' : want ?? game.view() ?? 'overview') : ot < OPEN.jump[0] ? 'closed' : 'overview';
    // Rapikan shows in the overview once something stands away from where it started, or is open.
    const messy = built && shot === 'overview' && tidyAt === null && (Object.values(opened).some(Boolean)
      || carryable.some(o => Math.hypot(o.position.x - o.userData.home.x, o.position.z - o.userData.home.z) > .05));
    if (tidyBtn && tidyBtn.hidden === messy) tidyBtn.hidden = !messy;

    const steaming = built && !still;
    // Steam and dust (and the rings for the stools) keep moving at ~25fps in the shots that show them.
    ambient = steaming && ['overview', 'perjalanan', 'bangku'].includes(shot);
    // Brewing: a thin stream while it pours, the cup fills, then the steam runs twice as thick for a while.
    let thick = 1;
    if (brewT0 !== null) {
      const bs = still ? BREW_END : t - brewT0, { pour, fill } = brewAt(bs), { stream, coffee } = machine.userData, full = BREW.fill[1];
      stream.scale.y = pour > 0 && pour < 1 ? 1 : .001;
      coffee.scale.set(Math.max(fill, .001), 1, Math.max(fill, .001));
      if (bs < BREW_END) moving = true;
      thick = 1 + span(bs, full - .4, full) * (1 - span(bs, full + 1.1, full + 1.5));
    }
    steam.forEach((s) => {
      const u = (t * .45 + s.userData.phase) % 1;
      s.position.set(.8, .32 + u * .9, -.32 + Math.sin((u + s.userData.phase) * 6) * .05);
      s.scale.setScalar(.6 + u * 1.2);
      s.material.opacity = steaming ? Math.sin(u * Math.PI) * .55 * thick : 0;
    });
    for (const m of puffs) {
      const a = (t - m.userData.t0) / .5;
      m.visible = a < 1;
      if (!m.visible) continue;
      moving = true;
      m.scale.setScalar(m.userData.size * lerp(1, 2.4, easeOut(a)));
      m.material.opacity = .6 * (1 - a);
    }

    shaded = moving; // from here on only the camera moves, which leaves the sun's shadows as they are
    // Turning: a drag that was let go coasts to a stop. The overview stays at whatever angle it was turned
    // to; a close-up glides back to its own angle, so turning there is only a peek.
    const turning = !!drag && dragged;
    if (!drag && spin) {
      cam.az += spin * dt;
      spin = Math.abs(spin) < 2 ? 0 : spin * Math.exp(-dt * 4);
      moving = true;
    }
    if (shot === 'overview' && (turning || spin)) userAz = cam.az;
    // Camera: glide toward the shot of the section on screen (a cut with reduced motion), the short way round.
    const goal = shotFor(shot);
    goal.az = turnToward(cam.az ?? goal.az, goal.az);
    const k = still || snap ? 1 : 1 - Math.exp(-dt * 2.6);
    snap = false;
    for (const key of KEYS) {
      if (key === 'az' && turning) continue; // the pointer has the room
      // Snap once the rest is under a pixel, so the loop stops rendering instead of creeping for seconds.
      const diff = goal[key] - (cam[key] ?? goal[key]), eps = key === 'az' || key === 'el' ? .02 : 1e-3;
      if (Math.abs(diff) > eps) moving = true;
      cam[key] = Math.abs(diff) > eps ? cam[key] + diff * k : goal[key];
    }
    // The title is gone as soon as the camera leaves for a close-up, and back once it is nearly back.
    if (shot !== 'overview') away = built; else if (goal.logT - cam.logT < .15) away = false;
    root.classList.toggle('is-close', away);
    const lx = look.x - shownLook.x, ly = look.y - shownLook.y;
    if (Math.abs(lx) + Math.abs(ly) > 1e-4) {
      shownLook.x += lx * .08;
      shownLook.y += ly * .08;
      moving = true;
    }
    return moving;
  }

  // Keep the HTML hotspots glued to their objects. In a close-up only the spots inside the framed zone
  // show; the others would sit under the panels or cut off at the edges. With the room turned round,
  // a spot whose object is behind a wall hides too. The window's glass counts as wall: from outside, the
  // BUKA sign's spot would float over the tree.
  const v = new THREE.Vector3(), wallRay = new THREE.Raycaster(), occluders = [leftWall, backWall, win];
  wallRay.far = 60 - .05;
  function placeSpots() {
    const { width, height, ax, ay, zoneW, zoneH } = layout;
    wallRay.ray.direction.copy(dir).negate(); // from the camera's side toward the room
    for (const [obj, id] of [...nav, [game.mark(), 'misi']]) {
      const spot = spots.get(id);
      if (!spot) continue;
      if (!obj) { spot.classList.add('is-off'); continue; } // no "!" right now
      v.copy(obj.userData.anchor);
      obj.localToWorld(v);
      wallRay.ray.origin.copy(v).addScaledVector(dir, 60);
      const behind = wallRay.intersectObjects(occluders, true).length > 0;
      v.project(camera);
      const x = (v.x + 1) / 2 * width, y = (1 - v.y) / 2 * height;
      const inFrame = shot === 'overview'
        ? x > 10 && y > 10 && x < width - 10 && y < height - 10
        : id !== 'misi' && !game.view() && Math.abs(x / width - ax) < zoneW / 2 && Math.abs(y / height - ay) < zoneH / 2;
      spot.classList.toggle('is-off', !obj.visible || !inFrame || behind);
      spot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  // The loop always runs, but only renders when something moved (steam and dust at ~25fps while in frame).
  let last = performance.now() / 1000, lastFrame = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const t = now / 1000, dt = Math.min(.1, t - last);
    last = t;
    if (!layout) return; // no size yet
    const moving = update(t, dt);
    const ambientDue = ambient && t - lastFrame > .04;
    if (!moving && !ambientDue && !dirty) return;
    dirty = false;
    lastFrame = t;
    world.updateMatrixWorld();
    applyCamera();
    placeSpots();
    renderer.shadowMap.needsUpdate = shaded; // the camera, steam and dust change no shadows
    renderer.render(scene, camera);
  }
  new ResizeObserver(() => { if (carry) dropCarry(); fit(); dirty = true; }).observe(holder);
  fit();
  // Compile every material up front (compile skips hidden objects), so the opening does not stall each time a
  // new kind of object first shows up. The first update() hides them again.
  for (const o of [leftWall, backWall, trims, paper, ...items.map(([obj]) => obj)]) o.visible = true;
  renderer.compile(scene, camera);
  if (reduceMotion.matches) { open(); openAt -= OPEN_END; } // reduced motion: the room is simply there
  if (openBtn) openBtn.hidden = openAt !== null;
  requestAnimationFrame(tick);
  holder.classList.add('is-ready');
  root.classList.add('has-3d');
  // The page no longer scrolls: back to the top in case the visitor scrolled while the room loaded. A link
  // straight to a card (/#kontak) opens the room by itself; the card shows once it is built.
  scrollTo({ top: 0, behavior: 'instant' });
  cards.sync();
  if (cards.current()) open();
}
