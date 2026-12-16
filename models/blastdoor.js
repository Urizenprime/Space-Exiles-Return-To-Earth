// The blast door, from Ryan's concept art (models/blastdoor.jpg is the picture).
// buildBlastDoor(THREE, { lock }) -> group, 1.5 tall, frame 1.4 wide on both faces, passage along z, floor at y = 0.
//   lock: null for a plain door, or a CSS colour: the stripes and light strips take the keycard's colour.
//   userData.setOpen(k): 0 shut .. 1 open. userData.setLamp(hex). The two halves are cut along the zigzag in the picture.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const IW = 1570, IH = 1360, CX = 774.5, Y0 = 1285, SY = 1.5 / 1252, SX = 0.00096;   // picture pixels -> metres
const FACE = 0.57, LEAF = 0.17, SLIDE = 0.49;
const mir = a => a.map(([x, y]) => [2 * CX - x, y]).reverse();
const both = a => a.concat(mir(a));
const OUTER = both([[285, 1285], [47, 1285], [47, 1055], [118, 980], [118, 825], [53, 825], [53, 635], [118, 635], [118, 465], [47, 385], [47, 235], [240, 33], [390, 33], [450, 95], [630, 95], [645, 42]]);
const HOLE = both([[415, 1285], [415, 1165], [315, 1060], [315, 405], [425, 292]]);
const LEFT = [[405, 1262], [405, 1170], [306, 1068], [306, 400], [420, 284]];
const SEAM = [[774, 284], [774, 412], [800, 438], [800, 599], [750, 650], [750, 743], [800, 793], [800, 880], [751, 931], [751, 1106], [774, 1130], [774, 1262]];
const RAISED = [
  [[47, 235], [240, 33], [390, 33], [450, 95], [450, 165], [345, 165], [180, 330], [180, 430], [118, 465], [47, 385]],
  [[47, 1055], [118, 980], [180, 980], [180, 1080], [285, 1205], [285, 1285], [47, 1285]],
  [[53, 635], [215, 635], [215, 825], [53, 825]], [[195, 478], [310, 478], [310, 528], [195, 528]], [[195, 967], [310, 967], [310, 1018], [195, 1018]], [[478, 175], [528, 175], [528, 288], [478, 288]],
];
const BLOCK = [[630, 60], [645, 42], [904, 42], [919, 60], [919, 190], [889, 215], [660, 215], [630, 190]];
const PLATES = [[[600, 690], [620, 672], [697, 672], [697, 862], [645, 862], [600, 820]], [[852, 672], [930, 672], [948, 690], [948, 820], [905, 862], [852, 862]]];
let art = null;
const loadArt = THREE => art = art || new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { art = null; no(new Error('blastdoor.jpg')); }; i.src = new URL('./blastdoor.jpg', import.meta.url).href; });
const cache = new Map();
// materials for one door colour (shared by every door of that colour)
function mats(THREE, lock) {
  if (cache.has(lock)) return cache.get(lock);
  const tint = new THREE.Color(0xc2c7cf), m = {
    face: new THREE.MeshStandardMaterial({ color: tint, roughness: 0.66, metalness: 0.2, emissive: 0xffffff, emissiveIntensity: lock ? 1.1 : 0.7, bumpScale: 1.5 }),
    side: new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: 0.6, metalness: 0.5 }),
    tunnel: new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.7, metalness: 0.45, side: THREE.BackSide }),
  };
  const blank = document.createElement('canvas'); blank.width = blank.height = 2; m.face.emissiveMap = new THREE.CanvasTexture(blank);   // no glow until the picture is in
  m.ready = loadArt(THREE).then(img => {
    const mk = () => { const c = document.createElement('canvas'); c.width = IW; c.height = IH; return c; };
    const a = mk(), e = mk(), ga = a.getContext('2d', { willReadFrequently: true }), ge = e.getContext('2d'); ga.drawImage(img, 0, 0);
    const A = ga.getImageData(0, 0, IW, IH), E = ge.createImageData(IW, IH), p = A.data, q = E.data, L = lock ? new THREE.Color(lock).convertLinearToSRGB() : null;
    const col = L ? [L.r * 255, L.g * 255, L.b * 255] : null;
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i], g = p[i + 1], b = p[i + 2]; q[i + 3] = 255;
      const yellow = r > 90 && r - b > 60 && g - b > 35, red = !yellow && r - g > 34 && r - b > 30;
      const lit = red ? Math.min(1, r / 170) : 0;
      if (lit) { const c = col || [255, 40, 40]; q[i] = c[0] * lit; q[i + 1] = c[1] * lit; q[i + 2] = c[2] * lit; }
      if (col && (yellow || red)) { const s = r / 205; for (let k = 0; k < 3; k++) p[i + k] = Math.min(255, col[k] * s); }
    }
    ga.putImageData(A, 0, 0); ge.putImageData(E, 0, 0);
    const t = (c, srgb) => { const x = new THREE.CanvasTexture(c); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
    m.face.map = t(a, true); m.face.emissiveMap = t(e, true); m.face.bumpMap = m.face.map; m.face.needsUpdate = true;
  }).catch(() => { });
  cache.set(lock, m); return m;
}
export function buildBlastDoor(THREE, { lock = null } = {}) {
  const M = mats(THREE, lock), root = new THREE.Group();
  const P = ([x, y]) => new THREE.Vector2((x - CX) * SX, (Y0 - y) * SY), shape = a => new THREE.Shape(a.map(P));
  // an extruded piece of the picture from z = a to z = b; on the back face (turn) the piece is turned round, so each side shows the art the right way
  const piece = (s, a, b, turn) => {
    const g = new THREE.ExtrudeGeometry(s, { depth: b - a, bevelEnabled: false }); g.translate(0, 0, a);
    const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) / SX + CX) / IW, 1 - (Y0 - p.getY(i) / SY) / IH);
    if (turn) g.rotateY(Math.PI); return g;
  };
  // two meshes per part: the flat faces (the picture) and the edges
  const add = (list, parent) => [M.face, M.side].forEach((mat, k) => parent.add(new THREE.Mesh(mergeGeometries(list.map(x => {
    const o = new THREE.BufferGeometry(), r = x.groups.filter(q => q.materialIndex === k);
    for (const n of ['position', 'normal', 'uv']) { const s = x.attributes[n].itemSize, A = x.attributes[n].array; o.setAttribute(n, new THREE.Float32BufferAttribute([].concat(...r.map(q => Array.from(A.slice(q.start * s, (q.start + q.count) * s)))), s)); }
    return o;
  })), mat)));
  // ---------- the frame, both faces ----------
  const frame = [], ring = shape(OUTER.concat(HOLE.slice().reverse()));
  for (const t of [0, 1]) {
    frame.push(piece(ring, 0.49, FACE, t), piece(shape(BLOCK), FACE, FACE + 0.06, t));
    for (const r of RAISED) frame.push(piece(shape(r), FACE, FACE + 0.035, t), piece(shape(mir(r)), FACE, FACE + 0.035, t));
  }
  add(frame, root);
  const tun = new THREE.ExtrudeGeometry(shape(HOLE.map(([x, y]) => [x, Math.min(y, 1274)])), { depth: 1, bevelEnabled: false }); tun.translate(0, 0, -0.5);
  root.add(new THREE.Mesh(tun, [new THREE.MeshBasicMaterial({ visible: false }), M.tunnel]));
  // ---------- the two halves ----------
  const RIGHT = mir(LEFT), leaves = [-1, 1].map(sd => {
    const g = new THREE.Group(), list = [], out = sd < 0 ? LEFT.concat(SEAM) : SEAM.slice().reverse().concat(RIGHT);
    list.push(piece(shape(out), 0, LEAF, 0), piece(shape(sd < 0 ? PLATES[0] : PLATES[1]), LEAF, LEAF + 0.02, 0));
    // the far side is the same picture turned round, so there this half shows the other half's art: cut along the turned zigzag
    const back = sd < 0 ? SEAM.slice().reverse().concat(RIGHT) : LEFT.concat(SEAM);
    list.push(piece(shape(back), 0, LEAF, 1), piece(shape(sd < 0 ? PLATES[1] : PLATES[0]), LEAF, LEAF + 0.02, 1));
    add(list, g); root.add(g); return g;
  });
  // ---------- the warning lamp on each face: red = locked, green = ready ----------
  const lampM = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2020, emissiveIntensity: 0.95, roughness: 0.3 });
  for (const s of [1, -1]) { const g = new THREE.CapsuleGeometry(0.036, 0.085, 6, 14); g.rotateZ(Math.PI / 2); const l = new THREE.Mesh(g, lampM); l.position.set(0, (Y0 - 133) * SY, s * (FACE + 0.06)); root.add(l); }
  root.userData = {
    blastDoor: true, ready: M.ready, leaves,
    setOpen(k) { leaves[0].position.x = -k * SLIDE; leaves[1].position.x = k * SLIDE; for (const l of leaves) l.visible = k < 0.995; },
    setLamp(hex) { lampM.emissive.setHex(hex); lampM.color.setHex(hex).multiplyScalar(0.15); },
  };
  return root;
}
