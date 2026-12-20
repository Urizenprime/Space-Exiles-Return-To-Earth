// ============================================================
//  3D WORLD (three.js): the realistic look of the Red Comet model
//  Draws into the <canvas id="gl"> that sits under the game's 2D
//  canvas. The 2D canvas keeps the menus, talking, HUD, lasers.
//
//  Views (a scene picks one each frame with GFX.render(dt, view, state)):
//   'cockpit'  first person in the Red Comet: space battles, landing
//   'comet'    the Red Comet seen from outside: title, escape, ending
//   null       nothing in 3D (the scene draws everything in 2D)
//
//  If WebGL is missing, GFX.ready stays false and every scene keeps
//  its older 2D drawing.
// ============================================================
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCockpit } from '../models/cockpit.js';
import { buildRedComet } from '../models/redcomet.js';
import { buildSteamship } from '../models/steamship.js';
import { setupDungeon } from './dungeon3d.js';
import { buildDuster } from '../models/duster.js';
import { buildDrone, buildMoonBase } from '../models/props.js';
import { loadAlien } from '../models/alienKit.js';
import { makeArtemis3D } from '../models/artemis3d.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const G = window.GFX = { ready: false, view: null, error: null, quality: 1 };
const glCanvas = document.getElementById('gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
} catch (e) { G.error = 'WebGL not available'; }

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function seeded(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function starfield() {
  const t = canvasTex(4096, 2048, (g, w, h) => {
    g.fillStyle = '#020309'; g.fillRect(0, 0, w, h);
    for (const [x, y, r, col] of [[600, 420, 420, 'rgba(110,20,40,0.25)'], [1500, 600, 380, 'rgba(30,40,120,0.22)'], [1100, 250, 260, 'rgba(90,40,120,0.15)']]) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 9000; i++) { const b = Math.pow(Math.random(), 3), c = Math.random(); g.fillStyle = `rgba(${c < 0.2 ? '255,220,200' : c < 0.4 ? '200,215,255' : '255,255,255'},${0.2 + b * 0.8})`; const z = b > 0.9 ? 2 : 1; g.fillRect(Math.random() * w, Math.random() * h, z, z); }
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

// ---------- shared planet materials ----------
let earthMat, moonMat, cloudMat, atmoMat;
// smooth 3D value noise (0..1)
function noise3(seed) {
  const R = seeded(seed), P = new Uint8Array(512), G = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; G[i] = R(); }
  for (let i = 255; i > 0; i--) { const j = (R() * (i + 1)) | 0; [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const sm = t => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = sm(x - X), fy = sm(y - Y), fz = sm(z - Z);
    const h = (i, j, k) => G[P[P[P[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)]];
    return L(L(L(h(0, 0, 0), h(1, 0, 0), fx), L(h(0, 1, 0), h(1, 1, 0), fx), fy), L(L(h(0, 0, 1), h(1, 0, 1), fx), L(h(0, 1, 1), h(1, 1, 1), fx), fy), fz);
  };
}
function planetMaterials() {
  // Earth painted from 3D noise sampled on the sphere (no seams): oceans, continents, deserts, ice caps
  const N3 = noise3(7);
  const fbm = (x, y, z, o) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += a * N3(x * f, y * f, z * f); a *= 0.5; f *= 2.03; } return v; };
  const EW = 1024, EH = 512, land = new Float32Array(EW * EH);
  for (let j = 0; j < EH; j++) {
    const lat = (0.5 - (j + 0.5) / EH) * Math.PI, cl = Math.cos(lat), y = Math.sin(lat);
    for (let i = 0; i < EW; i++) { const lon = (i + 0.5) / EW * Math.PI * 2; land[j * EW + i] = fbm(Math.cos(lon) * cl * 1.6 + 5, y * 1.6, Math.sin(lon) * cl * 1.6, 6); }
  }
  const earthMap = canvasTex(EW, EH, (g, w, h) => {
    const id = g.createImageData(w, h), d = id.data;
    for (let j = 0; j < h; j++) {
      const lat = Math.abs(0.5 - (j + 0.5) / h) * 2;
      for (let i = 0; i < w; i++) {
        const v = land[j * w + i], k = (j * w + i) * 4; let r, gg, b;
        if (v < 0.5) { const dp = Math.min(1, (0.5 - v) * 5); r = 8 + 14 * (1 - dp); gg = 38 + 40 * (1 - dp); b = 92 + 50 * (1 - dp); }
        else {
          const hgt = Math.min(1, (v - 0.5) * 4), dry = Math.max(0, 1 - Math.abs(lat - 0.3) * 4) * (0.6 + N3(i * 0.05, j * 0.05, 3) * 0.8);
          r = 52 + hgt * 60 + dry * 120; gg = 86 + hgt * 30 + dry * 70; b = 40 + hgt * 30 + dry * 30;
        }
        if (lat > 0.82 + N3(i * 0.03, j * 0.03, 9) * 0.1) { r = gg = 236; b = 245; }
        d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = 255;
      }
    }
    g.putImageData(id, 0, 0);
  });
  const earthRough = canvasTex(EW, EH, (g, w, h) => { const id = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { const v = land[i] < 0.5 ? 90 : 235; id.data.set([v, v, v, 255], i * 4); } g.putImageData(id, 0, 0); }, false);
  earthMat = new THREE.MeshStandardMaterial({ map: earthMap, roughnessMap: earthRough, roughness: 1, metalness: 0 });
  cloudMat = new THREE.MeshStandardMaterial({
    transparent: true, depthWrite: false, roughness: 1,
    alphaMap: canvasTex(EW, EH, (g, w, h) => {
      const id = g.createImageData(w, h);
      for (let j = 0; j < h; j++) { const lat = (0.5 - (j + 0.5) / h) * Math.PI, cl = Math.cos(lat), y = Math.sin(lat);
        for (let i = 0; i < w; i++) { const lon = (i + 0.5) / w * Math.PI * 2; const v = fbm(Math.cos(lon) * cl * 3, y * 6, Math.sin(lon) * cl * 3 + 9, 5); const a = Math.max(0, Math.min(1, (v - 0.47) * 4)) * 255; id.data.set([a, a, a, 255], (j * w + i) * 4); } }
      g.putImageData(id, 0, 0);
    }, false),
  });
  atmoMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
    uniforms: { sunDir: { value: V(-0.6, 0.5, 0.6).normalize() } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vW = normalize(mat3(modelMatrix)*normal); vN = normalize(normalMatrix*normal); vV = normalize(-(modelViewMatrix*vec4(position,1.0)).xyz); gl_Position = projectionMatrix*viewMatrix*wp; }',
    fragmentShader: 'uniform vec3 sunDir; varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.0); float d = dot(normalize(vW), sunDir); float lit = smoothstep(-0.35, 0.4, d); gl_FragColor = vec4(vec3(0.35,0.65,1.0) * f * 1.6 * (0.15 + lit), 1.0); }',
  });
  const craters = (g, w, h, bump) => {
    const R = seeded(11);
    g.fillStyle = bump ? '#808080' : '#9a9a96'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = R(); g.fillStyle = `rgba(${v > 0.5 ? '255,255,255' : '0,0,0'},${bump ? 0.08 : 0.05})`; g.fillRect(R() * w, R() * h, 2 + R() * 4, 2 + R() * 4); }
    if (!bump) for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(60,60,64,0.35)'; g.beginPath(); g.ellipse(R() * w, R() * h, 40 + R() * 120, 30 + R() * 80, R() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 260; i++) {
      const x = R() * w, y = R() * h, r = 3 + Math.pow(R(), 3) * 40;
      g.fillStyle = bump ? '#505050' : 'rgba(70,70,72,0.6)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.strokeStyle = bump ? '#c0c0c0' : 'rgba(210,210,205,0.5)'; g.lineWidth = Math.max(1, r * 0.2); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
    }
  };
  moonMat = new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTex(1024, 512, (g, w, h) => craters(g, w, h, false)), bumpMap: canvasTex(1024, 512, (g, w, h) => craters(g, w, h, true), false), bumpScale: 3 });
}
function makeEarth(r) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 96, 48), earthMat));
  const cl = new THREE.Mesh(new THREE.SphereGeometry(r * 1.008, 96, 48), cloudMat); cl.userData.clouds = true; g.add(cl);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 1.06, 96, 48), atmoMat));
  return g;
}
function makeMoon(r) { return new THREE.Mesh(new THREE.SphereGeometry(r, 96, 48), moonMat); }

