// ============================================================
//  THE MOON BASE IN REAL 3D (three.js)
//  Builds the old navy repair base from the dungeon's map: metal
//  corridors and offices, the sand-flooded cavern where the Dune
//  Colossus sleeps, the parts vault and the lift. The game logic
//  (moving, shooting, enemies) stays in dungeon.js; this file only
//  draws what that logic says is happening.
//
//  Map cell (x, y) -> 3D (x, height, y). One cell is about 2.5 m.
// ============================================================
import { buildGrainwraith } from '../models/grainwraith.js';
import { buildColossus } from '../models/colossus.js';

export function setupDungeon(THREE, renderer, H) {
  const { canvasTex, seeded, noise3 } = H;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const EYE = 0.64, LOW = 1.5, HIGH = 3.2, DOOR_H = 1.5;
  const N3 = noise3(77);

  // ---------------- materials (painted on canvases) ----------------
  // each painter draws colour; the same painter with bump = true draws a height map for the bump map
  function pair(w, h, paint, rep = [1, 1]) {
    const map = canvasTex(w, h, (g, W, Hh) => paint(g, W, Hh, false));
    const bump = canvasTex(w, h, (g, W, Hh) => paint(g, W, Hh, true), false);
    for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return { map, bump };
  }
  function grime(g, w, h, r, k = 1) {
    for (let i = 0; i < 1800 * k; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + r() * 0.04})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6); }
    for (let i = 0; i < 14 * k; i++) { const x = r() * w; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(20,16,10,0.0)'); gr.addColorStop(0.5 + r() * 0.4, 'rgba(20,16,10,0.25)'); gr.addColorStop(1, 'rgba(20,16,10,0)'); g.fillStyle = gr; g.fillRect(x, 0, 3 + r() * 10, h); }
  }
  const metalWall = pair(512, 512, (g, w, h, b) => {
    const r = seeded(3);
    g.fillStyle = b ? '#808080' : '#59636d'; g.fillRect(0, 0, w, h);
    if (!b) grime(g, w, h, r);
    // big panels with bevelled seams and rivets
    const seams = [[0, 0, 256, 300], [256, 0, 256, 300], [0, 300, 512, 212]];
    for (const [x, y, pw, ph] of seams) {
      g.strokeStyle = b ? '#303030' : 'rgba(10,14,18,0.85)'; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, pw - 6, ph - 6);
      g.strokeStyle = b ? '#c0c0c0' : 'rgba(200,210,220,0.18)'; g.lineWidth = 2; g.strokeRect(x + 8, y + 8, pw - 16, ph - 16);
      g.fillStyle = b ? '#d8d8d8' : '#9aa4ae';
      for (const [rx, ry] of [[x + 16, y + 16], [x + pw - 16, y + 16], [x + 16, y + ph - 16], [x + pw - 16, y + ph - 16]]) { g.beginPath(); g.arc(rx, ry, 5, 0, 7); g.fill(); }
    }
    // navy red stripe and stencil
    g.fillStyle = b ? '#909090' : '#8e1c24'; g.fillRect(0, 330, w, 26);
    if (!b) { g.fillStyle = 'rgba(230,230,220,0.55)'; g.font = 'bold 26px sans-serif'; g.fillText('GNR-7  REPAIR DECK', 40, 405); }
    // vent grille
    g.fillStyle = b ? '#404040' : '#2a2f35'; g.fillRect(330, 420, 140, 60);
    for (let i = 0; i < 7; i++) { g.fillStyle = b ? '#a0a0a0' : '#4a525b'; g.fillRect(336, 426 + i * 8, 128, 3); }
  });
  const rockWall = pair(512, 512, (g, w, h, b) => {
    const r = seeded(9), id = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      // tile-able noise: sample on a torus
      const a = x / w * Math.PI * 2, c = y / h * Math.PI * 2;
      const nx = Math.cos(a) * 1.6, ny = Math.sin(a) * 1.6, nz = Math.cos(c) * 1.6 + 7, nw = Math.sin(c) * 1.6;
      let v = 0, amp = 0.5, f = 1; for (let o = 0; o < 5; o++) { v += amp * N3(nx * f + nw * 0.7 * f, ny * f, nz * f + nw * 0.3 * f); amp *= 0.5; f *= 2.1; }
      const ridge = 1 - Math.abs(v - 0.5) * 2;
      const k = (y * w + x) * 4;
      if (b) { const q = (v * 200 + ridge * 40) | 0; id.data[k] = id.data[k + 1] = id.data[k + 2] = q; }
      else { const q = 60 + v * 90; id.data[k] = q; id.data[k + 1] = q * 0.98; id.data[k + 2] = q * 0.95; }
      id.data[k + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    g.strokeStyle = b ? '#202020' : 'rgba(15,15,18,0.7)'; g.lineWidth = 3;
    for (let i = 0; i < 9; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 80; y += r() * 50; g.lineTo(x, y); } g.stroke(); }
  });
  const sandPaint = (g, w, h, b) => {
    const r = seeded(15);
    g.fillStyle = b ? '#808080' : '#b58d58'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { const v = r(); g.fillStyle = b ? `rgba(${v < 0.5 ? '255,255,255' : '0,0,0'},0.08)` : (v < 0.5 ? 'rgba(220,186,130,0.35)' : 'rgba(120,88,48,0.3)'); g.fillRect(r() * w, r() * h, 2, 2); }
    g.lineWidth = 6;
    for (let i = 0; i < 14; i++) { g.strokeStyle = b ? 'rgba(255,255,255,0.35)' : 'rgba(90,62,30,0.25)'; g.beginPath(); const y0 = i * h / 14; g.moveTo(0, y0); for (let x = 0; x <= w; x += 32) g.lineTo(x, y0 + Math.sin(x / w * Math.PI * 4 + i) * 10); g.stroke(); }
  };
  const sand = pair(512, 512, sandPaint);
  const floorMetal = pair(512, 512, (g, w, h, b) => {
    const r = seeded(21);
    g.fillStyle = b ? '#808080' : '#3d4349'; g.fillRect(0, 0, w, h);
    if (!b) grime(g, w, h, r, 0.6);
    // diamond tread plate
    for (let y = 0; y < h; y += 32) for (let x = (y / 32 % 2) * 16; x < w; x += 32) { g.save(); g.translate(x, y); g.rotate(0.6); g.fillStyle = b ? '#c8c8c8' : '#5b636b'; g.fillRect(-9, -2.5, 18, 5); g.restore(); }
    g.strokeStyle = b ? '#202020' : '#1c1f23'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4);
  });
  const ceilMetal = pair(256, 256, (g, w, h, b) => {
    const r = seeded(33);
    g.fillStyle = b ? '#707070' : '#23272c'; g.fillRect(0, 0, w, h); if (!b) grime(g, w, h, r, 0.4);
    g.fillStyle = b ? '#303030' : '#14171a'; g.fillRect(0, 120, w, 16); g.fillRect(120, 0, 16, h);
  });
  const M = {
    metal: new THREE.MeshStandardMaterial({ map: metalWall.map, bumpMap: metalWall.bump, bumpScale: 2.5, metalness: 0.55, roughness: 0.55 }),
    rock: new THREE.MeshStandardMaterial({ map: rockWall.map, bumpMap: rockWall.bump, bumpScale: 6, roughness: 0.95, emissive: 0xffffff, emissiveMap: rockWall.map, emissiveIntensity: 0.14 }),
    floor: new THREE.MeshStandardMaterial({ map: floorMetal.map, bumpMap: floorMetal.bump, bumpScale: 2, metalness: 0.6, roughness: 0.5 }),
    sand: new THREE.MeshStandardMaterial({ map: sand.map, bumpMap: sand.bump, bumpScale: 3, roughness: 1 }),
    ceil: new THREE.MeshStandardMaterial({ map: ceilMetal.map, bumpMap: ceilMetal.bump, bumpScale: 2, metalness: 0.4, roughness: 0.7 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xfff0d0, emissiveIntensity: 2.2 }),
    lampWarm: new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffb070, emissiveIntensity: 2.2 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x2a2e33, metalness: 0.7, roughness: 0.4 }),
  };
  // 'S' = rock with a drift of sand piled against it
  const sandRock = pair(512, 512, (g, w, h, b) => {
    g.drawImage(rockWall[b ? 'bump' : 'map'].image, 0, 0);
    g.save(); g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.55); g.quadraticCurveTo(w * 0.3, h * 0.38, w * 0.5, h * 0.52); g.quadraticCurveTo(w * 0.75, h * 0.32, w, h * 0.45); g.lineTo(w, h); g.closePath(); g.clip();
    sandPaint(g, w, h, b); g.restore();
  });
  M.sandRock = new THREE.MeshStandardMaterial({ map: sandRock.map, bumpMap: sandRock.bump, bumpScale: 5, roughness: 0.95, emissive: 0xffffff, emissiveMap: sandRock.map, emissiveIntensity: 0.14 });
  // 'C' = computer bank: metal with glowing screens
  const compTex = canvasTex(512, 512, (g, w, h) => {
    g.drawImage(metalWall.map.image, 0, 0);
    g.fillStyle = '#0b1218'; g.fillRect(40, 60, 432, 220);
    for (let i = 0; i < 3; i++) { g.fillStyle = '#04080c'; g.fillRect(56 + i * 140, 76, 124, 188); }
    const r = seeded(5);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 14; j++) { g.fillStyle = r() < 0.15 ? '#ff6a4a' : '#39d6e6'; g.fillRect(64 + i * 140, 86 + j * 12, 20 + r() * 96, 4); }
    ['#e33', '#3e3', '#ee3', '#39f', '#e33', '#3e3'].forEach((c, i) => { g.fillStyle = c; g.fillRect(70 + i * 64, 300, 30, 14); });
  });
  const compEm = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.drawImage(compTex.image, 40, 60, 432, 220, 40, 60, 432, 220);
    g.drawImage(compTex.image, 60, 296, 400, 22, 60, 296, 400, 22);
  });
  M.comp = new THREE.MeshStandardMaterial({ map: compTex, emissiveMap: compEm, emissive: 0xffffff, emissiveIntensity: 1.1, bumpMap: metalWall.bump, bumpScale: 2, metalness: 0.5, roughness: 0.5 });
  M.hazard = new THREE.MeshStandardMaterial({ map: canvasTex(128, 16, (g, w, h) => { for (let i = -2; i < 12; i++) { g.fillStyle = i % 2 ? '#e7b416' : '#151515'; g.beginPath(); g.moveTo(i * 12, 0); g.lineTo(i * 12 + 12, 0); g.lineTo(i * 12 + 20, h); g.lineTo(i * 12 + 8, h); g.fill(); } }), roughness: 0.6 });
  const wallMat = { '#': M.metal, R: M.rock, S: M.sandRock, C: M.comp };

  // ---------------- doors ----------------
  function doorTex(kind) {
    return canvasTex(256, 256, (g, w, h) => {
      const base = { D: '#4c535a', L: '#7a1d24', B: '#3b4048', E: '#30363c' }[kind];
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      const r = seeded(kind.charCodeAt(0)); grime(g, w, h, r, 0.3);
      if (kind === 'D') { for (let i = -4; i < 12; i++) { g.fillStyle = i % 2 ? '#e7b416' : '#151515'; g.beginPath(); g.moveTo(i * 24, 0); g.lineTo(i * 24 + 24, 0); g.lineTo(i * 24 + 54, 30); g.lineTo(i * 24 + 30, 30); g.fill(); } g.fillStyle = '#16181b'; g.fillRect(126, 30, 4, 226); }
      if (kind === 'L') { g.fillStyle = '#2a0b0d'; g.fillRect(126, 0, 4, h); g.fillStyle = '#111'; g.fillRect(96, 100, 64, 56); g.fillStyle = '#e7b416'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); }
      if (kind === 'B') { g.translate(128, 128); g.fillStyle = '#8a7340'; for (let i = 0; i < 10; i++) { g.rotate(Math.PI / 5); g.fillRect(-12, -78, 24, 26); } g.beginPath(); g.arc(0, 0, 58, 0, 7); g.fill(); g.fillStyle = base; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = '#1a1c20'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); }
      if (kind === 'E') { g.strokeStyle = '#1b1f23'; g.lineWidth = 3; for (let y = 10; y < h; y += 18) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); } }
    });
  }
  function doorEm(kind) {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      if (kind === 'D') { g.fillStyle = '#3e3'; g.fillRect(112, 120, 8, 18); }
      if (kind === 'L') { g.fillStyle = '#39f'; g.fillRect(106, 110, 44, 12); g.fillStyle = '#f33'; g.fillRect(116, 130, 24, 14); }
      if (kind === 'B') { g.fillStyle = '#ff8a2a'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8); }
      if (kind === 'E') { g.fillStyle = '#4fe36b'; for (const y of [50, 130]) { g.beginPath(); g.moveTo(128, y); g.lineTo(170, y + 50); g.lineTo(86, y + 50); g.fill(); } }
    });
  }
  const doorMat = {};
  for (const k of 'DLBE') doorMat[k] = new THREE.MeshStandardMaterial({ map: doorTex(k), emissiveMap: doorEm(k), emissive: 0xffffff, emissiveIntensity: 1.3, metalness: 0.6, roughness: 0.45, bumpMap: metalWall.bump, bumpScale: 1 });

  // ---------------- pickups, the mechanic, bolts, sand ----------------
  function makeMedkit() {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.24), new THREE.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.4, metalness: 0.1 })); box.position.y = 0.1; g.add(box);
    const cm = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2a2a, emissiveIntensity: 1.2 });
    for (const [w, d] of [[0.16, 0.05], [0.05, 0.16]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, d), cm); c.position.y = 0.205; g.add(c); }
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), M.frame); handle.position.set(0, 0.2, 0); handle.rotation.y = Math.PI / 2; g.add(handle);
    return g;
  }
  function makeKeycard() {
    const g = new THREE.Group();
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.008), new THREE.MeshStandardMaterial({ color: 0x1d4fb8, metalness: 0.3, roughness: 0.3 })); g.add(card);
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.025), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x6ef3ff, emissiveIntensity: 2 })); stripe.position.z = 0.005; stripe.position.y = 0.03; g.add(stripe);
    const chip = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.03), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.3 })); chip.position.set(-0.06, -0.03, 0.005); g.add(chip);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.2, 32), new THREE.MeshBasicMaterial({ color: 0x6ef3ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); halo.userData.halo = true; g.add(halo);
    return g;
  }
  function gearShape(rIn, rOut, teeth) {
    const s = new THREE.Shape();
    for (let i = 0; i < teeth * 4; i++) { const a = i / (teeth * 4) * Math.PI * 2, r = (i % 4 < 2) ? rOut : rIn; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const hole = new THREE.Path(); hole.absarc(0, 0, rIn * 0.35, 0, Math.PI * 2, true); s.holes.push(hole);
    return s;
  }
  function makeCogCrate() {
    const g = new THREE.Group();
    const crateM = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#3f4a3a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a3227'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14); c.fillStyle = 'rgba(235,235,220,0.8)'; c.font = 'bold 30px sans-serif'; c.fillText('G.N. SPARES', 34, 140); c.font = 'bold 18px sans-serif'; c.fillText('TRANSFORM COG  MK II', 30, 175); }), roughness: 0.8, metalness: 0.2 });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.36, 0.45), crateM); crate.position.y = 0.18; g.add(crate);
    const cog = new THREE.Mesh(new THREE.ExtrudeGeometry(gearShape(0.16, 0.21, 12), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.25 }));
    cog.userData.cog = true; cog.position.y = 0.62; g.add(cog);
    const glow = new THREE.PointLight(0xffd070, 0.8, 2.2, 2); glow.position.y = 0.7; g.add(glow);
    return g;
  }
  // the "navy mechanic" (really a Grainwraith wearing a human face)
  function makeMechanic() {
    const g = new THREE.Group();
    const suit = new THREE.MeshStandardMaterial({ color: 0x24344e, roughness: 0.8 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.7 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xc89878, roughness: 0.7 });
    const add = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); return o; };
    for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(0.05, 0.3, 4, 8), suit, s * 0.07, 0.22, 0); add(new THREE.BoxGeometry(0.09, 0.05, 0.14), dark, s * 0.07, 0.03, 0.02); }
    add(new THREE.CapsuleGeometry(0.12, 0.22, 4, 12), suit, 0, 0.56, 0);
    for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(0.04, 0.26, 4, 8), suit, s * 0.17, 0.55, 0.03, -0.3, s * 0.15);
    add(new THREE.BoxGeometry(0.26, 0.04, 0.2), dark, 0, 0.42, 0);   // tool belt
    add(new THREE.SphereGeometry(0.085, 16, 12), skin, 0, 0.84, 0);
    add(new THREE.SphereGeometry(0.095, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd6a21c, roughness: 0.4 }), 0, 0.86, 0);  // hard hat
    const badge = add(new THREE.PlaneGeometry(0.05, 0.03), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffd04a, emissiveIntensity: 1 }), 0.06, 0.66, 0.12);
    // eyes that glow ember when you get close: the giveaway
    const eyeM = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff7020, emissiveIntensity: 0 });
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.012, 8, 6), eyeM, s * 0.03, 0.85, 0.078);
    g.userData.eyes = eyeM;
    return g;
  }
  const boltGeo = new THREE.SphereGeometry(0.07, 12, 8);
  const boltMat = new THREE.MeshStandardMaterial({ color: 0x331100, emissive: 0xffa040, emissiveIntensity: 3 });
  const glowTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,190,110,0.6)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const glowMat = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const sparkMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xff6060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });

  // sand particles: bursts when Grainwraiths scatter or crumble, and the boss's sandstorm
  const NP = 1600, pPos = new Float32Array(NP * 3), parts = [];
  const pGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xd2aa70, size: 0.035, transparent: true, opacity: 0.9, depthWrite: false }));
  pts.frustumCulled = false;
  function burst(x, y, z, n, spread = 1, up = 1) {
    for (let i = 0; i < n; i++) {
      if (parts.length >= NP) parts.shift();
      parts.push({ x: x + (Math.random() - 0.5) * 0.3 * spread, y: y + Math.random() * 0.8 * spread, z: z + (Math.random() - 0.5) * 0.3 * spread, vx: (Math.random() - 0.5) * 2.2 * spread, vy: (Math.random() * 1.6 - 0.3) * up, vz: (Math.random() - 0.5) * 2.2 * spread, life: 0.8 + Math.random() * 1.2 });
    }
  }
  function swirl(x, z, r, n, top) {   // sandstorm column around a point
    for (let i = 0; i < n; i++) { if (parts.length >= NP) parts.shift(); const a = Math.random() * 7, rr = Math.random() * r; parts.push({ x: x + Math.cos(a) * rr, y: Math.random() * top, z: z + Math.sin(a) * rr, vx: -Math.sin(a) * 3, vy: 0.4, vz: Math.cos(a) * 3, life: 0.5 + Math.random() * 0.5 }); }
  }

  // ---------------- the first-person blaster ----------------
  function makeBlaster() {
    // Ash's navy sidearm: black body, red armour plates, a cyan power cell, steel barrel
    const g = new THREE.Group(), RB = H.RoundedBox;
    const black = new THREE.MeshStandardMaterial({ color: 0x1a1b1f, metalness: 0.55, roughness: 0.4 });
    const red = new THREE.MeshStandardMaterial({ color: 0x7e1219, metalness: 0.45, roughness: 0.38 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x5e646a, metalness: 1, roughness: 0.4 });
    const cyan = new THREE.MeshStandardMaterial({ color: 0x002030, emissive: 0x6ef3ff, emissiveIntensity: 1.6 });
    const add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
    add(new RB(0.06, 0.07, 0.3, 3, 0.012), black, 0, 0, -0.1);
    add(new RB(0.064, 0.026, 0.2, 3, 0.01), red, 0, 0.042, -0.15);
    for (const s of [-1, 1]) add(new RB(0.008, 0.04, 0.14, 2, 0.003), red, s * 0.033, 0.0, -0.17);
    add(new THREE.CylinderGeometry(0.014, 0.017, 0.2, 20), steel, 0, 0.012, -0.33, Math.PI / 2);
    for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.019, 0.004, 8, 20), black, 0, 0.012, -0.28 - i * 0.03);
    add(new THREE.CylinderGeometry(0.022, 0.02, 0.03, 20), black, 0, 0.012, -0.44, Math.PI / 2);
    add(new RB(0.05, 0.13, 0.055, 3, 0.012), black, 0, -0.085, 0.03, 0.28);
    add(new RB(0.012, 0.02, 0.08, 2, 0.004), cyan, 0.032, 0.006, -0.06);
    add(new RB(0.026, 0.024, 0.05, 2, 0.006), steel, 0, 0.065, -0.04);
    const flash = new THREE.Sprite(sparkMat.clone()); flash.material.color.set(0xff5050); flash.position.set(0, 0.012, -0.48); flash.scale.setScalar(0.16); g.add(flash);
    const fl = new THREE.PointLight(0xff5050, 0, 3, 2); fl.position.set(0, 0.05, -0.5); g.add(fl);
    g.userData = { flash, fl };
    g.rotation.y = 0.06;
    return g;
  }

  // ---------------- one level at a time ----------------
  let scene, camera, level = null, lights = [], fixtures = [], torch, blaster;
  camera = new THREE.PerspectiveCamera(66, 16 / 9, 0.02, 60);
  blaster = makeBlaster(); blaster.scale.setScalar(0.6); camera.add(blaster);

  function build(dg) {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020203);
    scene.fog = new THREE.FogExp2(0x0c0907, 0.045);
    // soft reflected light so the metal walls never go pitch black away from the lamps
    if (H.env) { scene.environment = H.env; scene.environmentIntensity = 0.32; }
    scene.add(camera);
    scene.add(new THREE.HemisphereLight(0x9aa8c4, 0x5a4430, 1.6));
    if (torch) { camera.remove(torch, torch.target); torch.dispose(); }
    torch = new THREE.SpotLight(0xfff2e0, 9, 16, 0.55, 0.6, 1.4); torch.position.set(0.15, -0.05, 0); camera.add(torch); camera.add(torch.target); torch.target.position.set(0, -0.1, -1);
    const map = dg.map, mh = map.length, mw = map[0].length;
    const isDoor = c => 'DLBE'.includes(c);
    const solidAt = (x, y) => x < 0 || y < 0 || x >= mw || y >= mh || (map[y][x] !== '.' && !isDoor(map[y][x]));
    const hAt = (x, y) => (y >= 10 ? HIGH : LOW);
    // walls: one quad per floor-to-wall edge, merged per material
    const buckets = new Map();
    const quad = (mat, ax, az, bx, bz, y0, y1) => {
      if (!buckets.has(mat)) buckets.set(mat, { p: [], n: [], uv: [] });
      const B = buckets.get(mat), nx = bz - az, nz = ax - bx;   // normal points into the room
      const u0 = (ax + az) % 64, u1 = u0 + 1, v0 = y0 / LOW, v1 = y1 / LOW;
      // wound so the front face looks into the room (the old winding faced the rock, so walls showed as holes)
      B.p.push(ax, y0, az, bx, y1, bz, bx, y0, bz, ax, y0, az, ax, y1, az, bx, y1, bz);
      for (let i = 0; i < 6; i++) B.n.push(nx, 0, nz);
      B.uv.push(u1, v0, u0, v1, u0, v0, u1, v0, u1, v1, u0, v1);
    };
    const doors = [], trim = [];
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      const c = map[y][x];
      const open = c === '.' || isDoor(c);
      if (!open) continue;
      const h = isDoor(c) ? Math.max(hAt(x, y - 1), hAt(x, y + 1)) : hAt(x, y);
      // the four sides (each wall quad is wound so its face looks into this cell)
      const sides = [[0, -1, x + 1, y, x, y], [0, 1, x, y + 1, x + 1, y + 1], [-1, 0, x, y, x, y + 1], [1, 0, x + 1, y + 1, x + 1, y]];
      for (const [dx, dy, ax, az, bx, bz] of sides) {
        const nx = x + dx, ny = y + dy;
        if (solidAt(nx, ny)) {
          const nc = nx < 0 || ny < 0 || nx >= mw || ny >= mh ? 'R' : map[ny][nx], wm = wallMat[nc] || M.metal;
          quad(wm, ax, az, bx, bz, 0, h);
          // metal walls get ribs, a skirting rail and a top rail so they read as thick, built walls
          if (wm === M.metal || wm === M.comp) {
            const dx = bx - ax, dz = bz - az, ang = Math.atan2(-dz, dx), nX = bz - az, nZ = ax - bx;
            if ((x + y) % 2 === 0) trim.push([ax + dx * 0.04 + nX * 0.04, h / 2, az + dz * 0.04 + nZ * 0.04, ang, 0.1, h, 0.08]);
            trim.push([(ax + bx) / 2 + nX * 0.02, 0.05, (az + bz) / 2 + nZ * 0.02, ang, 1, 0.1, 0.05]);
            trim.push([(ax + bx) / 2 + nX * 0.03, h - 0.05, (az + bz) / 2 + nZ * 0.03, ang, 1, 0.1, 0.07]);
          }
        }
        else if (isDoor(map[ny] && map[ny][nx]) && h > DOOR_H) quad(M.rock, ax, az, bx, bz, DOOR_H, h);   // rock above a low door
      }
      if (isDoor(c)) {
        // two heavy door leaves that slide apart into the walls, set in a deep frame
        const ew = !solidAt(x - 1, y) || !solidAt(x + 1, y);   // passage runs east-west
        const g = new THREE.Group(); g.position.set(x + 0.5, 0, y + 0.5); if (ew) g.rotation.y = Math.PI / 2; scene.add(g);
        const leaves = [-1, 1].map(sd => {
          const geo = new THREE.BoxGeometry(0.5, DOOR_H, 0.16), uv = geo.attributes.uv;
          const nz = geo.attributes.normal; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + ((nz.getZ(i) < 0 ? -sd : sd) > 0 ? 0.5 : 0));
          const m = new THREE.Mesh(geo, doorMat[c]); m.position.set(sd * 0.25, DOOR_H / 2, 0); g.add(m); return m;
        });
        // frame on both faces: posts and a lintel that stand out from the wall
        for (const f of [-1, 1]) {
          for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, DOOR_H, 0.14), M.frame); p.position.set(sd * 0.47, DOOR_H / 2, f * 0.44); g.add(p); }
          const l = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 0.16), M.frame); l.position.set(0, DOOR_H - 0.07, f * 0.44); g.add(l);
          const hz = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 0.02), M.hazard); hz.position.set(0, DOOR_H - 0.07, f * 0.525); g.add(hz);
        }
        // the deep sides of the doorway
        for (const sd of [-1, 1]) { const j = new THREE.Mesh(new THREE.BoxGeometry(0.06, DOOR_H, 0.9), M.frame); j.position.set(sd * 0.49, DOOR_H / 2, 0); g.add(j); }
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.03), new THREE.MeshBasicMaterial({ color: 0xff3030, toneMapped: false }));
        lamp.position.set(0.47, DOOR_H - 0.3, 0.52); g.add(lamp); const lamp2 = lamp.clone(); lamp2.material = lamp.material.clone(); lamp2.position.set(-0.47, DOOR_H - 0.3, -0.52); g.add(lamp2);
        doors.push({ x, y, leaves, lamps: [lamp, lamp2], open: 0 });
      }
    }
    // all the wall trim in one draw call
    if (trim.length) {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.frame, trim.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0);
      trim.forEach(([px, py, pz, a, sx, sy, sz], i) => { q.setFromAxisAngle(up, a); m4.compose(V(px, py, pz), q, V(sx, sy, sz)); im.setMatrixAt(i, m4); });
      scene.add(im);
    }
    for (const [mat, B] of buckets) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
      scene.add(new THREE.Mesh(g, mat));
    }
    // floors and ceilings: metal decks up top, the sand-flooded cavern below (rows 9+)
    const plane = (w, d, mat, x, y, z, up, rep) => {
      const g = new THREE.PlaneGeometry(w, d); g.rotateX(up ? -Math.PI / 2 : Math.PI / 2);
      const m = mat.clone(); for (const k of ['map', 'bumpMap']) if (m[k]) { m[k] = m[k].clone(); m[k].repeat.set(rep[0], rep[1]); m[k].needsUpdate = true; }
      const o = new THREE.Mesh(g, m); o.position.set(x, y, z); scene.add(o); return o;
    };
    plane(mw, 9.5, M.floor, mw / 2, 0, 4.75, true, [mw / 2, 4.75]);
    plane(mw, 9.5, M.ceil, mw / 2, LOW, 4.75, false, [mw, 9.5]);
    // the sand floor is lumpy
    { const g = new THREE.PlaneGeometry(mw, mh - 9.5, mw * 3, (mh - 9.5) * 3 | 0); g.rotateX(-Math.PI / 2); const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) + mw / 2, z = pa.getZ(i) + 9.5 + (mh - 9.5) / 2; pa.setY(i, (N3(x * 0.7, 1, z * 0.7) - 0.5) * 0.12); }
      g.computeVertexNormals(); const m = M.sand.clone(); m.map = m.map.clone(); m.map.repeat.set(mw / 3, (mh - 9.5) / 3); m.bumpMap = m.bumpMap.clone(); m.bumpMap.repeat.copy(m.map.repeat);
      const o = new THREE.Mesh(g, m); o.position.set(mw / 2, 0.01, 9.5 + (mh - 9.5) / 2); scene.add(o); }
    plane(mw, mh - 9.5, M.rock, mw / 2, HIGH, 9.5 + (mh - 9.5) / 2, false, [mw / 4, (mh - 9.5) / 4]);
    // rock pillars where the map has 'S' blocks get a sand drift at their feet
    // ceiling lamps: fixtures everywhere, real lights only on the nearest few
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      if (map[y][x] === '#' || map[y][x] === 'R' || map[y][x] === 'S' || map[y][x] === 'C') continue;
      const cave = y >= 10;
      if (cave ? (x % 6 === 3 && y % 4 === 1) : (x % 4 === 2 && y % 3 === 1) || (y === 20 && x === 16)) {
        const hh = cave ? HIGH : LOW;
        const lamp = new THREE.Mesh(cave ? new THREE.SphereGeometry(0.08, 12, 8) : new THREE.BoxGeometry(0.5, 0.03, 0.12), cave ? M.lampWarm : M.lamp);
        lamp.position.set(x + 0.5, hh - 0.03, y + 0.5); scene.add(lamp);
        if (cave) { const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.6, 6), M.frame); cable.position.set(x + 0.5, hh - 0.3, y + 0.5); lamp.position.y = hh - 0.6; scene.add(cable); }
        fixtures.push({ p: V(x + 0.5, cave ? hh - 0.65 : hh - 0.15, y + 0.5), warm: cave });
      }
    }
    lights = [];
    for (let i = 0; i < 8; i++) { const l = new THREE.PointLight(0xfff0d8, 0, 7, 1.3); scene.add(l); lights.push(l); }
    scene.add(pts);
    level = { dg, doors, objs: new Map(), spare: [], w: mw, h: mh }; window.__dl = level; window.__sc = scene;
    // build every character now and compile all the shaders while loading, not in the middle of play
    for (const e of dg.ents) objFor(e);
    const extra = []; for (let i = 0; i < 3; i++) { const o = objFor({ kind: 'wraith' }); extra.push(o); }
    for (const o of extra) { level.objs.forEach((v, k) => { if (v === o) level.objs.delete(k); }); level.spare.push(o); }
    // the rigged models arrive a moment after they are made: compile again once they are all in
    const sc0 = scene, rs = []; level.objs.forEach(o => { if (o.m && o.m.ready) rs.push(o.m.ready); });
    Promise.all(rs).then(() => { if (scene !== sc0) return; const hid = extra.filter(o => !o.g.visible); hid.forEach(o => o.g.visible = true); try { renderer.compile(scene, camera); } catch (e) { } hid.forEach(o => o.g.visible = false); }).catch(() => { });
    try { renderer.compile(scene, camera); } catch (e) { }
    for (const o of extra) o.g.visible = false;
  }

  function objFor(e) {
    let o = level.objs.get(e);
    if (o) return o;
    if (e.kind === 'boss') { const c = buildColossus(THREE, { ground: 'moon' }); c.group.scale.setScalar(0.5); o = { kind: 'boss', m: c, g: c.group }; }
    else if ((e.kind === 'wraith' || e.kind === 'mimic') && level.spare.length) { o = level.spare.pop(); o.last = null; o.morphFx = false; o.deadT = null; o.moving = false; o.flash = 0; o.atk = false; o.m.setAttack(false); o.m.setMove(false); o.m.play('Idle', { fade: 0 }); level.objs.set(e, o); return o; }
    else if (e.kind === 'wraith' || e.kind === 'mimic') {
      const w = buildGrainwraith(THREE, { ground: 'moon' }); w.group.scale.setScalar(0.42);
      const mech = makeMechanic(); const g = new THREE.Group(); g.add(w.group, mech);
      o = { kind: 'wraith', m: w, g, mech };
    }
    else if (e.kind === 'health') o = { g: makeMedkit() };
    else if (e.kind === 'key') o = { g: makeKeycard() };
    else if (e.kind === 'engine') o = { g: makeCogCrate() };
    else o = { g: new THREE.Group() };
    o.g.traverse(m => { if (m.isMesh) m.frustumCulled = true; });
    scene.add(o.g); level.objs.set(e, o);
    return o;
  }

  const boltPool = [], fxPool = [];
  function pool(arr, n, make) { while (arr.length < n) { const o = make(); scene.add(o); arr.push(o); } arr.forEach((o, i) => o.visible = i < n); return arr; }

  function frame(dt, dg) {
    if (!level || level.dg !== dg) { if (level) { boltPool.length = 0; fxPool.length = 0; } fixtures = []; parts.length = 0; build(dg); }
    const t = dg.t;
    // the camera is your eyes
    const bob = Math.sin(dg.bob) * 0.018;
    camera.position.set(dg.px, EYE + bob - (dg.dead > 0 ? Math.min(0.4, dg.dead * 0.4) : 0), dg.py);
    camera.lookAt(dg.px + Math.cos(dg.pa), EYE + bob - (dg.dead > 0 ? 0.3 : 0), dg.py + Math.sin(dg.pa));
    if (dg.dead > 0) camera.rotateZ(Math.min(0.5, dg.dead * 0.4));
    // blaster: sway with walking, kick and flash when firing
    blaster.position.set(0.11 + Math.cos(dg.bob) * 0.006, -0.1 + Math.abs(Math.sin(dg.bob)) * 0.007, -0.17 + dg.muzzle * 0.025);
    blaster.rotation.x = dg.muzzle * 0.12;
    blaster.userData.flash.visible = dg.muzzle > 0.3; blaster.userData.flash.material.rotation = Math.random() * 6;
    blaster.userData.fl.intensity = dg.muzzle * 3;
    // nearest lamps get the real lights
    const here = V(dg.px, 1, dg.py);
    fixtures.sort((a, b) => a.p.distanceToSquared(here) - b.p.distanceToSquared(here));
    lights.forEach((l, i) => { const f = fixtures[i]; if (!f) { l.intensity = 0; return; } l.position.copy(f.p); l.color.set(f.warm ? 0xffb070 : 0xfff0d8); l.intensity = f.warm ? 5 : 3.5; l.distance = f.warm ? 11 : 8; });
    // doors: the leaves slide apart once the logic opens them, and slide shut again behind you
    // (they reopen as you or anything else comes near)
    for (const d of level.doors) {
      const c = dg.map[d.y][d.x], unlocked = c === '.' || c === 'o';
      const near = Math.hypot(dg.px - d.x - 0.5, dg.py - d.y - 0.5) < 2.2 || dg.ents.some(e => !e.gone && e.kind !== 'health' && e.kind !== 'key' && Math.hypot(e.x - d.x - 0.5, e.y - d.y - 0.5) < 1.3);
      const want = unlocked && (near || c === 'o') ? 1 : 0;
      const was = d.open;
      d.open = Math.min(1, Math.max(0, d.open + (want ? dt * 2.2 : -dt * 1.6)));
      if (was > 0.98 && d.open <= 0.98 && typeof Sfx !== 'undefined' && Sfx.door) Sfx.door();
      const k = d.open * d.open * (3 - 2 * d.open);
      d.leaves[0].position.x = -0.25 - k * 0.46; d.leaves[1].position.x = 0.25 + k * 0.46;
      for (const l of d.leaves) l.visible = k < 0.99;
      for (const l of d.lamps) l.material.color.set(unlocked || c === 'D' ? 0x30ff60 : 0xff3030);
    }
    // characters and pickups
    for (const e of dg.ents) {
      const o = objFor(e);
      // characters stay on screen after the game logic is done with them, so their death moves can play out
      if (o.kind && e.state === 'dying') o.deadT = (o.deadT || 0) + dt;
      const deathLen = o.kind === 'boss' ? 4.2 : 1.8;
      if (e.gone && !(o.kind && e.state === 'dying' && o.deadT < deathLen)) {
        o.g.visible = false;
        // a finished Grainwraith goes back in the pool, so new ones never have to be built mid-fight
        if (o.kind === 'wraith') { level.objs.delete(e); level.spare.push(o); }
        continue;
      }
      o.g.visible = true;
      // walking / hit reactions from the rigged models
      if (o.kind) {
        const mv = o.px != null && Math.hypot(e.x - o.px, e.y - o.py) / Math.max(dt, 1e-3) > 0.15;
        o.px = e.x; o.py = e.y;
        if (mv !== !!o.moving && e.state !== 'dying') { o.moving = mv; if (o.kind === 'wraith') o.m.setMove(mv); else if (o.m.walk) o.m.walk(mv); }
        const fl = e.flash || 0; if (fl > (o.flash || 0) + 0.3 && e.state !== 'dying') o.m.hit(); o.flash = fl;
      }
      o.g.position.set(e.x, 0, e.y);
      const face = Math.atan2(dg.px - e.x, dg.py - e.y);
      if (e.kind === 'health') { o.g.rotation.y = t * 0.6; }
      else if (e.kind === 'key') { o.g.position.y = 0.35 + Math.sin(t * 3) * 0.04; o.g.rotation.y = t * 1.5; }
      else if (e.kind === 'engine') { o.g.rotation.y = 0.4; o.g.children.forEach(c => { if (c.userData.cog) { c.rotation.z = t * 0.8; c.position.y = 0.6 + Math.sin(t * 2) * 0.03; } }); }
      else if (o.kind === 'wraith') {
        o.g.rotation.y = face;
        const disguised = e.kind === 'mimic' && e.state === 'disguised';
        const morphing = e.state === 'morph';
        const showMech = disguised || (morphing && ((e.mt * 10) | 0) % 2 === 0);
        o.mech.visible = showMech; o.m.group.visible = !showMech;
        if (disguised) { const d = Math.hypot(dg.px - e.x, dg.py - e.y); o.mech.userData.eyes.emissiveIntensity = d < 3.2 ? (Math.sin(t * 9) > 0 ? 2 : 0.4) : 0; }
        if (morphing && !o.morphFx) { o.morphFx = true; burst(e.x, 0.3, e.y, 120, 0.8); }
        // scatter on the wind: burst into sand, travel, re-form
        if (e.state === 'scatter' && o.last !== 'scatter') { o.m.scatter(); burst(e.x, 0.4, e.y, 160, 0.8); }
        if (e.state === 'scatter') { swirl(e.x, e.y, 0.3, 6, 0.9); o.m.group.visible = false; }
        if (e.state === 'reform' && o.last !== 'reform') burst(e.x, 0.1, e.y, 100, 0.6, 0.4);
        if (e.state === 'dying') { if (o.last !== 'dying') { burst(e.x, 0.4, e.y, 200, 0.8); o.m.die(); } }
        { const at = (e.atk || 0) > 0 && e.state !== 'dying'; if (at !== !!o.atk && e.state !== 'dying') { o.atk = at; o.m.setAttack(at); } }
        o.m.update(dt);
        o.last = e.state;
      } else if (o.kind === 'boss') {
        o.g.rotation.y = face;
        if (e.state === 'sleep') { o.g.position.y = -2.6; swirl(e.x, e.y, 0.9, 1, 0.3); }
        else if (e.state === 'roar') { if (o.last !== 'roar') { o.m.roar(); burst(e.x, 0, e.y, 400, 2.2, 1.5); } o.g.position.y = -2.6 + Math.min(1, e.t / 1.5) * 2.6; swirl(e.x, e.y, 1.4, 8, 2); }
        else if (e.state === 'storm') { if (o.last !== 'storm') burst(e.x, 0.8, e.y, 300, 2); o.g.visible = false; swirl(e.x, e.y, 1.3, 26, 2.6); }
        else if (e.state === 'dying') { if (o.last !== 'dying') { burst(e.x, 1, e.y, 400, 2.2); o.m.die(); } o.g.visible = true; o.g.position.y = 0; o.g.scale.setScalar(0.5); if (o.deadT > 1.5 && o.deadT < 3) swirl(e.x, e.y, 1.2, 6, 2); }
        else { o.g.position.y = 0; o.g.scale.setScalar(0.5); if ((e.atk || 0) > 0.6 && o.last !== 'atk') { o.m.slam(); burst(e.x, 0, e.y, 120, 1.6, 0.6); } }
        o.m.update(dt);
        o.last = (e.atk || 0) > 0.6 ? 'atk' : e.state;
      }
    }
    // sand-fire bolts and blaster sparks
    pool(boltPool, dg.bolts.length, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(boltGeo, boltMat)); const s = new THREE.Sprite(glowMat); s.scale.setScalar(0.45); g.add(s); return g; })
      .forEach((o, i) => { const b = dg.bolts[i]; if (b) o.position.set(b.x, 0.62, b.y); });
    pool(fxPool, dg.fx.length, () => new THREE.Sprite(sparkMat)).forEach((o, i) => { const f = dg.fx[i]; if (f) { o.position.set(f.x, EYE - 0.02, f.y); o.scale.setScalar(0.35 * (1 - f.t / f.life) + 0.05); } });
    // sand particles fall and fade
    let n = 0;
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; } }
    for (const p of parts) { p.vy -= dt * 2.2; p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5; p.x += p.vx * dt; p.y = Math.max(0.01, p.y + p.vy * dt); p.z += p.vz * dt; pPos[n * 3] = p.x; pPos[n * 3 + 1] = p.y; pPos[n * 3 + 2] = p.z; n++; }
    pGeo.setDrawRange(0, n); pGeo.attributes.position.needsUpdate = true;
    return { scene, camera };
  }
  // distance to the wall straight ahead (for the blaster's hit test)
  return { frame, M };
}
