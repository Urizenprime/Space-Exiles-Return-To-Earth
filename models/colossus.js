// ============================================================
//  DUNE COLOSSUS v3: Grainwraith boss, Ryan's concept art turned into a real 3D model
//  (Hunyuan3D, glb/colossus.glb), with live effects: pulsing lava heart and eyes, sand
//  pouring off its shoulders in streams, a ground-shaking slam with a dust burst, and a roar.
//  buildColossus(THREE, opts) -> { group, update(dt), slam(), roar(), walk(bool), hit(), die(), setGround(g), play(clip), clips(), ready }  (rigged: Idle, Walk, Slam, Roar, Hit, Death)
//  opts: { lights: bool, ground }. About 5 units tall, legs sunk a little into the sand
//  (y = 0 is the floor), faces +z.
// ============================================================
import { loadAlien, instanceAlien, fitModel, GROUND } from './alienKit.js';

export function buildColossus(THREE, opts = {}) {
  const group = new THREE.Group();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerp = THREE.MathUtils.lerp;
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const H = 5.0, SINK = 0.35;
  const body = new THREE.Group(); group.add(body);       // pivots at the feet, so it can lean into a slam
  let skin = null, W = 4.6, D = 3.2;

  // where sand pours from: found by casting rays at the model, so every stream starts ON his body
  // [from, x, y] : 't' = straight down from above at (x*W, z 0.1*D); 'f' = from the front at (x*W, y*H); 'l'/'r' = from the sides at height y*H
  const SRC = [['t', -0.3], ['t', 0.3], ['t', -0.15], ['t', 0.18], ['f', -0.1, 0.62], ['f', 0.12, 0.55], ['l', 0, 0.42], ['r', 0, 0.42], ['f', -0.32, 0.3], ['f', 0.3, 0.22]];
  const sandSrc = [];   // { o: Object3D on the body, n: outward push (body space) }
  const placeSources = (mesh) => {
    const rc = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3();
    group.updateMatrixWorld(true);
    const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, bones = mesh.skeleton ? mesh.skeleton.bones : null;
    for (const [k, x, y] of SRC) {
      if (k === 't') { o.set(x * W, H + 3, 0.1 * D); d.set(0, -1, 0); }
      else if (k === 'f') { o.set(x * W, y * H - SINK, 20); d.set(0, 0, -1); }
      else { o.set(k === 'l' ? -20 : 20, y * H - SINK, 0.15 * D); d.set(k === 'l' ? 1 : -1, 0, 0); }
      body.localToWorld(o); d.transformDirection(body.matrixWorld);
      rc.set(o, d); const hit = rc.intersectObject(mesh, false)[0];
      if (!hit) continue;
      const n = d.clone().negate(); n.y = 0; if (n.lengthSq() < 1e-4) n.set(Math.sign(x || 1), 0, 0.3); n.normalize();
      const src = new THREE.Object3D(); group.add(src); src.position.copy(group.worldToLocal(hit.point.clone().addScaledVector(n, 0.05))); src.updateMatrixWorld();
      // ride on the bone that moves that part of him, so the sand follows when he walks or slams
      if (bones && hit.face) { let best = 0, bw = -1; for (let j = 0; j < 4; j++) { const w = sw.getComponent(hit.face.a, j); if (w > bw) { bw = w; best = si.getComponent(hit.face.a, j); } } bones[best].attach(src); }
      sandSrc.push({ o: src, n: n.clone().transformDirection(group.matrixWorld.clone().invert()) });
    }
  };

  let inst = null;
  const ready = loadAlien(THREE, 'colossus').then(src => {
    inst = instanceAlien(THREE, src, { glow: 2.4, flow: 0.6 }); skin = inst.skin; body.add(inst.root);
    const f = fitModel(THREE, inst.root, { height: H, yBottom: -SINK, baseY: -0.93 });   // sand line at model y -0.93; legs go deeper on purpose W = f.size.x; D = f.size.z;
    inst.play('Idle'); inst.update(0); placeSources(inst.mesh); applyGround(ground);
    for (let i = 0; i < NS; i++) spawn(i, true); grains.visible = true;
  });
  const heartLight = new THREE.PointLight(0xff6a18, 3, 4, 2); heartLight.position.set(0, H * 0.62, 1.4); heartLight.visible = !!opts.lights; body.add(heartLight);

  // ---------- pouring grains ----------
  const NS = 3600, sp = new Float32Array(NS * 3), sv = [], tmp = new THREE.Vector3();
  // each grain trickles off a source for a short drop (it slides down the body, it isn't a column through thin air)
  let spill = 1, T = 0;   // spill is raised during slam/roar/walk
  const spawn = (i, scatter) => { const S = sandSrc[i % sandSrc.length]; if (!S || (!scatter && Math.sin(T * (1.3 + (i % sandSrc.length) * 0.37) + (i % sandSrc.length) * 2.1) < 0.6 - spill * 0.6)) { sv[i] = { x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1 }; return; }
    S.o.getWorldPosition(tmp); group.worldToLocal(tmp);
    const r = rnd() * 0.1, a = rnd() * 6.283, push = 0.15 + rnd() * 0.25;
    sv[i] = { x: tmp.x + Math.cos(a) * r, y: tmp.y, z: tmp.z + Math.sin(a) * r, vx: S.n.x * push, vy: -rnd() * 0.3, vz: S.n.z * push, age: 0, life: 0.35 + rnd() * 0.55 };
    if (scatter) { const t = rnd() * sv[i].life; sv[i].age = t; sv[i].x += sv[i].vx * t; sv[i].z += sv[i].vz * t; sv[i].y -= 3 * t * t; } };
  const grainMat = new THREE.PointsMaterial({ color: 0xb08a58, size: 0.035, transparent: true, opacity: 0.85, depthWrite: false });
  const grains = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), grainMat);
  grains.frustumCulled = false; grains.visible = false; group.add(grains);
  for (let i = 0; i < NS; i++) spawn(i);
  // dust burst for the slam
  const ND = 700, dp = new Float32Array(ND * 3), dv = [];
  const dustMat = new THREE.PointsMaterial({ color: 0xe0c898, size: 0.09, transparent: true, opacity: 0, depthWrite: false });
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), dustMat);
  dust.frustumCulled = false; group.add(dust);
  for (let i = 0; i < ND; i++) dv.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0 });
  let dustT = 99;
  function burst(at) { for (let i = 0; i < ND; i++) { const a = rnd() * 6.283, v = 1 + rnd() * 3; dv[i] = { x: at.x + (rnd() - 0.5) * 2, y: 0.1, z: at.z, vx: Math.cos(a) * v, vy: 0.5 + rnd() * 2.5, vz: Math.sin(a) * v }; } dustT = 0; }

  let ground = opts.ground ?? 'sand';
  function applyGround(g) {
    ground = g; if (skin) skin.setGround(g);
    const c = typeof g === 'string' ? GROUND[g] : g, col = new THREE.Color(c ?? 0xc8a678);
    grainMat.color.copy(col).multiplyScalar(0.85); dustMat.color.copy(col).multiplyScalar(1.1);
  }
  applyGround(ground);

  // ---------- actions: the rigged clips (Idle, Walk, Slam, Roar, Hit, Death) + glow and dust ----------
  let slamT = -1, roarT = -1, walking = false;
  const play = (n, o) => inst && inst.play(n, o);
  const slam = () => { if (slamT < 0 && inst) { slamT = 0; play('Slam', { once: true, then: walking ? 'Walk' : 'Idle', fade: 0.15 }); } };
  const roar = () => { if (roarT < 0 && inst) { roarT = 0; play('Roar', { once: true, then: walking ? 'Walk' : 'Idle' }); } };
  const walk = on => { dieT = -1; walking = !!on; if (slamT < 0 && roarT < 0) play(walking ? 'Walk' : 'Idle'); };
  let hitT = -1, wade = 0;
  const hit = () => { hitT = 0; play('Hit', { once: true, then: walking ? 'Walk' : 'Idle', fade: 0.1 }); };
  let dieT = -1;
  const die = () => { slamT = roarT = hitT = -1; dieT = 0; walking = false; play('Death', { once: true, fade: 0.2 }); };

  function update(dt) {
    T += dt;
    if (inst) inst.update(dt);
    let glow = 1; spill = walking ? 1.8 : 1;
    // wades deeper while walking so the leg stumps stay under the sand
    wade += ((walking ? 0.2 : 0) - wade) * Math.min(1, dt * 3);
    body.position.set(0, -wade, 0); body.rotation.set(0, 0, 0);
    if (hitT >= 0) {   // flinch: jolts back, shudders, glow flickers, sand shakes loose
      hitT += dt; const k = Math.max(0, 1 - hitT / 0.9) * 0.5;   // light extra jolt on top of the rigged Hit clip
      body.rotation.x = -0.12 * Math.sin(Math.min(1, hitT / 0.12) * Math.PI / 2) * k;
      body.position.x = (Math.random() - 0.5) * 0.12 * k; body.position.z = -0.25 * k;
      glow = 1 + (Math.random() < 0.5 ? 1.5 : -0.5) * k; spill = 3;
      if (hitT > 0.9) hitT = -1;
    }
    if (dieT >= 0) {   // defeat: the rigged Death clip (3.8 s: last roar, knees, face-first crash) + dust, then his fire dies and he sinks into the sand
      const t0 = dieT; dieT += dt;
      if (t0 < 1.6 && dieT >= 1.6) burst(V(0, 0, D * 0.3 + 0.5));
      if (t0 < 2.7 && dieT >= 2.7) burst(V(0, 0, D * 0.5 + 1.5));
      const fade = THREE.MathUtils.smoothstep(dieT, 3.0, 4.2), sink = THREE.MathUtils.smoothstep(dieT, 4.0, 7.0);
      body.position.y = -wade - sink * H * 0.5;
      glow = dieT < 1.0 ? 1.6 : 1 - fade; spill = dieT > 2.6 && sink < 1 ? 3 : 1;
    }
    if (slamT >= 0) {   // fists land at 0.84 s: dust bursts out in front
      const t0 = slamT; slamT += dt;
      if (t0 < 0.84 && slamT >= 0.84) burst(V(0, 0, D * 0.55 + 0.6));
      glow = 1 + Math.max(0, 1 - Math.abs(slamT - 0.84) * 2) * 0.8; spill = 3;
      if (slamT > 2.4) slamT = -1;
    }
    if (roarT >= 0) {   // blazes while it roars
      roarT += dt; const k = roarT < 0.3 ? roarT / 0.3 : roarT < 1.6 ? 1 : Math.max(0, 1 - (roarT - 1.6) / 0.5);
      if (roarT > 2.1) roarT = -1;
      glow = 1 + 0.9 * k; spill = 1 + 2 * k;
    }
    const pulse = 0.85 + Math.sin(T * 2.4) * 0.15;
    if (skin) skin.setGlow(2.4 * pulse * glow);
    heartLight.intensity = 3 * pulse * glow;
    group.updateMatrixWorld(true);
    if (skin) skin.tick(dt);
    for (let i = 0; i < NS; i++) {
      const s = sv[i]; s.vy -= 6 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.age += dt; if (s.y < 0.02 || s.age > s.life) spawn(i);
      sp[i * 3] = s.x; sp[i * 3 + 1] = s.y; sp[i * 3 + 2] = s.z;
    }
    grains.geometry.attributes.position.needsUpdate = true;
    if (dustT < 3) {
      dustT += dt; dustMat.opacity = Math.max(0, 0.75 * (1 - dustT / 2.5));
      for (let i = 0; i < ND; i++) { const d = dv[i]; d.vy -= 2.5 * dt; d.vx *= 0.98; d.vz *= 0.98; d.x += d.vx * dt; d.y = Math.max(0.05, d.y + d.vy * dt); d.z += d.vz * dt; dp[i * 3] = d.x; dp[i * 3 + 1] = d.y; dp[i * 3 + 2] = d.z; }
      dust.geometry.attributes.position.needsUpdate = true;
    }
  }
  const revive = () => { dieT = -1; play('Idle'); };
  return { group, update, slam, roar, walk, hit, die, revive, ready, setGround: applyGround, play: (n, o) => play(n, o), clips: () => (inst ? inst.clips : []) };
}