// ---------- the Aurora: the human fleet's big support ship ----------
function makeAurora() {
  const g = new THREE.Group();
  const hullM = new THREE.MeshStandardMaterial({ color: 0x6c7682, metalness: 0.7, roughness: 0.45 });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 0.7, roughness: 0.5 });
  const blueM = new THREE.MeshStandardMaterial({ color: 0x2e5fb0, metalness: 0.4, roughness: 0.4 });
  const winM = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffe9a8, emissiveIntensity: 1.4 });
  const engM = new THREE.MeshStandardMaterial({ color: 0x113355, emissive: 0x88d4ff, emissiveIntensity: 3 });
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  add(new THREE.BoxGeometry(520, 60, 110), hullM, 0, 0, 0);
  add(new THREE.ConeGeometry(55, 120, 4), hullM, 320, 0, 0, 0, 0, -Math.PI / 2);
  add(new THREE.BoxGeometry(140, 50, 70), darkM, -120, 50, 0);
  add(new THREE.BoxGeometry(70, 36, 50), darkM, 90, 44, 0);
  add(new THREE.BoxGeometry(220, 20, 130), darkM, -40, -38, 0);
  add(new THREE.BoxGeometry(440, 8, 112), blueM, 0, 4, 0);
  for (let i = 0; i < 18; i++) add(new THREE.BoxGeometry(10, 5, 2), winM, -200 + i * 24, 16, 56);
  for (let i = 0; i < 18; i++) add(new THREE.BoxGeometry(10, 5, 2), winM, -200 + i * 24, 16, -56);
  for (const z of [-30, 30]) add(new THREE.CylinderGeometry(22, 26, 30, 24), engM, -268, 0, z, 0, 0, Math.PI / 2);
  return g;
}
// small grey fleet fighters
function makeAlly() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.7, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.ConeGeometry(6, 34, 4), m); body.rotation.x = Math.PI / 2; body.scale.set(1, 1, 0.5); g.add(body);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(40, 1.5, 12), m); wing.position.z = -6; g.add(wing);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(3, 12, 8), new THREE.MeshBasicMaterial({ color: 0x78c8ff })); glow.position.z = -18; g.add(glow);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 8), new THREE.MeshStandardMaterial({ color: 0x3b7bd9, metalness: 0.2, roughness: 0.2 })); cab.position.set(0, 3, 2); g.add(cab);
  return g;
}
// floating wreckage
function makeDebris(n, spread, seed = 3, zSpread = spread) {
  const g = new THREE.Group(), R = seeded(seed);
  // hull plating with panel lines and scorch marks, shared by all the pieces
  const plate = (burn) => canvasTex(256, 256, (g, w, h) => {
    const r = seeded(burn ? 21 : 17);
    g.fillStyle = burn ? '#2c2a28' : '#69737e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},0.06)`; g.fillRect(r() * w, r() * h, 3 + r() * 8, 3 + r() * 8); }
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { const y = r() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let i = 0; i < 6; i++) { const gr = g.createRadialGradient(r() * w, r() * h, 2, r() * w, r() * h, 60); gr.addColorStop(0, 'rgba(10,8,6,0.7)'); gr.addColorStop(1, 'rgba(10,8,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  });
  const ms = [new THREE.MeshStandardMaterial({ map: plate(false), metalness: 0.75, roughness: 0.45 }), new THREE.MeshStandardMaterial({ map: plate(true), metalness: 0.6, roughness: 0.7 })];
  const hot = new THREE.MeshStandardMaterial({ map: plate(true), metalness: 0.5, roughness: 0.7, emissive: 0xff5a10, emissiveIntensity: 0.6, emissiveMap: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#000'); gr.addColorStop(0.8, '#331000'); gr.addColorStop(1, '#ffb060'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) });
  for (let i = 0; i < n; i++) {
    const s = R() < 0.12 ? 3 + R() * 4 : 0.4 + R() * 2.2;   // a few big hull slabs from the Aurora
    const o = new THREE.Mesh(new THREE.BoxGeometry(s * (1 + R() * 3), s * 0.4, s * (1 + R())), R() < 0.2 ? hot : ms[i % 2]);
    o.position.set((R() - 0.5) * spread, (R() - 0.5) * spread * 0.4, (R() - 0.5) * zSpread);
    o.rotation.set(R() * 6, R() * 6, R() * 6); o.userData.spin = V(R() - 0.5, R() - 0.5, R() - 0.5);
    g.add(o);
  }
  return g;
}

// ---------- Duster fighters and their sand-fire shots (shared by views) ----------
const DUSTER_SCALE = 28;   // bigger so the Dusters read clearly against space
function dusterPool(parent) { return { parent, list: [], shots: [] }; }
let shotTex;
function syncDusters(pool, dt, ds, toV, scale = DUSTER_SCALE, aim) {
  while (pool.list.length < ds.length) {
    const d = buildDuster(THREE); d.group.scale.setScalar(scale);
    d.group.traverse(o => { if (o.isPointLight && o.intensity === 0) o.visible = false; });
    pool.parent.add(d.group); pool.list.push(d);
  }
  pool.list.forEach((d, i) => {
    const e = ds[i]; d.group.visible = !!e; if (!e) return;
    d.group.position.copy(toV(e));
    if (e.dir2d != null) { _q.setFromRotationMatrix(_B); _q2.setFromAxisAngle(_Z3, -e.dir2d); _q3.setFromAxisAngle(_Z0, 0.5); d.group.quaternion.copy(_q2).multiply(_q).multiply(_q3); }
    else { d.group.lookAt(aim ? aim(e) : V(0, 0, 0)); if (e.phase === 'out') d.group.rotateY(Math.PI); d.group.rotateZ(Math.sin((e.t || 0) * 1.3) * 0.35); }
    if ((e.flash || 0) > (d._fl || 0) + 0.3 && d.hit) d.hit(); d._fl = e.flash || 0;
    d.update(dt);
  });
}
function syncShots(pool, shots, toV, size) {
  if (!shotTex) shotTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, '#ffd080'); gr.addColorStop(0.6, 'rgba(255,120,30,0.5)'); gr.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  while (pool.shots.length < shots.length) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: shotTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); pool.parent.add(sp); pool.shots.push(sp); }
  pool.shots.forEach((sp, i) => { const s = shots[i]; sp.visible = !!s; if (s) { sp.position.copy(toV(s)); sp.scale.setScalar(size * (0.9 + Math.random() * 0.2)); } });
}

// ============================================================
//  VIEW 1: COCKPIT (space battles, landing, fly-out)
// ============================================================
let cDusters, xDusters, shellParts, worldCam, glance = 0;
let beams, cockpit, world, earth, moon, aurora, allies = [], streaks, boom, boomLight, landDomes, ground;
function setupCockpit() {
  cockpit = buildCockpit(THREE, renderer);
  const sc = cockpit.scene;
  // the cockpit model ships with its own Earth; the game places its own planets
  sc.traverse(o => { if (o.isMesh && o.geometry && o.geometry.parameters && o.geometry.parameters.radius >= 200) o.visible = false; });
  sc.background = starfield();
  // Two cameras, the way many cockpit games do it: space and the fighters are drawn by a "world" camera
  // that looks straight ahead with a normal field of view, then the cockpit is drawn on top by its own
  // wide camera that sits it low on the screen. Holding the glance button tips the cockpit camera down
  // to read the consoles. shellParts = the cockpit's own meshes (its lights stay on for both passes).
  shellParts = sc.children.filter(o => !o.isLight);
  worldCam = new THREE.PerspectiveCamera(WORLD_FOV, 16 / 9, 0.5, 6000);
  world = new THREE.Group(); world.matrixAutoUpdate = false; sc.add(world);
  earth = makeEarth(1); world.add(earth);
  moon = makeMoon(1); world.add(moon);
  aurora = makeAurora(); world.add(aurora);
  // a warm "sun" that lights the ships out in space (it lives in the world group, so it never lights the cockpit pass)
  const key = new THREE.DirectionalLight(0xffe2c0, 2.4); key.position.set(-400, 600, -300); world.add(key, key.target);
  const fillW = new THREE.DirectionalLight(0x7090ff, 0.8); fillW.position.set(500, -200, 400); world.add(fillW, fillW.target);
  for (let i = 0; i < 4; i++) { const a = makeAlly(); allies.push(a); world.add(a); }
  boom = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 1, toneMapped: false }));
  boom.visible = false; world.add(boom);
  boomLight = new THREE.PointLight(0xffd090, 0, 0, 0); world.add(boomLight);
  cDusters = dusterPool(world);
  // speed streaks: these stay with the ship (not the world)
  const N = 160, P = new Float32Array(N * 6);
  streaks = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)), new THREE.LineBasicMaterial({ color: 0xb4c8ff, transparent: true, opacity: 0.35 }));
  streaks.userData.s = Array.from({ length: N }, () => ({ x: (Math.random() - 0.5) * 1200, y: (Math.random() - 0.5) * 800, z: Math.random() * 900 + 10 }));
  streaks.frustumCulled = false; sc.add(streaks);
  // our laser beams: they start out at the wing cannons, so the cockpit hides where they begin
  beams = new THREE.Group(); sc.add(beams);
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const outer = new THREE.MeshBasicMaterial({ color: 0xff2a20, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const inner = new THREE.MeshBasicMaterial({ color: 0xffe0d0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (let i = 0; i < 6; i++) { const b = new THREE.Group(); const o = new THREE.Mesh(beamGeo, outer), c = new THREE.Mesh(beamGeo, inner); c.scale.set(0.35, 0.35, 1); b.add(o, c); b.visible = false; o.frustumCulled = c.frustumCulled = false; beams.add(b); }
  // the old rebel base on the Moon: domes and towers for the landing
  landDomes = buildMoonBase(THREE, RoundedBoxGeometry);
  landDomes.visible = false; world.add(landDomes);
  // the Moon's surface for landing and take-off: rolling grey dust with craters, a tiled texture up close
  const N3 = noise3(31), GS = 9000, GN = 220;
  const gg = new THREE.PlaneGeometry(GS, GS, GN, GN); gg.rotateX(-Math.PI / 2);
  const pa = gg.attributes.position;
  const craters = []; { const r = seeded(41); for (let i = 0; i < 90; i++) craters.push([(r() - 0.5) * GS, (r() - 0.5) * GS, 30 + Math.pow(r(), 2) * 260]); }
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), z = pa.getZ(i);
    let y = (N3(x / 900, 0, z / 900) - 0.5) * 120 + (N3(x / 220, 5, z / 220) - 0.5) * 30;
    for (const [cx, cz, cr] of craters) { const d = Math.hypot(x - cx, z - cz) / cr; if (d < 1.3) y += d < 1 ? -(1 - d * d) * cr * 0.25 : (1.3 - d) / 0.3 * cr * 0.06; }
    if (Math.hypot(x, z) < 260) y *= Math.hypot(x, z) / 260;   // flat pad where the base stands
    pa.setY(i, y);
  }
  gg.computeVertexNormals();
  const gmap = moonMat.map.clone(), gbump = moonMat.bumpMap.clone();
  for (const t of [gmap, gbump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14); t.needsUpdate = true; }
  ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ map: gmap, bumpMap: gbump, bumpScale: 4, color: 0x8c8c88, roughness: 1 }));
  ground.visible = false; world.add(ground);
}
let EYE_LIFT = 0.12, EYE_BACK = 0.15, COCKPIT_FOV = 84, EYE_TILT = 0.22, GLANCE_TILT = 0.34, WORLD_FOV = 68, SQUASH = 0.72;   // Ryan: a wider view that shows both side consoles
const _S = new THREE.Matrix4(), _T = new THREE.Matrix4();
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const _F = new THREE.Matrix4().makeScale(-1, 1, 1), _M = new THREE.Matrix4(), _Y = new THREE.Matrix4(), _P = new THREE.Matrix4(), _Z = new THREE.Matrix4();
// 2D game coordinates (x right, y up, z ahead) -> the 3D cockpit scene (x is mirrored)
const P3 = (x, y, z) => V(-x, y, z);
function cockpitFrame(dt, st) {
  const sc = cockpit.scene;
  glance += ((st.glance ? 1 : 0) - glance) * Math.min(1, dt * 6);
  // the world turns around the ship to match the 2D camera (yaw, pitch, roll)
  const cy = Math.cos(st.yaw || 0), sy = Math.sin(st.yaw || 0), cp = Math.cos(st.pitch || 0), sp2 = Math.sin(st.pitch || 0);
  _Y.set(cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1);
  _P.set(1, 0, 0, 0, 0, cp, -sp2, 0, 0, sp2, cp, 0, 0, 0, 0, 1);
  _Z.makeRotationZ(st.roll || 0);
  _M.copy(_Z).multiply(_F).multiply(_P).multiply(_Y).multiply(_F);
  world.matrix.copy(_M); world.matrixWorldNeedsUpdate = true;
  sc.backgroundRotation.setFromRotationMatrix(_M);
  // planets
  earth.visible = !!st.earth; moon.visible = !!st.moon;
  if (st.earth) { earth.position.copy(P3(...st.earth.p)); earth.scale.setScalar(st.earth.r); earth.rotation.y += dt * 0.01; }
  if (st.moon) { moon.position.copy(P3(...st.moon.p)); moon.scale.setScalar(st.moon.r); moon.rotation.set(1.2, 0.4, 0); }
  // the Aurora and its explosion
  aurora.visible = !!st.aurora && !st.aurora.gone;
  if (st.aurora) { aurora.position.copy(P3(...st.aurora.p)); aurora.rotation.set(0.05, 0.35, 0.04 + (st.aurora.hurt || 0) * 0.05 * Math.sin(performance.now() / 40)); aurora.scale.setScalar(st.aurora.scale || 1); }
  boom.visible = !!(st.aurora && st.aurora.boom > 0);
  if (boom.visible) { const k = st.aurora.boom; boom.position.copy(aurora.position); boom.scale.setScalar(40 + k * 700); boom.material.opacity = Math.max(0, 1 - k * 0.7); boomLight.position.copy(aurora.position); boomLight.intensity = Math.pow(Math.max(0, 1 - k), 3) * 6; }
  else boomLight.intensity = 0;
  // fleet fighters
  allies.forEach((a, i) => { const s = st.allies && st.allies[i]; a.visible = !!s; if (s) { a.position.copy(P3(s.x, s.y, s.z)); a.rotation.set(0.2, Math.PI + Math.sin(s.ph) * 0.8, Math.sin(s.ph * 1.3) * 0.5); } });
  // landing site
  ground.visible = !!st.ground;
  if (st.ground) ground.position.copy(P3(...st.ground.p));
  landDomes.visible = !!st.base;
  if (st.base) { landDomes.position.copy(P3(...st.base.p)); for (const c of landDomes.children) if (c.userData.blink) c.material.emissiveIntensity = (performance.now() % 1000) < 500 ? 3 : 0.2; }
  // Duster fighters and their shots
  syncDusters(cDusters, dt, st.dusters || [], e => P3(e.x, e.y, e.z));
  syncShots(cDusters, st.shots || [], e => P3(e.x, e.y, e.z), 34);
  // laser beams from the wing cannons, in the ship's own frame
  beams.children.forEach((b, i) => {
    const L = st.lasers && st.lasers[i]; b.visible = !!L; if (!L) return;
    _a.set(-L.side * 3.2, -1.1, 2.5);                       // cannon (screen right = -x here)
    if (L.tgt) _b.copy(P3(...L.tgt)).applyMatrix4(world.matrix); else _b.set(0, 0, 2400);
    const k = L.k, t0 = Math.min(1, k * 0.7), t1 = Math.min(1, k + 0.35);
    const a = _a.clone().lerp(_b, t0), e = _a.clone().lerp(_b, t1), len = a.distanceTo(e);
    b.position.copy(a); b.lookAt(e); const w = 0.34 * (1 - k * 0.5); b.scale.set(w, w, Math.max(0.01, len));
  });
  // speed streaks
  const sp = st.speed == null ? 260 : st.speed, P = streaks.geometry.attributes.position.array;
  streaks.visible = sp > 0;
  streaks.userData.s.forEach((s, i) => {
    s.z -= dt * sp; if (s.z < 10) { s.z += 900; s.x = (Math.random() - 0.5) * 1200; s.y = (Math.random() - 0.5) * 800; }
    P[i * 6] = s.x; P[i * 6 + 1] = s.y; P[i * 6 + 2] = s.z; P[i * 6 + 3] = s.x; P[i * 6 + 4] = s.y; P[i * 6 + 5] = s.z + 30;
  });
  streaks.geometry.attributes.position.needsUpdate = true;
  if (st.mood) cockpit.setMood(st.mood);
  if (st.shield != null) { const s = st.shield; cockpit.setShields(s, s, s, s); }
  cockpit.update(Math.max(dt, 1 / 120), st.mode || 0, { yaw: 0, pitch: -(EYE_TILT + (GLANCE_TILT - EYE_TILT) * ease3(glance)), stickX: st.stickX || 0, stickY: st.stickY || 0 });
  // in the game the pilot sits a little higher than in the Model Lab, so the dash sits lower and more of space shows
  cockpit.camera.position.y += EYE_LIFT; cockpit.camera.position.z -= EYE_BACK;
  worldCam.position.copy(cockpit.camera.position); worldCam.rotation.set(0, Math.PI, 0); worldCam.fov = WORLD_FOV;
  cockpit.camera.fov = COCKPIT_FOV;
  return { scene: sc, camera: cockpit.camera, world: worldCam };
}

