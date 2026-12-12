// ============================================================
//  DUNE COLOSSUS, Grainwraith boss (original design, from Ryan's Gemini concept)
//  buildColossus(THREE) -> { group, update(dt), slam(), roar() }
//  A hunched giant of stacked sandstone boulders: huge shoulders, long arms ending in
//  boulder fists, short thick legs, a small head with a crown of rock spikes, ember eyes,
//  a jaw of stone teeth, and a lava heart cracking through the chest. Sand pours off it.
//  Faces +z, about 5 units tall, feet at y = 0.
// ============================================================
import { mergeStatic, dropLights } from './merge.js';
export function buildColossus(THREE, opts = {}) {
  const group = new THREE.Group();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerp = THREE.MathUtils.lerp;
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---------- textures ----------
  const canvasTex = (w, h, draw, srgb = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  };
  const stoneDraw = (g, w, h) => {
    g.fillStyle = '#c4c0b8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) { const v = 140 + rnd() * 100 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 14},0.22)`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 8 + rnd() * 50, 6 + rnd() * 30, rnd() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(60,50,40,${0.2 + rnd() * 0.3})`; g.lineWidth = 1 + rnd() * 1.5; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 50; y += (rnd() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 12000; i++) { const v = rnd() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},0.16)`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
  };
  const stoneT = canvasTex(512, 512, stoneDraw), stoneB = canvasTex(512, 512, stoneDraw, false);
  const crackT = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.lineCap = 'round'; g.lineJoin = 'round';
    const crack = (x, y, a, len, wd) => { g.beginPath(); g.moveTo(x, y);
      for (let i = 0; i < len; i++) { a += (rnd() - 0.5) * 1.2; x += Math.cos(a) * 16; y += Math.sin(a) * 16; g.lineTo(x, y); if (rnd() < 0.15 && wd > 1.5) crack(x, y, a + (rnd() < 0.5 ? 1 : -1), len / 2 | 0, wd * 0.6); }
      g.strokeStyle = '#ffa040'; g.lineWidth = wd; g.shadowColor = '#ff5010'; g.shadowBlur = 8; g.stroke(); };
    for (let i = 0; i < 9; i++) crack(rnd() * w, rnd() * h, rnd() * 6.28, 10 + rnd() * 12, 3 + rnd() * 3);
  });
  const M = {
    light: new THREE.MeshStandardMaterial({ color: 0xd6bc93, map: stoneT, bumpMap: stoneB, bumpScale: 3, roughness: 0.95, flatShading: true }),
    mid: new THREE.MeshStandardMaterial({ color: 0xae9270, map: stoneT, bumpMap: stoneB, bumpScale: 3, roughness: 0.95, flatShading: true }),
    dark: new THREE.MeshStandardMaterial({ color: 0x80664a, map: stoneT, bumpMap: stoneB, bumpScale: 3, roughness: 0.9, flatShading: true }),
    hot: new THREE.MeshStandardMaterial({ color: 0x9c8a74, map: stoneT, bumpMap: stoneB, bumpScale: 3, roughness: 0.9, flatShading: true, emissive: 0xff6a18, emissiveMap: crackT, emissiveIntensity: 2.2 }),
    core: new THREE.MeshStandardMaterial({ color: 0x3a2c1e, roughness: 1 }),
    ember: new THREE.MeshStandardMaterial({ color: 0x401000, emissive: 0xff7a1a, emissiveIntensity: 2, toneMapped: false }),
    eye: new THREE.MeshStandardMaterial({ color: 0x401000, emissive: 0xffa040, emissiveIntensity: 4, toneMapped: false }),
  };
  const stones = [M.light, M.light, M.mid, M.mid, M.dark];
  const mesh = (geo, mat, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const hash = (x, y, z, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 17.3) * 43758.5453; return v - Math.floor(v); };
  // chipped boulder: subdivided box, rounded, nudged by a position hash; optional taper toward +z (spikes)
  function rock(sx, sy, sz, rough = 0.18, taper = 0) {
    const s = rnd() * 100, g = new THREE.BoxGeometry(1, 1, 1, 4, 4, 3), p = g.attributes.position, v = new THREE.Vector3(), rnd0 = taper ? 0.3 : 0.7; rough = Math.min(rough, 0.12) * 0.6;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const kx = Math.round(v.x * 100), ky = Math.round(v.y * 100), kz = Math.round(v.z * 100);
      v.lerp(v.clone().normalize().multiplyScalar(0.62), rnd0).add(V(hash(kx, ky, kz, s) - 0.5, hash(ky, kz, kx, s + 1) - 0.5, hash(kz, kx, ky, s + 2) - 0.5).multiplyScalar(rough));
      if (taper) { const t = v.z + 0.5; v.x *= 1 - taper * t; v.y *= 1 - taper * t; }
      p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
    }
    g.computeVertexNormals(); return g;
  }
  const Z = V(0, 0, 1);
  // a body mass: dark core ellipsoid covered by boulders spread over its surface
  function mass(parent, c, r, n, size, matFor = () => stones[rnd() * stones.length | 0]) {
    const core = mesh(new THREE.SphereGeometry(1, 20, 14), M.core, parent); core.position.copy(c); core.scale.set(r.x * 0.92, r.y * 0.92, r.z * 0.92);
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996;
      const d = V(Math.cos(a) * rr, y, Math.sin(a) * rr), p = c.clone().add(V(d.x * r.x, d.y * r.y, d.z * r.z).multiplyScalar(0.94));
      const s = size * (0.75 + rnd() * 0.5);
      const m = mesh(rock(s * (1.1 + rnd() * 0.4), s * (0.9 + rnd() * 0.4), s * 0.6), matFor(p, d), parent);
      m.position.copy(p); m.quaternion.setFromUnitVectors(Z, d.normalize()); m.rotateZ(rnd() * 3); m.rotateX((rnd() - 0.5) * 0.25);
    }
  }
  // a limb along local -y: core cylinder plus rings of slabs; radius goes r0 -> r1
  function limb(parent, len, r0, r1) {
    const core = mesh(new THREE.CylinderGeometry(r0 * 0.85, r1 * 0.85, len, 12), M.core, parent); core.position.y = -len / 2;
    const rings = Math.max(2, Math.round(len / (Math.min(r0, r1) * 0.95)));
    for (let i = 0; i < rings; i++) {
      const t = (i + 0.5) / rings, r = lerp(r0, r1, t), n = 6 + (r > 0.45 ? 1 : 0);
      for (let j = 0; j < n; j++) {
        const a = (j + (i % 2) * 0.5) / n * Math.PI * 2 + rnd() * 0.3;
        const m = mesh(rock(r * 1.1, len / rings * 1.2, r * 0.65), stones[rnd() * stones.length | 0], parent);
        m.position.set(Math.cos(a) * r * 0.74, -t * len, Math.sin(a) * r * 0.8); m.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); m.rotateZ((rnd() - 0.5) * 0.3);
      }
    }
  }
  // spikes: tapered rocks pointing along +z of their own frame
  const spike = (parent, pos, dir, len, w, mat = M.light) => { const m = mesh(rock(w, w * 0.8, len, 0.12, 0.9), mat, parent); m.position.copy(pos).addScaledVector(dir, len * 0.45); m.quaternion.setFromUnitVectors(Z, dir.clone().normalize()); return m; };

  // ---------- skeleton ----------
  const hips = new THREE.Group(); hips.position.set(0, 1.85, 0); group.add(hips);
  const torso = new THREE.Group(); torso.rotation.x = 0.38; hips.add(torso);
  mass(hips, V(0, 0, 0), V(0.85, 0.5, 0.65), 22, 0.42);
  // legs: short, thick, planted wide
  const legs = [];
  for (const s of [-1, 1]) {
    const thigh = new THREE.Group(); thigh.position.set(s * 0.7, -0.05, 0); thigh.rotation.set(-0.25, 0, s * 0.28); hips.add(thigh); legs.push(thigh);
    limb(thigh, 0.95, 0.5, 0.45);
    const shin = new THREE.Group(); shin.position.y = -0.95; shin.rotation.set(0.38, 0, -s * 0.2); thigh.add(shin);
    mass(shin, V(0, -0.05, 0.05), V(0.45, 0.4, 0.45), 14, 0.36);   // knee
    limb(shin, 0.85, 0.46, 0.5);
    mass(shin, V(0, -0.95, 0.2), V(0.5, 0.25, 0.65), 12, 0.36);    // foot, sunk in the sand
  }
  // torso: belly, big chest, lava heart
  mass(torso, V(0, 0.55, 0.02), V(0.9, 0.55, 0.68), 30, 0.4);
  const heartPos = V(0, 1.45, 0.78);
  mass(torso, V(0, 1.5, 0.05), V(1.3, 0.85, 0.82), 60, 0.48, (p) => p.distanceTo(heartPos) < 0.75 ? M.hot : stones[rnd() * stones.length | 0]);
  const heart = mesh(new THREE.SphereGeometry(0.19, 20, 14), M.ember, torso); heart.position.copy(heartPos).add(V(0, 0, 0.06));
  const heartCore = mesh(new THREE.SphereGeometry(0.12, 16, 10), new THREE.MeshBasicMaterial({ color: 0xfff0b0, toneMapped: false }), torso); heartCore.position.copy(heart.position).add(V(0, 0, 0.12));
  const heartLight = new THREE.PointLight(0xff6a18, 3, 4, 2); heartLight.position.copy(heartPos).add(V(0, 0, 0.5)); torso.add(heartLight);
  // ember veins spreading from the heart
  for (let k = 0; k < 7; k++) {
    const pts = [heartPos.clone()]; let p = heartPos.clone(), a = k / 7 * Math.PI * 2;
    for (let i = 0; i < 5; i++) { a += (rnd() - 0.5) * 0.8; p = p.clone().add(V(Math.cos(a) * 0.16, Math.sin(a) * 0.16, -0.02)); pts.push(p.clone().setZ(p.z + 0.12)); }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.022, 5), M.ember, torso);
  }
  // shoulders and back spikes
  for (const s of [-1, 1]) mass(torso, V(s * 1.45, 1.95, -0.05), V(0.72, 0.62, 0.7), 26, 0.42);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) spike(torso, V(s * (1.2 + k * 0.28), 2.4 - k * 0.12, -0.15 - k * 0.05), V(s * 0.4, 1, -0.3), 0.45 + rnd() * 0.25, 0.26, k % 2 ? M.mid : M.light);
  for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.32, y = 2.15 - Math.abs(i - 3) * 0.12; spike(torso, V(x, y, -0.45), V(x * 0.3, 1, -0.7), 0.55 + rnd() * 0.4, 0.28, i % 2 ? M.mid : M.light); }

  // ---------- head ----------
  const neck = new THREE.Group(); neck.position.set(0, 2.15, 0.62); neck.rotation.x = -0.4; torso.add(neck);
  const head = new THREE.Group(); head.scale.setScalar(1.55); head.position.set(0, -0.15, 0.05); neck.add(head);
  mass(head, V(0, 0.4, 0), V(0.42, 0.42, 0.4), 22, 0.26);
  const brow = mesh(rock(0.82, 0.18, 0.3), M.mid, head); brow.position.set(0, 0.5, 0.36); brow.rotation.x = 0.25;
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.075, 16, 10), M.eye, head); e.position.set(s * 0.17, 0.37, 0.4); e.scale.set(1.0, 0.45, 0.5); e.rotation.z = s * 0.3;
    const ck = mesh(rock(0.24, 0.2, 0.24), M.light, head); ck.position.set(s * 0.25, 0.22, 0.34);
  }
  const eyeLight = new THREE.PointLight(0xff9040, 0.5, 1.2, 2); eyeLight.position.set(0, 0.37, 0.7); head.add(eyeLight);
  const nose = mesh(rock(0.2, 0.22, 0.22), M.light, head); nose.position.set(0, 0.25, 0.48);
  const mouthGlow = mesh(new THREE.BoxGeometry(0.42, 0.1, 0.1), M.ember, head); mouthGlow.position.set(0, 0.04, 0.38);
  for (let i = 0; i < 6; i++) { const t = mesh(rock(0.075, 0.1, 0.08, 0.1), M.light, head); t.position.set((i - 2.5) * 0.075, 0.08, 0.46); }
  const jaw = new THREE.Group(); jaw.position.set(0, 0.06, 0.05); head.add(jaw);
  const jawRock = mesh(rock(0.62, 0.2, 0.5), M.mid, jaw); jawRock.position.set(0, -0.1, 0.25);
  for (let i = 0; i < 6; i++) { const t = mesh(rock(0.075, 0.1, 0.08, 0.1), M.light, jaw); t.position.set((i - 2.5) * 0.075, 0.0, 0.43); }
  // crown of spikes
  for (let i = 0; i < 7; i++) { const a = (i - 3) / 3; spike(head, V(a * 0.3, 0.68, -0.05 - Math.abs(a) * 0.05), V(a * 0.45, 1, -0.15 - Math.abs(a) * 0.1), i === 3 ? 1.0 : 0.45 + (1 - Math.abs(a)) * 0.45, 0.2, i % 2 ? M.mid : M.light); }

  // ---------- arms: long, hanging forward, boulder fists near the ground ----------
  const arms = [], sandSrc = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 1.6, 1.8, 0.05); torso.add(sh);
    const base = { x: -0.38, z: s * 0.32 }; sh.rotation.set(base.x, 0, base.z);
    limb(sh, 1.45, 0.5, 0.42);
    const el = new THREE.Group(); el.position.y = -1.45; el.rotation.x = -0.35; sh.add(el);
    mass(el, V(0, 0, 0), V(0.42, 0.38, 0.42), 12, 0.3);
    limb(el, 1.45, 0.48, 0.56);
    const fist = new THREE.Group(); fist.position.y = -1.6; el.add(fist);
    mass(fist, V(0, 0, 0.05), V(0.6, 0.55, 0.6), 26, 0.36);
    for (let k = 0; k < 4; k++) { const kn = mesh(rock(0.24, 0.26, 0.3), M.light, fist); kn.position.set((k - 1.5) * 0.25, -0.18, 0.5); }
    arms.push({ sh, el, base, s });
    const m1 = new THREE.Object3D(); m1.position.set(s * 0.2, 0.55, 0); sh.add(m1);
    const m2 = new THREE.Object3D(); m2.position.set(s * 0.45, -0.3, 0); el.add(m2);
    sandSrc.push(m1, m2);
  }
  for (const s of [-1, 1]) { const m = new THREE.Object3D(); m.position.set(s * 1.3, 2.5, -0.1); torso.add(m); sandSrc.push(m); }
  { const m = new THREE.Object3D(); m.position.set(0.3, 2.2, 0.2); torso.add(m); sandSrc.push(m); }

  // ---------- sand streams: falling ribbons of sand that scroll downward ----------
  const fallT = canvasTex(128, 512, (g, w, h) => { g.clearRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const x = w * (0.2 + rnd() * 0.6), wd = 2 + rnd() * 10; g.fillStyle = `rgba(${rnd() < 0.5 ? '205,170,115' : '170,135,85'},${0.15 + rnd() * 0.4})`; g.fillRect(x - wd / 2, rnd() * h, wd, 80 + rnd() * 300); }
    const fade = g.createLinearGradient(0, 0, w, 0); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.3, 'rgba(0,0,0,0)'); fade.addColorStop(0.7, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, 0, w, h); });
  const falls = [];
  const addFall = (parent, pos, height, width) => {
    const t = fallT.clone(); t.needsUpdate = true; t.repeat.set(1, height / 1.6);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 1 }));
    parent.add(m); m.position.copy(pos); falls.push({ m, t, sp: 0.9 + rnd() * 0.6, h: height }); return m; };
  const fallSrc = [];
  for (const s of [-1, 1]) for (const [x, z, w] of [[1.05, 0.55, 0.22], [1.75, 0.45, 0.28], [2.05, -0.1, 0.2], [0.55, 0.75, 0.16]]) {
    const o = new THREE.Object3D(); o.position.set(s * x, 2.25, z); torso.add(o); fallSrc.push({ o, w: w * 1.3 }); }
  for (const f of fallSrc) { const a = addFall(group, V(0, 0, 0), 1, f.w * 1.4); a.add(new THREE.Mesh(a.geometry, a.material)).rotation.y = Math.PI / 2; }

  // ---------- pouring sand: grains spill off the shoulders and arms and fall to the floor ----------
  const NS = 2500, sp = new Float32Array(NS * 3), sv = [], tmp = new THREE.Vector3();
  const spawn = (i) => { const src = sandSrc[i % sandSrc.length]; src.getWorldPosition(tmp); group.worldToLocal(tmp);
    sv[i] = { x: tmp.x + (rnd() - 0.5) * 0.25, y: tmp.y, z: tmp.z + (rnd() - 0.5) * 0.25, vx: (rnd() - 0.5) * 0.2, vy: -rnd() * 0.5, vz: (rnd() - 0.5) * 0.2 + 0.1 }; };
  const grains = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xb08a58, size: 0.05, transparent: true, opacity: 0.9, depthWrite: false }));
  grains.frustumCulled = false; group.add(grains);
  // dust burst for the slam
  const ND = 700, dp = new Float32Array(ND * 3), dv = [];
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ color: 0xe0c898, size: 0.09, transparent: true, opacity: 0, depthWrite: false }));
  dust.frustumCulled = false; group.add(dust);
  for (let i = 0; i < ND; i++) dv.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0 });
  function burst(at) { for (let i = 0; i < ND; i++) { const a = rnd() * 6.283, v = 1 + rnd() * 3; dv[i] = { x: at.x, y: 0.1, z: at.z, vx: Math.cos(a) * v, vy: 0.5 + rnd() * 2.5, vz: Math.sin(a) * v }; } dustT = 0; }

  // ---------- actions ----------
  let T = 0, slamT = -1, roarT = -1, dustT = 99, first = true;
  const slam = () => { if (slamT < 0) slamT = 0; };
  const roar = () => { if (roarT < 0) roarT = 0; };
  const ease = t => t * t * (3 - 2 * t);

  function update(dt) {
    T += dt;
    group.updateMatrixWorld(true);
    if (first) { for (let i = 0; i < NS; i++) { spawn(i); const s = sv[i], f = rnd() * 1.2; s.y -= f * f * 4; } first = false; }
    // idle: slow heavy breathing and sway
    const br = Math.sin(T * 1.2);
    torso.rotation.x = 0.38 + br * 0.02; torso.scale.setScalar(1 + br * 0.008);
    head.rotation.y = Math.sin(T * 0.4) * 0.25; head.rotation.x = Math.sin(T * 0.9) * 0.03;
    let armX = 0, lean = 0, jawOpen = 0.05, glow = 1;
    for (const a of arms) { a.sh.rotation.x = a.base.x + Math.sin(T * 1.2 + a.s) * 0.04; a.sh.rotation.z = a.base.z; }
    if (slamT >= 0) {
      slamT += dt; const t = slamT;
      // wind up (arms overhead), smash down, recover
      if (t < 0.8) armX = -2.3 * ease(t / 0.8), lean = -0.15 * ease(t / 0.8);
      else if (t < 1.0) armX = lerp(-2.3, 0.35, ease((t - 0.8) / 0.2)), lean = lerp(-0.15, 0.25, (t - 0.8) / 0.2);
      else if (t < 2.2) armX = lerp(0.35, 0, ease((t - 1.0) / 1.2)), lean = lerp(0.25, 0, ease((t - 1.0) / 1.2));
      else slamT = -1;
      if (t >= 1.0 && t - dt < 1.0) { burst(V(0, 0, 1.6)); }
      for (const a of arms) { a.sh.rotation.x = a.base.x + armX; a.sh.rotation.z = a.base.z * (1 - Math.min(1, -armX / 2.3) * 0.6); }
      torso.rotation.x += lean;
    }
    if (roarT >= 0) {
      roarT += dt; const k = roarT < 0.3 ? roarT / 0.3 : roarT < 1.6 ? 1 : 1 - (roarT - 1.6) / 0.5;
      if (roarT > 2.1) roarT = -1;
      jawOpen = 0.05 + 0.45 * k; glow = 1 + 1.6 * k; neck.rotation.x = -0.4 - 0.35 * k;
      head.rotation.y *= 1 - k; head.position.x = (Math.random() - 0.5) * 0.02 * k;
    } else neck.rotation.x = -0.4;
    jaw.rotation.x = jawOpen;
    const pulse = 0.85 + Math.sin(T * 2.4) * 0.15;
    M.ember.emissiveIntensity = 2 * pulse * glow; M.hot.emissiveIntensity = 1.8 * pulse * glow; M.eye.emissiveIntensity = 3 * glow;
    heartLight.intensity = 3 * pulse * glow; eyeLight.intensity = 0.5 * glow; heartCore.scale.setScalar(0.9 + pulse * 0.2 * glow);
    // sand streams follow their source points down to the floor
    falls.forEach((f, i) => { const src = fallSrc[i]; src.o.getWorldPosition(tmp); group.worldToLocal(tmp); const h = Math.max(0.2, tmp.y);
      f.m.position.set(tmp.x, h / 2, tmp.z); f.m.scale.y = h; f.m.lookAt(f.m.position.clone().add(V(0, 0, 1)).applyMatrix4(group.matrixWorld)); f.m.rotation.set(0, 0, 0);
      f.t.repeat.y = h / 1.6; f.t.offset.y += dt * f.sp * 0.6; });
    // sand
    for (let i = 0; i < NS; i++) {
      const s = sv[i]; s.vy -= 6 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y < 0.02) spawn(i);
      sp[i * 3] = s.x; sp[i * 3 + 1] = s.y; sp[i * 3 + 2] = s.z;
    }
    grains.geometry.attributes.position.needsUpdate = true;
    if (dustT < 3) {
      dustT += dt; dust.material.opacity = Math.max(0, 0.75 * (1 - dustT / 2.5));
      for (let i = 0; i < ND; i++) { const d = dv[i]; d.vy -= 2.5 * dt; d.vx *= 0.98; d.vz *= 0.98; d.x += d.vx * dt; d.y = Math.max(0.05, d.y + d.vy * dt); d.z += d.vz * dt; dp[i * 3] = d.x; dp[i * 3 + 1] = d.y; dp[i * 3 + 2] = d.z; }
      dust.geometry.attributes.position.needsUpdate = true;
    }
  }
  mergeStatic(THREE, group); dropLights(group, opts.lights);
  return { group, update, slam, roar };
}
