// ============================================================
//  DUSTER v3: Grainwraith fighter, Ryan's concept art turned into a real 3D model
//  (Hunyuan3D, glb/duster.glb), with live effects: glowing ember cracks, a billowing
//  sand-fire exhaust plume with streaming sand, and the eye blast (fire()).
//  buildDuster(THREE, opts) -> { group, update(dt), fire(), hit(), play(clip), clips(), ready }  (rigged: Fly, Attack, Hit)
//  opts: { lights: bool }. About 4.6 units long, centred on the origin, nose toward +z.
// ============================================================
import { loadAlien, instanceAlien, fitModel } from './alienKit.js';

export function buildDuster(THREE, opts = {}) {
  const group = new THREE.Group();
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ship = new THREE.Group(); group.add(ship);
  let skin = null, tailZ = -2.3, noseZ = 2.3;

  // ---------- the model: its claws point along -x in the file, so turn it to face +z ----------
  let inst = null;
  const ready = loadAlien(THREE, 'duster').then(src => {
    inst = instanceAlien(THREE, src, { glow: 2.2 }); skin = inst.skin; ship.add(inst.root);
    const f = fitModel(THREE, inst.root, { length: 4.6, yBottom: 0, rotY: Math.PI / 2 });
    inst.root.position.y -= f.size.y / 2; tailZ = -f.size.z / 2; noseZ = f.size.z / 2;
    for (const fl of flames) fl.position.z = tailZ + 0.05; engLight.position.z = tailZ - 0.4;
    inst.play('Fly');
  });

  // ---------- exhaust: billowing sand-fire plume (flame shader in nested cones + streaming sand) ----------
  const flameMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, power: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float time; uniform float power; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float along = 1.0 - vUv.y;
        vec2 q = vec2(vUv.x * 7.0 + sin(vUv.y * 6.0 + time) * 0.6, vUv.y * 3.0 + time * 3.0);
        float f = n(q) * 0.55 + n(q * 2.1) * 0.3 + n(q * 4.3) * 0.15;
        float wisps = smoothstep(0.35, 0.75, f);
        float a = smoothstep(1.0, 0.0, along) * mix(0.6, wisps, smoothstep(0.1, 0.6, along)) * power;
        vec3 hot = vec3(1.0, 0.95, 0.75), mid = vec3(1.0, 0.6, 0.2), sand = vec3(0.85, 0.65, 0.38);
        vec3 col = mix(hot, mid, smoothstep(0.0, 0.3, along)); col = mix(col, sand, smoothstep(0.35, 0.9, along));
        gl_FragColor = vec4(col * (1.6 - along), a * 0.75);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const flames = [];
  for (const [r, l] of [[0.5, 3.4], [0.32, 2.4], [0.18, 1.3]]) { const g = new THREE.ConeGeometry(r, l, 40, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -l / 2); const f = new THREE.Mesh(g, flameMat); f.position.set(0, 0, tailZ); ship.add(f); flames.push(f); }
  const engLight = new THREE.PointLight(0xffa040, 3, 5, 2); engLight.position.set(0, 0, tailZ - 0.4); engLight.visible = !!opts.lights; ship.add(engLight);
  const NS = 900, sp = new Float32Array(NS * 3), sv = [];
  const resetGrain = (i) => { const a = rnd() * 6.283, r = rnd() * 0.25; sv[i] = { x: Math.cos(a) * r, y: Math.sin(a) * r, z: tailZ, vx: (rnd() - 0.5) * 0.9, vy: (rnd() - 0.5) * 0.9 + 0.15, vz: -(2 + rnd() * 2.5), age: 0 }; };
  for (let i = 0; i < NS; i++) { resetGrain(i); const s = sv[i], a = rnd() * 1.5; s.age = a; s.x += s.vx * a; s.y += s.vy * a; s.z += s.vz * a; }
  const sand = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xffc070, size: 0.05, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  sand.frustumCulled = false; ship.add(sand);

  // ---------- eye blast ----------
  const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false })); bolt.scale.z = 3.5; bolt.visible = false; ship.add(bolt);
  const boltLight = new THREE.PointLight(0xff8020, 0, 4, 2); boltLight.visible = !!opts.lights; bolt.add(boltLight);
  let charge = -1, boltT = -1;
  const fire = () => { if (charge < 0 && boltT < 0) { charge = 0; if (inst) inst.play('Attack', { once: true, then: 'Fly', fade: 0.15 }); } };   // recoil starts at 0.39 s: the blast leaves then
  const hit = () => inst && inst.play('Hit', { once: true, then: 'Fly', fade: 0.1 });

  // ---------- update ----------
  let T = 0;
  function update(dt) {
    T += dt; if (inst) inst.update(dt);
    ship.position.y = Math.sin(T * 1.1) * 0.08; ship.rotation.z = Math.sin(T * 0.7) * 0.05; ship.rotation.x = Math.sin(T * 0.9) * 0.02;
    flameMat.uniforms.time.value = T; flameMat.uniforms.power.value = 0.9 + Math.random() * 0.15;
    flames.forEach(f => f.scale.set(1, 1, 0.92 + Math.random() * 0.12));
    engLight.intensity = 2.6 + Math.random() * 0.8;
    for (let i = 0; i < NS; i++) {
      const s = sv[i]; s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.x += Math.sin(T * 4 + i) * 0.003;
      if (s.age > 1.5) resetGrain(i);
      sp[i * 3] = s.x; sp[i * 3 + 1] = s.y; sp[i * 3 + 2] = s.z;
    }
    sand.geometry.attributes.position.needsUpdate = true;
    let eyeK = 1;
    if (charge >= 0) { charge += dt; eyeK = 1 + charge * 3; if (charge > 0.39) { charge = -1; boltT = 0; bolt.visible = true; } }
    if (boltT >= 0) { boltT += dt; bolt.position.set(0, 0, noseZ + boltT * 14); boltLight.intensity = 6; if (boltT > 1.2) { boltT = -1; bolt.visible = false; boltLight.intensity = 0; } }
    if (skin) skin.setGlow(2.2 * eyeK * (0.85 + Math.sin(T * 3) * 0.15));
  }
  return { group, update, fire, hit, ready, play: (n, o) => inst && inst.play(n, o), clips: () => (inst ? inst.clips : []) };
}
