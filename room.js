// Pajar's room in 3D. While the intro scrolls, a cube unfolds into the room (coffee bar on the
// left wall, Barapp desk on the back wall); script.js writes that progress to --p on the intro.
// After the intro the room stays fixed behind the page and the camera moves to the object of the
// section on screen (SHOTS). Five objects link to their sections (canvas click or the HTML
// hotspots), a few others react when clicked, and the room can be dragged to turn it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const C = {
  wall: 0xf4f4ee, floor: 0x2b3024, ink: 0x22261b, ink2: 0x3a3f31, lime: 0xd2ff3a, limeDeep: 0x9cbf1e,
  white: 0xfbfbf7, khaki: 0xb5b69c, steel: 0xc7cac0, leaf: 0x7f9f2b,
};
const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clamp01 = v => clamp(v, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeBack = t => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2));
const span = (p, a, b) => clamp01((p - a) / (b - a)); // 0 before a, 1 after b

/* ---------- Small modeling kit: everything is boxes, cylinders and canvas textures ---------- */
const mats = new Map();
const mat = (color, opts = {}) => {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: .82, ...opts }));
  return mats.get(key);
};
const asMat = c => (typeof c === 'number' ? mat(c) : c);
const shade = m => { m.castShadow = m.receiveShadow = true; return m; };
// Rounded box standing on y0 (its bottom), centered on x and z.
function box(w, h, d, color, x = 0, y0 = 0, z = 0, r = .05) {
  const radius = Math.min(r, Math.min(w, h, d) * .45);
  const m = shade(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, radius), asMat(color)));
  m.position.set(x, y0 + h / 2, z);
  return m;
}
function cyl(rTop, rBottom, h, color, x = 0, y0 = 0, z = 0, seg = 28) {
  const m = shade(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), asMat(color)));
  m.position.set(x, y0 + h / 2, z);
  return m;
}
function part(x, y, z, ...children) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (children.length) g.add(...children);
  return g;
}
// Groups built in room coordinates get their pivot moved to their own bottom-center (or center),
// so popping in scales them in place instead of flying out of the room's origin.
function pivot(g, at = 'bottom') {
  const b = new THREE.Box3().setFromObject(g);
  const c = b.getCenter(new THREE.Vector3());
  if (at === 'bottom') c.y = b.min.y;
  g.children.forEach(ch => ch.position.sub(c));
  g.position.add(c);
  return g;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// A flat picture on a wall. facing 'x' = on the left wall (looks toward +x), 'z' = on the back wall.
function picture(w, h, tex, x, yc, z, facing) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .9 }));
  m.receiveShadow = true;
  if (facing === 'x') m.rotation.y = Math.PI / 2;
  m.position.set(x, yc, z);
  return m;
}
const css = getComputedStyle(document.documentElement);
const font = (weight, size, family) => `${weight} ${size}px ${css.getPropertyValue(family).trim() || 'sans-serif'}`;

