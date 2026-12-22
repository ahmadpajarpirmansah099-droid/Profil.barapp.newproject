// Everything in the 3D room (room.js), built in room coordinates: the floor is 10.3 x 10.3 with its top at y 0,
// the left wall stands at x -5.15 and the back wall at z -5.15.
import * as THREE from 'three';
import { C, DEG, mat, shade, box, cyl, part, pivot, picture } from './room-kit.js?v=2';
import { lerp, overlap, ISLAND, SLAB, GRASS_Y, MOVABLES, OBSTACLES, PATH } from './room-logic.js?v=3';

export const H = 6.4; // wall height
// The hole in the back wall (room coordinates); z is the wall's inside face.
export const WINDOW = { x0: -2.7, x1: -.5, y0: 3.0, y1: 5.2, z: -5.0 };
// A plain block of wall standing on y0.
const wallPiece = (w, h, d, x, y0, z) => {
  const m = shade(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(C.wall)));
  m.position.set(x, y0 + h / 2, z);
  return m;
};
const ball = (r, color, x, y, z) => {
  const m = shade(new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat(color)));
  m.position.set(x, y, z);
  return m;
};
// Left and back walls with lime edges, and the lime trims around the floor that show once it has flattened.
// The left wall is three blocks around the door (z 3.3 to 4.6, 2.9 high), the back wall four around the window.
export function walls() {
  const { x0, x1, y0, y1 } = WINDOW, xc = (x0 + x1) / 2;
  const leftWall = part(-5.15, 0, 0,
    wallPiece(.3, H, 8.6, 0, 0, -1.0), wallPiece(.3, H, .4, 0, 0, 4.8), wallPiece(.3, H - 2.9, 1.3, 0, 2.9, 3.95),
    box(.36, .12, 10.36, C.lime, 0, H, -.15, .02), box(.36, H + .12, .1, C.lime, 0, 0, 5.03, .02));
  const backWall = part(0, 0, -5.15,
    wallPiece(x0 + 5, H, .3, (x0 - 5) / 2, 0, 0), wallPiece(5 - x1, H, .3, (x1 + 5) / 2, 0, 0),
    wallPiece(x1 - x0, y0, .3, xc, 0, 0), wallPiece(x1 - x0, H - y1, .3, xc, y1, 0),
    box(10.06, .12, .36, C.lime, -.03, H, 0, .02), box(.1, H + .12, .36, C.lime, 5.03, 0, 0, .02));
  const trims = part(0, 0, 0, box(10.3, .07, .04, C.lime, -.15, -.07, 5.02, .01), box(.04, .07, 10.3, C.lime, 5.02, -.07, -.15, .01));
  return { leftWall, backWall, trims };
}

