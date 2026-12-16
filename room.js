// Pajar's room in 3D. While the intro scrolls, a cube unfolds into the room (coffee bar on the
// left wall, Barapp desk on the back wall); script.js writes that progress to --p on the intro.
// After the intro the room stays fixed behind the page and the camera moves to the object of the
// section on screen (SHOTS). Five objects link to their sections (canvas click or the HTML
// hotspots), a few others react when clicked, and the room can be dragged to turn it.
import * as THREE from 'three';
import { clamp, lerp, easeOut, easeBack, span } from './room-logic.js?v=1';
import { C, DEG, mat, font, menuTexture, screenTexture, posterLime, posterInk, skyTexture, tagTexture, signTexture, notesTexture } from './room-kit.js?v=1';
import { H, walls, barCounter, espressoMachine, grinder, cupsAndBags, shelves, menuBoard, windowFrame, clock, apron, posters, openSign,
  desk, laptop, deskThings, chair, stool, plant, rugAndTable, notebook } from './room-props.js?v=1';

/* ---------- Camera tour ---------- */
// What the camera looks at while each section is on screen. r: half the size of the area to frame
// (world units); az: camera azimuth from +x toward +z; el: elevation (degrees).
const SHOTS = {
  tentang: { target: [-4.8, 3.15, 2.6], r: 1.9, az: 16, el: 16 },
  perjalanan: { target: [-4.0, 2.85, -2.95], r: 1.9, az: 30, el: 22 },
  'sehari-hari': { target: [1.0, .95, 1.2], r: 1.2, az: 52, el: 60 },
  barapp: { target: [2.05, 2.25, -4.35], r: 1.3, az: 72, el: 14 },
  kontak: { target: [-1.6, 3.8, -4.7], r: 1.5, az: 80, el: 12 },
};
const ISO_DIR = new THREE.Vector3(1, .86, 1).normalize();
const KEYS = ['x', 'y', 'z', 'logT', 'az', 'el', 'ax', 'ay'];

