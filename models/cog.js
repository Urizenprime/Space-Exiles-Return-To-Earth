// The transformation cog, from Ryan's concept art (models/cogface.jpg is the picture, straightened).
// buildCog(THREE, { radius }) -> group with userData.spin(t): the two inner rings turn slowly in opposite directions.
// Centred, faces +z and -z. Inside, 1 unit = the bolts at the spoke ends; the tooth tips are at 1.28.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const PI = Math.PI, TEETH = 48, DEPTH = 0.2;
const HW = [[0.5, 0.135], [0.58, 0.112], [0.8, 0.112], [0.885, 0.172]];   // radius, half width of a spoke
export function buildCog(THREE, opts = {}) {
  const root = new THREE.Group(), R = opts.radius || 0.21;
  const std = o => new THREE.MeshStandardMaterial(o);
  const art = new THREE.TextureLoader().load(new URL('./cogface.jpg', import.meta.url).href); art.colorSpace = THREE.SRGBColorSpace; art.anisotropy = 8;
  const face = std({ map: art, color: 0x6c6c6c, roughness: 0.8, metalness: 0.1 });
  const brass = std({ color: 0x6e5733, roughness: 0.5, metalness: 0.8 }), brass2 = std({ color: 0x4a3a20, roughness: 0.55, metalness: 0.85 });
  const dark = std({ color: 0x0c0d0f, roughness: 0.85, metalness: 0.3 }), steel = std({ color: 0x6d7278, roughness: 0.35, metalness: 0.9 });
  const lit = std({ color: 0x200000, emissive: 0xff0a0e, emissiveIntensity: 1.5 });
  const V2 = (r, a) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a));
  const circle = (r, n = 72, back = true) => { const p = new THREE.Path(); p.setFromPoints(Array.from({ length: n }, (_, i) => V2(r, (back ? -1 : 1) * i / n * PI * 2))); return p; };
  const ext = (s, d, b = 0) => { const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -d / 2 + b); return g; };
  // one set of parts: everything with the same material becomes one mesh
  const set = parent => {
    const m = new Map();
    return { add(geo, mat, x = 0, y = 0, z = 0, rz = 0, ry = 0) { const g = (geo.index ? geo.toNonIndexed() : geo.clone()); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'ZYX')), new THREE.Vector3(1, 1, 1))); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); (m.get(mat) || m.set(mat, []).get(mat)).push(g); },
      done() { for (const [mat, list] of m) parent.add(new THREE.Mesh(mergeGeometries(list), mat)); } };
  };
  const ringShape = (a, b) => { const s = new THREE.Shape(circle(b, 96, false).getPoints()); s.holes.push(circle(a, 96)); return s; };
  // ---------- the wheel: teeth, rim, spokes and splined hub ----------
  const W = set(root), pts = [];
  for (let i = 0; i < TEETH; i++) for (const [f, r] of [[-0.3, 1.15], [-0.17, 1.28], [0.17, 1.28], [0.3, 1.15]]) pts.push(V2(r, (i + f) / TEETH * PI * 2));
  const gear = new THREE.Shape(pts); gear.holes.push(circle(0.95, 96)); W.add(ext(gear, DEPTH * 2, 0.014), brass);
  W.add(ext(ringShape(0.885, 0.96), DEPTH * 2 - 0.02), brass2);
  const plate = new THREE.Shape(circle(1.125, 120, false).getPoints()); plate.holes.push(circle(0.262, 48));
  const th = (r, h) => PI / 6 - Math.asin(h / r), lin = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
  for (let i = 0; i < 6; i++) {
    const c = i * PI / 3, lo = HW[0], hi = HW[3], t0 = th(...lo), t1 = th(...hi), P = [];
    for (const a of lin(-t0, t0, 12)) P.push(V2(lo[0], a + c));
    for (const [r, h] of HW.slice(1)) P.push(V2(r, th(r, h) + c));
    for (const a of lin(t1, -t1, 16).slice(1)) P.push(V2(hi[0], a + c));
    for (const [r, h] of [HW[2], HW[1]]) P.push(V2(r, -th(r, h) + c));
    plate.holes.push(new THREE.Path(P.reverse()));
  }
  const art2d = new THREE.ShapeGeometry(plate), p = art2d.attributes.position, uv = art2d.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.26 + 0.5, p.getY(i) / 2.26 + 0.5);
  const frame = ext(plate, 0.07);
  for (const s of [1, -1]) { W.add(frame, dark, 0, 0, s * (DEPTH - 0.035)); W.add(art2d, face, 0, 0, s * (DEPTH + 0.002), 0, s > 0 ? 0 : PI); }
  const bore = new THREE.Shape(circle(0.33, 60, false).getPoints()), bp = [];
  for (let i = 0; i < 20; i++) for (const [f, r] of [[-0.25, 0.262], [-0.2, 0.218], [0.2, 0.218], [0.25, 0.262]]) bp.push(V2(r, -(i + f) / 20 * PI * 2));
  bore.holes.push(new THREE.Path(bp)); W.add(ext(bore, DEPTH * 2 - 0.01), brass2); W.add(ext(ringShape(0.3, 0.5), DEPTH * 2 - 0.1), dark);
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) W.add(new THREE.RingGeometry(0.505, 0.532, 14, 1, -0.24, 0.48), lit, 0, 0, s * (DEPTH - 0.012), i * PI / 3, s > 0 ? 0 : PI);   // the thin light round the hub
  W.done();
  // ---------- the two inner rings, hanging between the front and back spokes ----------
  const ring = (a, b, d, blocks, gap, build) => { const g = new THREE.Group(); root.add(g); const K = set(g); build(K); for (let i = 0; i < blocks; i++) gap(K, i / blocks * PI * 2); K.done(); return g; };
  const box = (K, r, a, w, h, d, m, z = 0) => K.add(new THREE.BoxGeometry(w, h, d), m, Math.cos(a) * r, Math.sin(a) * r, z, a);
  const outer = ring(0.68, 0.82, 0.2, 6, (K, a) => {   // gold clamps break the red light, so you can see it turn
    box(K, 0.752, a, 0.145, 0.085, 0.24, brass2); for (const s of [1, -1]) { box(K, 0.752, a, 0.085, 0.05, 0.012, dark, s * 0.123); box(K, 0.752, a, 0.03, 0.02, 0.014, lit, s * 0.128); }
  }, K => { K.add(ext(ringShape(0.688, 0.716), 0.21, 0.006), brass); K.add(ext(ringShape(0.784, 0.814), 0.21, 0.006), brass); K.add(ext(ringShape(0.72, 0.78), 0.15), dark); for (const s of [1, -1]) K.add(new THREE.TorusGeometry(0.75, 0.023, 8, 96), lit, 0, 0, s * 0.072); });
  const inner = ring(0.55, 0.66, 0.2, 8, (K, a) => {
    box(K, 0.606, a, 0.11, 0.1, 0.205, brass2); for (const s of [1, -1]) { const b = new THREE.CylinderGeometry(0.018, 0.018, 0.014, 10); b.rotateX(PI / 2); K.add(b, steel, Math.cos(a) * 0.606, Math.sin(a) * 0.606, s * 0.107); box(K, 0.606, a + PI / 8, 0.05, 0.07, 0.196, steel); box(K, 0.606, a + PI / 8, 0.018, 0.045, 0.012, lit, s * 0.1); }
  }, K => { K.add(ext(ringShape(0.552, 0.66), 0.18, 0.008), dark); K.add(ext(ringShape(0.636, 0.664), 0.2, 0.004), brass2); });
  root.scale.setScalar(R / 1.28);
  root.userData = { cog: true, spin(t) { outer.rotation.z = t * 0.45; inner.rotation.z = -t * 0.6; lit.emissiveIntensity = 1.1 + 0.25 * Math.sin(t * 2.2); } };
  root.userData.spin(0);
  return root;
}