// ============================================================
//  VIEW 2: THE RED COMET FROM OUTSIDE (title, escape, ending)
// ============================================================
let dungeon;
let cs, ccam, comet, cEarth, cMoon, cDebris, cSun;
function setupComet() {
  cs = new THREE.Scene();
  cs.background = starfield();
  const pm = new THREE.PMREMGenerator(renderer);
  cs.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; cs.environmentIntensity = 0.45;
  cSun = new THREE.DirectionalLight(0xfff0e0, 3.2); cSun.position.set(-30, 40, 30); cSun.castShadow = true;
  cSun.shadow.mapSize.set(2048, 2048); Object.assign(cSun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 120 });
  cs.add(cSun, cSun.target);
  const rim = new THREE.DirectionalLight(0xff4050, 1.2); rim.position.set(20, 8, -30); cs.add(rim);
  const fill = new THREE.DirectionalLight(0x6080ff, 0.7); fill.position.set(30, -10, 20); cs.add(fill);
  cs.add(new THREE.HemisphereLight(0x8090b0, 0x100808, 0.3));
  comet = buildRedComet(THREE); comet.group.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); cs.add(comet.group);
  cEarth = makeEarth(1); cs.add(cEarth);
  cMoon = makeMoon(1); cs.add(cMoon);
  cDebris = makeDebris(90, 160, 3, 50); cs.add(cDebris);
  ccam = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 20000);
  xDusters = dusterPool(cs);
}
const _B = new THREE.Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1);  // model nose (+z) -> up the screen, top -> camera
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _Z3 = V(0, 0, 1), _Z0 = V(0, 0, 1);
// the outside view's standard camera: a game-pixel point (x, y) on the plane z = 0 lands exactly there on screen
const PD = 60, PFOV = 38;
G.plane = (x, y, z = 0) => { const k = 2 * PD * Math.tan(PFOV * Math.PI / 360) / 540 * (PD - z) / PD; return [(x - W / 2) * k, -(y - 270) * k, z]; };
G.planeScale = (z = 0) => 2 * PD * Math.tan(PFOV * Math.PI / 360) / 540 * (PD - z) / PD;   // 3D units per game pixel
G.planeCam = { p: [0, 0, PD], t: [0, 0, 0], fov: PFOV };

