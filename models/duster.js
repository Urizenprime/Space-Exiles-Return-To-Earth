// ============================================================
//  DUSTER, Grainwraith fighter (original design, from Ryan's Gemini concept)
//  buildDuster(THREE) -> { group, update(dt), fire() }
//  v2, matched to the concept: two broad, flat crescent blades tiled with sandstone
//  flagstones (pale and dark) whose seams glow ember-orange, a mechanical channel along
//  each blade's inner edge, a fat rock-plated body with three tall blade spikes, a big
//  mechanical eye-lens in front and a ribbed engine blowing a billowing sand-fire plume.
//  Nose points +z, about 4.6 units long and 4.4 wide.
// ============================================================
import { mergeStatic, dropLights } from './merge.js';
export function buildDuster(THREE, opts = {}) {
  const group = new THREE.Group();
  const ship = new THREE.Group(); group.add(ship);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerp = THREE.MathUtils.lerp;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---------- textures ----------
  const canvasTex = (w, h, draw, srgb = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  };
  const stoneDraw = (g, w, h) => {
    g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 180; i++) { const v = 160 + rnd() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},0.22)`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 50, 6 + rnd() * 26, rnd() * 3, 0, 7); g.fill(); }
    // fine surface cracks and pits, like weathered sandstone
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(70,60,50,${0.25 + rnd() * 0.3})`; g.lineWidth = 0.8 + rnd() * 1.2; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 9000; i++) { const v = rnd() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},0.16)`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
  };
  const stoneT = canvasTex(512, 512, stoneDraw), stoneB = canvasTex(512, 512, stoneDraw, false);
  const techT = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#25221f'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 22) { g.fillStyle = '#3c3731'; g.fillRect(0, y, w, 10); g.fillStyle = '#121010'; g.fillRect(0, y + 10, w, 3); }
    for (let x = 20; x < w; x += 60) { g.fillStyle = '#0c0a09'; g.fillRect(x, 0, 8, h); }
  });
  const techE = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 66) { g.fillStyle = '#ff7a20'; g.fillRect(30, y + 12, w - 60, 3); } });

  // ---------- materials ----------
  const M = {
    pale: new THREE.MeshStandardMaterial({ color: 0xdcc39a, map: stoneT, bumpMap: stoneB, bumpScale: 2, roughness: 0.92, flatShading: true }),
    tan: new THREE.MeshStandardMaterial({ color: 0xb89a72, map: stoneT, bumpMap: stoneB, bumpScale: 2, roughness: 0.92, flatShading: true }),
    dark: new THREE.MeshStandardMaterial({ color: 0x6a5b4e, map: stoneT, bumpMap: stoneB, bumpScale: 2.5, roughness: 0.85, flatShading: true }),
    seam: new THREE.MeshStandardMaterial({ color: 0x2a0e02, emissive: 0xff6a10, emissiveIntensity: 1.5, roughness: 0.7, toneMapped: false }),
    edge: new THREE.MeshStandardMaterial({ color: 0x8a7660, map: stoneT, bumpMap: stoneB, bumpScale: 2, roughness: 0.9 }),
    tech: new THREE.MeshStandardMaterial({ color: 0xffffff, map: techT, emissive: 0xffffff, emissiveMap: techE, emissiveIntensity: 1.1, metalness: 0.8, roughness: 0.45 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x3a342e, metalness: 0.9, roughness: 0.35 }),
    brass: new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.9, roughness: 0.3 }),
  };
  const tones = [M.pale, M.pale, M.tan, M.dark, M.dark];
  const mesh = (geo, mat, parent = ship) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const hash = (x, y, z, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 17.3) * 43758.5453; return v - Math.floor(v); };
  // chipped boulder (box), optional taper toward +z for spikes
  function rock(sx, sy, sz, rough = 0.14, taper = 0) {
    const s = rnd() * 100, g = new THREE.BoxGeometry(1, 1, 1, 2, 2, 3), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const kx = Math.round(v.x * 100), ky = Math.round(v.y * 100), kz = Math.round(v.z * 100);
      v.lerp(v.clone().normalize().multiplyScalar(0.62), 0.2).add(V(hash(kx, ky, kz, s) - 0.5, hash(ky, kz, kx, s + 1) - 0.5, hash(kz, kx, ky, s + 2) - 0.5).multiplyScalar(rough));
      if (taper) { const t = v.z + 0.5; v.x *= 1 - taper * t; v.y *= 1 - taper * t; }
      p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
    }
    g.computeVertexNormals(); return g;
  }
  // flagstone tile: an irregular hexagonal slab with chipped top edges
  function tile(r, h) {
    const g = new THREE.CylinderGeometry(r, r * 1.04, h, 6, 1); const p = g.attributes.position, s = rnd() * 100;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.82 + 0.3 * hash(Math.round(x * 300), 0, Math.round(z * 300), s);
      p.setXYZ(i, x * k, y + (y > 0 ? (hash(Math.round(x * 300), 1, Math.round(z * 300), s) - 0.5) * h * 0.5 : 0), z * k); }
    g.computeVertexNormals(); return g;
  }

  // ---------- crescent blades ----------
  const blades = [];
  for (const sx of [1, -1]) {
    const blade = new THREE.Group(); blade.position.set(sx * 0.35, 0.02, -0.25); blade.rotation.z = -sx * 0.1; ship.add(blade); blades.push(blade);
    // centreline in the x/z plane, from the body side round to a forward-pointing tip
    const curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(sx * 0.95, 0, -0.35), V(sx * 1.75, 0, 0.3), V(sx * 1.95, 0, 1.35), V(sx * 1.55, 0, 2.45), V(sx * 0.7, 0, 3.15), V(sx * 0.15, 0, 3.35)]);
    const N = 80, outer = [], inner = [], widthAt = t => lerp(1.25, 0.05, Math.pow(t, 1.7)) * (t < 0.06 ? 0.7 + t * 5 : 1);
    for (let i = 0; i <= N; i++) {
      const t = i / N, c = curve.getPointAt(t), tg = curve.getTangentAt(t), n = V(-tg.z, 0, tg.x).multiplyScalar(sx);   // n points out of the crescent
      const w = widthAt(t);
      outer.push(c.clone().addScaledVector(n, w * 0.62)); inner.push(c.clone().addScaledVector(n, -w * 0.38));
    }
    // flat blade body: extruded outline, glowing on the flat faces (seen through the tile seams), rock on the rim
    const sh = new THREE.Shape(); sh.moveTo(outer[0].x, outer[0].z); for (const p of outer) sh.lineTo(p.x, p.z); for (let i = inner.length - 1; i >= 0; i--) sh.lineTo(inner[i].x, inner[i].z); sh.closePath();
    const TH = 0.24;
    const eg = new THREE.ExtrudeGeometry(sh, { depth: TH, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, steps: 1 });
    eg.rotateX(Math.PI / 2); eg.translate(0, TH / 2, 0);
    mesh(eg, [M.seam, M.edge], blade);
    // tech channel along the inner edge
    const chPts = []; for (let i = 2; i <= N - 18; i += 2) { const t = i / N; chPts.push(inner[i].clone().lerp(curve.getPointAt(t), 0.12)); }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chPts), 120, 0.075, 6), M.tech, blade);
    for (let i = 4; i < chPts.length; i += 3) { const r = mesh(new THREE.TorusGeometry(0.08, 0.016, 6, 12), M.metal, blade); r.position.copy(chPts[i]); const t2 = chPts[Math.min(chPts.length - 1, i + 1)].clone().sub(chPts[i]).normalize(); r.quaternion.setFromUnitVectors(V(0, 0, 1), t2); }
    // flagstones on top and bottom, packed along the blade in rows across its width
    for (const side of [1, -1]) {
      let i = 1;
      while (i < N - 2) {
        const t = i / N, w = widthAt(t), across = Math.max(1, Math.round(w / 0.34)), r = Math.min(0.26, w / across * 0.74 + 0.02);
        const c = curve.getPointAt(t), tg = curve.getTangentAt(t), n = V(-tg.z, 0, tg.x).multiplyScalar(sx);
        for (let k = 0; k < across; k++) {
          const f = across === 1 ? 0.12 : lerp(-0.26, 0.5, k / (across - 1));
          const p = c.clone().addScaledVector(n, f * w + (rnd() - 0.5) * 0.04).addScaledVector(tg, (rnd() - 0.5) * 0.05);
          const h = 0.07 + rnd() * 0.025, m = mesh(tile(r * (0.95 + rnd() * 0.1), h), tones[rnd() * tones.length | 0], blade);
          m.position.set(p.x, side * (TH / 2 + 0.025 + h / 2 - 0.02), p.z); m.rotation.y = rnd() * 6.28; m.rotation.x = (rnd() - 0.5) * 0.08 + (side < 0 ? Math.PI : 0); m.rotation.z = (rnd() - 0.5) * 0.08;
        }
        i += Math.max(1, Math.round((r * 1.5) / (curve.getLength() / N)));
      }
    }
    // tip: a pointed pale rock
    const tp = curve.getPointAt(0.985), tt = curve.getTangentAt(0.985);
    const tipR = mesh(rock(0.12, 0.12, 0.42, 0.06, 0.9), M.pale, blade); tipR.position.copy(tp).addScaledVector(tt, 0.1); tipR.quaternion.setFromUnitVectors(V(0, 0, 1), tt);
  }

  // ---------- body: fat rock-plated hull over a dark ember core ----------
  const BR = V(0.72, 0.62, 1.15), BC = V(0, 0.05, -0.15);
  { const core = mesh(new THREE.SphereGeometry(1, 24, 16), M.seam); core.position.copy(BC); core.scale.copy(BR).multiplyScalar(0.9);
    const n = 70;
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996, d = V(Math.cos(a) * rr, y, Math.sin(a) * rr);
      if (d.z > 0.75 && d.y < 0.35 && Math.abs(d.x) < 0.55) continue;   // leave room for the eye
      const p = BC.clone().add(V(d.x * BR.x, d.y * BR.y, d.z * BR.z)), s = 0.34 + rnd() * 0.12;
      const mat = d.y > 0.2 || rnd() < 0.35 ? (rnd() < 0.6 ? M.dark : M.tan) : M.pale;
      const m = mesh(rock(s * 1.2, s, s * 0.42, 0.12), mat); m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize()); m.rotateZ(rnd() * 3);
    }
  }
  // spine: three tall blade spikes leaning back, with small shards at their feet
  for (const [z, h] of [[0.35, 0.85], [-0.2, 1.1], [-0.75, 0.95]]) {
    const y = BC.y + BR.y * 0.9;
    const sp = mesh(rock(0.16, 0.42, h, 0.1, 0.92), M.pale); sp.position.set(0, y + h * 0.35, z - h * 0.12); sp.rotation.x = -Math.PI / 2 - 0.4;
    for (const sx of [-1, 1]) { const sh = mesh(rock(0.1, 0.22, h * 0.4, 0.1, 0.9), M.tan); sh.position.set(sx * 0.16, y + 0.1, z); sh.rotation.set(-Math.PI / 2 - 0.5, sx * 0.3, 0); }
  }

  // ---------- the eye: big mechanical lens set into the front of the body ----------
  const eye = new THREE.Group(); eye.position.set(0, -0.05, 0.92); ship.add(eye);
  mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.22, 40, 1, true), M.metal, eye).rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(0.4, 0.055, 12, 48), M.metal, eye).position.z = 0.1;
  mesh(new THREE.TorusGeometry(0.33, 0.03, 10, 48), M.brass, eye).position.z = 0.1;
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const b = mesh(new THREE.BoxGeometry(0.05, 0.035, 0.07), M.metal, eye); b.position.set(Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0.13); b.rotation.z = a; }
  const orbMat = new THREE.MeshStandardMaterial({ color: 0x401000, emissive: 0xff8a2a, emissiveIntensity: 2.2, roughness: 0.05, toneMapped: false });
  const orb = mesh(new THREE.SphereGeometry(0.3, 32, 20), orbMat, eye); orb.scale.z = 0.45; orb.position.z = 0.02;
  for (const [r, w] of [[0.22, 0.012], [0.15, 0.01]]) mesh(new THREE.TorusGeometry(r, w, 6, 40), new THREE.MeshStandardMaterial({ color: 0x200800, emissive: 0xffb050, emissiveIntensity: 2.5, toneMapped: false }), eye).position.z = 0.15;
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c0, emissiveIntensity: 4, toneMapped: false });
  const pupil = mesh(new THREE.SphereGeometry(0.075, 20, 14), pupilMat, eye); pupil.position.z = 0.15;
  const glass = mesh(new THREE.SphereGeometry(0.33, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xffc080, transparent: true, opacity: 0.25, roughness: 0.02, clearcoat: 1 }), eye); glass.rotation.x = Math.PI / 2; glass.scale.y = 0.5; glass.position.z = 0.08;
  const eyeLight = new THREE.PointLight(0xff7a20, 3, 3.5, 2); eyeLight.position.set(0, 0, 0.6); eye.add(eyeLight);
  // heavy rock brow and cheeks framing the lens
  for (let i = 0; i < 9; i++) { const a = Math.PI * (-0.15 + i / 8 * 1.3); const r = mesh(rock(0.28, 0.2, 0.36, 0.12), i % 3 ? M.dark : M.tan, eye); r.position.set(Math.cos(a) * 0.56, Math.sin(a) * 0.5, -0.06); r.rotation.set(0.25, 0, a); }

  // ---------- engine: ribbed mechanical barrel at the back ----------
  const eng = new THREE.Group(); eng.position.set(0, 0.08, -1.45); ship.add(eng);
  { const b = mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.7, 32), M.tech, eng); b.rotation.x = Math.PI / 2;
    for (let k = 0; k < 6; k++) { const r = mesh(new THREE.TorusGeometry(0.43 - k * 0.01, 0.035, 8, 40), M.metal, eng); r.position.z = 0.3 - k * 0.13; }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const f = mesh(new THREE.BoxGeometry(0.06, 0.1, 0.6), M.metal, eng); f.position.set(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0); f.rotation.z = a; }
    const bell = []; for (let i = 0; i <= 10; i++) { const t = i / 10; bell.push(new THREE.Vector2(lerp(0.3, 0.42, t * t), -t * 0.3)); }
    const nz = mesh(new THREE.LatheGeometry(bell, 32), new THREE.MeshStandardMaterial({ color: 0x2a2420, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide }), eng); nz.rotation.x = -Math.PI / 2; nz.position.z = -0.35;
    const glow = mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false }), eng); glow.position.z = -0.37; glow.rotation.y = Math.PI;
    for (let i = 0; i < 7; i++) { const a = Math.PI * (0.02 + i / 6 * 0.96); const r = mesh(rock(0.32, 0.18, 0.46, 0.12), i % 2 ? M.dark : M.tan, eng); r.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.2); r.rotation.z = a - Math.PI / 2; }
  }
  const engLight = new THREE.PointLight(0xffa040, 3, 5, 2); engLight.position.set(0, 0.08, -2.3); ship.add(engLight);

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
  for (const [r, l] of [[0.75, 3.6], [0.45, 2.6], [0.26, 1.4]]) { const g = new THREE.ConeGeometry(r, l, 40, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -l / 2); const f = new THREE.Mesh(g, flameMat); f.position.set(0, 0.08, -1.82); ship.add(f); flames.push(f); }
  const NS = 900, sp = new Float32Array(NS * 3), sv = [];
  const resetGrain = (i) => { const a = rnd() * 6.283, r = rnd() * 0.3; sv[i] = { x: Math.cos(a) * r, y: Math.sin(a) * r, z: -1.85, vx: (rnd() - 0.5) * 0.9, vy: (rnd() - 0.5) * 0.9 + 0.15, vz: -(2 + rnd() * 2.5), age: 0 }; };
  for (let i = 0; i < NS; i++) { resetGrain(i); const s = sv[i], a = rnd() * 1.5; s.age = a; s.x += s.vx * a; s.y += s.vy * a; s.z += s.vz * a; }
  const sand = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: 0xffc070, size: 0.05, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  sand.frustumCulled = false; ship.add(sand);

  // ---------- eye blast ----------
  const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffc070, toneMapped: false })); bolt.scale.z = 3.5; bolt.visible = false; ship.add(bolt);
  const boltLight = new THREE.PointLight(0xff8020, 0, 4, 2); bolt.add(boltLight);
  let charge = -1, boltT = -1;
  const fire = () => { if (charge < 0 && boltT < 0) charge = 0; };

  // ---------- update ----------
  let T = 0;
  function update(dt) {
    T += dt;
    ship.position.y = Math.sin(T * 1.1) * 0.08; ship.rotation.z = Math.sin(T * 0.7) * 0.05; ship.rotation.x = Math.sin(T * 0.9) * 0.02;
    blades.forEach((b, i) => { b.rotation.y = (i ? -1 : 1) * Math.sin(T * 0.8) * 0.035; });
    const pulse = 0.85 + Math.sin(T * 3) * 0.15;
    M.seam.emissiveIntensity = 1.5 * pulse;
    flameMat.uniforms.time.value = T; flameMat.uniforms.power.value = 0.9 + Math.random() * 0.15;
    flames.forEach(f => f.scale.set(1, 1, 0.92 + Math.random() * 0.12));
    engLight.intensity = 2.6 + Math.random() * 0.8;
    for (let i = 0; i < NS; i++) {
      const s = sv[i]; s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.x += Math.sin(T * 4 + i) * 0.003;
      if (s.age > 1.5) resetGrain(i);
      sp[i * 3] = s.x; sp[i * 3 + 1] = s.y + 0.08; sp[i * 3 + 2] = s.z;
    }
    sand.geometry.attributes.position.needsUpdate = true;
    let eyeK = 1;
    if (charge >= 0) { charge += dt; eyeK = 1 + charge * 4; pupil.scale.setScalar(1 + charge * 1.5); if (charge > 0.7) { charge = -1; boltT = 0; bolt.visible = true; pupil.scale.setScalar(1); } }
    if (boltT >= 0) { boltT += dt; bolt.position.set(0, -0.05, 1.1 + boltT * 14); boltLight.intensity = 6; if (boltT > 1.2) { boltT = -1; bolt.visible = false; boltLight.intensity = 0; } }
    orbMat.emissiveIntensity = 2.0 * eyeK * (0.9 + Math.sin(T * 5) * 0.1); eyeLight.intensity = 3 * eyeK;
  }
  mergeStatic(THREE, group, flames); dropLights(group, opts.lights);
  return { group, update, fire };
}