/* ---------- Mount ---------- */
export async function mountRoom({ intro, reduceMotion }) {
  const root = document.documentElement;
  const holder = document.querySelector('.room-canvas');
  const spots = new Map([...document.querySelectorAll('.spot')].map(s => [s.dataset.spot, s]));
  const stops = [...document.querySelectorAll('.room-intro ~ section[id]')];
  // Canvas textures draw text once, so the page fonts must be loaded first.
  await Promise.all([font(700, 40, '--display'), font(600, 40, '--body'), font('italic 400', 40, '--serif')]
    .map(f => document.fonts.load(f))).catch(() => {});

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const small = Math.min(innerWidth, innerHeight) < 600;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  holder.append(renderer.domElement);

  const scene = new THREE.Scene();
  // A bright ground color lifts the walls toward white; the sun comes more from +x so the two
  // walls (and the cube's sides) get clearly different shades.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdedfd2, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 2.0);
  sun.position.set(8, 12, 5);
  sun.target.position.set(0, 1.5, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.radius = 4; // soft edges (PCFShadowMap, the default type)
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .03;
  scene.add(sun, sun.target);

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
  const floorColor = new THREE.Color(C.floor), cubeColor = new THREE.Color(C.lime);
  const inkColor = new THREE.Color(C.ink), whiteColor = new THREE.Color(C.white);

  const { leftWall, backWall, trims } = walls();
  world.add(leftWall, backWall, trims);
  // Invisible ground that only shows shadows, so the floating cube sits on something.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: .12 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.52;
  ground.receiveShadow = true;
  scene.add(ground);

  // Objects. nav: a click (or its hotspot) goes to that section; pokes only react.
  const machine = espressoMachine(), lap = laptop(screenTexture()), apronObj = apron(tagTexture());
  const notes = notebook(notesTexture()), sign = openSign(signTexture());
  const stoolA = stool(-3.0), stoolB = stool(-1.0), seat = chair(), pot = plant(), mill = grinder();
  // [object, section id, hotspot anchor in the object's own coordinates]
  const nav = [[apronObj, 'tentang', [0, 1.95, .1]], [machine, 'perjalanan', [.3, 1.75, 0]],
    [notes, 'sehari-hari', [0, .3, 0]], [lap, 'barapp', [0, 1.35, -.4]], [sign, 'kontak', [0, .62, .05]]];
  for (const [obj, id, a] of nav) {
    Object.assign(obj.userData, { href: '#' + id, spot: id, anchor: new THREE.Vector3(...a) });
    spots.get(id)?.addEventListener('click', () => { obj.userData.hit = performance.now() / 1000; });
  }
  const pokes = new Map([[stoolA, 'spin'], [stoolB, 'spin'], [seat, 'spin'], [pot, 'wiggle'], [mill, 'wiggle']]);
  const clickable = [...nav.map(([obj]) => obj), ...pokes.keys()];
  // [object, progress at which it starts popping in]
  const items = [
    [barCounter(), .38], [desk(), .42], [shelves(), .46], [menuBoard(menuTexture()), .48], [windowFrame(skyTexture()), .5],
    [apronObj, .51], [posters(posterLime(), posterInk()), .52], [sign, .53], [clock(), .54], [machine, .56], [mill, .59],
    [cupsAndBags(), .61], [stoolA, .63], [stoolB, .65], [lap, .66], [deskThings(), .68], [seat, .7], [rugAndTable(), .71],
    [notes, .73], [pot, .74],
  ];
  for (const [obj] of items) { obj.userData.base = obj.position.y; obj.userData.rot = obj.rotation.y; world.add(obj); }
  trims.visible = false;

  // Steam from the cup under the group head, only once the room is built.
  const steam = [0, 1, 2].map(i => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    s.userData.phase = i / 3;
    machine.add(s);
    return s;
  });

  /* ---------- Camera: orthographic, its state glides between shots ---------- */
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
  const isoCam = new THREE.OrthographicCamera();
  const isoTarget = new THREE.Vector3(-.15, 2.6, -.15);
  isoCam.position.copy(isoTarget).addScaledVector(ISO_DIR, 60);
  isoCam.lookAt(isoTarget);
  isoCam.updateMatrixWorld();
  const corners = [];
  for (const x of [-5.3, 5]) for (const y of [-.5, H + .1]) for (const z of [-5.3, 5]) corners.push(new THREE.Vector3(x, y, z));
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
    // Wide screens: the room sits right of the intro text and the panels (38% → 96%).
    // Narrower ones: the room sits on top, text and panels below. style.css switches at the same 6/5 ratio.
    const wide = aspect > 1.2;
    const topBand = wide ? .09 : .1, bottomBand = wide ? .06 : .34, avail = 1 - topBand - bottomBand;
    const T = Math.max((maxY - minY) / avail, (maxX - minX) / aspect / (wide ? .58 : .94)) * 1.04;
    const c = new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2, -60).applyMatrix4(isoCam.matrixWorld);
    layout = {
      width, height, aspect, wide,
      // Close-ups: wide screens frame the object right of the panels (45% → 95%), tall ones above them.
      ax: wide ? .7 : .5, ay: wide ? .5 : .28, zoneW: wide ? .5 : .9, zoneH: wide ? .8 : .38,
      overview: { x: c.x, y: c.y, z: c.z, logT: Math.log(T), az: 45, el: Math.asin(ISO_DIR.y) / DEG, ax: wide ? .67 : .5, ay: topBand + avail / 2 },
    };
  }
  function shotFor(id) {
    const s = SHOTS[id];
    if (!s) return layout.overview;
    const T = Math.max(2 * s.r / layout.zoneH, 2 * s.r / (layout.zoneW * layout.aspect));
    return { x: s.target[0], y: s.target[1], z: s.target[2], logT: Math.log(T), az: s.az, el: s.el, ax: layout.ax, ay: layout.ay };
  }
  // The section whose top has passed the line. Lower on phones, where the room shows in the gaps between
  // panels. Once the last panel has mostly scrolled away, the camera pulls back for the outro.
  function activeStop() {
    const line = innerHeight * (layout.wide ? .55 : 1.1);
    let id = 'overview';
    for (const s of stops) if (s.getBoundingClientRect().top < line) id = s.id;
    if (stops.length && stops[stops.length - 1].getBoundingClientRect().bottom < innerHeight * .4) id = 'overview';
    return id;
  }
  const dir = new THREE.Vector3();
  function applyCamera() {
    const az = clamp(cam.az + dragAz + shownLook.x * 4, 6, 84) * DEG; // past 0 or 90 you would see the backs of the walls
    const el = clamp(cam.el - shownLook.y * 3, 8, 75) * DEG;
    dir.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    camera.position.set(cam.x, cam.y, cam.z).addScaledVector(dir, 60);
    camera.lookAt(cam.x, cam.y, cam.z);
    const T = Math.exp(cam.logT), W = T * layout.aspect;
    camera.left = -cam.ax * W; camera.right = (1 - cam.ax) * W;
    camera.top = cam.ay * T; camera.bottom = (cam.ay - 1) * T;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /* ---------- Pointer: hover, click, poke, drag to turn the room, parallax ---------- */
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const look = { x: 0, y: 0 }, shownLook = { x: 0, y: 0 };
  let hovered = null, built = false, dragAz = 0, drag = null, dragged = false, dirty = true;

  function pick(e) {
    const r = holder.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(ndc, camera);
    // Hit-test the whole room so a counter in front of a stool blocks the stool.
    let o = ray.intersectObject(world, true)[0]?.object;
    while (o && !clickable.includes(o)) o = o.parent;
    return o ?? null;
  }
  function setHover(obj) {
    if (hovered === obj) return;
    hovered = obj;
    holder.classList.toggle('is-hover', !!obj);
    for (const [id, s] of spots) s.classList.toggle('is-hot', !!obj && obj.userData.spot === id);
  }
  holder.addEventListener('pointerdown', (e) => {
    if (built && e.button === 0) { drag = { x: e.clientX, az: dragAz, id: e.pointerId }; dragged = false; }
  });
  holder.addEventListener('pointermove', (e) => {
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
      if (dragged) { dragAz = clamp(drag.az + dx * .12, 6 - cam.az, 84 - cam.az); dirty = true; return; }
    }
    if (fine.matches && !reduceMotion.matches) {
      look.x = e.clientX / layout.width - .5;
      look.y = e.clientY / layout.height - .5;
    }
    setHover(built ? pick(e) : null);
  });
  const endDrag = () => { drag = null; holder.classList.remove('is-dragging'); };
  holder.addEventListener('pointerup', endDrag);
  holder.addEventListener('pointercancel', () => { endDrag(); dragged = false; }); // a vertical swipe became a scroll
  holder.addEventListener('pointerleave', () => { look.x = look.y = 0; setHover(null); });
  holder.addEventListener('click', (e) => {
    if (dragged) { dragged = false; return; }
    const obj = built && pick(e);
    if (!obj) return;
    obj.userData.hit = performance.now() / 1000;
    if (obj.userData.href) document.querySelector(obj.userData.href)?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  });

  /* ---------- Per frame: build progress p, object reactions, camera. Returns whether anything moved. ---------- */
  let lastP = -1, snap = true, steamShot = false, shot = 'overview';
  function update(p, t, dt) {
    const still = reduceMotion.matches;
    let moving = p !== lastP;
    lastP = p;
    // 0 – .32: the cube turns and flattens into the floor slab; .27 – .4: walls rise;
    // .38 – .81: furniture pops in (items list); past .8 the room counts as built (title, hotspots, steam).
    const morph = easeOut(span(p, .12, .32));
    const bob = still ? 0 : Math.sin(t * 1.6) * .12 * (1 - morph);
    if (bob) moving = true;
    slab.scale.set(lerp(2.2, 10.3, morph), lerp(2.2, .5, morph), lerp(2.2, 10.3, morph));
    slab.position.set(lerp(0, -.15, morph), lerp(3.9, 0, morph) + bob, lerp(0, -.15, morph));
    slab.rotation.y = -Math.PI * 1.5 * (1 - easeOut(span(p, 0, .32)));
    slabTop.color.lerpColors(cubeColor, floorColor, span(p, .2, .32));
    slabFront.color.lerpColors(whiteColor, inkColor, span(p, .2, .32));
    ground.material.opacity = .12 * (1 - morph); // the floating cube needs a shadow under it, the room does not
    trims.visible = morph > .98;
    for (const [wall, a] of [[leftWall, .27], [backWall, .31]]) {
      const s = easeBack(span(p, a, a + .09));
      wall.visible = s > .002;
      wall.scale.y = Math.max(s, .002);
    }
    // Pop-in scale, hover lift, and the reaction to a click: nav objects squash, pokes spin or wiggle.
    for (const [obj, a] of items) {
      const d = obj.userData, grow = easeBack(span(p, a, a + .07)), s = Math.max(grow, .002);
      const since = t - (d.hit ?? -9), live = !still && since < 1.2, kind = pokes.get(obj);
      const squash = live && !kind ? .16 * Math.sin(since * 16) * Math.exp(-since * 5) : 0;
      obj.visible = grow > .002;
      obj.scale.set(s * (1 - squash / 2), s * (1 + squash), s * (1 - squash / 2));
      obj.rotation.y = d.rot + (live && kind === 'spin' ? Math.PI * 2 * easeOut(Math.min(1, since / .9)) : 0);
      obj.rotation.z = live && kind === 'wiggle' ? Math.sin(since * 24) * .14 * Math.exp(-since * 4) : 0;
      const y = d.base + (obj === hovered ? .16 : 0);
      if (live || Math.abs(y - obj.position.y) > .001) moving = true;
      obj.position.y += (y - obj.position.y) * (still ? 1 : .2);
    }
    built = p > .8;
    root.classList.toggle('is-built', built);
    if (!built) setHover(null);
    shot = built ? activeStop() : 'overview';

    const puff = built && !still;
    steamShot = puff && (shot === 'overview' || shot === 'perjalanan'); // the machine is in frame
    steam.forEach((s) => {
      const u = (t * .45 + s.userData.phase) % 1;
      s.position.set(.8, .32 + u * .9, -.32 + Math.sin((u + s.userData.phase) * 6) * .05);
      s.scale.setScalar(.6 + u * 1.2);
      s.material.opacity = puff ? Math.sin(u * Math.PI) * .55 : 0;
    });

    // Camera: glide toward the shot of the section on screen (a cut with reduced motion).
    const goal = shotFor(shot);
    const k = still || snap ? 1 : 1 - Math.exp(-dt * 2.6);
    snap = false;
    for (const key of KEYS) {
      // Snap once the rest is under a pixel, so the loop stops rendering instead of creeping for seconds.
      const diff = goal[key] - (cam[key] ?? goal[key]), eps = key === 'az' || key === 'el' ? .02 : 1e-3;
      if (Math.abs(diff) > eps) moving = true;
      cam[key] = Math.abs(diff) > eps ? cam[key] + diff * k : goal[key];
    }
    if (!drag && dragAz) { // let go: the room turns back
      dragAz = still || Math.abs(dragAz) < .02 ? 0 : dragAz * Math.exp(-dt * 3);
      moving = true;
    }
    const lx = look.x - shownLook.x, ly = look.y - shownLook.y;
    if (Math.abs(lx) + Math.abs(ly) > 1e-4) {
      shownLook.x += lx * .08;
      shownLook.y += ly * .08;
      moving = true;
    }
    return moving;
  }

  // Keep the HTML hotspots glued to their objects. In a close-up only the spots inside the framed zone
  // show; the others would sit under the panels or cut off at the edges.
  const v = new THREE.Vector3();
  function placeSpots() {
    const { width, height, ax, ay, zoneW, zoneH } = layout;
    for (const [obj, id] of nav) {
      const spot = spots.get(id);
      if (!spot) continue;
      v.copy(obj.userData.anchor);
      obj.localToWorld(v);
      v.project(camera);
      const x = (v.x + 1) / 2 * width, y = (1 - v.y) / 2 * height;
      const inFrame = shot === 'overview'
        ? x > 10 && y > 10 && x < width - 10 && y < height - 10
        : Math.abs(x / width - ax) < zoneW / 2 && Math.abs(y / height - ay) < zoneH / 2;
      spot.classList.toggle('is-off', !obj.visible || !inFrame);
      spot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  // The loop always runs, but only renders when something moved (the steam at ~25fps while it is in frame).
  let last = performance.now() / 1000, lastFrame = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const t = now / 1000, dt = Math.min(.1, t - last);
    last = t;
    if (!layout || document.body.classList.contains('menu-open')) return; // no size yet, or the menu covers the screen
    const p = parseFloat(intro.style.getPropertyValue('--p')) || 0;
    const moving = update(p, t, dt);
    const steamDue = steamShot && t - lastFrame > .04;
    if (!moving && !steamDue && !dirty) return;
    dirty = false;
    lastFrame = t;
    world.updateMatrixWorld();
    applyCamera();
    placeSpots();
    renderer.render(scene, camera);
  }
  new ResizeObserver(() => { fit(); dirty = true; }).observe(holder);
  fit();
  requestAnimationFrame(tick);
  holder.classList.add('is-ready');
  root.classList.add('has-3d');
}