// ============================================================
//  VIEW: ON FOOT ON THE MOON (from the landing pad to the hangar), first person
//  The Moon base model is built at 0.4 scale so its hangar is a real walk-in size.
// ============================================================
const SURF_K = 0.4;
let surf = null;
function setupSurface() {
  if (surf) return surf;
  const sc = new THREE.Scene(); sc.background = starfield();
  // far side of the Moon: no Earth in the sky, only starlight, the base's floodlights and Ash's helmet lamp
  sc.add(new THREE.HemisphereLight(0x8a96b8, 0x2a2826, 0.9));
  const star = new THREE.DirectionalLight(0xb8c6ff, 1.1); star.position.set(-40, 60, -30); sc.add(star, star.target);
  const pm = new THREE.PMREMGenerator(renderer); sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.25;
  // grey dust, flat round the base, rolling and cratered further out
  const N3 = noise3(57), GS = 1400, GN = 180, gg = new THREE.PlaneGeometry(GS, GS, GN, GN); gg.rotateX(-Math.PI / 2);
  const pa = gg.attributes.position;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i) - 20, d = Math.hypot(x, z * 0.8); const far = Math.min(1, Math.max(0, (d - 45) / 80)); pa.setY(i, ((N3(x / 60, 0, z / 60) - 0.5) * 18 + (N3(x / 12, 3, z / 12) - 0.5) * 2) * far + (N3(x / 3, 7, z / 3) - 0.5) * 0.12); }
  gg.computeVertexNormals();
  const gmap = moonMat.map.clone(), gbump = moonMat.bumpMap.clone();
  for (const t of [gmap, gbump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(90, 90); t.needsUpdate = true; }
  const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ map: gmap, bumpMap: gbump, bumpScale: 2, color: 0x9a9a96, roughness: 1 }));
  ground.receiveShadow = true; sc.add(ground);
  const base = buildMoonBase(THREE, RoundedBoxGeometry); base.scale.setScalar(SURF_K); sc.add(base);
  // the inner hangar doors (they slide apart as you walk up)
  const doorM = new THREE.MeshStandardMaterial({ color: 0x4c535a, metalness: 0.6, roughness: 0.45 });
  const leaves = [-1, 1].map(sd => { const m = new THREE.Mesh(new THREE.BoxGeometry(10.2, 10.4, 0.4), doorM); m.position.set(sd * 5.1, 5.6, -9.0); sc.add(m); return m; });
  const stripeM = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xd8a11e, emissiveIntensity: 0.6 });
  for (const l of leaves) { const st2 = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.4, 0.45), stripeM); st2.position.y = -4.6; l.add(st2); }
  // floodlights on the hangar and the pad
  const flood = new THREE.SpotLight(0xffe2b8, 900, 70, 0.75, 0.6, 1.6); flood.position.set(0, 13, -24); flood.target.position.set(0, 0, -42); sc.add(flood, flood.target);
  const inside = new THREE.PointLight(0xffa050, 60, 26, 1.6); inside.position.set(0, 6, -12); sc.add(inside);
  // the Red Comet parked on the pad, battle mode (the cog is still jammed)
  const ship = buildRedComet(THREE); sc.add(ship.group); ship.update(0.016, 0);
  ship.group.updateMatrixWorld(true);
  { const b = new THREE.Box3().setFromObject(ship.group), sz = b.getSize(V()); const k = 13 / Math.max(sz.x, sz.z); ship.group.scale.setScalar(k);
    ship.group.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(ship.group); ship.group.position.set(0, 1.2 - b2.min.y, -42.4); ship.group.rotation.y = 0.35; }
  // Ash's helmet lamp
  const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 1500); sc.add(cam);
  const lamp = new THREE.SpotLight(0xf0f4ff, 30, 30, 0.5, 0.5, 1.5); lamp.position.set(0.2, 0.1, -1.3); cam.add(lamp, lamp.target); lamp.target.position.set(0, -0.2, -2.6);   // in front of the blaster, so it does not bleach the hands
  // the blaster in Ash's hands, the same as inside the base
  const gun = dungeon.makeBlaster(); gun.scale.setScalar(0.65 * 2.5); cam.add(gun);
  surf = { sc, cam, leaves, base, ship, gun };
  return surf;
}
function surfaceFrame(dt, st) {
  const S = setupSurface();
  S.cam.position.set(st.x, 1.65 + (st.bob || 0), st.z);
  S.cam.lookAt(st.x + Math.cos(st.pa) * Math.cos(st.pitch || 0), 1.65 + (st.bob || 0) + Math.sin(st.pitch || 0), st.z + Math.sin(st.pa) * Math.cos(st.pitch || 0));
  dungeon.moveBlaster(S.gun, dt, { bob: st.step || 0, pa: st.pa, pitch: st.pitch || 0, t: performance.now() / 1000 }, 2.5);
  const k = ease3(st.open || 0);
  S.leaves[0].position.x = -5.1 - k * 9.8; S.leaves[1].position.x = 5.1 + k * 9.8;
  for (const c of S.base.children) if (c.userData.blink) c.material.emissiveIntensity = (performance.now() % 1000) < 500 ? 3 : 0.2;
  return { scene: S.sc, camera: S.cam };
}
// 3D Artemis (Ryan: she first appears in 3D once the ship is repaired). Loaded in the background.
let artemis3d = null, artemisState = {};
function loadArtemis3D() {
  return new GLTFLoader().loadAsync(window.ARTEMIS_GLB_URL || 'models/glb/artemis.glb').then(gltf => {   // ARTEMIS_GLB_URL: game-link copy only
    artemis3d = makeArtemis3D(THREE, gltf); artemis3d.setHologram(true); artemis3d.group.visible = false;
    artemis3d.root = new THREE.Group(); artemis3d.root.add(artemis3d.group); cs.add(artemis3d.root);
    G.artemis3d = true;
  }).catch(e => console.warn('3D Artemis', e));
}
function artemisFrame(dt, a) {
  if (!artemis3d) return;
  artemis3d.root.visible = !!a; if (!a) return;
  const k = (a.h || 230) * G.planeScale(0) / 2;   // she is 2 units tall
  const p = G.plane(a.x, a.y); artemis3d.root.position.set(p[0], p[1] + k, 4); artemis3d.root.scale.setScalar(k);
  artemis3d.root.rotation.y = a.turn || 0.25; artemis3d.group.visible = true;
  if (a.emotion) artemis3d.setEmotion(a.emotion);
  artemis3d.setTalking(!!a.talking);
  if (a.move && a.move !== artemisState.move) artemis3d.play(a.move);
  artemisState.move = a.move;
  artemis3d.update(dt);
}
function cometFrame(dt, st) {
  comet.update(dt, st.mode || 0);
  artemisFrame(dt, st.artemis);
  const g = comet.group;
  g.position.set(...(st.pos || [0, 0, 0]));
  if (st.dir2d != null) {
    // like the 2D drawings: angle 0 = nose up the screen, PI/2 = nose to the right; bank rolls it to show its side
    _q.setFromRotationMatrix(_B); _q2.setFromAxisAngle(_Z3, -st.dir2d); _q3.setFromAxisAngle(_Z0, st.bank || 0);
    g.quaternion.copy(_q2).multiply(_q).multiply(_q3);
  } else g.rotation.set(...(st.rot || [0, 0, 0]));
  g.visible = st.ship !== false; g.scale.setScalar(st.scale || 1);
  cEarth.visible = !!st.earth; if (st.earth) { cEarth.position.set(...st.earth.p); cEarth.scale.setScalar(st.earth.r); cEarth.rotation.y += dt * 0.01; }
  cMoon.visible = !!st.moon; if (st.moon) { cMoon.position.set(...st.moon.p); cMoon.scale.setScalar(st.moon.r); }
  cDebris.visible = !!st.debris;
  if (st.debris) { cDebris.position.set(...st.debris.p); for (const o of cDebris.children) { const s = o.userData.spin; o.rotation.x += s.x * dt; o.rotation.y += s.y * dt; o.rotation.z += s.z * dt; } }
  syncDusters(xDusters, dt, st.dusters || [], e => V(...e.p), st.dusterScale || 1);
  cSun.target.position.copy(g.position); cSun.position.copy(g.position).add(V(-30, 40, 30));
  const c = st.cam || { p: [9, 5, 11], t: [0, 0, 0] };
  ccam.position.set(...c.p); ccam.up.set(...(c.up || [0, 1, 0])); ccam.lookAt(...c.t);
  ccam.fov = c.fov || 38;
  return { scene: cs, camera: ccam };
}


