// ============================================================
//  alienKit: shared loader for the AI-made alien models (Hunyuan3D, from Ryan's art).
//  - loadAlien(THREE, name): loads ./glb/<name>.glb once (rigged, with clips); instanceAlien() makes a live copy.
//  - alienMaterial(THREE, srcMat, opts): the model's own texture, plus
//      * glow: orange/red "ember" pixels in the texture shine (emissive), pulsed by setGlow()
//      * ground tint: Grainwraiths take the colour of the ground they rise from
//        (Ryan's rule): GROUND.moon is grey dust, GROUND.sand is desert sand.
//  - fitModel(obj, {height|width|length, yBottom, rotY}): scales/places a model.
// ============================================================
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const GROUND = { sand: null, moon: 0x9a9a9e, mars: 0xb0623c, ash: 0x55504c, ice: 0xbcd4e6 };
const cache = {};
export const SAND = 0xc8a678;   // default sand colour (desert)
// The game loads ./glb/<name>.glb. A page may set window.ALIEN_GLB_URLS = { name: url } to load
// from elsewhere (the Model Lab artifact serves them as uploaded assets); falls back to ./glb/.
export function loadGlb(name) {
  const local = new URL(`./glb/${name}.glb`, import.meta.url).href;
  const alt = (typeof window !== 'undefined' && window.ALIEN_GLB_URLS || {})[name];
  const L = new GLTFLoader();
  return alt ? L.loadAsync(alt).catch(() => L.loadAsync(local)) : L.loadAsync(local);
}
// Loads a model once: { scene, animations }. The rigged models (rigged in Blender on Ryan's PC) carry a skeleton
// and named clips; the first Hunyuan files had no normals, so build them if missing (NaN + bloom = black screen).
export function loadAlien(THREE, name) {
  if (!cache[name]) cache[name] = loadGlb(name).then(g => {
    g.scene.traverse(o => { if (o.isMesh && !o.geometry.attributes.normal) smoothNormals(THREE, o.geometry); });
    return { scene: g.scene, animations: g.animations || [] };
  });
  return cache[name];
}

// One live copy of a loaded model: its own skeleton, skin material and animation player.
//   inst.play('Attack', { once: true, fade: 0.2, then: 'Idle' })   clips: inst.clips (names)
export function instanceAlien(THREE, src, matOpts = {}) {
  const root = skeletonClone(src.scene);
  // the rock skin gets the glow/tint/sand material; a part named "mouth" (Colossus's lava throat) keeps its own
  // a part with its own texture (e.g. the stolen half face on Grainwraith variant 1) gets its own copy of the material
  let mesh = null, skin = null; const skins = new Map();
  root.traverse(o => {
    if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
    if (o.material && (o.material.name === 'mouth' || o.material.name.startsWith('keep'))) return;   // e.g. Grainwraith v1's yellow hard hat
    const key = o.material && o.material.map ? o.material.map : o.material;
    if (!skins.has(key)) skins.set(key, alienMaterial(THREE, o.material, matOpts));
    const s = skins.get(key); if (!skin) { skin = s; mesh = o; }
    o.material = s.material;
  });
  if (skins.size > 1) {   // one control for all of them
    const all = [...skins.values()], first = skin;
    skin = { ...first, setGlow: v => all.forEach(s => s.setGlow(v)), tick: dt => all.forEach(s => s.tick(dt)), setFlow: v => all.forEach(s => s.setFlow(v)), setGround: g => all.forEach(s => s.setGround(g)) };
  }
  const mixer = new THREE.AnimationMixer(root), actions = {};
  for (const c of src.animations) actions[c.name] = mixer.clipAction(c);
  let cur = null, after = null;
  const play = (name, o = {}) => {
    const a = actions[name]; if (!a) return null;
    a.reset(); a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = !!o.once; a.timeScale = o.speed ?? 1;
    if (cur && cur !== a) a.crossFadeFrom(cur, o.fade ?? 0.25, false);
    a.play(); cur = a; after = o.then || null; return a;
  };
  mixer.addEventListener('finished', e => { if (e.action === cur && after) play(after, { fade: 0.35 }); });
  return { root, mesh, skin, mixer, actions, clips: Object.keys(actions), play, current: () => cur && cur.getClip().name, update: dt => mixer.update(dt) };
}
function skeletonClone(source) {   // SkeletonUtils.clone, inlined so the game needs only GLTFLoader
  const clone = source.clone(), srcMap = new Map(), cloneMap = new Map();
  const walk = (a, b, fn) => { fn(a, b); for (let i = 0; i < a.children.length; i++) walk(a.children[i], b.children[i], fn); };
  walk(source, clone, (a, b) => { srcMap.set(b, a); cloneMap.set(a, b); });
  clone.traverse(node => {
    if (!node.isSkinnedMesh) return;
    const s = srcMap.get(node), bones = s.skeleton.bones;
    node.skeleton = s.skeleton.clone(); node.bindMatrix.copy(s.bindMatrix);
    node.skeleton.bones = bones.map(b => cloneMap.get(b)); node.bind(node.skeleton, node.bindMatrix);
  });
  return clone;
}

