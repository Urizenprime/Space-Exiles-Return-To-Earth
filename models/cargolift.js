// The cargo lift, from Ryan's concept art: the deck and base are the picture's model, the crossing arms and rams are built here so they move.
// buildCargoLift(THREE) -> group, 1.9 long (x) x 1.4 wide (z), base on y = 0. userData.setRise(h): 0 = down .. 1.3 = up. userData.deckY(h) = height to stand at.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadGlb } from './alienKit.js';
import { splitAt } from './split.js';
const DECK = 0.545, BASE = 0.145, LOW = 0.2, ARM = 1.62, FIX = -0.78, PB = 0.115, PD = 0.035;   // cut heights, resting height, arm length, fixed pivot, pivot heights
export function buildCargoLift(THREE) {
  const root = new THREE.Group(), deck = new THREE.Group(); root.add(deck);
  const std = o => new THREE.MeshStandardMaterial(o);
  const dark = std({ color: 0x2c3036, roughness: 0.5, metalness: 0.6 }), steel = std({ color: 0x8a9198, roughness: 0.28, metalness: 0.95 }), red = std({ color: 0x8c1d20, roughness: 0.5, metalness: 0.4 });
  const ready = loadGlb('cargo_lift').then(f => {
    let src = null; f.scene.traverse(o => { if (o.isMesh) src = o; });
    const top = splitAt(THREE, src.geometry, DECK)[1], low = splitAt(THREE, src.geometry, BASE)[0]; top.translate(0, -DECK, 0);
    src.material.side = THREE.DoubleSide; root.add(new THREE.Mesh(low, src.material)); deck.add(new THREE.Mesh(top, src.material));
  }).catch(() => { });
  const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), cyl = (r, l, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(r, r, l, 16).rotateX(Math.PI / 2).translate(x, y, z);
  const mesh = (list, mat, parent) => { const m = new THREE.Mesh(mergeGeometries(list), mat); parent.add(m); return m; };
  // one scissor arm, centred on its middle pivot, along x
  const arm = z => {
    const g = new THREE.Group(), L = ARM / 2;
    mesh([box(ARM, 0.075, 0.034), box(ARM * 0.36, 0.045, 0.044, -0.36), box(ARM * 0.36, 0.045, 0.044, 0.36), cyl(0.056, 0.04, -L), cyl(0.056, 0.04, L)], dark, g);
    mesh([box(0.05, 0.079, 0.038, -L + 0.13), box(0.05, 0.079, 0.038, L - 0.13)], red, g);
    mesh([cyl(0.026, 0.056, -L), cyl(0.026, 0.056, L), cyl(0.034, 0.056)], steel, g);
    g.position.z = z; root.add(g); return g;
  };
  const A = [arm(0.5), arm(-0.5)], B = [arm(0.455), arm(-0.455)];   // A rises to +x, B rises to -x
  const rods = [0, 1, 2].map(() => mesh([cyl(0.02, 0.96)], steel, root));   // cross rods: middle, sliding bottom, sliding top
  const rams = [0.27, -0.27].map(z => { const g = new THREE.Group(); g.position.z = z; root.add(g); const body = mesh([cyl(0.045, 0.5).rotateX(Math.PI / 2).translate(0, 0.25, 0)], dark, g), ring = mesh([cyl(0.05, 0.03).rotateX(Math.PI / 2).translate(0, 0.49, 0)], red, g), rod = mesh([cyl(0.024, 1).rotateX(Math.PI / 2).translate(0, 0.5, 0)], steel, g); return { g, body, ring, rod }; });
  const setRise = h => {
    const y1 = PB, y2 = LOW + h + PD, dy = y2 - y1, wide = Math.sqrt(ARM * ARM - dy * dy), a = Math.atan2(dy, wide), cx = FIX + wide / 2, cy = (y1 + y2) / 2;
    deck.position.y = LOW + h;
    for (const g of A) { g.position.x = cx; g.position.y = cy; g.rotation.z = a; }
    for (const g of B) { g.position.x = cx; g.position.y = cy; g.rotation.z = -a; }
    rods[0].position.set(cx, cy, 0); rods[1].position.set(FIX + wide, y1, 0); rods[2].position.set(FIX + wide, y2, 0);
    // the rams push from the fixed end of the base to a point along arm A
    const px = cx + Math.cos(a) * 0.3, py = cy + Math.sin(a) * 0.3 - 0.03, bx = FIX + 0.12, by = 0.09, len = Math.hypot(px - bx, py - by), ra = Math.atan2(py - by, px - bx) - Math.PI / 2;
    for (const r of rams) { r.g.position.x = bx; r.g.position.y = by; r.g.rotation.z = ra; r.rod.scale.y = len; }
  };
  setRise(0);
  root.userData = { ready, setRise, deckY: h => LOW + h + 0.15 };
  return root;
}
