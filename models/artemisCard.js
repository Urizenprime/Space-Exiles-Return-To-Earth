// ============================================================
//  ARTEMIS from Ryan's own concept art (artemis-holo.png = form A, artemis-solid.png = form B).
//  buildArtemisCard(THREE) -> { group, update(dt, mood, camera) }
//  A projected figure that always turns to face the viewer, like a real hologram.
//  mood 'holo': blue hologram with scan lines and flicker.
//  mood 'solid': a render line sweeps up and paints her in, solid below the line.
//  mood 'glitch': jumps between the two forms, tearing sideways in bands.
//  1 unit tall, feet at y = 0.
// ============================================================
export function buildArtemisCard(THREE) {
  const group = new THREE.Group();
  const load = (url) => { const t = new THREE.TextureLoader().load(new URL(url, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const U = {
    ta: { value: load('./artemis-holo.png') }, tb: { value: load('./artemis-solid.png') },
    time: { value: 0 }, sweep: { value: 0 }, glitch: { value: 0 }, flicker: { value: 1 }, lineOn: { value: 0 }, lineY: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D ta; uniform sampler2D tb; uniform float time; uniform float sweep; uniform float glitch; uniform float flicker; uniform float lineOn; uniform float lineY;
      varying vec2 vUv;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        vec2 uv = vUv;
        // glitch: rows tear sideways in bands
        float band = floor(uv.y * 40.0 + floor(time * 12.0) * 7.0);
        uv.x += glitch * step(0.8, h(band)) * (h(band + 3.0) - 0.5) * 0.12;
        vec4 A = texture2D(ta, uv), B = texture2D(tb, uv);
        vec4 Ar = texture2D(ta, uv + vec2(0.006 * glitch, 0.0));
        float scan = 0.78 + 0.22 * sin(uv.y * 900.0 - time * 8.0);
        vec3 holo = vec3(Ar.r * 0.6, A.g, A.b) * 1.25 * scan * flicker;
        float ha = A.a * (0.55 + 0.45 * dot(A.rgb, vec3(0.3, 0.6, 0.1))) * flicker;
        float solid = step(uv.y, sweep);
        vec3 col = mix(holo, B.rgb, solid);
        float a = mix(ha, B.a, solid);
        // the render line, bright where she is
        float line = lineOn * smoothstep(0.012, 0.0, abs(uv.y - lineY)) * max(A.a, B.a);
        col += vec3(0.6, 0.95, 1.0) * line * 2.5; a = max(a, line);
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const aspect = 369 / 1024;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(aspect, 1), mat); card.position.y = 0.5; group.add(card);
  // a faint second copy a touch behind, so she has some body when seen slightly off-axis
  const back = card.clone(); back.material = mat; back.position.z = -0.01; back.scale.setScalar(1.002); group.add(back);

  let T = 0, sweep = 0, glitchSwap = 0, lineT = 0;
  const v = new THREE.Vector3();
  function update(dt, mood = 'holo', camera) {
    T += dt; U.time.value = T;
    if (camera) { camera.getWorldPosition(v); group.parent.worldToLocal(v); group.rotation.y = Math.atan2(v.x - group.position.x, v.z - group.position.z); }
    if (mood === 'glitch') {
      glitchSwap -= dt; if (glitchSwap <= 0) { sweep = Math.random() < 0.5 ? 1.1 : -0.1; glitchSwap = 0.05 + Math.random() * 0.2; }
      U.glitch.value = Math.random() < 0.6 ? 1 : 0; U.lineOn.value = 0;
      group.position.x = Math.random() < 0.15 ? (Math.random() - 0.5) * 0.04 : 0;
    } else {
      const goal = mood === 'solid' ? 1.1 : -0.1;
      sweep += Math.sign(goal - sweep) * Math.min(Math.abs(goal - sweep), dt * 0.7);
      if (Math.abs(goal - sweep) > 0.001) { U.lineOn.value = 1; U.lineY.value = sweep; lineT = 0; }
      else if (mood === 'solid') { lineT += dt; U.lineOn.value = 0.35; U.lineY.value = (lineT * 0.35) % 1.3 - 0.1; } // soft line keeps rolling over her
      else U.lineOn.value = 0;
      U.glitch.value = Math.random() < 0.008 ? 1 : 0; group.position.x = 0;
    }
    U.sweep.value = sweep;
    U.flicker.value = Math.random() < 0.03 ? 0.6 : 0.95 + Math.sin(T * 13) * 0.05;
  }
  return { group, update };
}