/* ---------- Furniture (each built around its own base, so it can pop in from the floor) ---------- */
export function barCounter() {
  const g = part(-4.15, 0, -1.6,
    box(1.7, 2.0, 6.6, C.ink, 0, 0, 0, .06),
    box(1.9, .14, 6.8, C.white, .06, 2.0, 0, .05),
    box(.04, .08, 6.6, C.lime, .86, 1.78, 0, .02));
  for (const z of [-2.2, 0, 2.2]) g.add(box(.03, 1.45, .05, C.ink2, .86, .2, z, .01));
  return g;
}
export function espressoMachine() {
  const g = part(-4.3, 2.14, -3.15,
    box(1.2, 1.15, 1.7, C.lime, 0, 0, 0, .14),
    box(1.0, .07, 1.5, C.steel, 0, 1.15, 0, .03),
    box(.1, .22, 1.5, C.ink, .62, .8, 0, .04),
    cyl(.15, .15, .16, C.steel, .76, .62, -.32),
    cyl(.16, .15, .1, C.steel, .76, .5, -.32),
    box(.55, .07, .1, C.ink, 1.12, .52, -.32, .03),
    box(.42, .06, 1.2, C.steel, .84, 0, -.05, .02),
    cyl(.14, .11, .2, C.white, .8, .06, -.32),
    cyl(.03, .03, .5, C.steel, .78, .14, .42, 10));
  const gauge = cyl(.15, .15, .04, C.white, .62, .5, .38);
  gauge.rotation.z = Math.PI / 2;
  g.add(gauge);
  for (let i = 0; i < 3; i++) g.add(cyl(.15, .12, .2, C.white, -.15, 1.22, -.45 + i * .45));
  // Brewing (room.js): a thin stream from the portafilter down to the cup, hanging from its top end so scale.y
  // grows it downward, and the coffee in the cup, a disc on its rim that widens as the cup fills (scale x/z).
  const streamGeo = new THREE.CylinderGeometry(.018, .018, .24, 8);
  streamGeo.translate(0, -.12, 0);
  const stream = new THREE.Mesh(streamGeo, mat(C.ink2));
  stream.position.set(.78, .5, -.32);
  stream.scale.y = .001;
  const coffee = cyl(.125, .125, .008, C.ink2, .8, .261, -.32);
  coffee.scale.set(.001, 1, .001);
  g.add(stream, coffee);
  Object.assign(g.userData, { stream, coffee });
  return g;
}
export function grinder() {
  const hopper = cyl(.3, .16, .55, mat(C.white, { transparent: true, opacity: .5, roughness: .2 }), 0, .88, 0);
  hopper.castShadow = false;
  return part(-4.35, 2.14, -1.35,
    box(.62, .9, .62, C.ink, 0, 0, 0, .08),
    box(.3, .06, .32, C.steel, .38, .22, 0, .02),
    cyl(.2, .12, .32, C.ink2, 0, .9, 0),
    hopper,
    cyl(.32, .32, .07, C.ink, 0, 1.43, 0));
}
export function cupsAndBags() {
  const g = part(-4.35, 2.14, .35);
  for (let s = 0; s < 2; s++) for (let i = 0; i < 3; i++) g.add(cyl(.19, .15, .2, C.white, -.1 + s * .2, i * .19, -.6 + s * .42));
  const bagB = box(.5, .62, .36, C.ink, .05, 0, 1.18, .06);
  bagB.rotation.y = .25;
  g.add(box(.55, .75, .38, C.khaki, 0, 0, .78, .06), bagB, box(.02, .26, .26, C.lime, .28, .3, .78, .01));
  return g;
}
// The steel jug beside the cups. In the rush (bar-game.js) it comes over to a glass and pours: userData.jug moves inside
// this group, which stays put. SPOUT is where it pours from, up from the middle of its foot.
export const SPOUT = new THREE.Vector3(0, .44, .2);
export function pitcher() {
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.12, .025, 8, 20), mat(C.steel));
  handle.rotation.y = Math.PI / 2;
  handle.position.set(0, .22, -.2);
  const lip = cyl(.07, .02, .1, C.steel, 0, .34, .14, 12);
  const jug = part(0, 0, 0, cyl(.15, .19, .42, C.steel), handle, lip), g = part(-3.9, 2.14, .6, jug);
  g.userData.jug = jug;
  return g;
}
// Three clear glasses in a row at the front of the counter, first to last from the left, for soda, kopitiam and coffee.
// userData.glasses holds each one's drink (scale.y: how full) and the puddle it leaves when it spills; userData.stream is
// the pour. A lime line (line: a share of the glass) shows how far to fill.
export const GLASS = { foot: .04, deep: .58 }; // the foot under the drink, and how deep the glass is
export function glassRow(line) {
  const clear = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .3, roughness: .05, side: THREE.DoubleSide, depthWrite: false });
  const g = part(-3.45, 2.14, -.25), { foot, deep } = GLASS;
  const hoop = (r, tube, color, y, z) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 40), color);
    m.rotation.x = Math.PI / 2;
    m.position.set(0, y, z);
    return m;
  };
  g.userData.glasses = [[.5, C.lime], [0, C.khaki], [-.5, C.ink2]].map(([z, color]) => {
    const side = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, foot + deep, 32, 1, true), clear);
    side.position.set(0, (foot + deep) / 2, z);
    const drink = cyl(.17, .17, deep, color, 0, 0, 0, 32);
    drink.geometry.translate(0, deep / 2, 0); // stands on its own foot, so scale.y fills the glass from the bottom
    drink.position.set(0, foot, z);
    drink.scale.y = .001;
    const puddle = cyl(.36, .36, .008, color, .04, 0, z, 32);
    puddle.scale.set(.001, 1, .001);
    g.add(cyl(.19, .19, foot, clear, 0, 0, z, 32), drink, puddle, side, hoop(.19, .008, mat(C.steel), foot + deep, z),
      hoop(.197, .02, mat(C.ink), foot + deep * line, z), hoop(.205, .013, new THREE.MeshBasicMaterial({ color: C.lime, toneMapped: false }), foot + deep * line, z));
    return { drink, puddle, z };
  });
  // What the jug pours: one unit long, hanging from its top end, so scale.y is how far it falls.
  const fall = new THREE.CylinderGeometry(.022, .03, 1, 10);
  fall.translate(0, -.5, 0);
  g.add(g.userData.stream = new THREE.Mesh(fall, mat(C.lime)));
  g.userData.stream.visible = false;
  return g;
}
// Jars stand in eight places, the five on top and three below that no lamp hangs in front of. The game shows some of
// them to be counted (userData.jars; JAR_SLOTS in bar-logic.js), among cups that are not jars.
export function shelves() {
  const g = part(0, 0, 0);
  for (const y of [3.9, 5.0]) g.add(box(.62, .1, 4.2, C.ink, -4.7, y, -2.6, .03));
  g.userData.jars = [[5.1, -4.35, C.lime], [5.1, -3.55, C.white], [5.1, -2.75, C.khaki], [5.1, -1.85, C.lime], [5.1, -.95, C.white],
    [4.0, -4.4, C.khaki], [4.0, -3.75, C.lime], [4.0, -2.05, C.white]]
    .map(([y, z, color]) => part(-4.68, y, z, cyl(.2, .2, .5, color), cyl(.21, .21, .07, C.ink, 0, .5, 0)));
  g.add(...g.userData.jars);
  for (const z of [-3.25, -2.85, -2.5, -1.6]) g.add(cyl(.15, .12, .2, C.white, -4.66, 4.0, z));
  g.add(cyl(.18, .14, .28, C.white, -4.66, 4.0, -.95), part(-4.66, 4.28, -.95,
    new THREE.Mesh(new THREE.IcosahedronGeometry(.28, 0), mat(C.leaf, { flatShading: true }))));
  return pivot(g, 'center');
}
export function menuBoard(tex) {
  return pivot(part(0, 0, 0,
    box(.08, 1.95, 2.25, C.ink, -4.96, 3.3, .75, .03),
    picture(2.05, 1.76, tex, -4.91, 4.27, .75, 'x')), 'center');
}
// Frame and two sashes of faint glass in the wall's window hole; the glass casts no shadow, so the sun comes through.
// The sashes hang on the outer jambs and swing out into the yard (userData.sashes: left +SASH_OPEN, right -SASH_OPEN),
// clear of the BUKA sign hanging just inside. Each carries half the glass, half the cross bar and a stile where they meet.
export const SASH_OPEN = 70 * DEG;
export function windowFrame() {
  const g = part(0, 0, 0);
  const bar = (w, h, x, yc) => box(w, h, .12, C.ink, x, yc - h / 2, -4.93, .02);
  g.add(bar(2.32, .12, -1.6, 5.2), bar(2.32, .12, -1.6, 3.0), bar(.12, 2.3, -2.7, 4.1), bar(.12, 2.3, -.5, 4.1),
    box(2.6, .1, .34, C.white, -1.6, 2.86, -4.85, .03));
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xe9f7bf, transparent: true, opacity: .12, roughness: .05, side: THREE.DoubleSide });
  g.userData.sashes = [[-2.64, 1], [-.56, -1]].map(([hinge, s]) => { // s: which way the sash reaches from its hinge
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 2.2), glassMat);
    glass.position.set(s * .52, 4.1, -.09);
    const sash = part(hinge, 0, -4.93, glass, box(1.04, .08, .12, C.ink, s * .52, 4.06, 0, .02), box(.04, 2.2, .12, C.ink, s * 1.02, 3.0, 0, .01));
    g.add(sash);
    return sash;
  });
  return pivot(g, 'center');
}
export function clock() {
  const face = cyl(.42, .42, .06, C.white, 0, 0, 0, 40);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.42, .04, 8, 40), mat(C.ink));
  rim.rotation.y = Math.PI / 2;
  rim.position.y = .03;
  face.rotation.z = Math.PI / 2;
  face.position.set(0, .03, 0);
  const now = new Date();
  const hand = (len, angle, color) => {
    const h = box(.02, len, .05, color, 0, 0, 0, .01);
    h.geometry.translate(0, len / 2 - .02, 0);
    h.position.set(.05, .03, 0);
    h.rotation.x = -angle;
    return h;
  };
  const angles = [((now.getHours() % 12) + now.getMinutes() / 60) / 12 * Math.PI * 2, now.getMinutes() / 60 * Math.PI * 2];
  const hands = [hand(.24, angles[0], C.ink), hand(.34, angles[1], C.lime)];
  const g = part(-4.94, 4.6, 3.3, face, rim, ...hands);
  Object.assign(g.userData, { hands, angles }); // the opening winds the hands round to the time
  return g;
}
// Two lamps over the bar on long cables. Their bulbs light up at the end of the opening (userData.bulbs).
export function pendantLamps() {
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xfff0c0, emissiveIntensity: 0, roughness: .4 });
  const g = part(0, 0, 0), bulbs = [];
  for (const z of [-2.6, -.6]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), bulbMat);
    bulb.position.set(-3.75, 4.42, z);
    bulbs.push(bulb);
    g.add(cyl(.012, .012, 1.6, C.ink, -3.75, 4.8, z, 6), cyl(.09, .34, .36, C.ink, -3.75, 4.44, z),
      cyl(.345, .345, .03, C.lime, -3.75, 4.43, z), bulb);
  }
  g.userData.bulbs = bulbs;
  return pivot(g, 'center');
}

