// The navy mechanics (male and female), from Ryan's concept art. They are really Grainwraiths wearing a stolen face.
// buildMechanic(THREE, { who: 'm' | 'f' }) -> { group, ready, play(name), update(dt, s) }
//   group   stands on y = 0 and is about 0.95 tall, facing +z
//   update  s.dist = how far away the player is, s.reveal = 0..1 (0 human, 1 all blown away as sand)
// Far away they stand hurt; nearer they beckon and plead ("Help... please... come closer..."), and up close their eyes glow ember.
import { loadGlb } from './alienKit.js';
const files = {};
const load = who => files[who] || (files[who] = loadGlb('mechanic_' + who).catch(e => { files[who] = null; throw e; }));
// the skin turns to running sand: grains drop out of the body, with glowing edges
function sandy(THREE, m, U) {
  m.onBeforeCompile = s => {
    s.uniforms.uSand = U.sand;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; uniform float uSand;
      float h3(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float sandEdge = 1.;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      if (uSand > 0.) { float g = n3(vRest*9.)*.55 + n3(vRest*34.)*.3 + h3(floor(vRest*150.))*.15; sandEdge = g + (1.-vRest.y)*.28 - uSand*1.62 + .12; if (sandEdge < 0.) discard;
        float k = 1.-smoothstep(0.,.42,sandEdge); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55,.42,.26)*(.7+.5*h3(floor(vRest*210.))), k); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if (uSand > 0.) totalEmissiveRadiance += vec3(1.,.36,.07)*1.8*(1.-smoothstep(0.,.07,sandEdge));');
  };
  m.customProgramCacheKey = () => 'mechanic-sand';
}
export function buildMechanic(THREE, opts = {}) {
  const who = opts.who === 'f' || opts.who === 'm' ? opts.who : Math.random() < 0.5 ? 'm' : 'f', group = new THREE.Group(), U = { sand: { value: 0 } };
  let root = null, mixer = null, acts = {}, cur = '', want = 'Idle', head = null, T = {}, t = Math.random() * 9, blink = 1 + Math.random() * 3, eyes = 0, hold = 0;
  const fade = {};
  const play = (name, f = 0.35) => {
    want = name; if (!mixer || cur === name || !acts[name]) return;
    const a = acts[name].reset().setEffectiveWeight(1); if (cur) a.crossFadeFrom(acts[cur], f, false); a.play(); cur = name;
  };
  const ready = load(who).then(gltf => {
    const src = gltf.scene, map = new Map(); root = src.clone(true);
    const a = [], b = []; src.traverse(o => a.push(o)); root.traverse(o => b.push(o)); a.forEach((o, i) => map.set(o, b[i]));
    a.forEach((o, i) => { if (o.isSkinnedMesh) b[i].bind(new THREE.Skeleton(o.skeleton.bones.map(q => map.get(q)), o.skeleton.boneInverses), o.bindMatrix); });
    root.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; o.material = o.material.clone(); o.material.color.setScalar(0.58); sandy(THREE, o.material, U); if (o.material.emissiveMap) { o.material.emissive.set(0xff6a1c); o.material.emissiveIntensity = 0; head = o.material; } if (o.morphTargetDictionary) { o.morphTargetInfluences = o.morphTargetInfluences.slice(); (T.m = T.m || []).push(o); } });
    root.scale.setScalar(0.475); root.position.y = 0.475; group.add(root);
    mixer = new THREE.AnimationMixer(root); for (const c of gltf.animations) acts[c.name] = mixer.clipAction(c); const w = want; cur = ''; play(w, 0); mixer.update(t);
  });
  ready.catch(() => { });
  const face = (n, v, dt) => { fade[n] = fade[n] || 0; fade[n] += (v - fade[n]) * Math.min(1, dt * 14); for (const m of T.m) m.morphTargetInfluences[m.morphTargetDictionary[n]] = fade[n]; };
  return {
    group, ready, who, play: n => { hold = 1e9; play(n); },
    // put it back to a fresh, human state (when an enemy is reused)
    reset() { U.sand.value = 0; hold = 0; play('Idle', 0); },
    update(dt, s = {}) {
      if (!mixer) return; t += dt;
      const d = s.dist == null ? 9 : s.dist, r = s.reveal || 0;
      if (r > 0) play('Shudder', 0.12); else if (hold <= 0) play(d < 2.6 ? 'Talk' : d < 7 ? 'Beckon' : 'Idle'); 
      mixer.update(dt); U.sand.value = r <= 0.25 ? 0 : (r - 0.25) / 0.75;
      // face: pained and pleading; the mouth moves when it calls out, and hangs open when the disguise fails
      blink -= dt; if (blink < -0.14) blink = 1.6 + Math.random() * 3.2; const b = blink < 0 && r <= 0 ? 1 : 0;
      const say = cur === 'Talk' || cur === 'Beckon' ? Math.max(0, Math.sin(t * 1.15) + 0.35) : 0, syl = say * (0.5 + 0.5 * Math.sin(t * 12.5 + 2 * Math.sin(t * 3.1)));
      face('blinkL', b, dt * 3); face('blinkR', b, dt * 3); face('browSad', r > 0 ? 0 : 1, dt); face('browDown', r > 0 ? 1 : 0, dt); face('frown', r > 0 ? 1 : 0.8, dt);
      face('mouthOpen', r > 0 ? 1.35 : 0.06 + 0.5 * Math.min(1, syl), dt); face('mouthRound', r > 0 ? 0 : 0.45 * say * (0.5 + 0.5 * Math.sin(t * 5.3)), dt);
      const e = r > 0 ? 3.2 : d < 3.2 ? (Math.sin(t * 9) > 0 ? 2.2 : 0.5) : 0; eyes += (e - eyes) * Math.min(1, dt * 20); if (head) head.emissiveIntensity = eyes;
    },
  };
}
