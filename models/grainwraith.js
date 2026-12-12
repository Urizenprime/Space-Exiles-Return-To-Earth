// ============================================================
//  GRAINWRAITH, on-foot enemy, from Ryan's Gemini concept (original design)
//  buildGrainwraith(THREE) -> { group, update(dt), setAttack(bool), scatter() }
//  v2, matched to the concept: a lean, sinewy body of pale sandstone with fitted rock
//  plates (pecs, abs, collar), a glowing heart cracking through the chest, an angular
//  skull with a swept-back rock crest and slit ember eyes, layered shoulder slabs,
//  plated forearms with fins, long clawed hands, and a thick twisting sand vortex
//  instead of legs that spreads out across the floor. About 2.45 units tall.
//  scatter(): bursts into sand and re-forms (how Grainwraiths dodge).
// ============================================================
import { mergeStatic, dropLights } from './merge.js';
export function buildGrainwraith(THREE, opts = {}) {
  const group = new THREE.Group();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lerp = THREE.MathUtils.lerp;

  // ---------- textures ----------
  const canvasTex = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = R(); g.fillStyle = `rgba(${v < 0.5 ? '70,50,25' : '255,240,205'},${a * R()})`; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } };
  const cracks = (g, w, h, n, col, wd) => { g.strokeStyle = col; for (let i = 0; i < n; i++) { g.lineWidth = wd * (0.5 + R()); g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (R() - 0.5) * 50; y += (R() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); } };
  // sinew: tan with long fibrous streaks (between the plates)
  const sinewDraw = (g, w, h, bump) => { g.fillStyle = bump ? '#808080' : '#9c7c50'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { g.strokeStyle = bump ? `rgba(${R() < 0.5 ? '20,20,20' : '230,230,230'},0.5)` : `rgba(${R() < 0.6 ? '80,55,25' : '220,190,140'},0.45)`; g.lineWidth = 1 + R() * 4; g.beginPath(); let x = R() * w; g.moveTo(x, 0); for (let y = 0; y <= h; y += 12) { x += (R() - 0.5) * 6; g.lineTo(x, y); } g.stroke(); }
    if (!bump) speck(g, w, h, 6000, 0.35); };
  const sinewMap = canvasTex(512, 512, (g, w, h) => sinewDraw(g, w, h, false)), sinewBump = canvasTex(512, 512, (g, w, h) => sinewDraw(g, w, h, true), false);
  // sandstone plates: pale cream, pitted, fine cracks
  const stoneDraw = (g, w, h, bump) => { g.fillStyle = bump ? '#a0a0a0' : '#e2cc9f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const v = bump ? 120 + R() * 100 | 0 : 0; g.fillStyle = bump ? `rgba(${v},${v},${v},0.3)` : `rgba(${R() < 0.5 ? '200,170,120' : '245,230,200'},0.3)`; g.beginPath(); g.ellipse(R() * w, R() * h, 8 + R() * 40, 5 + R() * 20, R() * 3, 0, 7); g.fill(); }
    cracks(g, w, h, 40, bump ? '#202020' : 'rgba(110,80,45,0.7)', 1.6); speck(g, w, h, 9000, bump ? 0.6 : 0.4); };
  const stoneMap = canvasTex(512, 512, (g, w, h) => stoneDraw(g, w, h, false)), stoneBump = canvasTex(512, 512, (g, w, h) => stoneDraw(g, w, h, true), false);
  // sand streaks for the vortex: opaque core version and a wispy see-through version
  const streakDraw = (g, w, h, wisp) => {
    if (wisp) g.clearRect(0, 0, w, h); else { g.fillStyle = '#b8935c'; g.fillRect(0, 0, w, h); }
    for (let i = 0; i < (wisp ? 220 : 420); i++) { const y = R() * h, len = 120 + R() * 300, x = R() * w, c = R();
      g.strokeStyle = `rgba(${c < 0.4 ? '140,105,60' : c < 0.8 ? '214,180,125' : '240,215,170'},${wisp ? 0.15 + R() * 0.5 : 0.35 + R() * 0.5})`; g.lineWidth = 2 + R() * (wisp ? 9 : 6);
      const dy = len * 0.18; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + len * 0.3, y - dy * 0.3 - 14, x + len * 0.6, y - dy * 0.6 + 14, x + len, y - dy); g.stroke();
      g.beginPath(); g.moveTo(x - w, y); g.bezierCurveTo(x - w + len * 0.3, y - dy * 0.3 - 14, x - w + len * 0.6, y - dy * 0.6 + 14, x - w + len, y - dy); g.stroke(); }
  };
  const coreMap = canvasTex(512, 512, (g, w, h) => streakDraw(g, w, h, false)), wispMap = canvasTex(512, 512, (g, w, h) => streakDraw(g, w, h, true));
  const floorMap = canvasTex(512, 512, (g, w, h) => {
    const c = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); c.addColorStop(0, 'rgba(200,160,105,1)'); c.addColorStop(0.55, 'rgba(195,155,100,0.8)'); c.addColorStop(1, 'rgba(190,150,95,0)'); g.fillStyle = c; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); for (let i = 0; i < 260; i++) { const a = R() * 6.283, r0 = 30 + R() * 120, r1 = r0 + 40 + R() * 120; g.strokeStyle = `rgba(${R() < 0.5 ? '120,90,50' : '235,210,160'},${0.2 + R() * 0.4})`; g.lineWidth = 1 + R() * 4; g.beginPath(); g.arc(0, 0, r0, a, a + (r1 - r0) / r0); g.stroke(); } g.restore();
  });
  const M = {
    sinew: new THREE.MeshStandardMaterial({ map: sinewMap, bumpMap: sinewBump, bumpScale: 3, roughness: 0.95 }),
    plate: new THREE.MeshStandardMaterial({ map: stoneMap, bumpMap: stoneBump, bumpScale: 2, roughness: 0.92, flatShading: true }),
    plateTan: new THREE.MeshStandardMaterial({ map: stoneMap, bumpMap: stoneBump, bumpScale: 2, roughness: 0.92, flatShading: true, color: 0xd9c19a }),
    ember: new THREE.MeshStandardMaterial({ color: 0x401000, emissive: 0xff6a12, emissiveIntensity: 1.5, toneMapped: false }),
    emberHot: new THREE.MeshStandardMaterial({ color: 0x401000, emissive: 0xffc070, emissiveIntensity: 2, toneMapped: false }),
    eye: new THREE.MeshStandardMaterial({ color: 0x401000, emissive: 0xff8a1a, emissiveIntensity: 2.4, toneMapped: false }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a1c10, roughness: 1 }),
    core: new THREE.MeshStandardMaterial({ map: coreMap, color: 0xffffff, roughness: 1 }),
    wisp: new THREE.MeshStandardMaterial({ map: wispMap, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 1 }),
    floor: new THREE.MeshStandardMaterial({ map: floorMap, transparent: true, depthWrite: false, roughness: 1 }),
  };
  const parts = [];   // everything that scatters
  const add = (geo, mat, parent = group) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const reg = m => { m.userData.home = { p: m.position.clone(), q: m.quaternion.clone(), s: m.scale.clone() }; m.userData.fly = V(R() - 0.5, R() * 0.8, R() - 0.5).normalize().multiplyScalar(0.8 + R() * 1.6); m.userData.spin = V(R() * 6, R() * 6, R() * 6); parts.push(m); return m; };
  const hash = (x, y, z, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 17.3) * 43758.5453; return v - Math.floor(v); };
  // a chipped slab: subdivided box, rounded, nudged by a position hash so its corners stay closed; optional taper toward +z
  function slab(sx, sy, sz, rough = 0.1, taper = 0, round = 0.35) {
    if (!taper) round = Math.max(round, 0.72); const s = R() * 100, g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 2), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const kx = Math.round(v.x * 100), ky = Math.round(v.y * 100), kz = Math.round(v.z * 100);
      v.lerp(v.clone().normalize().multiplyScalar(0.62), round).add(V(hash(kx, ky, kz, s) - 0.5, hash(ky, kz, kx, s + 1) - 0.5, (hash(kz, kx, ky, s + 2) - 0.5) * 0.5).multiplyScalar(Math.min(rough, 0.05) * 1.6));
      if (taper) { const t = v.z + 0.5; v.x *= 1 - taper * t; v.y *= 1 - taper * t; }
      p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
    }
    g.computeVertexNormals(); return g;
  }
  const taper = (a, b, radii, mat, parent = group, flat = 0.9) => {
    const d = b.clone().sub(a), len = d.length(), n = 14, sg = 20, P = [], U = [], I = [];
    for (let i = 0; i <= n; i++) { const t = i / n, f = t * (radii.length - 1), k = Math.min(radii.length - 2, Math.floor(f)), r = lerp(radii[k], radii[k + 1], f - k);
      for (let j = 0; j <= sg; j++) { const an = j / sg * Math.PI * 2; P.push(Math.cos(an) * r, t * len, Math.sin(an) * r * flat); U.push(j / sg, t * 2); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < sg; j++) { const p = i * (sg + 1) + j, q = p + sg + 1; I.push(p, q, p + 1, p + 1, q, q + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = add(g, mat, parent); m.position.copy(a); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
  };
  const Zax = V(0, 0, 1);

  // ---------- torso: a lofted V-shaped body of sinew ----------
  const body = new THREE.Group(); group.add(body);
  // y, half width, front depth, back depth
  const ROWS = [[0.98, 0.2, 0.15, 0.14], [1.1, 0.22, 0.16, 0.15], [1.22, 0.24, 0.17, 0.15], [1.34, 0.28, 0.19, 0.17], [1.46, 0.34, 0.22, 0.19], [1.58, 0.4, 0.24, 0.21],
    [1.7, 0.44, 0.23, 0.22], [1.8, 0.43, 0.19, 0.2], [1.88, 0.28, 0.13, 0.14], [1.95, 0.11, 0.08, 0.08]];
  const rowAt = y => { let k = 0; while (k < ROWS.length - 2 && ROWS[k + 1][0] < y) k++; const a = ROWS[k], b = ROWS[k + 1], t = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)]; };
  const surf = (ang, y) => { const [w, df, db] = rowAt(y), c = Math.cos(ang); return V(Math.sin(ang) * w, y, (c > 0 ? df : db) * c); };
  const surfN = (ang, y) => { const p = surf(ang, y), du = surf(ang + 0.01, y).sub(p), dv = surf(ang, y + 0.01).sub(p); return dv.cross(du).normalize(); };
  {
    const seg = 40, P = [], UV = [], I = [];
    ROWS.forEach(([y], i) => { for (let j = 0; j <= seg; j++) { const u = j / seg, a = (u - 0.5) * Math.PI * 2, p = surf(a, y); P.push(p.x, p.y, p.z); UV.push(u * 2, i / (ROWS.length - 1) * 2); } });
    for (let i = 0; i < ROWS.length - 1; i++) for (let j = 0; j < seg; j++) { const p = i * (seg + 1) + j, q = p + seg + 1; I.push(p, p + 1, q, p + 1, q + 1, q); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
    reg(add(g, M.sinew, body));
  }
  // fitted plates: placed on the body surface, facing out
  const plate = (ang, y, w, h, t, mat = M.plate, tilt = 0, lift = 0.35) => {
    const p = surf(ang, y), n = surfN(ang, y); const m = add(slab(w, h, t * 1.5, 0.06, 0, 0.6), mat, body);
    m.position.copy(p).addScaledVector(n, t * lift); m.quaternion.setFromUnitVectors(Zax, n); m.rotateZ(tilt + (R() - 0.5) * 0.12); return reg(m);
  };
  for (const s of [-1, 1]) {
    plate(s * 0.4, 1.67, 0.34, 0.24, 0.09, M.plate, s * 0.12);                   // big pec slabs
    plate(s * 0.95, 1.62, 0.2, 0.22, 0.08, M.plateTan, s * 0.3);                 // side of chest
    plate(s * 0.3, 1.82, 0.26, 0.09, 0.06, M.plate, s * 0.25);                   // collar
  }
  // fitted stones over belly, ribs and back, in staggered rows; a gap is left for the heart
  for (let row = 0; row < 6; row++) {
    const y = 1.5 - row * 0.105, w = rowAt(y)[0], n = Math.round(w * 40), off = row % 2 ? 0.5 : 0;
    for (let k = 0; k < n; k++) {
      const ang = ((k + off) / n - 0.5) * Math.PI * 2 + (R() - 0.5) * 0.05;
      if (row < 1 && Math.abs(ang) < 0.3) continue;
      const fade = row > 4 ? R() < 0.4 : false; if (fade) continue;           // breaking up where it turns to sand
      const cw = 2 * Math.PI * w / n;
      plate(ang, y + (R() - 0.5) * 0.015, cw * (0.86 + R() * 0.1), 0.1 + R() * 0.012, 0.065, R() < 0.5 ? M.plate : M.plateTan, (R() - 0.5) * 0.2);
    }
  }
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) plate(Math.PI + s * 0.4, 1.78 - r * 0.13, 0.26, 0.12, 0.07, M.plateTan, s * 0.1);   // shoulder blades

  // the heart: an ember core between the pecs, with glowing cracks running out across the chest
  const heartPos = surf(0, 1.55).add(V(0, 0, 0.02));
  const heart = add(new THREE.SphereGeometry(0.04, 18, 12), M.emberHot, body); heart.position.copy(heartPos); heart.scale.set(1, 1.3, 0.7); reg(heart);
  const heartHalo = add(new THREE.SphereGeometry(0.06, 18, 12), M.ember, body); heartHalo.position.copy(heartPos).add(V(0, 0, -0.02)); heartHalo.scale.set(1, 1.3, 0.6); reg(heartHalo);
  const heartGlow = new THREE.PointLight(0xff6a1a, 0.5, 1.4, 2); heartGlow.position.copy(heartPos).add(V(0, 0, 0.25)); body.add(heartGlow);
  for (let k = 0; k < 7; k++) {
    let a = 0, y = 1.55; const dir = k / 7 * Math.PI * 2, pts = [];
    for (let i = 0; i < 6; i++) { a += Math.cos(dir) * 0.09 + (R() - 0.5) * 0.05; y += Math.sin(dir) * 0.035 + (R() - 0.5) * 0.015; pts.push(surf(a, y).addScaledVector(surfN(a, y), 0.012)); }
    reg(add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.007 + (k % 2) * 0.003, 5), M.ember, body));
  }
  // neck: sinew cords
  for (const [x, z, r] of [[0, 0.01, 0.075], [-0.06, 0.035, 0.035], [0.06, 0.035, 0.035], [0, -0.04, 0.05]]) reg(taper(V(x, 1.9, z), V(x * 0.7, 2.12, z + 0.04), [r, r * 0.85], M.sinew, body));

  // ---------- head: angular skull, slit ember eyes, swept-back crest ----------
  const head = new THREE.Group(); head.position.set(0, 2.1, 0.07); head.scale.setScalar(1.35); group.add(head);
  const hp = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = add(geo, mat, head); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return reg(m); };
  hp(slab(0.21, 0.27, 0.27, 0.05, 0, 0.8), M.plate, 0, 0.09, -0.03, -0.35);        // cranium
  hp(slab(0.17, 0.17, 0.1, 0.05, 0, 0.3), M.plate, 0, 0.02, 0.09, -0.12);          // face plate
  { const m = add(slab(0.15, 0.08, 0.2, 0.03, 0.65, 0.5), M.plateTan, head); m.position.set(0, -0.08, 0.08); m.quaternion.setFromUnitVectors(Zax, V(0, -1, 0.45).normalize()); reg(m); }         // jaw/chin
  for (const s of [-1, 1]) {
    hp(slab(0.1, 0.035, 0.07, 0.03), M.plate, s * 0.048, 0.075, 0.135, 0, 0, -s * 0.38);   // angry brow
    hp(slab(0.06, 0.045, 0.07, 0.03), M.plateTan, s * 0.075, -0.005, 0.12, 0, s * 0.4, 0);  // cheekbone
    hp(new THREE.BoxGeometry(0.048, 0.013, 0.01), M.eye, s * 0.05, 0.047, 0.152, 0, 0, -s * 0.3);   // slit eye
    hp(slab(0.04, 0.12, 0.06, 0.03), M.plateTan, s * 0.1, 0.02, 0.03, 0, 0, s * 0.15);       // side of skull
  }
  hp(new THREE.BoxGeometry(0.06, 0.006, 0.006), M.dark, 0, -0.065, 0.135);          // mouth line
  const eyeGlow = new THREE.PointLight(0xff8a2a, 0.05, 0.4, 2); eyeGlow.position.set(0, 0.05, 0.3); head.add(eyeGlow);
  // crest: flame-like rock blades swept up and back
  const crest = (x, y, z, dir, len, w) => { const m = add(slab(w, w * 0.45, len, 0.05, 0.92, 0.25), M.plate, head); m.position.set(x, y, z).addScaledVector(dir, len * 0.42); m.quaternion.setFromUnitVectors(Zax, dir.clone().normalize()); return reg(m); };
  crest(0, 0.17, 0.02, V(0, 1, -0.9), 0.42, 0.16); crest(0, 0.08, -0.1, V(0, 0.5, -1), 0.3, 0.13);
  for (const s of [-1, 1]) { crest(s * 0.07, 0.14, -0.02, V(s * 0.3, 0.8, -1), 0.26, 0.1); crest(s * 0.1, 0.06, -0.06, V(s * 0.6, 0.3, -1), 0.17, 0.08); }

  // ---------- shoulders: layered rock slabs ----------
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.5, 1.86, -0.01); body.add(sh);
    const lay = (x, y, w, t, rz, mat) => { const m = add(slab(w, t, w * 0.85, 0.06, 0, 0.5), mat, sh); m.position.set(s * x, y, 0); m.rotation.set(0, 0, -s * rz); return reg(m); };
    lay(0.0, 0.04, 0.4, 0.2, 0.3, M.plate); lay(0.15, -0.07, 0.32, 0.17, 0.7, M.plateTan); lay(0.24, -0.21, 0.25, 0.14, 1.1, M.plate);
    const sp = add(slab(0.07, 0.04, 0.2, 0.03, 0.9, 0.2), M.plate, sh); sp.position.set(s * 0.02, 0.12, -0.02); sp.quaternion.setFromUnitVectors(Zax, V(s * 0.3, 1, -0.3).normalize()); reg(sp);
  }

  // ---------- arms: muscular, plated forearms with fins, long clawed hands ----------
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 0.55, 1.74, 0); body.add(arm);
    reg(add(new THREE.SphereGeometry(0.14, 16, 12), M.sinew, arm));
    reg(taper(V(0, 0, 0), V(s * 0.08, -0.48, 0.02), [0.13, 0.145, 0.12, 0.095], M.sinew, arm));
    for (const [y, w] of [[-0.12, 0.18], [-0.3, 0.15]]) { const m = add(slab(w, 0.17, 0.08, 0.05, 0, 0.5), M.plateTan, arm); m.position.set(s * (0.1 + 0.08 * -y / 0.48), y, 0.05); m.rotation.set(0, s * 0.9, 0); reg(m); }
    const fore = new THREE.Group(); fore.position.set(s * 0.08, -0.48, 0.02); arm.add(fore);
    reg(add(new THREE.SphereGeometry(0.1, 14, 10), M.sinew, fore));
    reg(taper(V(0, 0, 0), V(s * 0.03, -0.46, 0.06), [0.1, 0.125, 0.11, 0.08], M.sinew, fore));
    // forearm guard: overlapping slabs on the outside, two swept fins
    for (let k = 0; k < 3; k++) for (const [ry, d] of [[s * 1.3, 0.085], [0.15, 0.06]]) { const m = add(slab(0.17 - k * 0.015, 0.14, 0.075, 0.05, 0, 0.5), (k + (d < 0.07)) % 2 ? M.plate : M.plateTan, fore); m.position.set(Math.sin(ry) * d + s * 0.02, -0.08 - k * 0.13, Math.cos(ry) * d + 0.04); m.rotation.set(0, ry, s * 0.08); reg(m); }
    for (let k = 0; k < 2; k++) { const m = add(slab(0.05, 0.025, 0.16 - k * 0.04, 0.02, 0.9, 0.2), M.plate, fore); m.position.set(s * 0.11, -0.1 - k * 0.15, 0.0).addScaledVector(V(s * 0.5, 0.8, -0.2).normalize(), 0.06); m.quaternion.setFromUnitVectors(Zax, V(s * 0.6, 0.75, -0.25).normalize()); reg(m); }
    const band = add(new THREE.TorusGeometry(0.085, 0.022, 6, 16), M.plateTan, fore); band.position.set(s * 0.03, -0.42, 0.055); band.rotation.x = Math.PI / 2; reg(band);
    // hand: palm, four long fingers (three joints each) ending in claws, and a thumb
    const hand = new THREE.Group(); hand.position.set(s * 0.03, -0.48, 0.06); hand.scale.setScalar(1.35); fore.add(hand);
    reg(add(slab(0.12, 0.13, 0.05, 0.03, 0, 0.4), M.plate, hand)).position.y = -0.05;
    const fingers = [];
    for (let f = 0; f < 5; f++) {
      const thumb = f === 4, fg = new THREE.Group();
      if (thumb) { fg.position.set(-s * 0.06, -0.03, 0.03); fg.rotation.set(-0.3, 0, -s * 0.7); } else { fg.position.set((f - 1.5) * 0.032, -0.11, 0); fg.rotation.z = (f - 1.5) * 0.08; }
      hand.add(fg);
      let parent = fg; const lens = thumb ? [0.06, 0.05] : [0.075, 0.06, 0.05];
      lens.forEach((L, i) => {
        const j = new THREE.Group(); j.position.y = i ? -lens[i - 1] : 0; parent.add(j);
        reg(taper(V(0, 0, 0), V(0, -L, 0), [0.019 - i * 0.003, 0.016 - i * 0.003], M.sinew, j));
        const knuckle = add(slab(0.036 - i * 0.005, 0.03, 0.024, 0.01), M.plateTan, j); knuckle.position.set(0, -L * 0.4, 0.012); reg(knuckle);
        parent = j;
      });
      const claw = add(new THREE.ConeGeometry(0.014, 0.07, 6), M.plate, parent); claw.position.y = -lens[lens.length - 1] - 0.03; claw.rotation.x = Math.PI + 0.25; reg(claw);
      fingers.push(fg);
    }
    arms.push({ arm, fore, s, fingers });
  }

  // ---------- the sand vortex: a thick twisting column that spreads across the floor ----------
  const torn = new THREE.Group(); group.add(torn);
  const prof = [[0.7, 0.0], [0.5, 0.05], [0.4, 0.12], [0.33, 0.25], [0.29, 0.42], [0.27, 0.6], [0.25, 0.8], [0.22, 0.95], [0.19, 1.08]];
  const profPts = []; for (let i = 0; i <= 48; i++) { const t = i / 48 * (prof.length - 1), k = Math.min(prof.length - 2, Math.floor(t)), f = t - k; profPts.push([lerp(prof[k][0], prof[k + 1][0], f), lerp(prof[k][1], prof[k + 1][1], f)]); }
  const vortex = (sc, mat) => { const g = new THREE.LatheGeometry(profPts.map(([r, y]) => new THREE.Vector2(r * sc, y)), 64, 0, Math.PI * 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i), a = y * 4.5, c = Math.cos(a), s = Math.sin(a), lean = Math.sin(y * 3.2) * 0.07 * Math.min(1, y * 4), th = Math.atan2(z, x), fold = 1 + 0.13 * Math.sin(th * 5 - y * 7) + 0.05 * Math.sin(th * 11 + y * 13); p.setXYZ(i, (x * c - z * s) * fold + lean, y, (x * s + z * c) * fold); }
    g.computeVertexNormals(); return add(g, mat, torn); };
  const core = vortex(1, M.core); coreMap.repeat.set(3, 1);
  const layers = [];
  for (const [sc, sp, op] of [[1.18, 0.6, 0.9], [1.4, 0.9, 0.7], [1.75, 1.3, 0.45]]) { const m = M.wisp.clone(); m.map = wispMap.clone(); m.map.needsUpdate = true; m.map.repeat.set(2, 1); m.opacity = op; const l = vortex(sc, m); layers.push({ t: m.map, sp }); l.castShadow = false; }
  const floor = add(new THREE.CircleGeometry(1.3, 48), M.floor, torn); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; floor.castShadow = false;
  // flying grains
  const NP = 1200, PP = new Float32Array(NP * 3), seeds = [];
  for (let i = 0; i < NP; i++) seeds.push({ a: R() * 6.283, y: R(), r: R(), s: 0.5 + R(), k: R() });
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(PP, 3));
  const grains = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xd8b078, size: 0.022, transparent: true, opacity: 0.85, depthWrite: false })); grains.frustumCulled = false; group.add(grains);

  // ---------- update ----------
  let T = 0, attack = 0, attackTarget = 0, sc = -1;
  function update(dt) {
    T += dt;
    attack += (attackTarget - attack) * Math.min(1, dt * 4);
    for (const l of layers) { l.t.offset.x -= dt * l.sp * 0.3; }
    coreMap.offset.x -= dt * 0.25; torn.rotation.y -= dt * 0.6; floor.rotation.z += dt * 0.4;
    // hover, sway, breathe
    const bob = Math.sin(T * 1.6) * 0.025;
    body.position.y = bob; body.rotation.z = Math.sin(T * 0.8) * 0.025; body.scale.setScalar(1 + Math.sin(T * 2) * 0.006);
    head.position.y = 2.1 + bob; head.rotation.y = Math.sin(T * 0.6) * 0.25 * (1 - attack); head.rotation.x = 0.1 * attack;
    for (const a of arms) {
      a.arm.rotation.z = a.s * lerp(0.28 + Math.sin(T * 1.2 + a.s) * 0.04, -1.2, attack);
      a.arm.rotation.x = lerp(-0.15, -0.6, attack);
      a.fore.rotation.x = lerp(-0.45, -1.1, attack);
      const curl = 0.35 + 0.15 * Math.sin(T * 2 + a.s) + attack * 0.4;
      for (const f of a.fingers) f.traverse(o => { if (o.isGroup && o !== f) o.rotation.x = curl; });
    }
    const beat = 0.85 + 0.15 * Math.sin(T * 5);
    M.ember.emissiveIntensity = 1.5 * beat * (1 + attack * 0.6); M.emberHot.emissiveIntensity = 2 * beat * (1 + attack * 0.6);
    heartGlow.intensity = 0.25 * beat + attack * 0.3; M.eye.emissiveIntensity = 2.4 * (1 + attack * 0.4);
    // scatter: fly apart into sand, then re-form
    if (sc >= 0) {
      sc += dt / 2.2;
      const k = sc < 0.35 ? THREE.MathUtils.smoothstep(sc / 0.35, 0, 1) : sc < 0.55 ? 1 : 1 - THREE.MathUtils.smoothstep((sc - 0.55) / 0.45, 0, 1);
      // the body collapses into the vortex while the grains burst outward
      const sk = 1 - k * 0.94; body.scale.setScalar(sk); body.position.y = bob - k * 1.0; head.scale.setScalar(1.35 * sk); head.position.y = 2.1 + bob - k * 1.9; body.rotation.y = k * 3; head.rotation.y = k * 3;
      torn.scale.set(1 + k * 0.6, 1 - k * 0.5, 1 + k * 0.6); heartGlow.intensity *= 1 - k * 0.8;
      if (sc >= 1) { sc = -1; body.scale.setScalar(1); head.scale.setScalar(1.35); body.rotation.y = 0; torn.scale.set(1, 1, 1); }
    }
    const burst = sc >= 0 ? Math.sin(Math.min(1, sc) * Math.PI) : 0;
    for (let i = 0; i < NP; i++) {
      const s = seeds[i]; let x, y, z;
      if (s.k < 0.7) {   // spiralling round the vortex
        const yy = (s.y + T * 0.12 * s.s) % 1, h = yy * 1.15, rad = (h < 0.15 ? lerp(1.0, 0.36, h / 0.15) : 0.3 + 0.12 * s.r) + s.r * 0.2 + burst * 1.2 * s.r;
        const a = s.a - T * (2 + s.s) - h * 4.5; x = Math.cos(a) * rad; z = Math.sin(a) * rad; y = h + burst * s.r * 1.2;
      } else {             // drifting off the shoulders and arms
        const tt = (s.y + T * 0.25 * s.s) % 1, side = s.a > 3.1 ? 1 : -1;
        x = side * (0.5 + s.r * 0.3 + tt * 0.25); y = 1.85 - s.r * 0.8 - tt * 0.4; z = Math.sin(s.a * 5 + tt * 4) * 0.2;
        x *= 1 + burst * 2; y += burst * (s.r - 0.3) * 2; z *= 1 + burst * 4;
      }
      PP[i * 3] = x; PP[i * 3 + 1] = y; PP[i * 3 + 2] = z;
    }
    pg.attributes.position.needsUpdate = true;
  }
  update(0);
  mergeStatic(THREE, group); dropLights(group, opts.lights);
  return { group, update, setAttack: v => { attackTarget = v ? 1 : 0; }, scatter: () => { if (sc < 0) sc = 0; } };
}