/* ---------- Sunlight: shafts through the window, dust in them, the sun itself ---------- */
// Two see-through prisms from the window's corners down along the sunlight to the floor; the second is a
// little wider and fainter, for a soft edge. Plus the patch where the light lands, which the dark floor
// barely shows by itself. Additive, so they only brighten. userData.mats fade them in.
export function sunShafts(win, dir) {
  const g = new THREE.Group(), cx = (win.x0 + win.x1) / 2, cy = (win.y0 + win.y1) / 2;
  const add = (pos, opacity) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    m.userData.target = opacity;
    g.add(new THREE.Mesh(geo, m));
  };
  for (const [grow, opacity] of [[1, .14], [1.08, .06]]) {
    const hw = (win.x1 - win.x0) / 2 * grow, hh = (win.y1 - win.y0) / 2 * grow;
    const top = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => new THREE.Vector3(cx + x, cy + y, win.z));
    const floor = top.map(p => p.clone().addScaledVector(dir, p.y / -dir.y));
    const pos = [];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      pos.push(...top[i], ...top[j], ...floor[j], ...top[i], ...floor[j], ...floor[i]);
    }
    add(pos, opacity);
    if (grow === 1) add([floor[0], floor[1], floor[2], floor[0], floor[2], floor[3]].flatMap(p => [p.x, .01, p.z]), .2);
  }
  g.userData.mats = g.children.map(m => m.material);
  return g;
}
// Dust drifting down the light. userData.move(t) slides each speck along the shaft from its own start.
export function dustMotes(win, dir, n = 40) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, color: 0xfff6d8, transparent: true, opacity: .7, depthWrite: false }));
  pts.frustumCulled = false; // the specks move every frame, the bounding sphere would go stale
  const seed = pts.userData.seed = Array.from({ length: n }, () => ({ u0: Math.random(), ox: Math.random(), oy: Math.random() }));
  pts.userData.move = (t) => {
    const p = geo.attributes.position;
    seed.forEach(({ u0, ox, oy }, i) => {
      const x = win.x0 + (win.x1 - win.x0) * ox, y = win.y0 + (win.y1 - win.y0) * oy;
      const along = (u0 + t * .02) % 1 * y / -dir.y; // from the window down to the floor
      p.setXYZ(i, x + dir.x * along + Math.sin(t * .7 + i) * .06, y + dir.y * along + Math.sin(t * .9 + i * 2) * .05, win.z + dir.z * along);
    });
    p.needsUpdate = true;
  };
  return pts;
}
// The sun: a bright disc with a faint halo, unlit. room.js keeps it facing the camera, behind the room.
export function sunDisc() {
  const disc = (r, opacity) => new THREE.Mesh(new THREE.CircleGeometry(r, 48),
    new THREE.MeshBasicMaterial({ color: 0xfff3c2, transparent: opacity < 1, opacity, depthWrite: opacity === 1, toneMapped: false }));
  const halo = disc(2.2, .25);
  halo.position.z = -.01;
  return part(0, 0, 0, halo, disc(1.3, 1));
}

