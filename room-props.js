// Everything in the 3D room (room.js), built in room coordinates: the floor is 10.3 x 10.3 with its top at y 0,
// the left wall stands at x -5.15 and the back wall at z -5.15.
import * as THREE from 'three';
import { C, mat, shade, box, cyl, part, pivot, picture } from './room-kit.js?v=1';

export const H = 6.4; // wall height
// The hole in the back wall (room coordinates); z is the wall's inside face.
export const WINDOW = { x0: -2.7, x1: -.5, y0: 3.0, y1: 5.2, z: -5.0 };
// A plain block of wall standing on y0.
const wallPiece = (w, h, d, x, y0, z) => {
  const m = shade(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(C.wall)));
  m.position.set(x, y0 + h / 2, z);
  return m;
};
// Left and back walls with lime edges, and the lime trims around the floor that show once it has flattened.
// The back wall is four blocks around the window hole.
export function walls() {
  const { x0, x1, y0, y1 } = WINDOW, xc = (x0 + x1) / 2;
  const leftWall = part(-5.15, 0, -.15, wallPiece(.3, H, 10.3, 0, 0, 0),
    box(.36, .12, 10.36, C.lime, 0, H, 0, .02), box(.36, H + .12, .1, C.lime, 0, 0, 5.18, .02));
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
  g.add(cyl(.15, .19, .42, C.steel, .45, 0, .25));
  const bagB = box(.5, .62, .36, C.ink, .05, 0, 1.18, .06);
  bagB.rotation.y = .25;
  g.add(box(.55, .75, .38, C.khaki, 0, 0, .78, .06), bagB, box(.02, .26, .26, C.lime, .28, .3, .78, .01));
  return g;
}
export function shelves() {
  const g = part(0, 0, 0);
  for (const y of [3.9, 5.0]) g.add(box(.62, .1, 4.2, C.ink, -4.7, y, -2.6, .03));
  const jars = [[C.lime, -4.2], [C.white, -3.5], [C.khaki, -2.8], [C.lime, -1.6]];
  jars.forEach(([color, z]) => g.add(cyl(.2, .2, .5, color, -4.68, 5.1, z), cyl(.21, .21, .07, C.ink, -4.68, 5.6, z)));
  for (let i = 0; i < 5; i++) g.add(cyl(.15, .12, .2, C.white, -4.66, 4.0, -4.2 + i * .45));
  g.add(cyl(.18, .14, .28, C.white, -4.66, 4.0, -1.4), part(-4.66, 4.28, -1.4,
    new THREE.Mesh(new THREE.IcosahedronGeometry(.28, 0), mat(C.leaf, { flatShading: true }))));
  return pivot(g, 'center');
}
export function menuBoard(tex) {
  return pivot(part(0, 0, 0,
    box(.08, 1.95, 2.25, C.ink, -4.96, 3.3, .75, .03),
    picture(2.05, 1.76, tex, -4.91, 4.27, .75, 'x')), 'center');
}
// Frame and a faint glass pane in the wall's window hole; the glass casts no shadow, so the sun comes through.
export function windowFrame() {
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xe9f7bf, transparent: true, opacity: .12, roughness: .05 }));
  glass.position.set(-1.6, 4.1, -5.02);
  const g = part(0, 0, 0, glass);
  const bar = (w, h, x, yc) => box(w, h, .12, C.ink, x, yc - h / 2, -4.93, .02);
  g.add(bar(2.32, .12, -1.6, 5.2), bar(2.32, .12, -1.6, 3.0), bar(.12, 2.3, -2.7, 4.1), bar(.12, 2.3, -.5, 4.1),
    bar(.08, 2.2, -1.6, 4.1), bar(2.2, .08, -1.6, 4.1), box(2.6, .1, .34, C.white, -1.6, 2.86, -4.85, .03));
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
  g.rotation.y = Math.PI / 2;
  return g;
}
export function posters(texA, texB) {
  return pivot(part(0, 0, 0,
    box(1.42, 1.82, .06, C.ink, 1.3, 3.3, -4.97, .02), picture(1.3, 1.7, texA, 1.3, 4.21, -4.93, 'z'),
    box(1.6, 1.26, .06, C.ink, 3.35, 3.95, -4.97, .02), picture(1.48, 1.14, texB, 3.35, 4.58, -4.93, 'z')), 'center');
}
// "BUKA" sign hanging in the window on two strings; unlit so it reads like a lit sign.
export function openSign(tex) {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.78, .34), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  face.position.set(0, .21, .027);
  const g = part(-1.6, 3.3, -4.76, box(.86, .42, .05, C.ink, 0, 0, 0, .04), face);
  for (const x of [-.3, .3]) g.add(box(.012, 1.42, .012, C.ink2, x, .42, 0, .004));
  return g;
}
export function desk() {
  const g = part(2.4, 0, -4.15, box(4.0, .12, 1.7, C.white, 0, 1.65, 0, .04));
  for (const [x, z] of [[-1.88, -.72], [-1.88, .72], [1.88, -.72], [1.88, .72]]) g.add(box(.1, 1.65, .1, C.ink, x, 0, z, .02));
  g.add(box(1.0, 1.25, 1.5, C.wall, 1.3, .32, 0, .05), box(.42, .06, .05, C.lime, 1.3, 1.25, .77, .02), box(.42, .06, .05, C.lime, 1.3, .7, .77, .02));
  return g;
}
export function laptop(tex) {
  const g = part(2.0, 1.77, -4.2, box(1.6, .06, 1.1, C.ink2, 0, 0, 0, .03), box(1.4, .01, .7, C.ink, 0, .06, -.08, .005));
  const hinge = part(0, .06, -.53);
  hinge.add(box(1.6, 1.05, .05, C.ink2, 0, 0, -.025, .03));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.48, .925), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.set(0, .525, .002);
  hinge.add(screen);
  hinge.rotation.x = -.26;
  g.add(hinge);
  g.userData.screen = screen; // the opening boots it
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
// Open notebook on the coffee table (stock and HPP notes) with a lime pencil.
export function notebook(tex) {
  const pages = new THREE.Mesh(new THREE.PlaneGeometry(.74, .5), new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }));
  pages.rotation.x = -Math.PI / 2;
  pages.position.y = .042;
  pages.receiveShadow = true;
  const pencil = cyl(.022, .022, .46, C.lime, 0, 0, 0, 8);
  pencil.rotation.set(Math.PI / 2, 0, .4);
  pencil.position.set(.12, .07, .02);
  const g = part(.9, .9, 1.32, box(.8, .04, .56, C.ink, 0, 0, 0, .015), pages, pencil);
  g.rotation.y = .3;
  return g;
}
