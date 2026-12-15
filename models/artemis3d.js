// ============================================================
//  ARTEMIS in 3D: feelings, blinking, talking and body moves for artemis_animated.glb
//  const gltf = await new GLTFLoader().loadAsync('models/glb/artemis_animated.glb');
//  const artemis = makeArtemis3D(THREE, gltf); scene.add(artemis.group);
//  artemis.setEmotion('worried');  artemis.setTalking(true);  artemis.play('Wave');  artemis.setHologram(true);  artemis.update(dt);
//  About 2 units tall, centred on y = 0 (feet at y = -1), facing +Z.
// ============================================================
export const EMOTIONS = {
  calm:      { face: { smile: 0.12 },                                             body: 'Idle' },
  happy:     { face: { smile: 1, browUp: 0.35, blink: 0.14 },                     body: 'Idle' },
  worried:   { face: { browSad: 1, frown: 0.55, mouthOpen: 0.06 },                body: 'Worried' },
  serious:   { face: { browDown: 1, frown: 0.2, blink: 0.16 },                    body: 'Serious' },
  surprised: { face: { browUp: 1, blink: -0.16, mouthOpen: 0.6, mouthRound: 0.7 }, body: 'Surprised' },
};
export const MOVES = ['Wave', 'Point', 'Cheer', 'Surprised']; // play once, then go back to the feeling's pose

export function makeArtemis3D(THREE, gltf) {
  const group = gltf.scene, mixer = new THREE.AnimationMixer(group), heads = [], actions = {};
  group.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o.morphTargetDictionary) heads.push(o); } });
  for (const c of gltf.animations) {
    const a = actions[c.name] = mixer.clipAction(c);
    if (MOVES.includes(c.name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
  }
  const face = {}; // current strength of each face shape
  let emotion = 'calm', talking = false, current = null, T = 0, blinkAt = 2, blinkT = 9, mouth = 0, vowel = 0, vowelAt = 0, shape = [0, 0, 0];
  const fade = (name) => {
    const a = actions[name]; if (!a || a === current) return;
    a.reset().play(); if (current) current.crossFadeTo(a, 0.35, false); current = a;
  };
  const rest = () => { const b = EMOTIONS[emotion].body; fade(talking && (b === 'Idle' || b === 'Surprised') ? 'Talk' : b === 'Surprised' ? 'Idle' : b); };
  mixer.addEventListener('finished', (e) => { if (e.action === current) rest(); });
  // hologram: see-through blue with scan lines. A hidden depth-only copy stops her insides showing through.
  const time = { value: 0 }, looks = [], meshes = [];
  group.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  for (const o of meshes) {
    const holo = new THREE.MeshStandardMaterial({ map: o.material.map, side: THREE.DoubleSide, transparent: true, roughness: 1 });
    holo.onBeforeCompile = (s) => {
      s.uniforms.time = time;
      s.fragmentShader = 'uniform float time;\n' + s.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float l = dot(gl_FragColor.rgb, vec3(.35, .5, .15)), rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.), sc = .82 + .18 * sin(gl_FragCoord.y * 1.3 - time * 6.);
        gl_FragColor = vec4((vec3(.12, .5, .85) * (.35 + 1.5 * l) + vec3(.35, .85, 1.) * rim * .8) * sc, (.62 + .35 * rim) * sc);`);
    };
    const depth = o.clone(); depth.material = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }); depth.bind(o.skeleton, o.bindMatrix);
    depth.morphTargetInfluences = o.morphTargetInfluences; depth.renderOrder = -1; depth.frustumCulled = false; depth.castShadow = false; depth.visible = false; o.parent.add(depth);
    looks.push({ o, solid: o.material, holo, depth });
  }
  const api = {
    group, mixer,
    setHologram(on) { for (const k of looks) { k.o.material = on ? k.holo : k.solid; k.depth.visible = !!on; } },
    setEmotion(name) { if (!EMOTIONS[name] || name === emotion) return; emotion = name; if (EMOTIONS[name].body === 'Surprised') fade('Surprised'); else rest(); },
    setTalking(on) { on = !!on; if (on === talking) return; talking = on; if (!MOVES.some((m) => actions[m] === current)) rest(); },
    play(name) { if (actions[name] === current) current.reset().play(); else fade(name); },
    update(dt) {
      T += dt; time.value = T; mixer.update(dt);
      const goal = { blink: 0, browUp: 0, browDown: 0, browSad: 0, smile: 0, frown: 0, mouthOpen: 0, mouthWide: 0, mouthRound: 0, ...EMOTIONS[emotion].face };
      const k = 1 - Math.exp(-dt * 9);
      for (const n in goal) face[n] = (face[n] || 0) + (goal[n] - (face[n] || 0)) * k;
      // blinking
      blinkT += dt; if (T > blinkAt) { blinkT = 0; blinkAt = T + 2 + Math.random() * 3.5; if (Math.random() < 0.15) blinkAt = T + 0.3; }
      const b = blinkT < 0.07 ? blinkT / 0.07 : blinkT < 0.11 ? 1 : Math.max(0, 1 - (blinkT - 0.11) / 0.12);
      const blink = face.blink + (1 - face.blink) * b;
      // talking: a new mouth shape every syllable
      if (T > vowelAt) { vowelAt = T + 0.09 + Math.random() * 0.09; const pause = Math.random() < 0.16; shape = pause ? [0, 0, 0] : [0.25 + Math.random() * 0.55, Math.random() < 0.4 ? Math.random() * 0.8 : 0, Math.random() < 0.3 ? Math.random() * 0.8 : 0]; }
      const m = 1 - Math.exp(-dt * 22), on = talking ? 1 : 0;
      mouth += (shape[0] * on - mouth) * m; vowel += ((shape[1] - shape[2]) * on - vowel) * m;
      const quiet = talking ? 0.35 : 1; // keep the feeling's own mouth shape small while she speaks
      const out = { blinkL: blink, blinkR: blink, browUp: face.browUp, browDown: face.browDown, browSad: face.browSad, smile: face.smile * (talking ? 0.7 : 1), frown: face.frown,
        mouthOpen: face.mouthOpen * quiet + mouth, mouthWide: face.mouthWide + Math.max(0, -vowel), mouthRound: face.mouthRound * quiet + Math.max(0, vowel) };
      for (const h of heads) for (const n in out) h.morphTargetInfluences[h.morphTargetDictionary[n]] = out[n];
    },
  };
  rest(); return api;
}