/* ---------- Textures ---------- */
function menuTexture() {
  return canvasTex(512, 440, (g, w, h) => {
    g.fillStyle = '#22261b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d2ff3a'; g.font = font(700, 64, '--display'); g.fillText('MENU', 40, 92);
    g.font = font(600, 34, '--body');
    ['Espresso', 'Latte', 'Kopitiam', 'Soda'].forEach((item, i) => {
      const y = 170 + i * 68;
      g.fillStyle = '#f2f2ea'; g.fillText(item, 40, y);
      g.fillStyle = '#d2ff3a'; g.beginPath(); g.arc(452, y - 11, 9, 0, Math.PI * 2); g.fill();
    });
  });
}
function screenTexture() {
  return canvasTex(640, 400, (g, w, h) => {
    g.fillStyle = '#f6f7f1'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#22261b'; g.fillRect(0, 0, 70, h);
    g.fillStyle = '#d2ff3a'; g.fillRect(0, 0, w, 56);
    g.fillStyle = '#22261b'; g.font = font(700, 30, '--display'); g.fillText('Barapp', 92, 38);
    const rows = [['Waiting list', 4], ['Reservasi', 2], ['Stok bahan', 6]];
    rows.forEach(([label, n], i) => {
      const y = 82 + i * 70;
      g.fillStyle = '#ffffff'; g.fillRect(92, y, 330, 54);
      g.fillStyle = '#22261b'; g.font = font(600, 22, '--body'); g.fillText(label, 108, y + 34);
      g.fillStyle = '#d2ff3a'; g.fillRect(360, y + 14, 46, 26);
      g.fillStyle = '#22261b'; g.font = font(700, 18, '--body'); g.fillText(String(n), 377, y + 33);
    });
    [62, 110, 84, 150, 128, 176].forEach((bh, i) => {
      g.fillStyle = i === 5 ? '#d2ff3a' : '#c9cdbd';
      g.fillRect(452 + i * 28, 300 - bh, 18, bh);
    });
  });
}
function posterLime() {
  return canvasTex(320, 420, (g, w, h) => {
    g.fillStyle = '#d2ff3a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#22261b'; g.font = font(700, 230, '--display'); g.fillText('B.', 34, 250);
    g.font = font(700, 30, '--display'); g.fillText('BARAPP', 38, 372);
  });
}
function posterInk() {
  return canvasTex(360, 280, (g, w, h) => {
    g.fillStyle = '#22261b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f2ea'; g.font = font('italic 400', 96, '--serif'); g.fillText('tetes', 40, 120);
    g.fillStyle = '#d2ff3a'; g.fillText('kopi', 110, 220);
  });
}
function skyTexture() {
  return canvasTex(64, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#e9f7bf'); grad.addColorStop(1, '#fbfdf2');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
}
function tagTexture() {
  return canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#22261b'; g.font = font(700, 54, '--display'); g.textAlign = 'center'; g.fillText('PAJAR', w / 2, 68);
  });
}
function signTexture() {
  return canvasTex(256, 112, (g, w, h) => {
    g.fillStyle = '#22261b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d2ff3a'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#d2ff3a'; g.font = font(700, 62, '--display'); g.textAlign = 'center'; g.fillText('BUKA', w / 2, 78);
  });
}
function notesTexture() {
  return canvasTex(320, 220, (g, w, h) => {
    g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d6d8cc'; g.fillRect(w / 2 - 2, 0, 4, h);
    g.fillStyle = '#22261b'; g.font = font(600, 24, '--body');
    g.fillText('STOK', 20, 38); g.fillText('HPP', w / 2 + 18, 38);
    g.fillStyle = '#9ea290';
    for (let i = 0; i < 5; i++) {
      g.fillRect(20, 62 + i * 30, 96 + (i * 37) % 34, 4);
      g.fillRect(w / 2 + 18, 62 + i * 30, 84 + (i * 23) % 44, 4);
    }
    g.fillStyle = 'rgba(210, 255, 58, .85)'; g.fillRect(w / 2 + 14, 114, 112, 18);
  });
}