// Pajar's apron on a hook past the end of the counter. Built facing +z, then turned to face the room.
export function apron(tagTex) {
  const s = new THREE.Shape();
  s.moveTo(-.25, 1.6); s.lineTo(.25, 1.6); s.lineTo(.25, 1.1);
  s.quadraticCurveTo(.45, 1.05, .45, .9); s.lineTo(.45, .05); s.lineTo(-.45, .05); s.lineTo(-.45, .9);
  s.quadraticCurveTo(-.45, 1.05, -.25, 1.1); s.closePath();
  const body = shade(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), mat(C.ink)));
  const strap = new THREE.Mesh(new THREE.TorusGeometry(.25, .026, 8, 24, Math.PI), mat(C.lime));
  strap.position.set(0, 1.6, .025);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(.3, .11), new THREE.MeshStandardMaterial({ map: tagTex, roughness: .9 }));
  tag.position.set(0, 1.36, .053);
  const g = part(-4.97, 2.3, 2.6, body, strap, tag,
    box(.44, .3, .02, C.lime, 0, .34, .06, .02),
    box(.09, .09, .14, C.ink, 0, 1.8, -.04, .02));
  for (const x of [-.48, .48]) {
    const tie = box(.045, .5, .02, C.lime, x, .48, .03, .01);
    tie.rotation.z = x * .3;
    g.add(tie);
  }
  // Origin on the hook, so a wiggle swings the apron from it like a pendulum.
  for (const c of g.children) c.position.y -= 1.8;
  g.position.y += 1.8;
  g.rotation.y = Math.PI / 2;
  return g;
}
export function posters(texA, texB) {
  return pivot(part(0, 0, 0,
    box(1.42, 1.82, .06, C.ink, 1.3, 3.3, -4.97, .02), picture(1.3, 1.7, texA, 1.3, 4.21, -4.93, 'z'),
    box(1.6, 1.26, .06, C.ink, 3.35, 3.95, -4.97, .02), picture(1.48, 1.14, texB, 3.35, 4.58, -4.93, 'z')), 'center');
}
// Sign hanging in the window on two strings, BUKA on the front and TUTUP (backTex) on the back; unlit so it reads lit.
export function openSign(tex, backTex) {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.78, .34), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  face.position.set(0, .21, .027);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(.78, .34), new THREE.MeshBasicMaterial({ map: backTex, toneMapped: false }));
  back.position.set(0, .21, -.027);
  back.rotation.y = Math.PI;
  const g = part(-1.6, 3.3, -4.76, box(.86, .42, .05, C.ink, 0, 0, 0, .04), face, back);
  for (const x of [-.3, .3]) g.add(box(.012, 1.42, .012, C.ink2, x, .42, 0, .004));
  return g;
}
export function desk() {
  const g = part(2.4, 0, -4.15, box(4.0, .12, 1.7, C.white, 0, 1.65, 0, .04));
  for (const [x, z] of [[-1.88, -.72], [-1.88, .72], [1.88, -.72], [1.88, .72]]) g.add(box(.1, 1.65, .1, C.ink, x, 0, z, .02));
  g.add(box(1.0, 1.25, 1.5, C.wall, 1.3, .32, 0, .05), box(.42, .06, .05, C.lime, 1.3, 1.25, .77, .02), box(.42, .06, .05, C.lime, 1.3, .7, .77, .02));
  return g;
}
// The lid's angle on its hinge: tilted back, or folded down onto the keyboard.
export const LID = { open: -.26, shut: Math.PI / 2 - .02 };
export function laptop(tex) {
  const g = part(2.0, 1.77, -4.2, box(1.6, .06, 1.1, C.ink2, 0, 0, 0, .03), box(1.4, .01, .7, C.ink, 0, .06, -.08, .005));
  const hinge = part(0, .06, -.53);
  hinge.add(box(1.6, 1.05, .05, C.ink2, 0, 0, -.025, .03));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.48, .925), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.set(0, .525, .002);
  hinge.add(screen);
  hinge.rotation.x = LID.shut;
  g.add(hinge);
  Object.assign(g.userData, { screen, lid: hinge }); // room.js opens the lid and boots the screen
  return g;
}
export function deskThings() {
  const lampShade = cyl(.08, .24, .3, C.lime, .55, 1.0, 0);
  lampShade.rotation.z = -.5;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.08, .025, 8, 16), mat(C.white));
  handle.position.set(3.58, 1.92, -3.9);
  return pivot(part(0, 0, 0,
    part(.8, 1.77, -4.5, cyl(.22, .25, .06, C.ink), cyl(.035, .035, 1.0, C.ink, 0, .06, 0, 10), box(.62, .05, .05, C.ink, .3, 1.04, 0, .02), lampShade),
    cyl(.15, .13, .3, C.white, 3.45, 1.77, -3.9), handle,
    box(.62, .05, .82, C.lime, 3.35, 1.77, -4.55, .02)));
}
export function chair() {
  const g = part(2.0, 0, -2.55,
    cyl(.1, .1, .12, C.ink, 0, .1, 0, 12),
    cyl(.06, .06, .8, C.steel, 0, .2, 0, 12),
    box(1.0, .14, .95, C.ink, 0, 1.0, 0, .05),
    box(.92, .08, .86, C.lime, 0, 1.14, 0, .04),
    box(1.0, .95, .12, C.ink, 0, 1.2, .48, .05));
  for (let i = 0; i < 5; i++) {
    const leg = box(.68, .06, .1, C.ink, 0, .1, 0, .02);
    leg.geometry.translate(.34, 0, 0);
    leg.rotation.y = i * Math.PI * 2 / 5;
    g.add(leg);
  }
  g.rotation.y = .18;
  return g;
}
// A lime ring on the floor where a stool belongs (bar-game.js shows it until one stands there).
export function stoolRing({ x, z }) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(.64, .05, 8, 48), new THREE.MeshBasicMaterial({ color: C.lime, toneMapped: false }));
  m.rotation.x = Math.PI / 2;
  m.position.set(x, .03, z);
  return m;
}
export function stool(z) {
  const g = part(-2.45, 0, z, cyl(.44, .44, .16, C.lime, 0, 1.42, 0), cyl(.4, .4, .06, C.ink, 0, 1.36, 0));
  for (const [x, zz] of [[.24, .24], [-.24, .24], [.24, -.24], [-.24, -.24]]) g.add(cyl(.035, .045, 1.36, C.ink, x, 0, zz, 8));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.32, .03, 8, 28), mat(C.ink));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = .55;
  g.add(ring);
  return g;
}
export function plant() {
  const g = part(4.15, 0, -2.3, cyl(.5, .38, .9, C.white, 0, 0, 0), cyl(.46, .46, .05, C.ink, 0, .86, 0), cyl(.05, .05, 1.0, C.leaf, 0, .9, 0, 8));
  const leaf = new THREE.IcosahedronGeometry(1, 0);
  [[0, 2.0, 0, .55, C.leaf], [.38, 1.55, .2, .42, C.limeDeep], [-.35, 1.65, -.15, .45, C.leaf], [.1, 2.45, -.25, .36, C.limeDeep], [-.2, 1.3, .32, .34, C.leaf]]
    .forEach(([x, y, z, s, color]) => {
      const m = shade(new THREE.Mesh(leaf, mat(color, { flatShading: true })));
      m.position.set(x, y, z);
      m.scale.set(s, s * 1.25, s);
      m.rotation.set(x, z, y);
      g.add(m);
    });
  return g;
}
export function rugAndTable() {
  const rug = cyl(2.3, 2.3, .03, C.lime, 0, 0, 0, 56);
  rug.castShadow = false;
  return part(.9, 0, 1.0, rug,
    cyl(.38, .42, .05, C.ink, .2, .03, .2), cyl(.07, .07, .78, C.ink, .2, .05, .2, 12),
    cyl(.78, .78, .1, C.white, .2, .8, .2, 40), cyl(.15, .12, .22, C.white, .6, .9, -.12), cyl(.24, .24, .02, C.ink, .6, .9, -.12, 24));
}
// Open notebook on the coffee table (stock and HPP notes) with a lime pencil beside it. One page can turn over
// (userData.page, a hinge on the spine: rotation.z 0 → π): its top shows the HPP half, its back is blank.
export function notebook(tex) {
  const pages = new THREE.Mesh(new THREE.PlaneGeometry(.74, .5), new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }));
  pages.rotation.x = -Math.PI / 2;
  pages.position.y = .042;
  pages.receiveShadow = true;
  const half = tex.clone();
  half.repeat.set(.5, 1);
  half.offset.set(.5, 0);
  half.needsUpdate = true;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(.37, .5), new THREE.MeshStandardMaterial({ map: half, roughness: .95 }));
  front.rotation.x = -Math.PI / 2;
  front.position.set(.185, .001, 0);
  const blank = new THREE.Mesh(new THREE.PlaneGeometry(.37, .5), mat(C.white, { roughness: .95 }));
  blank.rotation.x = Math.PI / 2;
  blank.position.set(.185, -.001, 0);
  const page = part(0, .045, 0, front, blank);
  const pencil = cyl(.022, .022, .46, C.lime, 0, 0, 0, 8); // on the table, out of the turning page's way
  pencil.rotation.set(Math.PI / 2, 0, .4);
  pencil.position.set(.5, .022, .02);
  const g = part(.9, .9, 1.32, box(.8, .04, .56, C.ink, 0, 0, 0, .015), pages, page, pencil);
  g.rotation.y = .3;
  g.userData.page = page;
  return g;
}

