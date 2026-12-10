// ============================================================
//  RED COMET, high-detail model (original design)
//  Space Exiles: Return To Earth
//  buildRedComet(THREE) -> { group, update(dt, mode) }
//  mode: 0 = battle (wings forward, cannons out) .. 1 = travel (wings back)
//  Axes: +z = nose, +y = up, +x = right wing. Length about 12 units.
// ============================================================
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function buildRedComet(THREE) {
  const root = new THREE.Group();
  const lerp = THREE.MathUtils.lerp;

  // ---------- painted textures ----------
  function canvasTex(w, h, draw, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  function rand(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

  // hull: u = around the body (0 right side, .25 top, .5 left, .75 belly), v = nose (top of canvas) to tail
  function paintHull(g, W, H, bump) {
    const R = rand(42);
    g.fillStyle = bump ? '#808080' : '#2b2c33'; g.fillRect(0, 0, W, H);
    if (!bump) {
      for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},0.035)`; g.fillRect(R() * W, R() * H, 2 + R() * 6, 2 + R() * 6); }
      g.fillStyle = '#1d1e23'; g.fillRect(0.62 * W, 0, 0.26 * W, H);                 // darker belly
      // red spine stripe with thin white pinstripes
      g.fillStyle = '#e8e8ec'; g.fillRect(0.25 * W - 30, 0.05 * H, 60, 0.9 * H);
      g.fillStyle = '#c8141f'; g.fillRect(0.25 * W - 22, 0.03 * H, 44, 0.94 * H);
      // comet flares on both flanks, sweeping back from the nose
      for (const u of [0.02, 0.48]) {
        const s = u < 0.25 ? 1 : -1, x0 = (u < 0.25 ? 0.0 : 0.5) * W;
        g.fillStyle = '#c8141f';
        g.beginPath(); g.moveTo(x0 + s * 0.13 * W, 0.12 * H); g.lineTo(x0 + s * 0.17 * W, 0.12 * H); g.lineTo(x0 + s * 0.06 * W, 0.62 * H); g.lineTo(x0 + s * 0.03 * W, 0.62 * H); g.fill();
        g.fillStyle = '#e8e8ec';
        g.beginPath(); g.moveTo(x0 + s * 0.175 * W, 0.12 * H); g.lineTo(x0 + s * 0.185 * W, 0.12 * H); g.lineTo(x0 + s * 0.07 * W, 0.62 * H); g.lineTo(x0 + s * 0.064 * W, 0.62 * H); g.fill();
      }
      // white nose chevron
      g.strokeStyle = '#f2f2f2'; g.lineWidth = 34; g.lineJoin = 'miter';
      g.beginPath(); g.moveTo(0.19 * W, 0.2 * H); g.lineTo(0.25 * W, 0.115 * H); g.lineTo(0.31 * W, 0.2 * H); g.stroke();
      // little hazard boxes by the intakes and a warning triangle by the canopy
      for (const u of [0.04, 0.46]) {
        for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#111' : '#e8b70e'; g.fillRect(u * W + k * 14, 0.44 * H, 14, 20); }
      }
      g.fillStyle = '#e8b70e'; g.beginPath(); g.moveTo(0.36 * W, 0.3 * H); g.lineTo(0.375 * W, 0.33 * H); g.lineTo(0.345 * W, 0.33 * H); g.fill();
    }
    // panel lines, hatches and rivets (also go into the bump map as grooves)
    g.strokeStyle = bump ? '#202020' : 'rgba(0,0,0,0.6)'; g.lineWidth = bump ? 5 : 3;
    const hl = [[0.16, 0.05, 0.45], [0.3, 0.02, 0.48], [0.42, 0.55, 0.98], [0.52, 0.04, 0.46], [0.64, 0.05, 0.95], [0.78, 0.02, 0.48], [0.88, 0.52, 0.98]];
    for (const [v, a, b] of hl) { g.beginPath(); g.moveTo(a * W, v * H); g.lineTo(b * W, v * H); g.stroke(); }
    const vl = [[0.08, 0.3, 0.64], [0.17, 0.16, 0.52], [0.33, 0.16, 0.52], [0.42, 0.3, 0.64], [0.6, 0.42, 0.88], [0.9, 0.42, 0.88], [0.2, 0.64, 0.95], [0.3, 0.64, 0.95]];
    for (const [u, a, b] of vl) { g.beginPath(); g.moveTo(u * W, a * H); g.lineTo(u * W, b * H); g.stroke(); }
    // access hatches
    for (const [u, v, w, h] of [[0.1, 0.55, 0.05, 0.06], [0.35, 0.55, 0.05, 0.06], [0.7, 0.2, 0.1, 0.1], [0.2, 0.82, 0.04, 0.05], [0.26, 0.82, 0.04, 0.05]]) {
      g.strokeRect(u * W, v * H, w * W, h * H);
    }
    g.fillStyle = bump ? '#303030' : 'rgba(0,0,0,0.55)';
    for (const [v, a, b] of hl) for (let x = a; x < b; x += 0.012) { g.beginPath(); g.arc(x * W, v * H + 9, 2.5, 0, 7); g.fill(); }
  }
  const hullMap = canvasTex(2048, 2048, (g, w, h) => paintHull(g, w, h, false));
  const hullBump = canvasTex(1024, 1024, (g, w, h) => paintHull(g, w, h, true), false);

  // wing: planar map, sx = span 0..6, sy = chord -3..2
  const W2C = (sx, sy, S) => [sx / 6 * S, (1 - (sy + 3) / 5) * S];
  function paintWing(g, S, bump) {
    g.fillStyle = bump ? '#808080' : '#2b2c33'; g.fillRect(0, 0, S, S);
    const P = (pts, fill) => { g.beginPath(); pts.forEach((p, i) => { const [x, y] = W2C(p[0], p[1], S); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); fill ? g.fill() : g.stroke(); };
    if (!bump) {
      const R = rand(7);
      for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},0.04)`; g.fillRect(R() * S, R() * S, 2 + R() * 5, 2 + R() * 5); }
      g.fillStyle = '#c8141f'; P([[1.4, -0.2], [3.9, -0.7], [2.8, -1.5]], true);           // red wedge
      g.fillStyle = '#e8e8ec'; P([[1.2, -0.05], [1.35, -0.1], [2.55, -1.55], [2.4, -1.6]], true);
      // comet emblem near the tip: white disc with a red tail
      const [cx, cy] = W2C(4.1, -0.9, S);
      g.fillStyle = '#c8141f'; g.beginPath(); g.moveTo(cx - 10, cy - 18); g.lineTo(cx - 90, cy + 40); g.lineTo(cx - 70, cy + 52); g.lineTo(cx + 6, cy + 16); g.fill();
      g.fillStyle = '#f2f2f2'; g.beginPath(); g.arc(cx, cy, 22, 0, 7); g.fill();
      g.fillStyle = '#c8141f'; g.beginPath(); g.arc(cx, cy, 11, 0, 7); g.fill();
    }
    g.strokeStyle = bump ? '#202020' : 'rgba(0,0,0,0.65)'; g.lineWidth = bump ? 5 : 3;
    // spar lines parallel to the leading edge, rib lines, and flap cut lines
    for (const o of [0.45, 1.0, 1.6]) P([[0.2, 1.3 - o], [5.0 - o * 0.4, 0.25 - o * 0.85]], false);
    for (const x of [1.0, 2.0, 3.0, 4.0]) { const [a, b] = W2C(x, 1.3 - x * 0.22, S), [c, d] = W2C(x, -2.4 + x * 0.3, S); g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
    P([[0.3, -2.0], [2.0, -1.45], [2.15, -1.9], [0.3, -2.5]], false);
    P([[2.3, -1.4], [4.6, -0.85], [4.7, -1.15], [2.45, -1.8]], false);
  }
  const wingMap = canvasTex(1024, 1024, (g, w) => paintWing(g, w, false));
  const wingBump = canvasTex(512, 512, (g, w) => paintWing(g, w, true), false);

  // ---------- materials ----------
  const M = {
    hull: new THREE.MeshStandardMaterial({ map: hullMap, bumpMap: hullBump, bumpScale: 1.2, metalness: 0.55, roughness: 0.42 }),
    wing: new THREE.MeshStandardMaterial({ map: wingMap, bumpMap: wingBump, bumpScale: 1.2, metalness: 0.55, roughness: 0.42 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1b1c21, metalness: 0.7, roughness: 0.35 }),
    gun: new THREE.MeshStandardMaterial({ color: 0x3b3d45, metalness: 0.85, roughness: 0.25 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8a8d96, metalness: 0.9, roughness: 0.2 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0xc8141f, metalness: 0.3, roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    black: new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9a1018, metalness: 0.2, roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.5, envMapIntensity: 3 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe9e9ee, metalness: 0.2, roughness: 0.35 }),
    heat: new THREE.MeshStandardMaterial({ color: 0x220800, emissive: 0xff5a1a, emissiveIntensity: 2.2 }),
    core: new THREE.MeshStandardMaterial({ color: 0x220800, emissive: 0xffb070, emissiveIntensity: 4 }),
    navR: new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2020, emissiveIntensity: 3 }),
    navG: new THREE.MeshStandardMaterial({ color: 0x003000, emissive: 0x20ff60, emissiveIntensity: 3 }),
    strobe: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffffff, emissiveIntensity: 0 }),
  };
  const mesh = (geo, mat, parent = root, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };

  // ---------- fuselage (lofted body with a dorsal ridge) ----------
  // keys: [z, halfWidth, top, bottom]
  const KEYS = [[6.5, 0.015, 0.012, -0.012], [5.5, 0.24, 0.17, -0.14], [4.0, 0.5, 0.38, -0.28], [2.2, 0.76, 0.58, -0.43], [0.2, 0.94, 0.7, -0.54], [-1.8, 1.03, 0.72, -0.58], [-3.6, 1.0, 0.66, -0.56], [-5.0, 0.84, 0.52, -0.46]];
  const cA = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(k[0], k[1], k[2])), false, 'centripetal');
  const cB = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(k[0], k[3], 0)), false, 'centripetal');
  const profAt = s => { const a = cA.getPoint(s), b = cB.getPoint(s); return { z: a.x, hw: a.y, top: a.z, bot: b.y }; };
  const SEG = 90, RAD = 48, pos = [], uv = [], idx = [];
  for (let i = 0; i <= SEG; i++) {
    const p = profAt(i / SEG);
    for (let j = 0; j <= RAD; j++) {
      const th = j / RAD * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      const n = 2.5, ex = 2 / n;
      let x = p.hw * Math.sign(c) * Math.pow(Math.abs(c), ex);
      let y = (s >= 0 ? p.top : -p.bot) * Math.sign(s) * Math.pow(Math.abs(s), ex);
      if (s > 0) y += p.top * 0.16 * Math.pow(Math.max(0, 1 - Math.abs(x) / (p.hw * 0.4)), 2);   // spine ridge
      if (Math.abs(s) < 0.2) x *= 1 + 0.05 * (1 - Math.abs(s) / 0.2);                               // sharp chine
      pos.push(x, y, p.z); uv.push(j / RAD, 1 - i / SEG);
    }
  }
  const TUR = { z: -1.75, hw: 0.24, hl: 0.36 };   // hole in the spine for the turret bay
  for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) {
    const a = i * (RAD + 1) + j, b = a + RAD + 1;
    const cx = (pos[a * 3] + pos[(b + 1) * 3]) / 2, cy = (pos[a * 3 + 1] + pos[(b + 1) * 3 + 1]) / 2, cz = (pos[a * 3 + 2] + pos[(b + 1) * 3 + 2]) / 2;
    if (cy > 0.2 && Math.abs(cx) < TUR.hw && Math.abs(cz - TUR.z) < TUR.hl) continue;
    idx.push(a, b, a + 1, a + 1, b, b + 1);   // wound so the faces point outward
  }
  // tail cap
  const tc = pos.length / 3; const pe = profAt(1); pos.push(0, 0.03, pe.z - 0.05); uv.push(0.75, 0.0);
  for (let j = 0; j < RAD; j++) { const a = SEG * (RAD + 1) + j; idx.push(a, tc, a + 1); }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  body.setIndex(idx); body.computeVertexNormals();
  { // weld the normals across the u seam
    const N = body.attributes.normal;
    for (let i = 0; i <= SEG; i++) {
      const a = i * (RAD + 1), b = a + RAD;
      const v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
      N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z);
    }
  }
  mesh(body, M.hull);
  const topAt = z => { let lo = 0, hi = 1; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (profAt(m).z > z) lo = m; else hi = m; } return { ...profAt(lo), s: lo }; };

  // ---------- cockpit ----------
  {
    const cz = 1.9, cy = 0.48, rx = 0.33, ry = 0.38, rz = 1.35;
    const can = mesh(new THREE.SphereGeometry(1, 48, 32), M.glass); can.scale.set(rx, ry, rz); can.position.set(0, cy, cz); can.castShadow = false;
    // pilot inside: helmet, visor, seat
    mesh(new THREE.SphereGeometry(0.14, 24, 16), M.white).position.set(0, 0.72, 1.65);
    const vis = mesh(new THREE.SphereGeometry(0.152, 24, 16, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.35, Math.PI * 0.3), M.dark); vis.position.set(0, 0.72, 1.65); vis.scale.setScalar(0.94);
    mesh(new THREE.BoxGeometry(0.3, 0.42, 0.12), M.dark).position.set(0, 0.62, 1.42);
    mesh(new THREE.BoxGeometry(0.4, 0.06, 0.25), M.red).position.set(0, 0.62, 2.45);          // dashboard
    // canopy frame: spine and three hoops
    const surf = (a, dz) => { const k = Math.sqrt(Math.max(0, 1 - (dz / rz) ** 2)); return new THREE.Vector3(Math.cos(a) * rx * k * 1.03, cy + Math.sin(a) * ry * k * 1.03, cz + dz); };
    const spine = []; for (let t = -0.9; t <= 0.95; t += 0.05) spine.push(surf(Math.PI / 2, t * rz));
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spine), 40, 0.022, 6), M.dark);
    for (const dz of [-0.55, 0.15, 0.75]) {
      const pts = []; for (let a = 0.12; a <= Math.PI - 0.12; a += 0.1) pts.push(surf(a, dz));
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.026, 6), M.dark);
    }
    const sill = []; for (let t = -0.95; t <= 0.98; t += 0.05) sill.push(surf(0.1, t * rz));
    for (const sx of [1, -1]) { const m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sill), 40, 0.03, 6), M.dark); m.scale.x = sx; }
  }

  // ---------- nose: twin lasers, sensor dome ----------
  for (const sx of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(sx * 0.24, -0.16, 3.6); root.add(g);
    const b = mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.3, 12), M.gun, g); b.rotation.x = Math.PI / 2;
    const r = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 12), M.red, g); r.rotation.x = Math.PI / 2; r.position.z = 0.55;
    const mz = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 10), M.heat, g); mz.rotation.x = Math.PI / 2; mz.position.z = 0.66;
    const hs = mesh(new RoundedBoxGeometry(0.16, 0.14, 0.7, 2, 0.04), M.dark, g); hs.position.z = -0.35;
  }
  { const d = mesh(new THREE.SphereGeometry(0.13, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.glass); d.position.set(0, -0.2, 4.7); }

  // ---------- side intakes with vanes ----------
  for (const sx of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(sx * 0.86, -0.2, -0.4); g.rotation.y = sx * -0.05; root.add(g);
    mesh(new RoundedBoxGeometry(0.34, 0.36, 2.0, 3, 0.07), M.dark, g);
    const mouth = mesh(new THREE.BoxGeometry(0.24, 0.26, 0.05), M.black, g); mouth.position.z = 0.99;
    for (let k = -1; k <= 1; k++) { const v = mesh(new THREE.BoxGeometry(0.015, 0.26, 0.06), M.steel, g); v.position.set(k * 0.07, 0, 1.0); }
    const lip = mesh(new THREE.BoxGeometry(0.36, 0.03, 0.08), M.red, g); lip.position.set(0, 0.17, 0.97);
  }

  // ---------- dorsal heat vents, antenna, spine light ----------
  for (let k = 0; k < 5; k++) {
    const z = -0.15 - k * 0.22, p = topAt(z);
    for (const sx of [-1, 1]) {
      const s = mesh(new THREE.BoxGeometry(0.26, 0.05, 0.06), M.dark); s.position.set(sx * 0.3, p.top + 0.02, z); s.rotation.z = sx * -0.35;
      const hgl = mesh(new THREE.BoxGeometry(0.24, 0.02, 0.04), M.heat, root, false); hgl.position.set(sx * 0.3, p.top - 0.005, z - 0.07); hgl.rotation.z = sx * -0.35;
    }
  }
  {
    const p = topAt(-3.0);
    const a = mesh(new THREE.CylinderGeometry(0.012, 0.025, 0.55, 8), M.steel); a.position.set(0, p.top + 0.32, -3.1); a.rotation.x = -0.5;
    mesh(new THREE.SphereGeometry(0.035, 10, 8), M.navR, root, false).position.set(0, p.top + 0.56, -3.25);
  }

  // ---------- engines ----------
  const engines = [];
  for (const sx of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(sx * 0.8, -0.12, -5.6); root.add(g);
    const prof = [[0.31, 0], [0.36, 0.06], [0.38, 0.35], [0.4, 0.42], [0.38, 0.5], [0.38, 1.6], [0.36, 2.6], [0.26, 3.1], [0.0, 3.25]].map(([r, y]) => new THREE.Vector2(r, y));
    const lg = new THREE.LatheGeometry(prof, 40); lg.rotateX(Math.PI / 2);
    mesh(lg, M.dark, g);
    for (const z of [0.45, 1.25]) { const t = mesh(new THREE.TorusGeometry(0.385, 0.025, 8, 40), z < 1 ? M.red : M.gun, g); t.position.z = z; }
    // nozzle throat + hot core
    const thr = mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.4, 32, 1, true), M.gun, g); thr.rotation.x = Math.PI / 2; thr.position.z = 0.15; thr.material = M.gun.clone(); thr.material.side = THREE.BackSide;
    const core = mesh(new THREE.CircleGeometry(0.27, 32), M.core, g, false); core.position.z = 0.32; core.rotation.y = Math.PI;
    // nozzle petals (open wider in travel mode)
    const petals = [];
    for (let k = 0; k < 14; k++) {
      const a = k / 14 * Math.PI * 2, pg = new THREE.Group(); pg.rotation.z = a; g.add(pg);
      const hinge = new THREE.Group(); hinge.position.y = 0.33; pg.add(hinge);
      const p = mesh(new THREE.BoxGeometry(0.13, 0.025, 0.32), M.gun, hinge); p.position.z = -0.16;
      petals.push(hinge);
    }
    // flames
    const fl = new THREE.Group(); g.add(fl);
    const flameTex = canvasTex(64, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,60,30,0)'); gr.addColorStop(0.55, 'rgba(255,90,40,0.55)'); gr.addColorStop(0.85, 'rgba(255,190,120,0.9)'); gr.addColorStop(1, 'rgba(255,255,230,1)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
    const fmat = (o) => new THREE.MeshBasicMaterial({ map: flameTex, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.2, 24, 1, true), fmat(0.8)); outer.rotation.x = -Math.PI / 2; outer.position.z = -1.1;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.1, 20, 1, true), fmat(1)); inner.rotation.x = -Math.PI / 2; inner.position.z = -0.55;
    fl.add(outer, inner);
    const light = new THREE.PointLight(0xff5a20, 6, 6, 2); light.position.z = -0.6; g.add(light);
    // tail fin on the engine, canted out
    const fs = new THREE.Shape(); fs.moveTo(2.3, 0); fs.lineTo(0.75, 1.25); fs.lineTo(0.25, 1.3); fs.lineTo(0.35, 0); fs.closePath();
    const fgeo = new THREE.ExtrudeGeometry(fs, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }); fgeo.rotateY(-Math.PI / 2); fgeo.translate(0.025, 0, 0);
    const fin = new THREE.Group(); fin.position.set(0, 0.3, 0); fin.rotation.z = sx * -0.38; g.add(fin);
    mesh(fgeo, M.dark, fin);
    const es = new THREE.Shape(); es.moveTo(2.3, 0); es.lineTo(0.75, 1.25); es.lineTo(0.62, 1.2); es.lineTo(2.05, 0); es.closePath();
    const egeo = new THREE.ExtrudeGeometry(es, { depth: 0.07, bevelEnabled: false }); egeo.rotateY(-Math.PI / 2); egeo.translate(0.035, 0, 0);
    mesh(egeo, M.red, fin);
    const st = mesh(new THREE.SphereGeometry(0.04, 10, 8), M.strobe, fin, false); st.position.set(0, 1.3, 0.3);
    engines.push({ petals, fl, outer, inner, light, sx, fin });
  }

  // ---------- canards ----------
  const canards = [];
  for (const sx of [-1, 1]) {
    const s = new THREE.Shape(); s.moveTo(0, 0.35); s.lineTo(0.85, -0.05); s.lineTo(0.9, -0.3); s.lineTo(0, -0.4); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }); geo.rotateX(Math.PI / 2); geo.translate(0, 0.02, 0);
    const piv = new THREE.Group(); piv.position.set(sx * 0.52, 0.12, 3.0); piv.scale.x = sx; root.add(piv);
    mesh(geo, M.dark, piv);
    const edge = new THREE.Shape(); edge.moveTo(0, 0.35); edge.lineTo(0.85, -0.05); edge.lineTo(0.86, -0.12); edge.lineTo(0, 0.24); edge.closePath();
    const eg = new THREE.ExtrudeGeometry(edge, { depth: 0.06, bevelEnabled: false }); eg.rotateX(Math.PI / 2); eg.translate(0, 0.03, 0);
    mesh(eg, M.red, piv);
    canards.push(piv);
  }

  // ---------- wing housings, armour hatches, actuator arms ----------
  // Each wing hangs on a pivot knuckle at the end of an arm that slides out of a
  // housing on the hull, so the wing never passes through the body.
  const WY = 0.34, WZ = -1.6, REST_B = 0.44, REST_T = 0.42, SLIDE = 0.6;
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff2030, emissiveIntensity: 0.6 });
  const sideParts = [];
  for (const sx of [-1, 1]) {
    const h = new THREE.Group(); h.position.set(sx * 0.93, WY, WZ); root.add(h);
    const box = mesh(new RoundedBoxGeometry(0.34, 0.3, 1.5, 3, 0.06), M.dark, h);
    const slot = mesh(new THREE.BoxGeometry(0.02, 0.16, 0.9), M.black, h, false); slot.position.x = sx * 0.17;
    const gl = mesh(new THREE.BoxGeometry(0.02, 0.03, 1.3), glowMat, h, false); gl.position.set(sx * 0.171, -0.11, 0);
    const gl2 = mesh(new THREE.BoxGeometry(0.22, 0.01, 1.2), glowMat, h, false); gl2.position.set(0, 0.152, 0);
    for (let k = -2; k <= 2; k++) { const g2 = mesh(new THREE.BoxGeometry(0.26, 0.05, 0.05), M.steel, h); g2.position.set(0, 0.16, k * 0.26); }
    // armour lid hinged on the inner top edge of the housing
    const hinge = new THREE.Group(); hinge.position.set(-sx * 0.17, 0.175, 0); h.add(hinge);
    const hatch = mesh(new RoundedBoxGeometry(0.37, 0.04, 1.44, 2, 0.015), M.hull, hinge); hatch.position.set(sx * 0.18, 0.0, 0);
    const hs = mesh(new THREE.BoxGeometry(0.04, 0.02, 1.3), M.red, hinge); hs.position.set(sx * 0.33, 0.025, 0);
    // actuator arm (stretches as the wing slides out)
    const arm = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 12), M.steel, root); arm.rotation.z = Math.PI / 2;
    const arm2 = mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 12), M.gun, root); arm2.rotation.z = Math.PI / 2;
    sideParts.push({ sx, hinge, arm, arm2 });
  }

  // ---------- wings: inner panel + folding outer panel with claw cannon ----------
  const wingShape = pts => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]); s.closePath(); return s; };
  function panel(pts, depth, mat, parent, shiftX = 0, bevel = 0.035) {
    const g = new THREE.ExtrudeGeometry(wingShape(pts), { depth, bevelEnabled: true, bevelThickness: bevel * 0.85, bevelSize: bevel, bevelSegments: 3, curveSegments: 4 });
    const p = g.attributes.position, u = [];
    for (let i = 0; i < p.count; i++) u.push(p.getX(i) / 6, (p.getY(i) + 3) / 5);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    g.translate(-shiftX, 0, 0); g.rotateX(Math.PI / 2); g.translate(0, depth / 2, 0);
    return mesh(g, mat, parent);
  }
  const INNER = [[0, 0.55], [0.9, 1.2], [3.2, 0.667], [3.2, -1.321], [2.3, -1.6], [1.4, -2.3], [0.8, -2.2], [0, -0.9]];
  const OUTER = [[3.2, 0.667], [5.0, 0.25], [5.35, -0.15], [5.3, -0.75], [4.4, -0.95], [3.2, -1.321]];
  const wings = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); root.add(piv);
    const side = new THREE.Group(); side.scale.x = sx; piv.add(side);
    const twist = new THREE.Group(); side.add(twist);
    const body = new THREE.Group(); body.position.z = 0.15; twist.add(body);   // pivot sits at chord 0.15 behind the root's middle
    panel(INNER, 0.09, M.wing, body);
    panel([[0.9, 1.2], [3.2, 0.667], [3.2, 0.442], [0.9, 0.93]], 0.13, M.red, body, 0, 0.025);
    // pivot knuckle
    const kn = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 20), M.gun, twist);
    const kr = mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), M.red, twist); kr.rotation.x = Math.PI / 2; kr.position.y = 0.14;
    // hinge between the panels
    const hc = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 12), M.steel, body); hc.rotation.x = Math.PI / 2; hc.position.set(3.2, 0, -0.33);
    const outer = new THREE.Group(); outer.position.set(3.2, 0, 0); body.add(outer);
    panel(OUTER, 0.08, M.wing, outer, 3.2);
    panel([[3.2, 0.667], [5.0, 0.25], [5.05, 0.05], [3.2, 0.442]], 0.12, M.red, outer, 3.2, 0.025);
    // wingtip cannon pod on the outer panel
    const pod = new THREE.Group(); pod.position.set(2.0, 0, -0.35); outer.add(pod);
    const pb = mesh(new THREE.CapsuleGeometry(0.13, 1.1, 6, 16), M.dark, pod); pb.rotation.x = Math.PI / 2;
    const pr = mesh(new THREE.TorusGeometry(0.135, 0.02, 8, 24), M.red, pod); pr.position.z = 0.35;
    const nav = mesh(new THREE.SphereGeometry(0.045, 12, 8), sx < 0 ? M.navR : M.navG, pod, false); nav.position.set(0.13, 0, -0.1);
    const gun = new THREE.Group(); pod.add(gun);
    const spin = new THREE.Group(); gun.add(spin);
    const bar = mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.0, 14), M.gun, spin); bar.rotation.x = Math.PI / 2; bar.position.z = 0.6;
    for (let k = 0; k < 3; k++) { const fin = mesh(new THREE.BoxGeometry(0.012, 0.09, 0.5), M.steel, spin); fin.rotation.z = k * Math.PI / 1.5; fin.position.z = 0.55; }
    const mzl = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 14), M.steel, gun); mzl.rotation.x = Math.PI / 2; mzl.position.z = 1.1;
    const glow = mesh(new THREE.CircleGeometry(0.045, 14), M.heat, gun, false); glow.position.z = 1.165;
    const claws = [];
    for (let k = 0; k < 3; k++) {
      const cg = new THREE.Group(); cg.rotation.z = k / 3 * Math.PI * 2 + Math.PI / 2; cg.position.z = 1.0; gun.add(cg);
      const hinge = new THREE.Group(); hinge.position.y = 0.08; cg.add(hinge);
      const cl = mesh(new THREE.ConeGeometry(0.035, 0.42, 4), M.red, hinge); cl.rotation.x = Math.PI / 2; cl.position.z = 0.2;
      claws.push(hinge);
    }
    wings.push({ sx, piv, twist, outer, gun, spin, claws });
  }

  // ---------- dorsal turret bay (battle mode only) ----------
  // A hole is cut in the hull's spine (see TUR above). Two doors shaped exactly like the hull,
  // with the paint and red stripe carried across them, sit flush over it. They swing open on
  // hinges at their outer edges, then a lift raises the gun out of a recessed bay inside the body.
  const turZ = TUR.z, spineTop = topAt(turZ).top * 1.16;
  const bay = new THREE.Group(); bay.position.set(0, spineTop - 0.3, turZ); root.add(bay);
  const bayDark = new THREE.MeshStandardMaterial({ color: 0x0b0b0e, metalness: 0.4, roughness: 0.8, side: THREE.DoubleSide });
  const BW = TUR.hw * 2 + 0.08, BL = TUR.hl * 2 + 0.08, BH = 0.34;
  mesh(new THREE.BoxGeometry(BW, 0.02, BL), bayDark, bay).position.y = 0.0;
  for (const sx of [-1, 1]) {
    const w = mesh(new THREE.BoxGeometry(0.02, BH, BL), bayDark, bay); w.position.set(sx * BW / 2, BH / 2, 0);
    for (let k = 0; k < 4; k++) { const rib = mesh(new THREE.BoxGeometry(0.03, BH * 0.8, 0.02), M.gun, bay); rib.position.set(sx * (BW / 2 - 0.02), BH * 0.45, -BL / 2 + 0.1 + k * (BL - 0.2) / 3); }
    const lamp = mesh(new THREE.BoxGeometry(0.012, 0.02, BL - 0.2), M.heat, bay, false); lamp.position.set(sx * (BW / 2 - 0.035), BH * 0.6, 0);
    // door rams
    const ram = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8), M.steel, bay); ram.position.set(sx * (BW / 2 - 0.05), BH * 0.55, BL / 2 - 0.08); ram.rotation.z = sx * 0.5;
  }
  for (const sz of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(BW, BH, 0.02), bayDark, bay); w.position.set(0, BH / 2, sz * BL / 2); }
  // the turret itself
  const turret = new THREE.Group(); bay.add(turret);
  mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.06, 20), M.gun, turret).position.y = 0.04;
  const lift = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 12), M.steel, turret);
  for (let k = 0; k < 3; k++) { const c = mesh(new THREE.TorusGeometry(0.065, 0.008, 6, 16), M.red, turret); c.rotation.x = Math.PI / 2; c.userData.collar = k; }
  const head = new THREE.Group(); turret.add(head);
  mesh(new RoundedBoxGeometry(0.3, 0.13, 0.36, 2, 0.04), M.dark, head);
  const visor = mesh(new THREE.BoxGeometry(0.2, 0.03, 0.02), M.heat, head, false); visor.position.set(0, 0.03, 0.18);
  const barrels = [];
  for (const bx of [-0.07, 0.07]) {
    const bg = new THREE.Group(); bg.position.set(bx, 0, 0.1); head.add(bg);
    const b = mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.5, 10), M.gun, bg); b.rotation.x = Math.PI / 2; b.position.z = 0.25;
    const t = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.05, 10), M.red, bg); t.rotation.x = Math.PI / 2; t.position.z = 0.5;
    barrels.push(bg);
  }
  const collars = turret.children.filter(c => c.userData && c.userData.collar !== undefined);
  // hull-shaped doors: sample the hull surface over the hole, slightly larger and a hair above it
  const hullPt = (p, th, lift = 0) => {
    const c = Math.cos(th), sn = Math.sin(th), ex = 2 / 2.5;
    let x = p.hw * Math.sign(c) * Math.pow(Math.abs(c), ex);
    let y = (sn >= 0 ? p.top : -p.bot) * Math.sign(sn) * Math.pow(Math.abs(sn), ex);
    if (sn > 0) y += p.top * 0.16 * Math.pow(Math.max(0, 1 - Math.abs(x) / (p.hw * 0.4)), 2);
    return new THREE.Vector3(x * (1 + lift), y + lift * 0.5, p.z);
  };
  const thAtX = (p, xt) => { let lo = 0, hi = Math.PI / 2; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (hullPt(p, m).x > xt) lo = m; else hi = m; } return lo; };
  const doors = [];
  for (const sx of [-1, 1]) {
    const NZ = 10, NT = 8, z0 = turZ - TUR.hl - 0.04, z1 = turZ + TUR.hl + 0.04, edge = TUR.hw + 0.05;
    const P = [], U = [], I = [];
    const pEdge = topAt(turZ); const hingePt = hullPt(pEdge, sx > 0 ? thAtX(pEdge, edge) : Math.PI - thAtX(pEdge, edge), 0.012);
    for (let i = 0; i <= NZ; i++) {
      const z = lerp(z1, z0, i / NZ), p = topAt(z), th0 = thAtX(p, edge);
      for (let j = 0; j <= NT; j++) {
        const th = sx > 0 ? lerp(th0, Math.PI / 2, j / NT) : lerp(Math.PI / 2, Math.PI - th0, j / NT);
        const v = hullPt(p, th, 0.012);
        P.push(v.x - hingePt.x, v.y - hingePt.y, z - turZ); U.push(th / (Math.PI * 2), 1 - p.s);
      }
    }
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NT; j++) { const a = i * (NT + 1) + j, b = a + NT + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); dg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); dg.setIndex(I); dg.computeVertexNormals();
    const hinge = new THREE.Group(); hinge.position.set(hingePt.x, hingePt.y, turZ); root.add(hinge);
    const doorMat = M.hull.clone(); doorMat.side = THREE.DoubleSide;
    mesh(dg, doorMat, hinge);
    const hc = mesh(new THREE.CylinderGeometry(0.018, 0.018, z1 - z0, 10), M.steel, hinge); hc.rotation.x = Math.PI / 2;
    doors.push({ hinge, sx });
  }
  { const p = topAt(turZ); bay.position.y = hullPt(p, thAtX(p, BW / 2 + 0.02)).y - BH - 0.01; }   // bay walls end just under the hull skin
  // ---------- animation ----------
  // The transform plays as a sequence of steps (battle -> travel; the reverse plays it backward):
  //  1  hatches swing open, canards and dorsal turret retract, energy lines light up
  //  2  wings slide out on their arms, cannons pull in and claws close
  //  3  wings sweep back, rolling and folding their outer panels on the way
  //  4  wings dock back in, hatches close
  //  5  tail fins stand up, nozzles open, engines go to long burn
  const seg = (m, a, b) => { const t = Math.min(1, Math.max(0, (m - a) / (b - a))); return t * t * (3 - 2 * t); };
  let T = 0, blink = 0;
  function update(dt, m) {
    T += dt; blink += dt;
    const p1 = seg(m, 0.0, 0.18), p2 = seg(m, 0.12, 0.32), p3 = seg(m, 0.3, 0.72), p4 = seg(m, 0.7, 0.88), p5 = seg(m, 0.82, 1.0);
    glowMat.emissiveIntensity = 0.6 + 4 * Math.sin(Math.PI * m);
    const open = Math.max(0, Math.min(p1, 1 - p4));
    for (const s of sideParts) s.hinge.rotation.z = s.sx * 1.25 * open;
    const out = lerp(REST_B, REST_T, p3) + SLIDE * Math.max(0, p2 - p4);
    for (const w of wings) {
      const px = 0.93 + 0.17 + out;
      w.piv.position.set(w.sx * px, WY, WZ);
      w.piv.rotation.y = w.sx * lerp(-0.62, 0.55, p3);
      w.piv.rotation.z = w.sx * lerp(-0.1, 0.03, p3);
      w.twist.rotation.x = Math.sin(p3 * Math.PI) * 0.35;                      // roll during the swing
      w.outer.rotation.z = lerp(-0.32, 0.04, p3) + Math.sin(p3 * Math.PI) * 0.9;  // outer panel folds up mid-swing
      const gunOut = 1 - p2;
      w.gun.position.z = lerp(-0.95, 0, gunOut);
      w.gun.scale.setScalar(lerp(0.6, 1, gunOut));
      for (const c of w.claws) c.rotation.x = lerp(0.12, -0.5, gunOut);
      w.spin.rotation.z += dt * (gunOut > 0.95 ? 1.5 : 14 * Math.sin(Math.PI * p2));
    }
    for (const s of sideParts) {
      const len = out + 0.1;
      for (const a of [s.arm, s.arm2]) { a.scale.y = a === s.arm ? len : Math.min(len, 0.25 + out * 0.4); }
      s.arm.position.set(s.sx * (0.93 + 0.17 + len / 2 - 0.1), WY, WZ);
      s.arm2.position.set(s.sx * (0.93 + 0.17 + s.arm2.scale.y / 2 - 0.1), WY, WZ);
    }
    for (const c of canards) { c.rotation.x = lerp(-0.12, 0.05, p1); c.position.x = Math.sign(c.position.x) * lerp(0.52, 0.2, p1); c.scale.y = c.scale.z = lerp(1, 0.6, p1); }
    // turret drops into the spine and the doors close over it
    // turret bay, travel direction: barrels in + turn to centre, gun lowers, then the doors close.
    // Battle direction plays it backward: doors open, gun rises, barrels slide out.
    const tb = seg(m, 0.0, 0.05), tl = seg(m, 0.04, 0.11), dc = seg(m, 0.1, 0.18);
    const rise = 1 - tl;                                                  // 1 = up out of the bay
    const headY = lerp(0.16, 0.6, rise);
    lift.scale.y = headY - 0.06; lift.position.y = 0.06 + (headY - 0.06) / 2;
    collars.forEach((c, k) => { c.position.y = 0.08 + (headY - 0.12) * (k + 1) / 4; });
    head.position.y = headY;
    head.rotation.y = (1 - tb) * Math.sin(T * 0.7) * 0.5;
    head.rotation.x = -(1 - tb) * 0.08;
    for (const b of barrels) { b.position.z = lerp(0.1, -0.22, tb); b.scale.z = lerp(1, 0.55, tb); }
    for (const d of doors) d.hinge.rotation.z = -d.sx * lerp(2.1, 0, dc);
    for (const e of engines) {
      const f = 1 + Math.sin(T * 41 + e.sx) * 0.06 + Math.sin(T * 23) * 0.05;
      e.fl.scale.set(lerp(1, 1.15, p5), lerp(1, 1.15, p5), lerp(1.0, 1.8, p5) * f);
      e.light.intensity = 5 * f + 3 * p5;
      for (const p of e.petals) p.rotation.x = lerp(0.12, -0.14, p5);
      e.fin.rotation.z = e.sx * lerp(-0.38, -0.08, p5);
    }
    M.strobe.emissiveIntensity = (blink % 1.4) < 0.08 ? 6 : 0;
  }
  update(0, 0);
  return { group: root, update };
}