// ============================================================
//  VIEW 4: ASH'S CABIN (waking up in the bed after the battle)
//  First person from the pillow: the big porthole with Earth outside,
//  the terraforming machines coming down, servitor drones, the
//  bioscanner arch over the bed and Dad's steamship on the shelf.
// ============================================================
let cab = null;
function setupCabin() {
  const M = dungeon.M, sc = new THREE.Scene();
  sc.background = starfield();
  const pm = new THREE.PMREMGenerator(renderer);
  sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.25;
  const cam = new THREE.PerspectiveCamera(68, 16 / 9, 0.02, 400);
  const add = (o, x, y, z) => { o.position.set(x, y, z); sc.add(o); return o; };
  // cabin walls: the same navy panels, without the repair-deck stencil, and a softer cream trim
  const wallM = M.metal.clone();
  wallM.map = canvasTex(512, 512, (g, w, h) => { g.drawImage(M.metal.map.image, 0, 0); g.fillStyle = '#59636d'; g.fillRect(30, 372, 300, 46); g.fillStyle = '#6b6f73'; g.fillRect(0, 330, w, 26); });
  wallM.map.wrapS = wallM.map.wrapT = THREE.RepeatWrapping; wallM.map.repeat.set(2, 1); wallM.bumpMap = wallM.bumpMap.clone(); wallM.bumpMap.repeat.set(2, 1);
  const RW = 5, RH = 2.6, RD = 4.2;
  // front wall with the round porthole cut out of it
  const sh = new THREE.Shape(); sh.moveTo(-RW / 2, 0); sh.lineTo(RW / 2, 0); sh.lineTo(RW / 2, RH); sh.lineTo(-RW / 2, RH); sh.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 1.55, 0.85, 0, Math.PI * 2, true); sh.holes.push(hole);
  const fg = new THREE.ShapeGeometry(sh, 48); { const uv = fg.attributes.uv, pa = fg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (pa.getX(i) + RW / 2) / RW, pa.getY(i) / RH); }
  const front = new THREE.Mesh(fg, wallM); front.rotation.y = Math.PI; add(front, 0, 0, RD);
  const sideG = new THREE.PlaneGeometry(RD + 0.5, RH);
  const L = new THREE.Mesh(sideG, wallM); L.rotation.y = -Math.PI / 2; add(L, RW / 2, RH / 2, RD / 2 - 0.25);
  const R = new THREE.Mesh(sideG, wallM); R.rotation.y = Math.PI / 2; add(R, -RW / 2, RH / 2, RD / 2 - 0.25);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD + 0.5), M.ceil); ceil.rotation.x = Math.PI / 2; add(ceil, 0, RH, RD / 2 - 0.25);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD + 0.5), M.floor); floor.rotation.x = -Math.PI / 2; add(floor, 0, 0, RD / 2 - 0.25);
  // porthole frame
  const steel = new THREE.MeshStandardMaterial({ color: 0x3a3f48, metalness: 0.85, roughness: 0.3 });
  add(new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.07, 16, 64), steel), 0, 1.55, RD - 0.02);
  add(new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.018, 8, 64), new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xc3202c, emissiveIntensity: 1.2 })), 0, 1.55, RD - 0.04);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), steel), Math.cos(a) * 0.9, 1.55 + Math.sin(a) * 0.9, RD - 0.09); }
  // the bed: blanket over Ash's legs at the bottom of the view, pillow behind
  const blanket = new THREE.MeshStandardMaterial({ envMapIntensity: 0.1, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5a1a20'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 3); } g.fillStyle = '#7a242c'; g.fillRect(0, 20, w, 18); }), roughness: 0.95 });
  const bl = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.22, 1.9, 4, 0.1), blanket); add(bl, 0, 0.55, 1.15);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.9, 6, 12), blanket); leg.rotation.x = Math.PI / 2; add(leg, s * 0.16, 0.62, 1.3); }
  add(new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.36, 2.2, 3, 0.04), steel), 0, 0.3, 1.1);
  // bioscanner arch over the bed, with its scanning beam
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 12, 48, Math.PI), steel); add(arch, 0, 0.28, 2.4);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.05), new THREE.MeshBasicMaterial({ color: 0x6ef3ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  beam.rotation.x = -Math.PI / 2; add(beam, 0, 0.75, 1.2);
  const beamLight = add(new THREE.PointLight(0x6ef3ff, 0.6, 1.5, 2), 0, 0.8, 1.2);
  // shelf with Dad's model steamship (right wall)
  add(new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.03, 0.9), new THREE.MeshStandardMaterial({ color: 0x3d2712, roughness: 0.7 })), -RW / 2 + 0.18, 1.25, 2.4);
  const ship = buildSteamship(THREE); ship.scale.setScalar(0.6); ship.rotation.y = 0.5; add(ship, -RW / 2 + 0.2, 1.27, 2.4);
  const shelfLamp = add(new THREE.SpotLight(0xffd8a8, 2.5, 3, 0.6, 0.5, 2), -RW / 2 + 0.6, 1.9, 2.2); shelfLamp.target.position.set(-RW / 2 + 0.2, 1.25, 2.4); sc.add(shelfLamp.target);
  // warning light (left wall)
  const warnM = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2020, emissiveIntensity: 3 });
  add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), warnM), RW / 2 - 0.02, 1.9, 2.6).rotation.z = Math.PI / 2;
  const warn = add(new THREE.PointLight(0xff3030, 2, 5, 2), RW / 2 - 0.3, 1.9, 2.6);
  // soft cabin light
  add(new THREE.PointLight(0xffe6c8, 1.4, 6, 1.5), 0, RH - 0.2, 2);
  sc.add(new THREE.HemisphereLight(0x8090b0, 0x201812, 0.5));
  // servitor drones
  const drones = [];
  for (const s of [-1, 1]) {
    const d = buildDrone(THREE, RoundedBoxGeometry);
    d.userData.s = s; add(d, s * 0.95, 1.15, 1.7); drones.push(d);
  }
  // outside: Earth, and the terraforming machines coming down on it
  const eMat = earthMat.clone();
  const e = makeEarth(1); e.children[0].material = eMat; e.scale.setScalar(26); add(e, 2, -14, 50);
  const tfM = new THREE.MeshStandardMaterial({ color: 0x3a3226, metalness: 0.5, roughness: 0.6 });
  const tfGlow = new THREE.MeshStandardMaterial({ color: 0x331100, emissive: 0xff8a28, emissiveIntensity: 2.5 });
  const tfs = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.9, 3.2, 8), tfM));
    const ringG = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.08, 8, 24), tfGlow); ringG.rotation.x = Math.PI / 2; ringG.position.y = -1.2; g.add(ringG);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.6, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); cone.position.y = -2.4; g.add(cone);
    g.userData = { x: -10 + i * 4 + Math.random() * 2, y: 10 + Math.random() * 8, z: 36 + Math.random() * 8, sp: 0.4 + Math.random() * 0.3 };
    g.visible = false; sc.add(g); tfs.push(g);
  }
  const sandC = new THREE.Color(0xd2aa70);
  cab = { sc, cam, beam, beamLight, warn, warnM, drones, tfs, eMat, earth: e };
}
function cabinFrame(dt, st) {
  if (!cab) setupCabin();
  const t = st.t || 0, c = cab;
  // the view: from the pillow, then leaning in to the porthole when Artemis says "take a look outside"
  const k = st.view ? Math.min(1, ease3(st.viewT / 2)) : 0;
  c.cam.position.set(0, lerp3(1.05, 1.3, k), lerp3(0.05, 1.6, k));
  c.cam.lookAt(0, lerp3(1.25, 1.5, k), 4);
  c.cam.fov = lerp3(68, 58, k);
  const sk = (t * 0.35) % 1; c.beam.position.z = lerp3(0.4, 2.0, sk); c.beamLight.position.z = c.beam.position.z;
  const blink = (t * 2 % 1) < 0.5; c.warn.intensity = blink ? 2.2 : 0.1; c.warnM.emissiveIntensity = blink ? 3 : 0.2;
  for (const d of c.drones) { const s = d.userData.s; d.position.set(s * 0.95 + Math.sin(t * 1.3 + s) * 0.05, 1.15 + Math.cos(t * 1.7 + s) * 0.04, 1.7); d.lookAt(c.cam.position); d.rotateY(Math.PI); d.userData.sway(t + s * 5); }
  c.earth.rotation.y += dt * 0.01;
  c.eMat.color.setRGB(1, 1, 1).lerp(new THREE.Color(0xe0b070), Math.min(1, (st.sand || 0) * 0.8));
  for (const g of c.tfs) { g.visible = !!st.view; if (st.view) { const u = g.userData; u.y -= dt * u.sp; if (u.y < 3) u.y = 12; g.position.set(u.x, u.y, u.z); } }
  return { scene: c.sc, camera: c.cam };
}
const ease3 = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x), lerp3 = (a, b, t) => a + (b - a) * t;