/* ---------- The yard: a grass island around the room (positions come from room-logic.js) ---------- */
// Black soil with a grass top at GRASS_Y; centered on the origin so it can grow out from under the cube.
export function island() {
  return part(0, 0, 0, box(16.6, 1.2, 16.6, C.ink, 0, -1.7, 0, .08), box(16.7, .14, 16.7, C.grass, 0, GRASS_Y - .14, 0, .05));
}
// Seeded random numbers (an LCG), so the grass and stones come out the same on every visit.
const seeded = s => () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
const dummy = new THREE.Object3D();
const placeAt = (mesh, i, x, y, z, rx = 0, ry = 0, rz = 0) => {
  dummy.position.set(x, y, z);
  dummy.rotation.set(rx, ry, rz);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
};
// Stepping stones along the path to the door; y is up from the grass (the parent sits at GRASS_Y).
export function stonePath(path) {
  const rand = seeded(3);
  const stones = new THREE.InstancedMesh(new THREE.CylinderGeometry(.32, .34, .06, 7), mat(C.khaki), path.length);
  path.forEach(([x, z], i) => placeAt(stones, i, x, .01, z, 0, rand() * Math.PI));
  stones.receiveShadow = true;
  return stones;
}
// Grass tufts and little flowers scattered on the free grass: off the floor, the path and anything standing there.
export function grassTufts() {
  const rand = seeded(7), keep = { x: 0, z: 0, r: .1 };
  const free = (x, z) => !(x > SLAB.x0 - .3 && x < SLAB.x1 + .3 && z > SLAB.z0 - .3 && z < SLAB.z1 + .3)
    && PATH.every(([px, pz]) => Math.hypot(x - px, z - pz) > .5)
    && OBSTACLES.every(o => overlap(Object.assign(keep, { x, z }), o) <= 0)
    && Object.values(MOVABLES).every(m => Math.hypot(x - m.x, z - m.z) > m.r + .2);
  const spot = () => {
    for (let i = 0; i < 200; i++) {
      const x = lerp(ISLAND.x0 + .3, ISLAND.x1 - .3, rand()), z = lerp(ISLAND.z0 + .3, ISLAND.z1 - .3, rand());
      if (free(x, z)) return [x, z];
    }
    return [ISLAND.x1 - .3, ISLAND.z1 - .3]; // unreachable with this layout; keeps the loop finite
  };
  const blades = new THREE.InstancedMesh(new THREE.ConeGeometry(.08, .35, 4), mat(0xffffff, { flatShading: true }), 40);
  const leaf = new THREE.Color(C.leaf), deep = new THREE.Color(C.limeDeep);
  for (let i = 0; i < 40; i += 3) { // tufts of three blades
    const [x, z] = spot();
    for (let k = i; k < Math.min(i + 3, 40); k++) {
      placeAt(blades, k, x + (rand() - .5) * .2, .17, z + (rand() - .5) * .2, (rand() - .5) * .5, rand() * 3, (rand() - .5) * .5);
      blades.setColorAt(k, k % 2 ? leaf : deep);
    }
  }
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(.07, 6, 4), mat(0xffffff), 16);
  const lime = new THREE.Color(C.lime), white = new THREE.Color(C.white);
  for (let i = 0; i < 16; i++) {
    const [x, z] = spot();
    placeAt(flowers, i, x, .12, z);
    flowers.setColorAt(i, i % 2 ? lime : white);
  }
  return [blades, flowers];
}
// Bits of paper that fall into the room when the bar opens (bar-game.js). userData.fall(s) puts them where they are
// s seconds after they were let go; they land, lie there for a moment and are gone by PAPER_END.
export const PAPER_END = 7;
export function paperBits(n = 90) {
  const rand = seeded(11), colors = [C.lime, C.white, C.ink, C.lime, C.khaki].map(c => new THREE.Color(c));
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .12), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), n);
  const bits = Array.from({ length: n }, (_, i) => {
    m.setColorAt(i, colors[i % colors.length]);
    return { x: lerp(SLAB.x0 + .6, SLAB.x1 - .4, rand()), y: 6.8 + rand() * 4, z: lerp(SLAB.z0 + .6, SLAB.z1 - .4, rand()), v: 1.9 + rand() * 1.3, spin: 2 + rand() * 4, turn: rand() * 6 };
  });
  m.frustumCulled = false; // the bits move, the bounding sphere would go stale
  m.visible = false;
  m.userData.fall = (s) => {
    m.visible = s >= 0 && s < PAPER_END;
    if (!m.visible) return;
    dummy.scale.setScalar(Math.min(1, PAPER_END - s));
    bits.forEach(({ x, y, z, v, spin, turn }, i) => {
      const down = Math.min(s, (y - .04) / v), landed = down < s;
      placeAt(m, i, x + Math.sin(down * 2 + turn) * .35, y - v * down, z + Math.cos(down * 1.7 + turn) * .35,
        landed ? Math.PI / 2 : down * spin + turn, 0, turn);
    });
    dummy.scale.setScalar(1);
    m.instanceMatrix.needsUpdate = true;
  };
  return m;
}
// Behind the back wall: the leaves show through the window and over the wall, but stay out of the sunlight's
// way to the window (it comes from the back, slightly from the right).
export function tree() {
  const branch = cyl(.12, .16, 1.6, C.ink2);
  branch.geometry.translate(0, .8, 0); // base at its origin, so it leans from the trunk
  branch.position.set(0, 2.2, 0);
  branch.rotation.z = .6;
  const g = part(-2.2, GRASS_Y, -7.0, cyl(.18, .26, 2.8, C.ink2), branch);
  for (const [x, y, z, r, color] of [[-1.1, 3.2 - GRASS_Y, .1, 1.1, C.leaf], [-2.0, 5.0 - GRASS_Y, -.4, 1.3, C.limeDeep], [-.4, 3.9 - GRASS_Y, -.8, 1.0, C.leaf]]) {
    const m = shade(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(color, { flatShading: true })));
    m.position.set(x, y, z);
    m.rotation.set(x, z, y);
    g.add(m);
  }
  return g;
}
// The movable yard things are built around their own feet; room.js puts them where MOVABLES says.
export function bench() {
  const g = part(0, GRASS_Y, 0);
  for (const [x, z] of [[.22, -.75], [.22, .75], [-.22, -.75], [-.22, .75]]) g.add(box(.08, .45, .08, C.ink, x, 0, z, .02));
  for (const x of [-.2, 0, .2]) g.add(box(.17, .05, 1.8, C.white, x, .45, 0, .02));
  for (const z of [-.75, .75]) g.add(box(.06, .55, .06, C.ink, -.3, .45, z, .02));
  for (const y of [.62, .82]) g.add(box(.05, .14, 1.8, C.white, -.3, y, 0, .02));
  return g;
}
export function bike() {
  const rod = (x1, y1, x2, y2, color = C.lime) => {
    const r = box(Math.hypot(x2 - x1, y2 - y1), .06, .06, color, (x1 + x2) / 2, (y1 + y2) / 2 - .03, 0, .02);
    r.rotation.z = Math.atan2(y2 - y1, x2 - x1);
    return r;
  };
  const wheel = x => {
    const w = shade(new THREE.Mesh(new THREE.TorusGeometry(.42, .045, 8, 28), mat(C.ink)));
    w.position.set(x, .45, 0);
    return w;
  };
  const frame = part(0, 0, 0, wheel(-.62), wheel(.62),
    rod(0, .45, -.22, .95), rod(-.22, .95, .48, .98), rod(0, .45, .48, .98), rod(0, .45, -.62, .45), rod(-.22, .95, -.62, .45),
    rod(.48, .98, .62, .45, C.ink), rod(.48, .98, .5, 1.12, C.ink),
    box(.26, .06, .14, C.ink, -.25, .98, 0, .02), box(.06, .06, .5, C.ink, .5, 1.1, 0, .02), box(.3, .22, .38, C.white, .78, .9, 0, .03));
  frame.rotation.x = 6 * DEG; // leaning on its stand
  const g = part(0, GRASS_Y, 0, frame);
  g.rotation.y = -.5;
  return g;
}
export function gardenLamp() { // at the garden-lamp spot in OBSTACLES
  return part(6.9, GRASS_Y, 6.9, cyl(.05, .06, 2.4, C.ink, 0, 0, 0, 10), box(.28, .36, .28, C.white, 0, 2.4, 0, .04), cyl(.04, .24, .16, C.lime, 0, 2.76, 0, 4));
}
export function flowerPot() {
  const bush = shade(new THREE.Mesh(new THREE.IcosahedronGeometry(.38, 0), mat(C.leaf, { flatShading: true })));
  bush.position.y = .7;
  return part(0, GRASS_Y, 0, cyl(.3, .22, .45, C.white), cyl(.28, .28, .04, C.ink, 0, .43, 0), bush,
    ball(.07, C.lime, .2, .88, .18), ball(.07, C.white, -.22, .8, .1), ball(.07, C.lime, .05, 1.02, -.2));
}
// A standing menu board: two panels leaning together like an A, the menu on both sides.
export function aBoard(tex) {
  const g = part(0, GRASS_Y, 0);
  for (const s of [1, -1]) {
    const face = picture(.74, .64, tex, 0, .82, .035 * s, 'z');
    if (s < 0) face.rotation.y = Math.PI;
    const panel = part(0, 0, .3 * s, box(.84, 1.2, .05, C.ink, 0, 0, 0, .02), face);
    panel.rotation.x = -.25 * s;
    g.add(panel);
  }
  g.rotation.y = .5;
  return g;
}
// Lime frame in the left wall's door hole, and the door, hinged at z 3.3 on the outside (userData.leaf). It starts
// shut in the hole and opens straight out into the yard (DOOR_ANGLE; DOOR_SHUT and DOOR_OPEN in room-logic.js).
export const DOOR_ANGLE = { open: -Math.PI / 2, shut: 0 };
export function door() {
  const hinge = part(-5.3, 0, 3.3, box(.08, 2.8, 1.25, C.ink, -.04, 0, .625, .03), ball(.06, C.lime, .04, 1.3, 1.08));
  hinge.rotation.y = DOOR_ANGLE.shut;
  const g = part(0, 0, 0, hinge, box(.36, 2.9, .08, C.lime, -5.15, 0, 3.34, .02), box(.36, 2.9, .08, C.lime, -5.15, 0, 4.56, .02),
    box(.36, .08, 1.3, C.lime, -5.15, 2.86, 3.95, .02));
  g.userData.leaf = hinge;
  return g;
}
// Outside the back wall: a lime canopy over the window, sloping away from the wall, and a lamp.
export function canopy() {
  const g = part(-1.6, 5.35, -5.75, box(2.8, .08, .9, C.lime, 0, -.04, 0, .02), box(2.84, .14, .06, C.ink, 0, -.1, -.45, .02));
  g.rotation.x = -14 * DEG;
  return g;
}
export function wallLamp() {
  return part(.6, 4.4, -5.4, box(.12, .2, .06, C.ink, 0, -.1, .07, .02), box(.05, .05, .32, C.ink, 0, .05, -.1, .01), ball(.17, C.white, 0, -.05, -.3));
}