// Modeling kit and canvas textures for the 3D room (room.js): everything is rounded boxes, cylinders
// and pictures drawn on canvases with the page fonts.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const C = {
  wall: 0xf4f4ee, floor: 0x2b3024, ink: 0x22261b, ink2: 0x3a3f31, lime: 0xd2ff3a, limeDeep: 0x9cbf1e,
  white: 0xfbfbf7, khaki: 0xb5b69c, steel: 0xc7cac0, leaf: 0x7f9f2b,
};
export const DEG = Math.PI / 180;

/* ---------- Small modeling kit: everything is boxes, cylinders and canvas textures ---------- */
const mats = new Map();
export const mat = (color, opts = {}) => {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: .82, ...opts }));
  return mats.get(key);
};
const asMat = c => (typeof c === 'number' ? mat(c) : c);
export const shade = m => { m.castShadow = m.receiveShadow = true; return m; };
// Rounded box standing on y0 (its bottom), centered on x and z.
export function box(w, h, d, color, x = 0, y0 = 0, z = 0, r = .05) {
  const radius = Math.min(r, Math.min(w, h, d) * .45);
  const m = shade(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, radius), asMat(color)));
  m.position.set(x, y0 + h / 2, z);
  return m;
}
export function cyl(rTop, rBottom, h, color, x = 0, y0 = 0, z = 0, seg = 28) {
  const m = shade(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), asMat(color)));
  m.position.set(x, y0 + h / 2, z);
  return m;
}
export function part(x, y, z, ...children) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (children.length) g.add(...children);
  return g;
}
// Groups built in room coordinates get their pivot moved to their own bottom-center (or center),
// so popping in scales them in place instead of flying out of the room's origin.
export function pivot(g, at = 'bottom') {
  const b = new THREE.Box3().setFromObject(g);
  const c = b.getCenter(new THREE.Vector3());
  if (at === 'bottom') c.y = b.min.y;
  g.children.forEach(ch => ch.position.sub(c));
  g.position.add(c);
  return g;
}
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// A flat picture on a wall. facing 'x' = on the left wall (looks toward +x), 'z' = on the back wall.
export function picture(w, h, tex, x, yc, z, facing) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .9 }));
  m.receiveShadow = true;
  if (facing === 'x') m.rotation.y = Math.PI / 2;
  m.position.set(x, yc, z);
  return m;
}
const css = getComputedStyle(document.documentElement);
export const font = (weight, size, family) => `${weight} ${size}px ${css.getPropertyValue(family).trim() || 'sans-serif'}`;

/* ---------- Textures ---------- */
export function menuTexture() {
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
export function screenTexture() {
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
export function posterLime() {
  return canvasTex(320, 420, (g, w, h) => {
    g.fillStyle = '#d2ff3a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#22261b'; g.font = font(700, 230, '--display'); g.fillText('B.', 34, 250);
    g.font = font(700, 30, '--display'); g.fillText('BARAPP', 38, 372);
  });
}
export function posterInk() {
  return canvasTex(360, 280, (g, w, h) => {
    g.fillStyle = '#22261b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f2ea'; g.font = font('italic 400', 96, '--serif'); g.fillText('tetes', 40, 120);
    g.fillStyle = '#d2ff3a'; g.fillText('kopi', 110, 220);
  });
}
export function skyTexture() {
  return canvasTex(64, 128, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#e9f7bf'); grad.addColorStop(1, '#fbfdf2');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
}
export function tagTexture() {
  return canvasTex(256, 96, (g, w, h) => {
    g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#22261b'; g.font = font(700, 54, '--display'); g.textAlign = 'center'; g.fillText('PAJAR', w / 2, 68);
  });
}
export function signTexture() {
  return canvasTex(256, 112, (g, w, h) => {
    g.fillStyle = '#22261b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d2ff3a'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#d2ff3a'; g.font = font(700, 62, '--display'); g.textAlign = 'center'; g.fillText('BUKA', w / 2, 78);
  });
}
export function notesTexture() {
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