export function alienMaterial(THREE, src, opts = {}) {
  const u = { uGlow: { value: opts.glow ?? 2.2 }, uTint: { value: new THREE.Color(0xffffff) }, uTintAmt: { value: 0 }, uHotColor: { value: new THREE.Color(opts.hotColor ?? 0xff6a18) },
    uFlow: { value: opts.flow ?? 0 }, uTime: { value: 0 }, uSand: { value: new THREE.Color(SAND) } };
  const m = new THREE.MeshStandardMaterial({ map: src.map, roughnessMap: src.roughnessMap, metalnessMap: src.metalnessMap, roughness: 1, metalness: opts.metal ?? 0.15 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    // world position/normal for the running-sand layer
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = `uniform float uGlow; uniform vec3 uTint; uniform float uTintAmt; uniform vec3 uHotColor;
      uniform float uFlow; uniform float uTime; uniform vec3 uSand; varying vec3 vWP; varying vec3 vWN;
      float gHot = 0.0; vec3 gBase = vec3(0.0);
      float aH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float aN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(aH(i), aH(i+vec2(1,0)), f.x), mix(aH(i+vec2(0,1)), aH(i+vec2(1,1)), f.x), f.y); }
` + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        gBase = diffuseColor.rgb;
        { float r = max(gBase.r, 1e-4);
          gHot = (1.0 - smoothstep(0.22, 0.45, gBase.g / r)) * (1.0 - smoothstep(0.18, 0.36, gBase.b / r)) * smoothstep(0.10, 0.40, r); }
        // blue cloth (a stolen human disguise half-way through crumbling, Grainwraith variant 1) keeps its own colour
        float gCloth = smoothstep(1.15, 1.45, gBase.b / max(gBase.r, 1e-4)) * smoothstep(0.03, 0.08, gBase.b);
        // ...and so does its grey human skin (blue at least as strong as green, which no sand or rock pixel has)
        gCloth = max(gCloth, smoothstep(0.97, 1.01, gBase.b / max(gBase.g, 1e-4)) * smoothstep(0.30, 0.42, gBase.r));
        { float lum = dot(gBase, vec3(0.299, 0.587, 0.114));
          vec3 tinted = mix(gBase, lum * uTint * 1.9, uTintAmt * (1.0 - gCloth));
          diffuseColor.rgb = mix(tinted, gBase, gHot); }
        if (gCloth > 0.01) {   // the stolen human parts keep crumbling to sand and re-forming, in slow drifting patches
          vec2 q = vec2(vWP.x * 14.0 + vWP.z * 9.0, vWP.y * 14.0);
          float n = aN(q + vec2(0.0, -uTime * 0.35)) * 0.6 + aN(q * 2.3 + vec2(uTime * 0.2, 1.7)) * 0.4;
          float th = mix(0.80, 0.46, 0.5 + 0.5 * sin(uTime * 0.7 + aN(q * 0.4) * 6.2832));
          float s = smoothstep(th, th + 0.06, n), rim = smoothstep(th - 0.06, th, n) * (1.0 - s);
          float grit = 0.75 + 0.5 * aH(floor(vWP.xy * 300.0 + vec2(0.0, uTime * 30.0)));
          diffuseColor.rgb = mix(diffuseColor.rgb, uSand * grit, s * gCloth) * (1.0 - 0.35 * rim * gCloth);
        }
        if (uFlow > 0.0) {   // running sand: thin streams sliding down steep faces, a dusting on ledges
          vec3 wn = normalize(vWN);
          float side = 1.0 - abs(wn.y), top = smoothstep(0.6, 0.95, wn.y);
          vec2 q = vec2((vWP.x + vWP.z * 0.7) * 16.0, vWP.y * 1.6 + uTime * 0.35);
          float st = aN(q) * 0.65 + aN(q * vec2(2.3, 1.9) + 3.1) * 0.35;
          float crack = 1.0 - smoothstep(0.12, 0.3, dot(gBase, vec3(0.333)));   // trickles only run in the dark cracks
          float streams = smoothstep(0.68, 0.8, st) * smoothstep(0.35, 0.8, side) * crack * step(0.4, aN(vec2(q.x, vWP.y * 9.0)));
          // grainy, not liquid: only some specks of each stream catch sand, and they twinkle as they slide
          float speck = step(0.55, aH(floor(vWP.xy * 260.0 + vec2(0.0, uTime * 40.0)) + floor(vWP.z * 260.0)));
          float grit = 0.75 + 0.5 * aH(floor(vWP.xz * 300.0));
          float k = clamp(top * 0.3 * speck + streams * 0.3 * speck, 0.0, 0.35) * uFlow * (1.0 - gHot) * (1.0 - 0.6 * gCloth);
          diffuseColor.rgb = mix(diffuseColor.rgb, uSand * grit, k);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += mix(gBase, uHotColor * 0.6, 0.35) * gHot * uGlow;`);
  };
  m.customProgramCacheKey = () => 'alienMat';
  const api = {
    material: m,
    setGlow: v => { u.uGlow.value = v; },
    tick: dt => { u.uTime.value += dt; },      // advances the running sand
    setFlow: v => { u.uFlow.value = v; },
    setGround: g => {   // a GROUND key, a colour number, or null/'sand' for the model's own colours
      const c = typeof g === 'string' ? GROUND[g] : g;
      if (c == null) { u.uTintAmt.value = 0; u.uSand.value.set(SAND); return; }
      u.uTint.value.set(c); u.uTintAmt.value = 0.85; u.uSand.value.set(c).multiplyScalar(0.9);
    },
  };
  if (opts.ground) api.setGround(opts.ground);
  return api;
}

// scale + place any object (a rigged model included): height, width (x) or length (z) in units after turning
// it by rotY, centred on x/z, bottom at yBottom. Returns its size after fitting.
// baseY: the model-space height that should sit at yBottom (e.g. the Colossus's sand line, his legs reach below it)
export function fitModel(THREE, obj, { height, width, length, yBottom = 0, rotY = 0, baseY } = {}) {
  obj.scale.setScalar(1); obj.rotation.set(0, rotY, 0); obj.position.set(0, 0, 0);
  obj.updateMatrixWorld(true);
  const inv = obj.parent ? obj.parent.matrixWorld.clone().invert() : null;
  const bb = new THREE.Box3().setFromObject(obj, true); if (inv) bb.applyMatrix4(inv);
  const size = new THREE.Vector3(), c = new THREE.Vector3(); bb.getSize(size); bb.getCenter(c);
  const lo = baseY ?? bb.min.y;
  const s = height ? height / (bb.max.y - lo) : width ? width / size.x : length / size.z;
  obj.scale.setScalar(s); obj.position.set(-c.x * s, yBottom - lo * s, -c.z * s);
  return { size: size.multiplyScalar(s), scale: s };
}

function smoothNormals(THREE, g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, key = i => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  const acc = new Map();
  for (let i = 0; i < p.count; i++) { const k = key(i); const a = acc.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); acc.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]); if (l > 1e-8) n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); else n.setXYZ(i, 0, 1, 0); }
  n.needsUpdate = true;
}
