// ============================================================
//  RED COMET COCKPIT (first-person view), original design
//  buildCockpit(THREE) -> { scene, camera, update(dt, mode, look) }
//  mode: 0 battle .. 1 travel. look = {yaw, pitch, stickX, stickY}
//  Pilot's eye at (0, 1.1, 0) looking toward +z.
// ============================================================
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildArtemisCard } from './artemisCard.js';
import { buildSteamship } from './steamship.js';

export function buildCockpit(THREE, renderer) {
  const scene = new THREE.Scene();
  const lerp = THREE.MathUtils.lerp;
  const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.02, 4000);
  camera.position.set(0, 1.1, 0);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.25;

  // ---------- helpers ----------
  const tex = (w, h, draw, srgb = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.redraw = (...a) => { draw(c.getContext('2d'), w, h, ...a); t.needsUpdate = true; };
    t.redraw(0, 0); return t;
  };
  function panelLines(g, w, h, seed) {
    let s = seed; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    g.fillStyle = '#26272e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},0.04)`; g.fillRect(R() * w, R() * h, 2 + R() * 4, 2 + R() * 4); }
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 3;
    for (let i = 0; i < 6; i++) { const y = R() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let i = 0; i < 6; i++) { const x = R() * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,0.5)';
    for (let i = 0; i < 80; i++) { g.beginPath(); g.arc(R() * w, R() * h, 2, 0, 7); g.fill(); }
  }
  const panelTex = tex(1024, 1024, (g, w, h) => panelLines(g, w, h, 11));
  const M = {
    panel: new THREE.MeshStandardMaterial({ map: panelTex, metalness: 0.5, roughness: 0.55 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x15161a, metalness: 0.6, roughness: 0.45 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x1b1c21, metalness: 0.7, roughness: 0.35 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0xc8141f, metalness: 0.3, roughness: 0.38, clearcoat: 0.4 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x8a8d96, metalness: 0.9, roughness: 0.25 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.9 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x200000, emissive: 0xff2030, emissiveIntensity: 1.6 }),
  };
  const mesh = (geo, mat, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

  // ---------- space outside: stars, a sand-stained Earth, a distant sun ----------
  {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d');
    g.fillStyle = '#020309'; g.fillRect(0, 0, 2048, 1024);
    for (const [x, y, r, col] of [[600, 420, 420, 'rgba(110,20,40,0.28)'], [1500, 600, 380, 'rgba(30,40,120,0.25)']]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024); }
    for (let i = 0; i < 2500; i++) { const b = Math.random(); g.fillStyle = `rgba(255,255,255,${0.15 + b * 0.85})`; g.fillRect(Math.random() * 2048, Math.random() * 1024, b > 0.97 ? 2 : 1, b > 0.97 ? 2 : 1); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; scene.background = t;
  }
  const earthTex = tex(1024, 512, (g, w, h) => {
    g.fillStyle = '#1b4fa8'; g.fillRect(0, 0, w, h);
    let s = 5; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 40; i++) { g.fillStyle = i % 3 ? '#2f7a34' : '#3f8f3a'; g.beginPath(); g.ellipse(R() * w, h * 0.2 + R() * h * 0.6, 30 + R() * 90, 20 + R() * 50, R() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 25; i++) { g.fillStyle = 'rgba(214,170,90,0.85)'; g.beginPath(); g.ellipse(R() * w, h * 0.25 + R() * h * 0.5, 20 + R() * 70, 15 + R() * 40, R() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 60; i++) { g.beginPath(); g.ellipse(R() * w, R() * h, 40 + R() * 80, 6 + R() * 10, 0, 0, 7); g.fill(); }
  });
  const earth = mesh(new THREE.SphereGeometry(260, 64, 32), new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.8 }));
  earth.position.set(-380, -260, 700); earth.castShadow = false;
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(270, 64, 32), new THREE.MeshBasicMaterial({ color: 0x5aaaff, transparent: true, opacity: 0.18, side: THREE.BackSide, blending: THREE.AdditiveBlending }));
  atmo.position.copy(earth.position); scene.add(atmo);
  const sun = new THREE.DirectionalLight(0xfff1e0, 2.4); sun.position.set(6, 9, 3); sun.target.position.set(0, 0.8, 0.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 30 }); sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0x8090c0, 0x200808, 0.35));
  const accent = new THREE.PointLight(0xff2030, 1.2, 3, 2); accent.position.set(0, 0.55, 0.5); scene.add(accent);

  // ---------- the ship's nose ahead of the canopy ----------
  {
    const nose = new THREE.Group(); nose.position.set(0, 0.62, 1.35); scene.add(nose);
    const n = mesh(new THREE.ConeGeometry(0.62, 5.4, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x24252b, metalness: 0.6, roughness: 0.4 }), nose);
    n.rotation.x = Math.PI / 2; n.position.z = 2.7; n.scale.set(1, 1, 0.55);
    const st = mesh(new THREE.BoxGeometry(0.1, 0.03, 4.6), M.red, nose); st.position.set(0, 0.32, 2.2); st.rotation.x = -0.1;
    const ch = new THREE.Shape(); ch.moveTo(0, 0); ch.lineTo(0.26, -0.3); ch.lineTo(0.18, -0.3); ch.lineTo(0, -0.09); ch.lineTo(-0.18, -0.3); ch.lineTo(-0.26, -0.3); ch.closePath();
    const cg = new THREE.ShapeGeometry(ch); cg.rotateX(-Math.PI / 2 + 0.1);
    const chev = mesh(cg, new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.4 }), nose); chev.position.set(0, 0.25, 3.0); chev.rotation.y = Math.PI;
  }

  // ---------- canopy glass and frame ----------
  const C = { cx: 0, cy: 0.78, cz: 0.35, rx: 0.78, ry: 0.62, rz: 2.0 };
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: 0xffe0e0, transparent: true, opacity: 0.035, roughness: 0.02, metalness: 0, side: THREE.BackSide, envMapIntensity: 1.5, depthWrite: false }));
  glass.scale.set(C.rx, C.ry, C.rz); glass.position.set(C.cx, C.cy, C.cz); scene.add(glass);
  const onCanopy = (a, dz, k = 0.985) => { const q = Math.sqrt(Math.max(0, 1 - (dz / C.rz) ** 2)); return new THREE.Vector3(Math.cos(a) * C.rx * q * k, C.cy + Math.sin(a) * C.ry * q * k, C.cz + dz); };
  const tube = (pts, r, mat) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, r, 8), mat);
  // centre canopy spine: left out in the game build, it sat right over the crosshair (Ryan: more view of space)
  // { const p = []; for (let t = -0.85; t <= 0.1; t += 0.04) p.push(onCanopy(Math.PI / 2, t * C.rz)); tube(p, 0.03, M.frame); }
  for (const [dz, r] of [[1.75, 0.05], [0.2, 0.05], [-1.2, 0.05]]) {
    const p = []; for (let a = 0.02; a <= Math.PI - 0.02; a += 0.06) p.push(onCanopy(a, dz)); tube(p, r, M.frame);
    if (dz === 1.75) { const q = []; for (let a = 0.05; a <= Math.PI - 0.05; a += 0.06) q.push(onCanopy(a, dz - 0.06, 0.97)); tube(q, 0.008, M.trim); }
  }
  for (const sx of [-1, 1]) { const p = []; for (let t = -0.9; t <= 0.95; t += 0.04) { const v = onCanopy(0.03, t * C.rz); v.x *= sx; p.push(v); } tube(p, 0.05, M.frame); }

  // ============================================================
  //  INTERIOR (detailed). Pilot's left = +x, right = -x.
  // ============================================================
  const YXZ = (o, x, y, z = 0) => { o.rotation.order = 'YXZ'; o.rotation.set(x, y, z); return o; };
  const grp = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const extra = {
    carbon: (() => { const t = tex(256, 256, (g, w, h) => { g.fillStyle = '#141418'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { const k = ((x + y) / 16) % 2; const gr = g.createLinearGradient(x, y, x + 16, y + 16); gr.addColorStop(0, k ? '#2a2b31' : '#1a1b20'); gr.addColorStop(1, k ? '#1a1b20' : '#2a2b31'); g.fillStyle = gr; g.fillRect(x, y, 16, 16); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t; })(),
  };
  M.carbon = new THREE.MeshStandardMaterial({ map: extra.carbon, metalness: 0.4, roughness: 0.35 });
  M.suit = new THREE.MeshStandardMaterial({ color: 0x2c2f38, roughness: 0.85 });
  M.boot = new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.6, metalness: 0.2 });
  M.yellow = new THREE.MeshStandardMaterial({ map: tex(64, 64, (g, w, h) => { for (let i = -2; i < 6; i++) { g.fillStyle = i % 2 ? '#111' : '#f0b80c'; g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 16, 0); g.lineTo(i * 16 + 48, h); g.lineTo(i * 16 + 32, h); g.fill(); } }), roughness: 0.5 });
  M.glassTint = new THREE.MeshPhysicalMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.12, roughness: 0.02, metalness: 0.3, envMapIntensity: 2, depthWrite: false });

  // printed console panels: boxes, labels, hazard stripes
  function consoleTex(labels, seed, accent = '#ff3040') {
    return tex(512, 1024, (g, w, h) => {
      let s = seed; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      g.fillStyle = '#1e1f25'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.03})`; g.fillRect(R() * w, R() * h, 3, 3); }
      const rows = labels.length, rh = h / rows;
      labels.forEach((lb, i) => {
        const y = i * rh;
        g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 5; g.strokeRect(10, y + 8, w - 20, rh - 16);
        g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2; g.strokeRect(14, y + 12, w - 28, rh - 24);
        g.fillStyle = '#d8dae2'; g.font = 'bold 30px sans-serif'; g.fillText(lb, 28, y + 48);
        if (lb) { g.fillStyle = accent; g.fillRect(28, y + 56, 60, 4); }
        for (const cx of [20, w - 20]) for (const cy of [y + 18, y + rh - 18]) { g.fillStyle = '#0a0a0c'; g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill(); g.fillStyle = '#55575f'; g.beginPath(); g.arc(cx - 1, cy - 1, 3, 0, 7); g.fill(); }
      });
      for (let k = 0; k < 10; k++) { g.fillStyle = k % 2 ? '#111' : '#e8b70e'; g.beginPath(); g.moveTo(k * 26, h - 26); g.lineTo(k * 26 + 13, h - 26); g.lineTo(k * 26 + 26, h - 8); g.lineTo(k * 26 + 13, h - 8); g.fill(); }
    });
  }
  const labelPlane = (w, h, t, parent, x, y, z) => {
    const geo = new THREE.PlaneGeometry(w, h); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, metalness: 0.35, roughness: 0.6 })); m.position.set(x, y, z); m.receiveShadow = true; parent.add(m); return m;
  };
  // small parts
  const blinkers = [];
  function button(parent, x, y, z, col, on = true, size = 0.03) {
    const b = mesh(new RoundedBoxGeometry(size, 0.016, size, 1, 0.006), new THREE.MeshStandardMaterial({ color: 0x101012, emissive: col, emissiveIntensity: on ? 1.5 : 0.06 }), parent);
    b.position.set(x, y, z); if (on && Math.random() < 0.3) blinkers.push(b); return b;
  }
  function knob(parent, x, y, z, r = 0.018) {
    const k = grp(parent, x, y, z);
    mesh(new THREE.CylinderGeometry(r * 1.25, r * 1.3, 0.008, 20), M.frame, k).position.y = 0.004;
    const body = mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.022, 18), M.rubber, k); body.position.y = 0.019;
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const rib = mesh(new THREE.BoxGeometry(0.003, 0.02, 0.003), M.steel, k); rib.position.set(Math.cos(a) * r * 1.02, 0.019, Math.sin(a) * r * 1.02); }
    const cap = mesh(new THREE.CylinderGeometry(r * 0.8, r, 0.004, 18), M.steel, k); cap.position.y = 0.032;
    const ind = mesh(new THREE.BoxGeometry(0.003, 0.002, r * 0.8), M.trim, k); ind.position.set(0, 0.035, r * 0.35);
    k.rotation.y = Math.random() * 3; return k;
  }
  function toggle(parent, x, y, z, guarded = false, open = false) {
    const t = grp(parent, x, y, z);
    mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.008, 12), M.steel, t).position.y = 0.004;
    const bat = mesh(new THREE.CylinderGeometry(0.0035, 0.005, 0.035, 8), M.steel, t); bat.position.set(0, 0.022, 0.006); bat.rotation.x = 0.4;
    const tip = mesh(new THREE.SphereGeometry(0.0055, 8, 6), M.steel, t); tip.position.set(0, 0.038, 0.013);
    if (guarded) {
      const hinge = grp(t, 0, 0.004, -0.018);
      const cov = mesh(new RoundedBoxGeometry(0.026, 0.004, 0.045, 1, 0.002), M.red, hinge); cov.position.set(0, 0.0, 0.022);
      for (const sx of [-1, 1]) { const side = mesh(new THREE.BoxGeometry(0.003, 0.03, 0.045), M.red, hinge); side.position.set(sx * 0.012, -0.015, 0.022); }
      hinge.rotation.x = open ? -1.6 : -0.05; hinge.position.y = 0.036;
    }
    return t;
  }
  function gauge(parent, x, y, z, r, label, color) {
    const g = grp(parent, x, y, z);
    const face = tex(256, 256, (c, w, h) => {
      c.fillStyle = '#07080b'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#d8dae2'; c.lineWidth = 3;
      for (let i = 0; i <= 10; i++) { const a = -Math.PI * 1.25 + i / 10 * Math.PI * 1.5; c.beginPath(); c.moveTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); c.lineTo(128 + Math.cos(a) * (i % 5 ? 88 : 76), 128 + Math.sin(a) * (i % 5 ? 88 : 76)); c.stroke(); }
      c.strokeStyle = color; c.lineWidth = 8; c.beginPath(); c.arc(128, 128, 106, Math.PI * 0.05, Math.PI * 0.25); c.stroke();
      c.fillStyle = '#d8dae2'; c.font = 'bold 28px sans-serif'; c.textAlign = 'center'; c.fillText(label, 128, 190);
    });
    const ring = mesh(new THREE.TorusGeometry(r, r * 0.12, 8, 32), M.steel, g); ring.position.z = 0.004;
    const f = mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ map: face, toneMapped: false, color: 0xbbbbbb }), g); f.position.z = 0.002;
    const glassG = mesh(new THREE.CircleGeometry(r, 32), M.glassTint, g); glassG.position.z = 0.01;
    const needle = grp(g, 0, 0, 0.006);
    const n = mesh(new THREE.BoxGeometry(0.003, r * 0.85, 0.002), new THREE.MeshBasicMaterial({ color: color, toneMapped: false }), needle); n.position.y = r * 0.4;
    mesh(new THREE.CircleGeometry(r * 0.1, 12), M.steel, needle).position.z = 0.002;
    needles.push({ needle, base: Math.random(), sp: 0.5 + Math.random() });
    return g;
  }
  const needles = [];
  function screw(parent, x, y, z) { const s = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.004, 8), M.steel, parent); s.position.set(x, y, z); s.rotation.x = Math.PI / 2; }
  const screenMat = t => new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  const S = [];
  function screen(parent, x, y, w, h) {
    const t = tex(512, Math.round(512 * h / w), () => {});
    const bez = mesh(new RoundedBoxGeometry(w + 0.05, h + 0.05, 0.03, 2, 0.01), M.frame, parent); bez.position.set(x, y, 0.06);
    const lip = mesh(new RoundedBoxGeometry(w + 0.02, h + 0.02, 0.012, 1, 0.004), M.rubber, parent); lip.position.set(x, y, 0.072);
    const s = mesh(new THREE.PlaneGeometry(w, h), screenMat(t), parent); s.position.set(x, y, 0.079);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) screw(parent, x + sx * (w / 2 + 0.017), y + sy * (h / 2 + 0.017), 0.077);
    // soft-key buttons under the screen
    for (let i = 0; i < 5; i++) { const b = mesh(new RoundedBoxGeometry(0.03, 0.016, 0.012, 1, 0.004), new THREE.MeshStandardMaterial({ color: 0x101012, emissive: 0xffe0c0, emissiveIntensity: 0.25 }), parent); b.position.set(x - w / 2 + 0.03 + i * (w - 0.06) / 4, y - h / 2 - 0.045, 0.07); }
    S.push(t); return t;
  }

  // ---------- cockpit tub: sills, sidewalls with cables, floor ----------
  for (const sx of [-1, 1]) {
    const sill = mesh(new RoundedBoxGeometry(0.16, 0.12, 3.2, 3, 0.04), M.panel); sill.position.set(sx * 0.74, 0.76, 0.2);
    const rs = mesh(new THREE.BoxGeometry(0.02, 0.012, 2.8), M.trim); rs.position.set(sx * 0.66, 0.825, 0.2);
    for (let k = 0; k < 14; k++) screw(scene, sx * 0.665, 0.79, -1.1 + k * 0.2);
    const wall = mesh(new RoundedBoxGeometry(0.05, 0.42, 2.2, 2, 0.02), M.carbon); wall.position.set(sx * 0.7, 0.5, 0.1);
    // cable bundles along the wall
    ['#c8141f', '#2b2c33', '#e8b70e', '#3b6bd8'].forEach((c, i) => {
      const pts = []; for (let k = 0; k <= 10; k++) pts.push(new THREE.Vector3(sx * (0.665 - i * 0.012), 0.42 + i * 0.016 + Math.sin(k) * 0.006, -0.8 + k * 0.17));
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.008, 6), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
    });
    for (let k = 0; k < 5; k++) { const cl = mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 12, Math.PI), M.steel); cl.position.set(sx * 0.65, 0.445, -0.7 + k * 0.35); cl.rotation.y = Math.PI / 2; }
  }
  // floor, rudder pedals
  const floor = mesh(new THREE.BoxGeometry(1.3, 0.04, 2.6), M.dark); floor.position.set(0, 0.16, 0.3);
  for (let k = 0; k < 14; k++) { const r = mesh(new THREE.BoxGeometry(1.1, 0.012, 0.02), M.frame); r.position.set(0, 0.185, -0.4 + k * 0.1); }
  for (const sx of [-1, 1]) {
    const ped = grp(scene, sx * 0.16, 0.24, 0.86); ped.rotation.x = -0.9;
    mesh(new RoundedBoxGeometry(0.11, 0.2, 0.025, 2, 0.008), M.frame, ped);
    for (let k = 0; k < 4; k++) { const g = mesh(new THREE.BoxGeometry(0.09, 0.008, 0.008), M.rubber, ped); g.position.set(0, -0.07 + k * 0.045, 0.016); }
    const strap = mesh(new THREE.BoxGeometry(0.11, 0.03, 0.03), M.red, ped); strap.position.set(0, 0.05, 0.04);
  }

  // ---------- side consoles ----------
  // the second section of each console holds a small screen that carries its own title, so it has no printed label
  const leftLabels = ['ENGINE', '', 'LIGHTS', 'TRANSFORM'], rightLabels = ['SHIELDS', '', 'POWER', 'JUMP DRIVE'];
  const consoleScreens = [], consoles = [];
  // shield strength per side (0..1): front, right, back, left. setShields() can drive it; on its own it takes the odd hit in battle and recharges.
  const shield = { f: 0.92, r: 0.85, b: 0.95, l: 0.6 }; let shieldAuto = true, hitT = 0;
  const shieldTex = tex(512, 256, () => {});
  for (const sx of [-1, 1]) {
    const con = grp(scene, sx * 0.5, 0.5, 0.08); con.rotation.z = sx * 0.26; consoles.push({ con, sx });
    mesh(new RoundedBoxGeometry(0.36, 0.1, 1.15, 3, 0.03), M.panel, con);
    const front = mesh(new RoundedBoxGeometry(0.34, 0.18, 0.06, 2, 0.02), M.carbon, con); front.position.set(0, -0.06, 0.6);
    labelPlane(0.32, 1.1, consoleTex(sx > 0 ? leftLabels : rightLabels, sx > 0 ? 17 : 29), con, 0, 0.0505, 0);
    const top = 0.052;
    // panel 1 (front): knobs + buttons
    if (sx > 0) for (let i = 0; i < 3; i++) knob(con, 0.1 - i * 0.1, top, 0.4, 0.016);
    ['#ff3040', '#ffb020', '#40ff80', '#30d0ff'].forEach((c, i) => button(con, sx > 0 ? 0.11 - i * 0.07 : 0.125 - i * 0.055, top, 0.47, c, i !== 2));
    // right console: shield display in the space under its buttons
    if (sx < 0) {
      const sb2 = mesh(new RoundedBoxGeometry(0.2, 0.01, 0.105, 1, 0.004), M.frame, con); sb2.position.set(0.03, top + 0.003, 0.36);
      const sg2 = new THREE.PlaneGeometry(0.185, 0.09); sg2.rotateX(-Math.PI / 2); sg2.rotateY(Math.PI);
      const sm2 = new THREE.Mesh(sg2, screenMat(shieldTex)); sm2.position.set(0.03, top + 0.0095, 0.36); con.add(sm2);
    }
    // panel 2: small screen
    const st = tex(512, 256, () => {}); consoleScreens.push({ t: st, sx });
    const sb = mesh(new RoundedBoxGeometry(0.24, 0.012, 0.15, 1, 0.004), M.frame, con); sb.position.set(0, top + 0.004, 0.17);
    const sp = new THREE.PlaneGeometry(0.21, 0.105); sp.rotateX(-Math.PI / 2); sp.rotateY(Math.PI);
    const sm = new THREE.Mesh(sp, screenMat(st)); sm.position.set(0, top + 0.012, 0.17); con.add(sm);
    // panel 3: toggle switch rows
    for (let i = 0; i < 6; i++) toggle(con, 0.125 - i * 0.05, top, -0.06);
    for (let i = 0; i < 6; i++) button(con, 0.125 - i * 0.05, top, 0.0, ['#40ff80', '#ffb020', '#40ff80', '#ff3040', '#30d0ff', '#40ff80'][i], true, 0.018);
    // panel 4: guarded switches
    for (let i = 0; i < 3; i++) toggle(con, 0.09 - i * 0.09, top, -0.33, true, sx > 0 && i === 1);
    for (let i = 0; i < 3; i++) button(con, 0.09 - i * 0.09, top, -0.25, '#ff3040', false, 0.02);
  }
  const warn = button(scene, 0, 0, 0, 0xff2020, false); warn.visible = false;    // replaced by the master-caution light below

  // ---------- throttle quadrant (left) ----------
  const tq = grp(scene, 0.5, 0.575, 0.22); tq.rotation.z = 0.26;
  mesh(new RoundedBoxGeometry(0.12, 0.05, 0.34, 2, 0.015), M.frame, tq).position.y = 0.0;
  const slot = mesh(new THREE.BoxGeometry(0.02, 0.01, 0.28), M.black ?? M.rubber, tq); slot.position.y = 0.026;
  for (let k = 0; k < 8; k++) { const tick = mesh(new THREE.BoxGeometry(0.03, 0.004, 0.004), M.trim, tq); tick.position.set(0.035, 0.026, -0.12 + k * 0.035); }
  const lever = grp(tq, 0, 0.02, 0);
  mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.14, 10), M.steel, lever).position.y = 0.07;
  { const head = grp(lever, 0, 0.17, 0.0);
    const body = mesh(new THREE.CapsuleGeometry(0.035, 0.07, 6, 14), M.rubber, head); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 1.3);
    const cap = mesh(new RoundedBoxGeometry(0.11, 0.04, 0.08, 2, 0.015), M.dark, head); cap.position.y = 0.025;
    const hat = mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.012, 10), M.red, head); hat.position.set(-0.02, 0.05, 0.02);
    const slider = mesh(new RoundedBoxGeometry(0.018, 0.01, 0.03, 1, 0.003), M.steel, head); slider.position.set(0.025, 0.05, 0.0);
    button(head, -0.045, 0.04, 0.03, '#ff3040', true, 0.015); button(head, -0.045, 0.04, -0.01, '#30d0ff', true, 0.015);
    const strip = mesh(new THREE.BoxGeometry(0.1, 0.006, 0.006), M.red, head); strip.position.set(0, 0.0, 0.05); }

  // ---------- flight stick (centre) ----------
  const stick = grp(scene, 0, 0.22, 0.4);
  mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.05, 24), M.frame, stick);
  for (let k = 0; k < 4; k++) { const r = mesh(new THREE.TorusGeometry(0.075 - k * 0.012, 0.012, 8, 24), M.rubber, stick); r.rotation.x = Math.PI / 2; r.position.y = 0.035 + k * 0.022; }
  const grip = grp(stick, 0, 0.03, 0);
  mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.3, 12), M.steel, grip).position.y = 0.15;
  { const prof = [[0.0, 0], [0.03, 0.0], [0.036, 0.03], [0.033, 0.07], [0.038, 0.11], [0.036, 0.15], [0.03, 0.17], [0.0, 0.18]].map(([r, y]) => new THREE.Vector2(r, y));
    const gb = mesh(new THREE.LatheGeometry(prof, 24), M.rubber, grip); gb.position.y = 0.28; gb.scale.set(1, 1, 1.25);
    for (let k = 0; k < 4; k++) { const fg = mesh(new THREE.TorusGeometry(0.035, 0.005, 6, 16, Math.PI), M.frame, grip); fg.position.set(0, 0.31 + k * 0.025, 0.012); fg.rotation.y = Math.PI; }
    const head = mesh(new RoundedBoxGeometry(0.075, 0.04, 0.09, 2, 0.015), M.dark, grip); head.position.set(0, 0.47, 0.005);
    const trig = mesh(new RoundedBoxGeometry(0.02, 0.045, 0.02, 1, 0.006), M.red, grip); trig.position.set(0, 0.41, 0.05); trig.rotation.x = 0.3;
    const pinky = mesh(new RoundedBoxGeometry(0.03, 0.012, 0.03, 1, 0.004), M.steel, grip); pinky.position.set(0, 0.3, 0.05);
    const hat1 = mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.012, 10), M.steel, grip); hat1.position.set(0.012, 0.495, 0.01);
    const hat2 = mesh(new THREE.CylinderGeometry(0.009, 0.01, 0.01, 8), M.steel, grip); hat2.position.set(-0.02, 0.493, -0.015);
    const fireG = grp(grip, 0.0, 0.49, 0.03);
    mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.008, 12), M.trim, fireG);
    const guard = mesh(new RoundedBoxGeometry(0.03, 0.004, 0.03, 1, 0.002), M.red, fireG); guard.position.set(0, 0.012, -0.012); guard.rotation.x = -1.1; }

  // ---------- pilot: legs, boots, kneeboard, harness, ejection handle ----------
  for (const sx of [-1, 1]) {
    const hip = new THREE.Vector3(sx * 0.12, 0.5, -0.05), knee = new THREE.Vector3(sx * 0.15, 0.56, 0.42), ankle = new THREE.Vector3(sx * 0.16, 0.3, 0.76);
    const seg = (a, b, r, mat) => { const d = b.clone().sub(a), m = mesh(new THREE.CapsuleGeometry(r, d.length(), 6, 16), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m; };
    seg(hip, knee, 0.075, M.suit); seg(knee, ankle, 0.06, M.suit);
    const kp = mesh(new RoundedBoxGeometry(0.11, 0.06, 0.1, 2, 0.02), M.frame); kp.position.copy(knee).add(new THREE.Vector3(0, 0.05, 0.02));
    const stripe = seg(hip.clone().add(new THREE.Vector3(sx * 0.07, 0.02, 0)), knee.clone().add(new THREE.Vector3(sx * 0.06, 0.02, 0)), 0.012, M.red);
    const boot = mesh(new RoundedBoxGeometry(0.1, 0.1, 0.2, 2, 0.03), M.boot); boot.position.copy(ankle).add(new THREE.Vector3(0, -0.02, 0.06)); boot.rotation.x = -0.6;
    const pocket = mesh(new RoundedBoxGeometry(0.09, 0.03, 0.1, 1, 0.01), M.suit); pocket.position.copy(hip).lerp(knee, 0.55).add(new THREE.Vector3(sx * 0.06, 0.04, 0));
  }
  // kneeboard on the left thigh with the mission map
  { const kb = grp(scene, 0.15, 0.64, 0.24); kb.rotation.order = 'YXZ'; kb.rotation.set(-1.35, Math.PI, 0);
    mesh(new RoundedBoxGeometry(0.15, 0.2, 0.012, 2, 0.005), M.frame, kb);
    const mt = tex(256, 340, (g, w, h) => { g.fillStyle = '#e9e6da'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.font = 'bold 22px sans-serif'; g.fillText('MISSION', 16, 32); g.font = '18px sans-serif'; g.fillText('Destination:', 16, 64); g.fillStyle = '#c8141f'; g.font = 'bold 22px sans-serif'; g.fillText('SECULARIS 7', 16, 90); g.strokeStyle = '#333'; g.lineWidth = 2; g.beginPath(); g.arc(80, 200, 40, 0, 7); g.stroke(); g.beginPath(); g.arc(190, 250, 22, 0, 7); g.stroke(); g.setLineDash([6, 6]); g.beginPath(); g.moveTo(80, 200); g.lineTo(190, 250); g.stroke(); g.setLineDash([]); g.fillStyle = '#4a7ad8'; g.beginPath(); g.arc(190, 250, 21, 0, 7); g.fill(); g.fillStyle = '#222'; g.font = '16px sans-serif'; g.fillText('EARTH', 50, 260); g.fillText('ice prison', 150, 295); for (let i = 0; i < 4; i++) { g.fillStyle = ['#c8141f', '#3b6bd8', '#e8b70e', '#40a050'][i]; g.fillRect(20 + i * 30, 110, 24, 24); } g.fillStyle = '#222'; g.fillText('find all 4!', 145, 128); });
    const p = mesh(new THREE.PlaneGeometry(0.13, 0.17), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.8 }), kb); p.position.z = 0.007;
    const clip = mesh(new RoundedBoxGeometry(0.06, 0.02, 0.015, 1, 0.004), M.steel, kb); clip.position.set(0, 0.095, 0.01); }
  // harness straps from the shoulders to the buckle, seat bolsters
  for (const sx of [-1, 1]) {
    const pts = [new THREE.Vector3(sx * 0.13, 0.92, -0.08), new THREE.Vector3(sx * 0.1, 0.8, 0.02), new THREE.Vector3(sx * 0.04, 0.62, 0.05)];
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.018, 4), M.red).scale.set(1, 1, 1);
    const lap = [new THREE.Vector3(sx * 0.22, 0.5, -0.02), new THREE.Vector3(sx * 0.12, 0.6, 0.05), new THREE.Vector3(sx * 0.02, 0.61, 0.06)];
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lap), 16, 0.016, 4), M.red);
    const bol = mesh(new RoundedBoxGeometry(0.1, 0.36, 0.5, 3, 0.04), M.carbon); bol.position.set(sx * 0.3, 0.55, -0.05);
    const pad = mesh(new RoundedBoxGeometry(0.07, 0.3, 0.42, 3, 0.03), M.suit); pad.position.set(sx * 0.25, 0.58, -0.05);
  }
  { const buckle = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.015, 24), M.steel); buckle.position.set(0, 0.62, 0.07); buckle.rotation.x = Math.PI / 2 - 0.5;
    const bc = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.018, 16), M.red); bc.position.set(0, 0.625, 0.08); bc.rotation.x = Math.PI / 2 - 0.5;
    const ej = []; for (let a = 0; a <= Math.PI; a += 0.2) ej.push(new THREE.Vector3(Math.cos(a) * 0.06, 0.5 + Math.sin(a) * 0.05, 0.2));
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ej), 20, 0.012, 8), M.yellow); }

  // ---------- dashboard: centre panel + two angled wing panels ----------
  const dashC = grp(scene, 0, 0.73, 0.96); YXZ(dashC, -0.5, Math.PI);
  mesh(new RoundedBoxGeometry(0.66, 0.46, 0.12, 3, 0.04), M.panel, dashC);
  screen(dashC, 0, 0.04, 0.44, 0.28);                                          // S[0] radar (centre)
  for (let i = 0; i < 6; i++) button(dashC, -0.2 + i * 0.08, -0.2, 0.07, ['#40ff80', '#30d0ff', '#ffb020', '#ffb020', '#30d0ff', '#40ff80'][i]).rotation.x = Math.PI / 2;
  const caution = mesh(new RoundedBoxGeometry(0.09, 0.04, 0.02, 1, 0.006), new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2020, emissiveIntensity: 0 }), dashC); caution.position.set(0, 0.215, 0.07);
  const wings = [];
  for (const sx of [1, -1]) {
    const w = grp(scene, sx * 0.5, 0.71, 0.84); YXZ(w, -0.42, Math.PI + sx * 0.55);
    mesh(new RoundedBoxGeometry(0.42, 0.48, 0.1, 3, 0.04), M.panel, w);
    screen(w, 0, 0.08, 0.32, 0.21);                                           // S[1] left status, S[2] right weapons
    gauge(w, -0.1, -0.15, 0.06, 0.05, sx > 0 ? 'FUEL' : 'PWR', '#ff3040');
    gauge(w, 0.0, -0.15, 0.06, 0.05, sx > 0 ? 'ENG L' : 'ENG R', '#ffb020');
    knob(w, 0.13, -0.15, 0.05, 0.02).rotation.set(Math.PI / 2, 0, 0);
    wings.push(w);
  }
  // re-order so S[0] = left status, S[1] = centre radar, S[2] = right weapons (what drawScreens expects)
  S.splice(0, 3, S[1], S[0], S[2]);
  // glareshield hood with a lit lip, and the upfront control panel
  { const sh = new THREE.Shape(); sh.moveTo(-0.04, 0.0); sh.quadraticCurveTo(-0.05, 0.05, 0.02, 0.07); sh.lineTo(0.3, 0.06); sh.lineTo(0.32, 0.0); sh.closePath();
    const gs = new THREE.ExtrudeGeometry(sh, { depth: 1.56, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3 });
    gs.rotateY(-Math.PI / 2); gs.translate(0.78, 0, 0);
    const hood = mesh(gs, M.carbon); hood.position.set(0, 0.965, 0.84);
    const lip = mesh(new THREE.BoxGeometry(1.5, 0.012, 0.012), M.trim); lip.position.set(0, 0.96, 0.82);
    const flood = new THREE.SpotLight(0xffd8c8, 2.5, 1.2, 1.1, 0.6, 2); flood.position.set(0, 0.94, 0.86); flood.target.position.set(0, 0.6, 0.95); scene.add(flood, flood.target); }
  const ufcp = grp(scene, 0, 1.05, 0.92); YXZ(ufcp, -1.0, Math.PI);
  mesh(new RoundedBoxGeometry(0.26, 0.13, 0.04, 2, 0.012), M.frame, ufcp);
  const ufT = tex(512, 96, () => {}); const uf = mesh(new THREE.PlaneGeometry(0.22, 0.04), screenMat(ufT), ufcp); uf.position.set(0, 0.035, 0.021);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) { const k = mesh(new RoundedBoxGeometry(0.028, 0.02, 0.012, 1, 0.004), new THREE.MeshStandardMaterial({ color: 0x111, emissive: 0xffe0c0, emissiveIntensity: 0.35 }), ufcp); k.position.set(-0.09 + c * 0.036, -0.012 - r * 0.028, 0.024); }
  // HUD: projected onto the canopy glass ahead (no combiner, so Artemis's pad has the centre of the glare shield)
  ufcp.position.set(0, 0.985, 0.8); ufcp.scale.setScalar(0.8);
  const hudTex = tex(1024, 680, () => {});
  const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.29 * 2.3, 0.19 * 2.3), new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  hud.position.set(0, 1.27, 2.05); hud.rotation.set(-0.05, Math.PI, 0); hud.renderOrder = 5; scene.add(hud);
  // canopy-bow mirrors: left out in the game build so nothing blocks the forward view (Ryan's rule)
  for (const sx of []) { const m = grp(scene, sx * 0.3, 1.2 - Math.abs(sx) * 0.08, 1.42); const mm = mesh(new RoundedBoxGeometry(0.16, 0.05, 0.015, 1, 0.006), M.frame, m); const gl = mesh(new THREE.PlaneGeometry(0.145, 0.038), new THREE.MeshStandardMaterial({ color: 0x9aa4b4, metalness: 1, roughness: 0.05 }), m); gl.position.z = -0.009; gl.rotation.y = Math.PI; m.rotation.x = -0.2; m.rotation.y = -sx * 0.25;
    const arm = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 6), M.steel, m); arm.position.set(0, 0.045, 0.01); }
  const accentL = new THREE.PointLight(0xff2030, 0.6, 1.2, 2); accentL.position.set(0.5, 0.8, 0.1); scene.add(accentL);
  const accentR = new THREE.PointLight(0xff2030, 0.6, 1.2, 2); accentR.position.set(-0.5, 0.8, 0.1); scene.add(accentR);

  // ---------- Dad's model steamship on the left window sill ----------
  const steam = buildSteamship(THREE); steam.scale.setScalar(0.2); steam.position.set(0.715, 0.822, 0.45); steam.rotation.y = Math.PI / 2; scene.add(steam);   // on the left window sill
  // ---------- Artemis on her projector pad, on the right window sill (keeps the view and the dials clear) ----------
  const conR = consoles.find(c => c.sx < 0).con;
  const holo = new THREE.Group(); holo.position.set(-0.135, 0.052, 0.42); conR.add(holo);   // flush on the console top, where the Shields knobs were
  const glowMat = (c, o) => new THREE.MeshStandardMaterial({ color: 0x021018, emissive: c, emissiveIntensity: o, metalness: 0.4, roughness: 0.3 });
  // slim rectangular projector: housing, glowing emitter window, edge light strips, corner screws
  mesh(new RoundedBoxGeometry(0.06, 0.018, 0.17, 2, 0.006), M.frame, holo).position.y = 0.009;
  const lens = mesh(new THREE.BoxGeometry(0.032, 0.004, 0.13), glowMat(0x40d0ff, 0.6), holo); lens.position.y = 0.021;
  const padRings = [];
  for (const x of [-0.022, 0.022]) { const t = mesh(new THREE.BoxGeometry(0.004, 0.003, 0.14), glowMat(0x60e0ff, 3), holo); t.position.set(x, 0.0195, 0); padRings.push(t); }
  for (const x of [-0.022, 0.022]) for (const z of [-0.075, 0.075]) screw(holo, x, 0.019, z);
  const fig = new THREE.Group(); fig.position.y = 0.022; fig.rotation.z = 0.26; holo.add(fig);   // undo the console's tilt so she stands upright
  // light beam: a flattened, rectangular cone rising from the emitter
  const coneT = tex(64, 256, (c, w, h) => { const g = c.createLinearGradient(0, h, 0, 0); g.addColorStop(0, 'rgba(120,220,255,0.9)'); g.addColorStop(0.25, 'rgba(90,200,255,0.35)'); g.addColorStop(1, 'rgba(60,180,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 4) { c.fillStyle = 'rgba(160,240,255,0.12)'; c.fillRect(x, 0, 1, h); } });
  const holoMat = new THREE.MeshBasicMaterial({ map: coneT, color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const bg = new THREE.CylinderGeometry(0.06, 0.045, 0.2, 4, 1, true); bg.rotateY(Math.PI / 4); bg.scale(0.4, 1, 1.35);
  const beam = new THREE.Mesh(bg, holoMat); beam.position.y = 0.1; fig.add(beam);
  const glowT = tex(128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(140,230,255,0.9)'); g.addColorStop(0.5, 'rgba(60,180,255,0.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.22), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.022; holo.add(pool);
  // motes drifting up the beam
  const NM = 60, MH = 0.2, moteP = new Float32Array(NM * 3), moteS = [];
  for (let i = 0; i < NM; i++) { const a = Math.random() * 6.283, r = Math.random() * 0.05; moteS.push({ a, r, y: Math.random() * MH, v: 0.02 + Math.random() * 0.04 }); }
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(moteP, 3)), new THREE.PointsMaterial({ color: 0x9feaff, size: 0.003, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  fig.add(motes);
  const artemis = buildArtemisCard(THREE); artemis.group.scale.setScalar(0.18); artemis.group.position.y = 0.002; fig.add(artemis.group);
  const holoLight = new THREE.PointLight(0x40c8ff, 0.25, 0.2, 2); holoLight.position.set(0, 0.05, 0); fig.add(holoLight);
  const faceLight = new THREE.SpotLight(0xfff0e0, 0, 1.2, 0.5, 0.6, 2); faceLight.position.set(-0.15, 1.3, 0.15); faceLight.target = holo; scene.add(faceLight);
  let artemisMood = 'holo';


  // ---------- screen and HUD drawing ----------
  const blips = Array.from({ length: 6 }, () => ({ a: Math.random() * 7, r: 0.3 + Math.random() * 0.6, s: (Math.random() - 0.5) * 0.4 }));
  function drawScreens(t, m) {
    const travel = m > 0.5, col = travel ? '#5fe0ff' : '#ff4a4a', soft = travel ? 'rgba(95,224,255,' : 'rgba(255,74,74,';
    const font = (s, b = 'bold') => `${b} ${s}px "Chakra Petch", sans-serif`;
    const frame = (g, w, h, title) => {
      g.fillStyle = '#04060a'; g.fillRect(0, 0, w, h);
      g.strokeStyle = soft + '0.08)'; g.lineWidth = 1; for (let y = 0; y < h; y += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = col; g.font = font(26); g.fillText(title, 18, 36);
      g.fillStyle = soft + '0.5)'; g.fillRect(18, 46, w - 36, 2);
    };
    // left: ship status
    {
      const c = S[0].image, g = c.getContext('2d'), w = c.width, h = c.height;
      frame(g, w, h, 'SHIP STATUS');
      g.save(); g.translate(130, 200); g.strokeStyle = col; g.lineWidth = 3; g.beginPath();
      const sw = lerp(-0.62, 0.55, m);
      g.moveTo(0, -90); g.lineTo(14, -20); g.lineTo(14 + 70 * Math.cos(sw), -10 + 70 * Math.sin(sw) * 0.9); g.lineTo(16 + 70 * Math.cos(sw), 20 + 70 * Math.sin(sw) * 0.9); g.lineTo(16, 60); g.lineTo(-16, 60); g.lineTo(-16 - 70 * Math.cos(sw), 20 + 70 * Math.sin(sw) * 0.9); g.lineTo(-14 - 70 * Math.cos(sw), -10 + 70 * Math.sin(sw) * 0.9); g.lineTo(-14, -20); g.closePath(); g.stroke();
      g.strokeStyle = soft + `${0.4 + 0.3 * Math.sin(t * 3)})`; g.lineWidth = 4; g.beginPath(); g.ellipse(0, 0, 105, 120, 0, 0, 7); g.stroke();
      g.restore();
      g.font = font(22); g.fillStyle = '#e8e8ee';
      g.fillText('SHIELDS', 270, 100); g.fillText('HULL', 270, 180); g.fillText('COG', 270, 260);
      g.fillStyle = soft + '0.25)'; g.fillRect(270, 112, 220, 18); g.fillRect(270, 192, 220, 18);
      g.fillStyle = col; g.fillRect(270, 112, 220 * (shield.f + shield.r + shield.b + shield.l) / 4, 18); g.fillRect(270, 192, 220 * 0.76, 18);
      g.fillStyle = '#ffb347'; g.font = font(20); g.fillText('NEEDS FITTING', 270, 290);
      S[0].needsUpdate = true;
    }
    // centre: radar
    {
      const c = S[1].image, g = c.getContext('2d'), w = c.width, h = c.height;
      frame(g, w, h, travel ? 'NAV  ·  SECULARIS 7' : 'RADAR');
      const cx = w / 2, cy = 196, R = 130;
      g.strokeStyle = soft + '0.45)'; g.lineWidth = 2;
      for (const k of [0.33, 0.66, 1]) { g.beginPath(); g.arc(cx, cy, R * k, 0, 7); g.stroke(); }
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      const a = t * 2.2; const gr = g.createConicGradient ? g.createConicGradient(a - 0.8, cx, cy) : null;
      if (gr) { gr.addColorStop(0, soft + '0)'); gr.addColorStop(0.12, soft + '0.45)'); gr.addColorStop(0.125, soft + '0)'); gr.addColorStop(1, soft + '0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); }
      if (!travel) for (const b of blips) { b.a += b.s * 0.02; const x = cx + Math.cos(b.a) * b.r * R, y = cy + Math.sin(b.a) * b.r * R; g.fillStyle = '#ffb020'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
      else { g.fillStyle = '#5fe0ff'; g.beginPath(); g.arc(cx + 70, cy - 80, 8, 0, 7); g.fill(); g.setLineDash([8, 8]); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 70, cy - 80); g.stroke(); g.setLineDash([]); }
      g.fillStyle = '#e8e8ee'; g.beginPath(); g.moveTo(cx, cy - 10); g.lineTo(cx + 7, cy + 8); g.lineTo(cx - 7, cy + 8); g.fill();
      S[1].needsUpdate = true;
    }
    // right: weapons or jump drive
    {
      const c = S[2].image, g = c.getContext('2d'), w = c.width, h = c.height;
      frame(g, w, h, travel ? 'JUMP DRIVE' : 'WEAPONS');
      g.font = font(22);
      if (!travel) {
        const rows = [['NOSE LASERS', 1], ['CLAW CANNON L', 0.6 + 0.4 * Math.abs(Math.sin(t))], ['CLAW CANNON R', 0.6 + 0.4 * Math.abs(Math.cos(t))], ['TOP TURRET', 1]];
        rows.forEach(([n, v], i) => { g.fillStyle = '#e8e8ee'; g.fillText(n, 22, 96 + i * 62); g.fillStyle = soft + '0.25)'; g.fillRect(22, 108 + i * 62, 468, 14); g.fillStyle = v > 0.98 ? col : '#ffb020'; g.fillRect(22, 108 + i * 62, 468 * v, 14); });
      } else {
        const ch = (t * 0.15) % 1;
        g.fillStyle = '#e8e8ee'; g.fillText('CHARGING', 22, 100);
        g.fillStyle = soft + '0.25)'; g.fillRect(22, 116, 468, 30); g.fillStyle = col; g.fillRect(22, 116, 468 * ch, 30);
        g.fillStyle = '#e8e8ee'; g.font = font(56); g.fillText(`${Math.floor(ch * 100)}%`, 22, 230);
        g.font = font(20); g.fillStyle = soft + '0.9)'; g.fillText('TRAVEL MODE ONLY', 22, 290);
      }
      S[2].needsUpdate = true;
    }
    // HUD
    {
      const c = hudTex.image, g = c.getContext('2d'), w = c.width, h = c.height;
      g.clearRect(0, 0, w, h);
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3; g.font = font(24);
      const cx = w / 2, cy = h / 2;
      if (!travel) {
        g.beginPath(); g.arc(cx, cy, 34, 0, 7); g.stroke();
        for (const a of [0, 1, 2, 3]) { const an = a * Math.PI / 2 + t * 0.5; g.beginPath(); g.moveTo(cx + Math.cos(an) * 44, cy + Math.sin(an) * 44); g.lineTo(cx + Math.cos(an) * 62, cy + Math.sin(an) * 62); g.stroke(); }
        g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill();
      } else {
        g.beginPath(); g.moveTo(cx - 60, cy); g.lineTo(cx - 20, cy); g.lineTo(cx, cy + 14); g.lineTo(cx + 20, cy); g.lineTo(cx + 60, cy); g.stroke();
      }
      for (let k = -2; k <= 2; k++) if (k) { const y = cy + k * 70; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(cx - 200, y); g.lineTo(cx - 120, y); g.moveTo(cx + 120, y); g.lineTo(cx + 200, y); g.stroke(); g.fillText(`${-k * 10}`, cx + 210, y + 8); g.globalAlpha = 1; }
      g.fillText(travel ? 'TRAVEL MODE' : 'BATTLE MODE', 40, 50);
      g.textAlign = 'right'; g.fillText(`SPD ${Math.round(travel ? 2400 + Math.sin(t) * 30 : 620 + Math.sin(t * 2) * 15)}`, w - 40, 50); g.textAlign = 'left';
      g.strokeRect(40, h - 70, 160, 14); g.fillRect(40, h - 70, 160 * (travel ? 0.95 : 0.6), 14); g.fillText('THROTTLE', 40, h - 82);
      hudTex.needsUpdate = true;
    }
  }

  // small console screens and the upfront panel readout
  // the Shields console display: the Red Comet from above inside four shield arcs, coloured by strength
  function drawShield(t, m) {
    const c = shieldTex.image, g = c.getContext('2d'), w = c.width, h = c.height, travel = m > 0.5;
    g.fillStyle = '#04060a'; g.fillRect(0, 0, w, h);
    const avg = (shield.f + shield.r + shield.b + shield.l) / 4;
    g.font = 'bold 28px sans-serif'; g.fillStyle = travel ? '#5fe0ff' : '#ff4a4a'; g.fillText('SHIELDS', 16, 38);
    g.font = 'bold 44px sans-serif'; g.fillStyle = '#e8e8ee'; g.fillText(Math.round(avg * 100) + '%', 16, 100);
    const sides = [['FRONT', shield.f], ['RIGHT', shield.r], ['BACK', shield.b], ['LEFT', shield.l]];
    g.font = '18px monospace';
    sides.forEach(([n, v], i) => { g.fillStyle = v > 0.6 ? '#40ff80' : v > 0.3 ? '#ffb020' : '#ff3040'; g.fillText(n.padEnd(6) + String(Math.round(v * 100)).padStart(3) + '%', 16, 140 + i * 28); });
    // ship silhouette (nose up) and the four arcs around it
    const cx = 370, cy = 130, sw = lerp(-0.62, 0.55, m);
    g.save(); g.translate(cx, cy); g.strokeStyle = '#d8dae2'; g.lineWidth = 3; g.beginPath();
    g.moveTo(0, -52); g.lineTo(8, -12); g.lineTo(8 + 40 * Math.cos(sw), -6 + 40 * Math.sin(sw) * 0.9); g.lineTo(9 + 40 * Math.cos(sw), 12 + 40 * Math.sin(sw) * 0.9); g.lineTo(9, 34); g.lineTo(-9, 34);
    g.lineTo(-9 - 40 * Math.cos(sw), 12 + 40 * Math.sin(sw) * 0.9); g.lineTo(-8 - 40 * Math.cos(sw), -6 + 40 * Math.sin(sw) * 0.9); g.lineTo(-8, -12); g.closePath(); g.stroke();
    const arcs = [[shield.f, -Math.PI / 2], [shield.r, 0], [shield.b, Math.PI / 2], [shield.l, Math.PI]];
    for (const [v, a] of arcs) {
      const col = v > 0.6 ? '64,255,128' : v > 0.3 ? '255,176,32' : '255,48,64';
      const flick = v < 0.3 ? 0.4 + 0.6 * Math.abs(Math.sin(t * 14)) : 1;
      g.lineWidth = 12; g.lineCap = 'round';
      g.strokeStyle = `rgba(${col},0.15)`; g.beginPath(); g.arc(0, 0, 92, a - 0.62, a + 0.62); g.stroke();       // empty track
      g.strokeStyle = `rgba(${col},${0.95 * flick})`; g.beginPath(); g.arc(0, 0, 92, a - 0.62 * v, a + 0.62 * v); g.stroke();   // what is left
    }
    g.restore();
    shieldTex.needsUpdate = true;
  }
  function drawSmall(t, m) {
    const travel = m > 0.5, col = travel ? '#5fe0ff' : '#ff4a4a';
    for (const cs of consoleScreens) {
      const c = cs.t.image, g = c.getContext('2d'), w = c.width, h = c.height;
      g.fillStyle = '#04060a'; g.fillRect(0, 0, w, h);
      g.font = 'bold 30px sans-serif'; g.fillStyle = col;
      if (cs.sx > 0) {
        g.fillText('ARTEMIS', 16, 40);
        g.strokeStyle = '#60d8ff'; g.lineWidth = 4; g.beginPath();
        for (let x = 0; x < w - 32; x += 4) { const y = 150 + Math.sin(x * 0.05 + t * 8) * 40 * Math.sin(t * 2.3 + x * 0.01) * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.3))); x ? g.lineTo(16 + x, y) : g.moveTo(16, y); }
        g.stroke(); g.fillStyle = '#d8dae2'; g.font = '24px sans-serif'; g.fillText('family band: synced', 16, 236);
      } else {
        g.fillText('SYSTEMS', 16, 40); g.font = '22px monospace';
        const lines = ['GRAV  OK', 'O2    98%', 'TEMP  21C', travel ? 'JUMP  READY' : 'ARMS  HOT', 'COG   CHECK'];
        lines.forEach((l, i) => { g.fillStyle = i === 4 ? '#ffb347' : '#d8dae2'; g.fillText(l, 16, 80 + i * 34); });
        g.fillStyle = col; g.fillRect(300, 80, 180 * (0.5 + 0.5 * Math.sin(t)), 14);
      }
      cs.t.needsUpdate = true;
    }
    const c = ufT.image, g = c.getContext('2d');
    g.fillStyle = '#04060a'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = col; g.font = 'bold 56px monospace'; g.fillText(travel ? 'NAV  SEC-7' : 'COMM 121.5', 20, 70);
    ufT.needsUpdate = true;
  }

  // ---------- update ----------
  let T = 0, acc = 0;
  const buttons = []; scene.traverse(o => { if (o.userData && o.userData.blink) buttons.push(o); });
  const trimRed = new THREE.Color(0xff2030), trimCyan = new THREE.Color(0x30c8ff);
  function update(dt, m, look) {
    T += dt; acc += dt;
    if (acc > 1 / 15) { acc = 0; drawScreens(T, m); drawSmall(T, m); drawShield(T, m); }
    camera.rotation.order = 'YXZ';
    camera.rotation.y = Math.PI + look.yaw; camera.rotation.x = look.pitch;      // +z is forward
    const shake = 0.0015 * (1 + m * 2);
    camera.position.set(Math.sin(T * 31) * shake, 1.1 + Math.sin(T * 27) * shake, 0);
    grip.rotation.set(look.stickY * 0.25, 0, -look.stickX * 0.3);
    lever.rotation.x = lerp(-0.2, 0.5, m);
    M.trim.emissive.copy(trimRed).lerp(trimCyan, m);
    accent.color.copy(trimRed).lerp(trimCyan, m);
    for (const b of buttons) b.material.emissiveIntensity = (Math.sin(T * 4 + b.position.z * 20) > 0.3) ? 1.8 : 0.1;
    for (const b of blinkers) b.material.emissiveIntensity = (Math.sin(T * 3 + b.position.x * 40) > 0.2) ? 1.6 : 0.08;
    for (const n of needles) n.needle.rotation.z = 0.8 - (n.base * 1.4 + Math.sin(T * n.sp) * 0.06 + m * 0.4) ;
    caution.material.emissiveIntensity = (m < 0.5 && (T % 1.2) < 0.6) ? 2.5 : 0.05;
    accentL.color.copy(accent.color); accentR.color.copy(accent.color);
    warn.material.emissiveIntensity = (m < 0.5 && (T % 1) < 0.5) ? 3 : 0.05;
    // Artemis: hologram flicker
    artemis.update(dt, artemisMood, camera);
    if (shieldAuto) {
      hitT -= dt;
      if (m < 0.5 && hitT <= 0) { const k = 'frbl'[Math.random() * 4 | 0]; shield[k] = Math.max(0.05, shield[k] - 0.15 - Math.random() * 0.2); hitT = 2 + Math.random() * 3; }
      for (const k of 'frbl') shield[k] = Math.min(1, shield[k] + dt * 0.03);
    }
    holoLight.intensity = artemisMood === 'solid' ? 0 : 0.25;
    faceLight.intensity = artemisMood === 'solid' ? 0.9 : 0;
    holoMat.opacity = artemisMood === 'solid' ? 0.15 : 0.45 + Math.random() * 0.05;
    padRings.forEach((r, i) => { r.material.emissiveIntensity = 1.2 + Math.sin(performance.now() / 300 + i) * 0.5; });
    for (let i = 0; i < NM; i++) { const m = moteS[i]; m.y += m.v * dt; if (m.y > MH) m.y = 0; const rr = m.r * (1 + m.y * 2); moteP[i * 3] = Math.cos(m.a + m.y * 3) * rr * 0.4; moteP[i * 3 + 1] = 0.005 + m.y; moteP[i * 3 + 2] = Math.sin(m.a + m.y * 3) * rr * 1.3; }
    motes.geometry.attributes.position.needsUpdate = true;
    earth.rotation.y += dt * 0.01;
  }
  update(0, 0, { yaw: 0, pitch: 0, stickX: 0, stickY: 0 });
  return { scene, camera, update, setMood: md => { artemisMood = md; }, setShields: (f, r, b, l) => { shieldAuto = false; Object.assign(shield, { f, r, b, l }); } };
}