// ============================================================
//  frame hook, called by the game after each scene update
// ============================================================
// Dynamic resolution: if frames are slow for a second, draw the 3D a little smaller (the 2D text stays sharp);
// when there is time to spare again, step back up. Stops a slow device from stuttering.
const MAX_H = 1080; let qSlow = 0, qFast = 0;
function adaptQuality(dt) {
  if (dt <= 0 || dt > 0.25) return;            // skip pauses and tab switches
  if (dt > 1 / 45) { qSlow += dt; qFast = 0; } else if (dt < 1 / 56) { qFast += dt; qSlow = Math.max(0, qSlow - dt); }
  if (qSlow > 1 && G.quality > 0.55) { G.quality = Math.round((G.quality - 0.1) * 100) / 100; qSlow = 0; }
  if (qFast > 4 && G.quality < 1) { G.quality = Math.min(1, Math.round((G.quality + 0.05) * 100) / 100); qFast = 0; }
}
G.render = (dt, view, st) => {
  if (!G.ready) return false;
  if (!view) { if (G.view) { glCanvas.style.visibility = 'hidden'; G.view = null; } return false; }
  if (G.view !== view) { glCanvas.style.visibility = 'visible'; G.view = view; }
  const gc = document.getElementById('game');
  adaptQuality(dt);
  const q = Math.min(1, MAX_H / gc.height) * G.quality;   // never draw 3D taller than MAX_H pixels (a 4K TV would be 4x the work)
  const w = Math.max(1, Math.round(gc.width * q)), h = Math.max(1, Math.round(gc.height * q));
  if (glCanvas.width !== w || glCanvas.height !== h) renderer.setSize(w, h, false);
  const r = view === 'cockpit' ? cockpitFrame(dt, st || {}) : view === 'dungeon' ? dungeon.frame(dt, st) : view === 'cabin' ? cabinFrame(dt, st || {}) : view === 'surface' ? surfaceFrame(dt, st || {}) : cometFrame(dt, st || {});
  r.camera.aspect = w / h; r.camera.updateProjectionMatrix();
  if (r.world) {
    // pass 1: space, planets, ships (no cockpit)   pass 2: the cockpit on top
    r.world.aspect = w / h; r.world.updateProjectionMatrix();
    // squash the cockpit picture down towards the bottom of the screen (k < 1): it all stays in view but takes less height
    const k = SQUASH + (1 - SQUASH) * ease3(glance);   // glancing down shows the consoles full size
    _S.set(1, 0, 0, 0, 0, k, 0, -(1 - k), 0, 0, 1, 0, 0, 0, 0, 1);
    r.camera.projectionMatrix.premultiply(_S); r.camera.projectionMatrixInverse.copy(r.camera.projectionMatrix).invert();
    for (const o of shellParts) o.userData.vis = o.visible, o.visible = false;
    renderer.shadowMap.needsUpdate = false;   // the cockpit's shadows are only needed for pass 2
    renderer.render(r.scene, r.world);
    for (const o of shellParts) o.visible = o.userData.vis;
    const bg = r.scene.background; r.scene.background = null; world.visible = false; streaks.userData.vis = streaks.visible; streaks.visible = false; beams.visible = false;
    renderer.autoClear = false; renderer.clearDepth(); renderer.shadowMap.needsUpdate = true; renderer.render(r.scene, r.camera); renderer.autoClear = true;
    r.scene.background = bg; world.visible = true; streaks.visible = streaks.userData.vis; beams.visible = true;
  } else { renderer.shadowMap.needsUpdate = true; renderer.render(r.scene, r.camera); }
  G.cam = r.world || r.camera;
  // top edge of the glare shield in game pixels: 2D Dusters are hidden below it, as if behind the dash
  if (view === 'cockpit') { r.camera.updateMatrixWorld(); const v = V(0, 1.035, 0.84).project(r.camera); G.glance = glance; G.dashTop = (1 - v.y) / 2 * 540; }
  G.aspect = w / h;
  return true;
};
// a 3D point in the current view -> game pixels {x, y, z}
G.project = (x, y, z) => {
  if (!G.cam) return null; G.cam.updateMatrixWorld();
  const v = V(x, y, z), d = v.clone().applyMatrix4(G.cam.matrixWorldInverse).z;
  v.project(G.cam); const gw = 540 * (G.aspect || 16 / 9);
  return { x: (v.x + 1) / 2 * gw, y: (1 - v.y) / 2 * 540, z: -d };
};
// the focal length in game pixels (540 tall), so 2D drawings line up with the 3D cockpit view
G.tune = (l, b, f, t, g, wf, k = 1) => { EYE_LIFT = l; EYE_BACK = b; COCKPIT_FOV = f; EYE_TILT = t; GLANCE_TILT = g; WORLD_FOV = wf; SQUASH = k; };
// where straight ahead lands on screen (game pixels): the camera looks a little down so the side consoles show
G.cockpitCY = () => 270;   // the world camera always looks straight ahead
G.cockpitFocal = () => 270 / Math.tan(THREE.MathUtils.degToRad(WORLD_FOV / 2));