/* ---------- Furniture (each built around its own base, so it can pop in from the floor) ---------- */
function barCounter() {
  const g = part(-4.15, 0, -1.6,
    box(1.7, 2.0, 6.6, C.ink, 0, 0, 0, .06),
    box(1.9, .14, 6.8, C.white, .06, 2.0, 0, .05),
    box(.04, .08, 6.6, C.lime, .86, 1.78, 0, .02));
  for (const z of [-2.2, 0, 2.2]) g.add(box(.03, 1.45, .05, C.ink2, .86, .2, z, .01));
  return g;
}
function espressoMachine() {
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
function grinder() {
  const hopper = cyl(.3, .16, .55, mat(C.white, { transparent: true, opacity: .5, roughness: .2 }), 0, .88, 0);
  hopper.castShadow = false;
  return part(-4.35, 2.14, -1.35,
    box(.62, .9, .62, C.ink, 0, 0, 0, .08),
    box(.3, .06, .32, C.steel, .38, .22, 0, .02),
    cyl(.2, .12, .32, C.ink2, 0, .9, 0),
    hopper,
    cyl(.32, .32, .07, C.ink, 0, 1.43, 0));
}
function cupsAndBags() {
  const g = part(-4.35, 2.14, .35);
  for (let s = 0; s < 2; s++) for (let i = 0; i < 3; i++) g.add(cyl(.19, .15, .2, C.white, -.1 + s * .2, i * .19, -.6 + s * .42));
  g.add(cyl(.15, .19, .42, C.steel, .45, 0, .25));
  const bagB = box(.5, .62, .36, C.ink, .05, 0, 1.18, .06);
  bagB.rotation.y = .25;
  g.add(box(.55, .75, .38, C.khaki, 0, 0, .78, .06), bagB, box(.02, .26, .26, C.lime, .28, .3, .78, .01));
  return g;
}
function shelves() {
  const g = part(0, 0, 0);
  for (const y of [3.9, 5.0]) g.add(box(.62, .1, 4.2, C.ink, -4.7, y, -2.6, .03));
  const jars = [[C.lime, -4.2], [C.white, -3.5], [C.khaki, -2.8], [C.lime, -1.6]];
  jars.forEach(([color, z]) => g.add(cyl(.2, .2, .5, color, -4.68, 5.1, z), cyl(.21, .21, .07, C.ink, -4.68, 5.6, z)));
  for (let i = 0; i < 5; i++) g.add(cyl(.15, .12, .2, C.white, -4.66, 4.0, -4.2 + i * .45));
  g.add(cyl(.18, .14, .28, C.white, -4.66, 4.0, -1.4), part(-4.66, 4.28, -1.4,
    new THREE.Mesh(new THREE.IcosahedronGeometry(.28, 0), mat(C.leaf, { flatShading: true }))));
  return pivot(g, 'center');
}
function menuBoard(tex) {
  return pivot(part(0, 0, 0,
    box(.08, 1.95, 2.25, C.ink, -4.96, 3.3, .75, .03),
    picture(2.05, 1.76, tex, -4.91, 4.27, .75, 'x')), 'center');
}
function windowFrame(tex) {
  const g = part(0, 0, 0, picture(2.2, 2.2, tex, -1.6, 4.1, -4.97, 'z'));
  const bar = (w, h, x, yc) => box(w, h, .12, C.ink, x, yc - h / 2, -4.93, .02);
  g.add(bar(2.32, .12, -1.6, 5.2), bar(2.32, .12, -1.6, 3.0), bar(.12, 2.3, -2.7, 4.1), bar(.12, 2.3, -.5, 4.1),
    bar(.08, 2.2, -1.6, 4.1), bar(2.2, .08, -1.6, 4.1), box(2.6, .1, .34, C.white, -1.6, 2.86, -4.85, .03));
  return pivot(g, 'center');
}
function clock() {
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
  return part(-4.94, 4.6, 3.3, face, rim,
    hand(.24, ((now.getHours() % 12) + now.getMinutes() / 60) / 12 * Math.PI * 2, C.ink),
    hand(.34, now.getMinutes() / 60 * Math.PI * 2, C.lime));
}
// Pajar's apron on a hook past the end of the counter. Built facing +z, then turned to face the room.
function apron(tagTex) {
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
function posters(texA, texB) {
  return pivot(part(0, 0, 0,
    box(1.42, 1.82, .06, C.ink, 1.3, 3.3, -4.97, .02), picture(1.3, 1.7, texA, 1.3, 4.21, -4.93, 'z'),
    box(1.6, 1.26, .06, C.ink, 3.35, 3.95, -4.97, .02), picture(1.48, 1.14, texB, 3.35, 4.58, -4.93, 'z')), 'center');
}
// "BUKA" sign hanging in the window on two strings; unlit so it reads like a lit sign.
function openSign(tex) {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.78, .34), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  face.position.set(0, .21, .027);
  const g = part(-1.6, 3.3, -4.76, box(.86, .42, .05, C.ink, 0, 0, 0, .04), face);
  for (const x of [-.3, .3]) g.add(box(.012, 1.42, .012, C.ink2, x, .42, 0, .004));
  return g;
}
function desk() {
  const g = part(2.4, 0, -4.15, box(4.0, .12, 1.7, C.white, 0, 1.65, 0, .04));
  for (const [x, z] of [[-1.88, -.72], [-1.88, .72], [1.88, -.72], [1.88, .72]]) g.add(box(.1, 1.65, .1, C.ink, x, 0, z, .02));
  g.add(box(1.0, 1.25, 1.5, C.wall, 1.3, .32, 0, .05), box(.42, .06, .05, C.lime, 1.3, 1.25, .77, .02), box(.42, .06, .05, C.lime, 1.3, .7, .77, .02));
  return g;
}
function laptop(tex) {
  const g = part(2.0, 1.77, -4.2, box(1.6, .06, 1.1, C.ink2, 0, 0, 0, .03), box(1.4, .01, .7, C.ink, 0, .06, -.08, .005));
  const hinge = part(0, .06, -.53);
  hinge.add(box(1.6, 1.05, .05, C.ink2, 0, 0, -.025, .03));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.48, .925), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.set(0, .525, .002);
  hinge.add(screen);
  hinge.rotation.x = -.26;
  g.add(hinge);
  return g;
}
function deskThings() {
  const lampShade = cyl(.08, .24, .3, C.lime, .55, 1.0, 0);
  lampShade.rotation.z = -.5;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.08, .025, 8, 16), mat(C.white));
  handle.position.set(3.58, 1.92, -3.9);
  return pivot(part(0, 0, 0,
    part(.8, 1.77, -4.5, cyl(.22, .25, .06, C.ink), cyl(.035, .035, 1.0, C.ink, 0, .06, 0, 10), box(.62, .05, .05, C.ink, .3, 1.04, 0, .02), lampShade),
    cyl(.15, .13, .3, C.white, 3.45, 1.77, -3.9), handle,
    box(.62, .05, .82, C.lime, 3.35, 1.77, -4.55, .02)));
}
function chair() {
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
function stool(z) {
  const g = part(-2.45, 0, z, cyl(.44, .44, .16, C.lime, 0, 1.42, 0), cyl(.4, .4, .06, C.ink, 0, 1.36, 0));
  for (const [x, zz] of [[.24, .24], [-.24, .24], [.24, -.24], [-.24, -.24]]) g.add(cyl(.035, .045, 1.36, C.ink, x, 0, zz, 8));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.32, .03, 8, 28), mat(C.ink));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = .55;
  g.add(ring);
  return g;
}
function plant() {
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
function rugAndTable() {
  const rug = cyl(2.3, 2.3, .03, C.lime, 0, 0, 0, 56);
  rug.castShadow = false;
  return part(.9, 0, 1.0, rug,
    cyl(.38, .42, .05, C.ink, .2, .03, .2), cyl(.07, .07, .78, C.ink, .2, .05, .2, 12),
    cyl(.78, .78, .1, C.white, .2, .8, .2, 40), cyl(.15, .12, .22, C.white, .6, .9, -.12), cyl(.24, .24, .02, C.ink, .6, .9, -.12, 24));
}
// Open notebook on the coffee table (stock and HPP notes) with a lime pencil.
function notebook(tex) {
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

  const H = 6.4;
  const wallGeo = (w, d) => { const geo = new THREE.BoxGeometry(w, H, d); geo.translate(0, H / 2, 0); return geo; };
  const leftWall = part(-5.15, 0, -.15, shade(new THREE.Mesh(wallGeo(.3, 10.3), mat(C.wall))),
    box(.36, .12, 10.36, C.lime, 0, H, 0, .02), box(.36, H + .12, .1, C.lime, 0, 0, 5.18, .02));
  const backWall = part(0, 0, -5.15, shade(new THREE.Mesh(wallGeo(10, .3), mat(C.wall))),
    box(10.06, .12, .36, C.lime, -.03, H, 0, .02), box(.1, H + .12, .36, C.lime, 5.03, 0, 0, .02));
  const trims = part(0, 0, 0, box(10.3, .07, .04, C.lime, -.15, -.07, 5.02, .01), box(.04, .07, 10.3, C.lime, 5.02, -.07, -.15, .01));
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
