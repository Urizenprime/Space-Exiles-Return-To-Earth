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
import { buildCargoLift } from '../models/cargolift.js';
import { buildBlastDoor } from '../models/blastdoor.js';
import { buildGrainwraith } from '../models/grainwraith.js';
let wraithLook = 0;   // which Grainwraith look the next new one gets (0 = original, 1-4 = sub-variants)
import { buildColossus } from '../models/colossus.js';
import { buildMedkit, buildKeycard, buildCogCrate } from '../models/props.js';
import { buildMechanic } from '../models/mechanic.js';
import { loadGlb } from '../models/alienKit.js';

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
  const lockOf = c => Object.values(window.KEYCARDS || {}).find(k => k.door === c), LOCKS = Object.values(window.KEYCARDS || {}).map(k => k.door).join('');

  // ---------------- pickups, the mechanic, bolts, sand ----------------
  const makeMedkit = () => buildMedkit(THREE, H.RoundedBox), makeKeycard = color => buildKeycard(THREE, H.RoundedBox, color), makeCogCrate = () => buildCogCrate(THREE, H.RoundedBox);
  // the "navy mechanic" (really a Grainwraith wearing a human face)
  // walks in as a hurt man or woman, then falls apart into sand (models/mechanic.js)
  const addMechanic = o => { o.mc = buildMechanic(THREE); o.mech = o.mc.group; o.g.add(o.mech); o.mc.ready.then(() => { try { renderer.compile(scene, camera); } catch (e) { } }).catch(() => { }); };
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

  // ---------------- the first-person blaster: Ryan's concept art (models/glb/blaster.glb) ----------------
  function makeBlaster() {
    const g = new THREE.Group();
    loadGlb('blaster').then(f => {   // 2 units long, muzzle towards -z
      const m = f.scene; m.scale.setScalar(0.25); m.position.set(0, -0.066, -0.2); g.add(m);
      m.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.material.color.setScalar(0.85); o.material.metalness = 0.55; g.userData.cell = o.material; } });
    }).catch(() => { });
    // Ash's gloved hands, shaped round this blaster (models/glb/ash_hands.glb); the trigger finger has its own pivot
    loadGlb('ash_hands').then(f => {
      const m = f.scene; m.scale.setScalar(0.25); m.position.set(0, -0.066, -0.2); g.add(m);
      m.traverse(o => { if (o.isMesh) o.frustumCulled = false; if (o.name === 'trigger') g.userData.trigger = o; });
    }).catch(() => { });
    const flash = new THREE.Sprite(sparkMat.clone()); flash.material.color.set(0xff5050); flash.position.set(0, 0.012, -0.48); flash.scale.setScalar(0.16); g.add(flash);
    const fl = new THREE.PointLight(0xff5050, 0, 3, 2); fl.position.set(0, 0.05, -0.5); g.add(fl);
    g.userData = { flash, fl };
    g.rotation.y = 0.06;
    return g;
  }
  // how the blaster and hands move: steps, breathing, a little lag when turning, and a kick when firing.
  // st = { bob, pa, pitch, muzzle, t }; k = size of the view (1 in the base, bigger on the Moon)
  function moveBlaster(b, dt, st, k = 1) {
    const u = b.userData, mz = st.muzzle || 0, pit = st.pitch || 0, n = u.sway || (u.sway = { x: 0, y: 0, pa: st.pa, pit, bob: st.bob, walk: 0 }), d = Math.max(dt, 1e-3);
    const turn = Math.atan2(Math.sin(st.pa - n.pa), Math.cos(st.pa - n.pa)), e = 1 - Math.exp(-dt * 9), lim = (v, m) => Math.max(-m, Math.min(m, v));
    n.x += (lim(turn / d * 0.012, 0.05) - n.x) * e; n.y += (lim((pit - n.pit) / d * 0.012, 0.04) - n.y) * e;
    n.walk += ((Math.abs(st.bob - n.bob) > 1e-4 ? 1 : 0) - n.walk) * (1 - Math.exp(-dt * 6)); n.pa = st.pa; n.pit = pit; n.bob = st.bob;
    const br = Math.sin(st.t * 1.7), w = n.walk, kick = mz * mz;
    b.position.set((0.1 + Math.cos(st.bob) * 0.006 * w - n.x * 0.35) * k, (-0.083 + Math.abs(Math.sin(st.bob)) * 0.007 * w + br * 0.0012 - n.y * 0.3 + kick * 0.004) * k, (-0.215 + kick * 0.03) * k);
    b.rotation.set(mz * 0.12 + br * 0.004 - n.y * 0.6, 0.06 + n.x * 0.9, -n.x * 0.8 + Math.cos(st.bob) * 0.012 * w);
    u.flash.visible = mz > 0.3; u.flash.material.rotation = Math.random() * 6; u.fl.intensity = mz * 3;
    if (u.cell) u.cell.emissiveIntensity = 1.5 + 0.25 * Math.sin(st.t * 4) + mz * 2.5;   // the power cell flares with each shot
    if (u.trigger) u.trigger.rotation.y = 0.22 * Math.min(1, mz * 1.6);   // the finger squeezes the trigger
  }

  // ---------------- one level at a time ----------------
  let scene, camera, level = null, lights = [], fixtures = [], torch, blaster;
  camera = new THREE.PerspectiveCamera(66, 16 / 9, 0.02, 60);
  blaster = makeBlaster(); blaster.scale.setScalar(0.65); camera.add(blaster);

  // ---------------- caged strip lamps: Ryan's concept art (models/glb/ceiling_lamp.glb), all drawn in one go ----------------
  function hangLamps(sc, list) {
    const n = list.length, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); if (!n) return;
    // the top of each lamp touches the ceiling in the base; in the cavern it hangs on two rods
    const S = c => (c ? 1.15 : 0.8), drop = c => (c ? 0.55 : 0);
    const inst = (geo, mat, f) => { const im = new THREE.InstancedMesh(geo, mat, n); list.forEach((l, i) => im.setMatrixAt(i, f(l))); im.frustumCulled = false; sc.add(im); return im; };
    const at = ([x, h, z, c]) => m4.compose(V(x, h - drop(c) - 0.269 * S(c), z), q, V(S(c), S(c), S(c)));
    const tube = new THREE.CylinderGeometry(0.027, 0.027, 0.57, 14); tube.rotateZ(Math.PI / 2); tube.translate(0, 0.07, 0);
    const glow = inst(tube, new THREE.MeshBasicMaterial({ toneMapped: false }), at); list.forEach((l, i) => glow.setColorAt(i, new THREE.Color(l[3] ? 0xffd9a8 : 0xfffaf0)));
    const rod = new THREE.CylinderGeometry(0.008, 0.008, 1, 6);
    for (const sd of [-1, 1]) inst(rod, M.frame, ([x, h, z, c]) => m4.compose(V(x + sd * 0.262 * S(c), h - drop(c) / 2, z), q, V(1, Math.max(0.001, drop(c)), 1)));
    loadGlb('ceiling_lamp').then(f => { if (sc !== scene) return; f.scene.traverse(o => { if (o.isMesh) { o.material.color.setScalar(0.9); inst(o.geometry, o.material, at); } }); }).catch(() => { });
  }

  // ---------------- caged strip lamps: Ryan's concept art (models/glb/ceiling_lamp.glb), all drawn in one go ----------------
  function hangLamps(sc, list) {
    const n = list.length, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); if (!n) return;
    // the top of each lamp touches the ceiling in the base; in the cavern it hangs on two rods
    const S = c => (c ? 1.15 : 0.8), drop = c => (c ? 0.55 : 0);
    const inst = (geo, mat, f) => { const im = new THREE.InstancedMesh(geo, mat, n); list.forEach((l, i) => im.setMatrixAt(i, f(l))); im.frustumCulled = false; sc.add(im); return im; };
    const at = ([x, h, z, c]) => m4.compose(V(x, h - drop(c) - 0.269 * S(c), z), q, V(S(c), S(c), S(c)));
    const tube = new THREE.CylinderGeometry(0.027, 0.027, 0.57, 14); tube.rotateZ(Math.PI / 2); tube.translate(0, 0.07, 0);
    const glow = inst(tube, new THREE.MeshBasicMaterial({ toneMapped: false }), at); list.forEach((l, i) => glow.setColorAt(i, new THREE.Color(l[3] ? 0xffd9a8 : 0xfffaf0)));
    const rod = new THREE.CylinderGeometry(0.008, 0.008, 1, 6);
    for (const sd of [-1, 1]) inst(rod, M.frame, ([x, h, z, c]) => m4.compose(V(x + sd * 0.262 * S(c), h - drop(c) / 2, z), q, V(1, Math.max(0.001, drop(c)), 1)));
    loadGlb('ceiling_lamp').then(f => { if (sc !== scene) return; f.scene.traverse(o => { if (o.isMesh) { o.material.color.setScalar(0.9); inst(o.geometry, o.material, at); } }); }).catch(() => { });
  }

  function build(dg) {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020203);
    scene.fog = new THREE.FogExp2(0x0c0907, 0.045);
    // soft reflected light so the metal walls never go pitch black away from the lamps
    if (H.env) { scene.environment = H.env; scene.environmentIntensity = 0.32; }
    scene.add(camera);
    scene.add(new THREE.HemisphereLight(0x9aa8c4, 0x5a4430, 1.6));
    if (torch) { camera.remove(torch, torch.target); torch.dispose(); }
    torch = new THREE.SpotLight(0xfff2e0, 9, 16, 0.55, 0.6, 1.4); torch.position.set(0.1, -0.11, -0.46); camera.add(torch); camera.add(torch.target); torch.target.position.set(0, -0.1, -1);
    const map = dg.map, mh = map.length, mw = map[0].length;
    const isDoor = c => 'DBE'.includes(c) || LOCKS.includes(c);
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
    const doors = [], trim = [], bay = [];
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      const c = map[y][x];
      const open = c === '.' || isDoor(c);
      if (!open) continue;
      const h = isDoor(c) ? Math.max(hAt(x, y - 1), hAt(x, y + 1)) : hAt(x, y);
      // the four sides (each wall quad is wound so its face looks into this cell)
      const sides = [[0, -1, x + 1, y, x, y], [0, 1, x, y + 1, x + 1, y + 1], [-1, 0, x, y, x, y + 1], [1, 0, x + 1, y + 1, x + 1, y]];
      if (c === 'E') {   // the lift bay: metal walls, twice as deep as the map square
        for (const z of [y, y + 1]) { if (map[y][x - 1] !== 'E') quad(M.metal, x, z, x, z + 1, 0, h); if (map[y][x + 1] !== 'E') quad(M.metal, x + 1, z + 1, x + 1, z, 0, h); }
        quad(M.metal, x, y + 2, x + 1, y + 2, 0, h); bay.push([x, y]); continue;
      }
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
        else if (map[ny][nx] !== 'E' && isDoor(map[ny][nx]) && h > DOOR_H) quad(M.rock, ax, az, bx, bz, DOOR_H, h);   // rock above a low door
      }
      if (isDoor(c)) {
        // the blast door from Ryan's concept art (models/blastdoor.js): two halves that slide apart into the walls
        const ew = !solidAt(x - 1, y) || !solidAt(x + 1, y);   // passage runs east-west
        const g = new THREE.Group(); g.position.set(x + 0.5, 0, y + 0.5); if (ew) g.rotation.y = Math.PI / 2; scene.add(g);
        const lock = lockOf(c), bd = buildBlastDoor(THREE, { lock: lock ? lock.css : null }); g.add(bd);
        doors.push({ x, y, bd, open: 0, v: 0, shut: true });
      }
    }
    // all the wall trim in one draw call
    for (let i = trim.length - 1; i >= 0; i--) if (trim[i][5] > 1 && doors.some(d => Math.hypot(trim[i][0] - d.x - 0.5, trim[i][2] - d.y - 0.5) < 0.95)) trim.splice(i, 1);   // no ribs through the door frames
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
    const lampAt = [];
    // ceiling lamps: fixtures everywhere, real lights only on the nearest few
    for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
      if (map[y][x] === '#' || map[y][x] === 'R' || map[y][x] === 'S' || map[y][x] === 'C') continue;
      const cave = y >= 10;
      if (cave ? (x % 6 === 3 && y % 4 === 1) : (x % 4 === 2 && y % 3 === 1) || (y === 20 && x === 16)) {
        const hh = cave ? HIGH : LOW;
        if (!isDoor(map[y][x])) lampAt.push([x + 0.5, hh, y + 0.5, cave]);
        fixtures.push({ p: V(x + 0.5, cave ? hh - 0.95 : hh - 0.26, y + 0.5), warm: cave });
      }
    }
    hangLamps(scene, lampAt);
    // the cargo lift in its bay: Ryan's concept art (models/cargolift.js), short side to the room so you can walk on
    let lift = null;
    if (bay.length) {
      const bx = bay.reduce((s, b) => s + b[0] + 0.5, 0) / bay.length, bz = bay[0][1], hw = bay.length / 2, put = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); scene.add(o); return o; };
      lift = buildCargoLift(THREE); lift.rotation.y = Math.PI / 2; lift.position.set(bx, 0.02, bz + 1.02); scene.add(lift);
      plane(hw * 2, 2, M.floor, bx, 0.02, bz + 1, true, [2, 2]); plane(hw * 2, 2, M.ceil, bx, HIGH - 0.01, bz + 1, false, [2, 2]);
      lift.userData.lamps = [];
      for (const sd of [-1, 1]) {
        put(0.14, HIGH, 0.2, M.frame, bx + sd * (hw - 0.02), HIGH / 2, bz); put(0.05, 1.1, 0.02, M.hazard, bx + sd * (hw - 0.02), 0.75, bz - 0.105);
        lift.userData.lamps.push(put(0.06, 0.16, 0.03, new THREE.MeshBasicMaterial({ color: 0xff3030, toneMapped: false }), bx + sd * (hw - 0.02), 1.5, bz - 0.11));
      }
      put(hw * 2 + 0.1, 0.2, 0.2, M.frame, bx, HIGH - 0.1, bz);
      fixtures.push({ p: V(bx, HIGH - 0.5, bz + 0.9), warm: false });
    }
    lights = [];
    for (let i = 0; i < 8; i++) { const l = new THREE.PointLight(0xfff0d8, 0, 7, 1.3); scene.add(l); lights.push(l); }
    scene.add(pts);
    level = { dg, doors, lift, objs: new Map(), spare: [], w: mw, h: mh }; window.__dl = level; window.__sc = scene;
    // build every character now and compile all the shaders while loading, not in the middle of play
    for (const e of dg.ents) objFor(e);
    const extra = []; for (let i = 0; i < 3; i++) { const o = objFor({ kind: 'wraith' }); extra.push(o); }
    for (const o of extra) { level.objs.forEach((v, k) => { if (v === o) level.objs.delete(k); }); level.spare.push(o); }
    // the rigged models arrive a moment after they are made: compile again once they are all in
    const sc0 = scene, rs = []; level.objs.forEach(o => { if (o.m && o.m.ready) rs.push(o.m.ready); if (o.mc) rs.push(o.mc.ready); });
    Promise.all(rs).then(() => { if (scene !== sc0) return; const hid = extra.filter(o => !o.g.visible); hid.forEach(o => o.g.visible = true); try { renderer.compile(scene, camera); } catch (e) { } hid.forEach(o => o.g.visible = false); }).catch(() => { });
    try { renderer.compile(scene, camera); } catch (e) { }
    for (const o of extra) o.g.visible = false;
  }

  function objFor(e) {
    let o = level.objs.get(e);
    if (o) return o;
    if (e.kind === 'boss') { const c = buildColossus(THREE, { ground: 'moon' }); c.group.scale.setScalar(0.5); o = { kind: 'boss', m: c, g: c.group }; }
    else if ((e.kind === 'wraith' || e.kind === 'mimic') && level.spare.length) { o = level.spare.pop(); o.last = null; o.morphFx = false; o.deadT = null; o.moving = false; o.flash = 0; o.atk = false; o.m.setAttack(false); o.m.setMove(false); o.m.play('Idle', { fade: 0 }); if (e.kind === 'mimic') { if (o.mc) o.mc.reset(); else addMechanic(o); } level.objs.set(e, o); return o; }
    else if (e.kind === 'wraith' || e.kind === 'mimic') {
      const w = buildGrainwraith(THREE, { ground: 'moon', variant: (wraithLook++) % 5 }); w.group.scale.setScalar(0.42);   // take turns: original + 4 sub-variants
      const g = new THREE.Group(); g.add(w.group);
      o = { kind: 'wraith', m: w, g }; if (e.kind === 'mimic') addMechanic(o);
    }
    else if (e.kind === 'health') o = { g: makeMedkit() };
    else if (e.kind === 'key') o = { g: makeKeycard(e.color) };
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
    // riding the lift: the deck rises and takes the player with it
    const ride = dg.ride, L = level.lift, eye = EYE + (ride && L ? ride.on * (L.userData.deckY(ride.h) + 0.02) : 0);
    if (L) { L.userData.setRise(ride ? ride.h : 0); for (const l of L.userData.lamps) l.material.color.set(dg.hasEngine ? 0x30ff60 : 0xff3030); }
    camera.position.set(dg.px, eye + bob - (dg.dead > 0 ? Math.min(0.4, dg.dead * 0.4) : 0), dg.py);
    camera.lookAt(dg.px + Math.cos(dg.pa), eye + bob - (dg.dead > 0 ? 0.3 : 0), dg.py + Math.sin(dg.pa));
    if (dg.dead > 0) camera.rotateZ(Math.min(0.5, dg.dead * 0.4));
    // blaster: sway with walking, kick and flash when firing
    moveBlaster(blaster, dt, dg);
    // nearest lamps get the real lights
    const here = V(dg.px, 1, dg.py);
    fixtures.sort((a, b) => a.p.distanceToSquared(here) - b.p.distanceToSquared(here));
    lights.forEach((l, i) => { const f = fixtures[i]; if (!f) { l.intensity = 0; return; } l.position.copy(f.p); l.color.set(f.warm ? 0xffb070 : 0xfff0d8); l.intensity = f.warm ? 5 : 3.5; l.distance = f.warm ? 11 : 8; });
    // doors: the leaves slide apart once the logic opens them, and slide shut again behind you
    // (they reopen as you or anything else comes near)
    for (const d of level.doors) {
      const c = dg.map[d.y][d.x], unlocked = c === '.' || c === 'o';
      const near = Math.hypot(dg.px - d.x - 0.5, dg.py - d.y - 0.5) < 2.5 || dg.ents.some(e => !e.gone && e.kind !== 'health' && e.kind !== 'key' && Math.hypot(e.x - d.x - 0.5, e.y - d.y - 0.5) < 1.6);
      const want = unlocked && (near || c === 'o') ? 1 : 0, w = want ? 7 : 4.6;
      // heavy but smooth: the halves pick up speed, glide and settle, even when they change direction half way
      for (let n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; n > 0; n--) { d.v += (w * w * (want - d.open) - 2 * w * d.v) * h; d.open += d.v * h; }
      if (Math.abs(want - d.open) < 0.002 && Math.abs(d.v) < 0.02) { d.open = want; d.v = 0; }
      d.open = Math.min(1, Math.max(0, d.open));
      const snd = typeof Sfx !== 'undefined';
      if (want !== d.want) { if (d.want !== undefined && !(want && c === 'o') && snd && Sfx.door) Sfx.door(); d.want = want; }   // (the game logic plays the sound for the first opening)
      if (!want && d.open < 0.02 && !d.shut) { d.shut = true; if (snd && Sfx.noise) Sfx.noise(0.12, 0.12, 220, 60); } else if (d.open > 0.1) d.shut = false;   // a soft thud as they meet
      d.bd.userData.setOpen(d.open);
      const moving = Math.abs(d.v) > 0.05;
      d.bd.userData.setLamp(moving ? (dg.t * 5 % 1 < 0.6 ? 0xffa020 : 0x402000) : unlocked || c === 'D' ? 0x20ff50 : 0xff2020);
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
      else if (e.kind === 'engine') { o.g.rotation.y = Math.PI + 0.4; o.g.children.forEach(c => { if (c.userData.cog) { c.userData.spin(t); c.rotation.y = Math.sin(t * 0.5) * 0.5; c.position.y = 0.72 + Math.sin(t * 1.6) * 0.03; } }); }
      else if (o.kind === 'wraith') {
        o.g.rotation.y = face;
        const disguised = e.kind === 'mimic' && e.state === 'disguised';
        const morphing = e.state === 'morph';
        const showMech = disguised || (morphing && e.mt < 0.97);
        if (o.mech) o.mech.visible = showMech; o.m.group.visible = !showMech || (morphing && e.mt > 0.5);   // the Grainwraith rises out of the falling sand
        if (showMech && o.mc) o.mc.update(dt, { dist: Math.hypot(dg.px - e.x, dg.py - e.y), reveal: morphing ? e.mt : 0 });
        if (morphing && e.mt > 0.2 && e.mt < 0.95) burst(e.x, Math.max(0, 0.85 - e.mt), e.y, 7, 0.5, 0.5);
        if (morphing && !o.morphFx) { o.morphFx = true; burst(e.x, 0.3, e.y, 60, 0.6); }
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
  return { frame, M, makeBlaster, moveBlaster };
}