// Dad's steamship and Artemis's pictures, for the 2D scenes
function loadImg(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }); }
function bakeSteamship() {
  const s = new THREE.Scene(); const pm = new THREE.PMREMGenerator(renderer);
  s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.6;
  const k = new THREE.DirectionalLight(0xfff0e0, 3); k.position.set(-5, 8, 8); s.add(k);
  s.add(new THREE.HemisphereLight(0x8090b0, 0x201008, 0.5));
  const sh = buildSteamship(THREE); s.add(sh);
  const box = new THREE.Box3().setFromObject(sh), c = box.getCenter(V()), r = box.getSize(V()).length() * 0.5;
  const cam = new THREE.PerspectiveCamera(30, 1.5, 0.001, 100);
  cam.position.copy(c).add(V(1, 0.35, 0.35).normalize().multiplyScalar(r / Math.tan(0.26) * 0.9)); cam.lookAt(c);
  const W2 = 300, H2 = 200;
  const rt = new THREE.WebGLRenderTarget(W2, H2, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0, 0);
  renderer.setRenderTarget(rt); renderer.render(s, cam); renderer.setRenderTarget(null);
  const buf = new Uint8Array(W2 * H2 * 4); renderer.readRenderTargetPixels(rt, 0, 0, W2, H2, buf);
  const c2 = document.createElement('canvas'); c2.width = W2; c2.height = H2; const x = c2.getContext('2d'); const id = x.createImageData(W2, H2);
  for (let y = 0; y < H2; y++) id.data.set(buf.subarray((H2 - 1 - y) * W2 * 4, (H2 - y) * W2 * 4), y * W2 * 4);
  x.putImageData(id, 0, 0); rt.dispose(); renderer.setClearColor(0, 1);
  return c2;
}

