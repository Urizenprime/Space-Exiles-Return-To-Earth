// ============================================================
//  GRAINWRAITH v3: Ryan's concept art turned into a real 3D model (Hunyuan3D, glb/grainwraith.glb),
//  with live effects on top: glowing ember heart/eyes, swirling sand wisps round the tornado body,
//  flying grains, a sand pool on the floor, and the scatter-into-sand dodge.
//  buildGrainwraith(THREE, opts) -> { group, update(dt), setAttack(bool), setMove(bool), hit(), die(), scatter(), setGround(g), play(clip), clips(), ready }
//  Rigged on Ryan's PC: clips Idle, Move, Attack, Hit, Death.
//  opts: { lights: bool, ground: 'sand' | 'moon' | colour, variant: 0..4 }  (Grainwraiths take the colour of the ground)
//  variant 0 is the original; 1 to 4 are the sub-variants (glb/grainwraith_v1..v4.glb, made locally with
//  ComfyUI + TRELLIS.2 on Ryan's PC, same bones and clips).
//  About 2.45 units tall, base at y = 0, faces +z.
// ============================================================
import { loadAlien, instanceAlien, fitModel, GROUND } from './alienKit.js';

export function buildGrainwraith(THREE, opts = {}) {
  const group = new THREE.Group();
  let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lerp = THREE.MathUtils.lerp, H = 2.45;
  const figure = new THREE.Group(); group.add(figure);
  let skin = null;

  // ---------- the model ----------
  let inst = null;
  const ready = loadAlien(THREE, opts.variant ? 'grainwraith_v' + opts.variant : 'grainwraith').then(src => {
    inst = instanceAlien(THREE, src, { glow: 2.4, flow: 0.5 }); skin = inst.skin; figure.add(inst.root);
    fitModel(THREE, inst.root, { height: H, yBottom: 0 }); inst.play('Idle'); applyGround(ground);
  });
  const play = (n, o) => inst && inst.play(n, o);
  let moving = false, attacking = false;
  const base = () => (attacking ? 'Attack' : moving ? 'Move' : 'Idle');

  // ---------- sand wisps swirling round the tornado body ----------
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const wispDraw = (g, w, h) => { g.clearRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) { const y = R() * h, len = 120 + R() * 300, x = R() * w, c = R(), dy = len * 0.18;
      g.strokeStyle = `rgba(${c < 0.4 ? '150,150,150' : c < 0.8 ? '215,215,215' : '245,245,245'},${0.12 + R() * 0.45})`; g.lineWidth = 2 + R() * 8;
      for (const ox of [0, -w]) { g.beginPath(); g.moveTo(x + ox, y); g.bezierCurveTo(x + ox + len * 0.3, y - dy * 0.3 - 14, x + ox + len * 0.6, y - dy * 0.6 + 14, x + ox + len, y - dy); g.stroke(); } } };
  const prof = [[0.62, 0.0], [0.42, 0.06], [0.32, 0.16], [0.27, 0.35], [0.26, 0.6], [0.26, 0.85], [0.25, 1.05], [0.2, 1.2]];
  const profPts = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * (prof.length - 1), k = Math.min(prof.length - 2, Math.floor(t)), f = t - k; profPts.push(new THREE.Vector2(lerp(prof[k][0], prof[k + 1][0], f), lerp(prof[k][1], prof[k + 1][1], f))); }
  const layers = [], sandCol = new THREE.Color(0xd2b080);
  for (const [sc, sp, op] of [[1.05, 0.7, 0.75], [1.3, 1.0, 0.5], [1.65, 1.4, 0.3]]) {
    const g = new THREE.LatheGeometry(profPts.map(p => new THREE.Vector2(p.x * sc, p.y)), 48);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i), a = y * 4.5, c = Math.cos(a), s = Math.sin(a), th = Math.atan2(z, x), fold = 1 + 0.12 * Math.sin(th * 5 - y * 7); p.setXYZ(i, (x * c - z * s) * fold, y, (x * s + z * c) * fold); }
    g.computeVertexNormals();
    const t = canvasTex(512, 512, wispDraw); t.repeat.set(2, 1);
    const mat = new THREE.MeshStandardMaterial({ map: t, color: sandCol, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, roughness: 1 });
    const l = new THREE.Mesh(g, mat); group.add(l); layers.push({ l, t, sp, mat });
  }
  const floorT = canvasTex(512, 512, (g, w, h) => {
    const c = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); c.addColorStop(0, 'rgba(225,225,225,1)'); c.addColorStop(0.55, 'rgba(215,215,215,0.8)'); c.addColorStop(1, 'rgba(210,210,210,0)'); g.fillStyle = c; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); for (let i = 0; i < 260; i++) { const a = R() * 6.283, r0 = 30 + R() * 120, r1 = r0 + 40 + R() * 120; g.strokeStyle = `rgba(${R() < 0.5 ? '120,120,120' : '250,250,250'},${0.2 + R() * 0.4})`; g.lineWidth = 1 + R() * 4; g.beginPath(); g.arc(0, 0, r0, a, a + (r1 - r0) / r0); g.stroke(); } g.restore(); });
  const floorMat = new THREE.MeshStandardMaterial({ map: floorT, color: sandCol, transparent: true, depthWrite: false, roughness: 1 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.3, 48), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.012; floor.receiveShadow = true; group.add(floor);

  // ---------- flying grains ----------
  const NP = 1200, PP = new Float32Array(NP * 3), seeds = [];
  for (let i = 0; i < NP; i++) seeds.push({ a: R() * 6.283, y: R(), r: R(), s: 0.5 + R(), k: R() });
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(PP, 3));
  const grainMat = new THREE.PointsMaterial({ color: 0xd8b078, size: 0.022, transparent: true, opacity: 0.85, depthWrite: false });
  const grains = new THREE.Points(pg, grainMat); grains.frustumCulled = false; group.add(grains);
  const heartLight = new THREE.PointLight(0xff6a1a, 0.6, 1.6, 2); heartLight.position.set(0, 1.85, 0.45); heartLight.visible = !!opts.lights; figure.add(heartLight);

  // ground colour (Ryan: sand creatures take the colour of the ground they rise from)
  let ground = opts.ground ?? 'sand';
  function applyGround(g) {
    ground = g; if (skin) skin.setGround(g);
    const c = typeof g === 'string' ? GROUND[g] : g, col = new THREE.Color(c ?? 0xd2b080);
    for (const l of layers) l.mat.color.copy(col); floorMat.color.copy(col); grainMat.color.copy(col).multiplyScalar(1.05);
  }
  applyGround(ground);

  // ---------- update ----------
  let T = 0, attack = 0, attackTarget = 0, sc = -1;
  function update(dt) {
    T += dt;
    attack += (attackTarget - attack) * Math.min(1, dt * 4);
    for (const l of layers) { l.t.offset.x -= dt * l.sp * 0.3; l.l.rotation.y -= dt * 0.6 * l.sp; }
    floor.rotation.z += dt * 0.4;
    if (inst) inst.update(dt);
    const bob = 0; figure.position.y = 0; figure.rotation.y = Math.sin(T * 0.5) * 0.08 * (1 - attack);
    const beat = 0.85 + 0.15 * Math.sin(T * 5);
    if (skin) { skin.setGlow(2.4 * beat * (1 + attack * 0.8)); skin.tick(dt); }
    heartLight.intensity = 0.6 * beat * (1 + attack);
    // scatter: collapse into the vortex while the grains burst outward, then re-form
    let burst = 0;
    if (sc >= 0) {
      sc += dt / 2.2;
      const k = sc < 0.35 ? THREE.MathUtils.smoothstep(sc / 0.35, 0, 1) : sc < 0.55 ? 1 : 1 - THREE.MathUtils.smoothstep((sc - 0.55) / 0.45, 0, 1);
      figure.scale.set(1 - k * 0.9, 1 - k * 0.94, 1 - k * 0.9); figure.position.y = bob - k * 0.3; figure.rotation.y = k * 4;
      for (const l of layers) l.l.scale.set(1 + k * 0.8, 1 - k * 0.6, 1 + k * 0.8);
      burst = Math.sin(Math.min(1, sc) * Math.PI);
      if (sc >= 1) { sc = -1; figure.scale.setScalar(1); figure.rotation.y = 0; for (const l of layers) l.l.scale.setScalar(1); play(base(), { fade: 0.3 }); }
    }
    for (let i = 0; i < NP; i++) {
      const s = seeds[i]; let x, y, z;
      if (s.k < 0.7) {
        const yy = (s.y + T * 0.12 * s.s) % 1, h = yy * 1.25, rad = (h < 0.15 ? lerp(1.0, 0.4, h / 0.15) : 0.32 + 0.14 * s.r) + s.r * 0.2 + burst * 1.2 * s.r;
        const a = s.a - T * (2 + s.s) - h * 4.5; x = Math.cos(a) * rad; z = Math.sin(a) * rad; y = h + burst * s.r * 1.2;
      } else {
        const tt = (s.y + T * 0.25 * s.s) % 1, side = s.a > 3.1 ? 1 : -1;
        x = side * (0.55 + s.r * 0.3 + tt * 0.25); y = 1.9 - s.r * 0.8 - tt * 0.4; z = Math.sin(s.a * 5 + tt * 4) * 0.2;
        x *= 1 + burst * 2; y += burst * (s.r - 0.3) * 2; z *= 1 + burst * 4;
      }
      PP[i * 3] = x; PP[i * 3 + 1] = y; PP[i * 3 + 2] = z;
    }
    pg.attributes.position.needsUpdate = true;
  }
  update(0);
  return { group, update, ready, setGround: applyGround,
    setAttack: v => { attackTarget = v ? 1 : 0; attacking = !!v; play(base(), { fade: 0.2 }); },   // swipes while on
    setMove: v => { moving = !!v; play(base()); },
    hit: () => play('Hit', { once: true, then: base(), fade: 0.1 }),
    die: () => play('Death', { once: true, fade: 0.2 }),
    scatter: () => { if (sc < 0) { sc = 0; play('Hit', { once: true, fade: 0.1 }); } },
    play: (n, o) => play(n, o), clips: () => (inst ? inst.clips : []) };
}