(async () => {
  if (!renderer) return;
  const pause = () => new Promise(r => setTimeout(r, 0));   // let the page keep drawing between the big steps
  // start downloading the rigged alien models straight away (about 10 MB); the title doesn't wait for them
  const aliens = Promise.all(['duster', 'grainwraith', 'colossus'].map(n => loadAlien(THREE, n))).catch(e => console.warn('alien models', e));
  // then the four Grainwraith sub-variants (about 14 MB), in the background
  aliens.then(() => Promise.all([1, 2, 3, 4].map(k => loadAlien(THREE, 'grainwraith_v' + k)))).catch(e => console.warn('grainwraith variants', e));
  try {
    // 1) just what the title screen needs: the Red Comet view. Show it as soon as it is ready.
    planetMaterials(); await pause();
    setupComet(); await pause();
    const four = [0, 1, 2, 3].map(i => ({ x: i * 60 - 90, y: 0, z: 400, t: 0 })), sh4 = four.map(e => ({ x: e.x, y: 20, z: 300 }));
    renderer.setSize(64, 36, false);
    let r = cometFrame(0.016, {});
    try { await renderer.compileAsync(r.scene, r.camera); } catch (e) { }
    renderer.render(r.scene, r.camera);
    // 2) the rest (cockpit, moon base, pictures) before the player can reach them
    setupCockpit(); await pause();
    dungeon = setupDungeon(THREE, renderer, { canvasTex, seeded, noise3, RoundedBox: RoundedBoxGeometry, env: new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture }); await pause();
    try { G.steamship = bakeSteamship(); } catch (e) { console.warn('steamship bake', e); }
    G.ready = true; G.readyAt = performance.now();
    if (window.onGfxReady) window.onGfxReady();
    try { const [a, b] = await Promise.all([loadImg('models/artemis-holo.png'), loadImg('models/artemis-solid.png')]); G.artemisHolo = a; G.artemisSolid = b; } catch (e) { }
    // 3) in the background: build the Duster pools and compile every shader with everything shown,
    // so nothing has to be built or compiled the first time it appears in a battle
    await aliens;
    try {
      const all = { yaw: 0, pitch: 0, earth: { p: [0, 0, 1300], r: 900 }, moon: { p: [0, 0, 1600], r: 560 }, aurora: { p: [0, 0, 1300], scale: 1.5, boom: 0.2 }, allies: four.map(e => ({ ...e, ph: 0 })), base: { p: [0, -100, 520] }, ground: { p: [0, -120, 0] }, dusters: four, shots: sh4, lasers: [{ k: 0.3, side: 1, tgt: null }] };
      r = cockpitFrame(0.016, all); await Promise.all(cDusters.list.map(d => d.ready)); r = cockpitFrame(0.016, all); await renderer.compileAsync(r.scene, r.camera);
      if (G.view !== 'cockpit') cockpitFrame(0.016, { yaw: 0, pitch: 0 });
      const cd = { dusters: four.map(e => ({ p: [e.x / 30, 0, -20], dir2d: 0 })) }; cometFrame(0.016, cd); await Promise.all(xDusters.list.map(d => d.ready)); r = cometFrame(0.016, cd); await renderer.compileAsync(r.scene, r.camera);
      xDusters.list.forEach(d => d.group.visible = false);
      G.warm = true;
      try { r = surfaceFrame(0.016, { x: 0, z: -60, pa: Math.PI / 2 }); await renderer.compileAsync(r.scene, r.camera); } catch (e) { console.warn('surface', e); }
      loadArtemis3D();
    } catch (e) { console.warn('3D warm-up', e); }
  } catch (e) {
    console.error('3D failed, using 2D art', e);
    G.error = String(e && e.message || e);
    try { localStorage.setItem('se-3d-error', G.error); } catch (e2) { }
  }
})();
