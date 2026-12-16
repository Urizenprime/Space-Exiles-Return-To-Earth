// ============================================================
//  PROPS: small machines and pickups, built in code
//  buildMedkit, buildKeycard, buildCogCrate, buildDrone, buildMoonBase
//  Each takes (THREE, RoundedBoxGeometry) and returns a Group the same
//  size and the same way round as the simple shapes it replaces.
//  Parts that share a material are merged, so each prop is only a few draw calls.
// ============================================================
const PI = Math.PI;

function tex(THREE, w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function rnd(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
// collects pieces, then merges them into one mesh per material
function kit(THREE) {
  const by = new Map(), group = new THREE.Group(), m4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
  return {
    group,
    add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
      if (!by.has(mat)) by.set(mat, []); by.get(mat).push(g);
    },
    done() {
      for (const [mat, list] of by) {
        const out = new THREE.BufferGeometry();
        for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
          const a = new Float32Array(list.reduce((n, g) => n + g.attributes.position.count, 0) * size); let o = 0;
          for (const g of list) { a.set(g.attributes[name].array, o); o += g.attributes.position.count * size; }
          out.setAttribute(name, new THREE.BufferAttribute(a, size));
        }
        group.add(new THREE.Mesh(out, mat));
      }
      return group;
    },
  };
}
const std = (THREE, o) => new THREE.MeshStandardMaterial(o);
const glow = (THREE, c, i) => std(THREE, { color: 0x050505, emissive: c, emissiveIntensity: i, roughness: 0.4 });
// light scuffs and dirt over a flat colour
function worn(g, w, h, col, seed, k = 1) {
  const r = rnd(seed); g.fillStyle = col; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 700 * k; i++) { g.fillStyle = `rgba(${r() < 0.45 ? '255,255,255' : '0,0,0'},${0.02 + r() * 0.05})`; g.fillRect(r() * w, r() * h, 2 + r() * 12, 1 + r() * 4); }
  for (let i = 0; i < 26 * k; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.08 + r() * 0.14})`; g.lineWidth = 1; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 24); g.stroke(); }
}

// ---------- medkit: a tough white navy first-aid case (0.34 x 0.2 x 0.24, sits on y = 0) ----------
export function buildMedkit(THREE, RB) {
  const k = kit(THREE);
  const white = std(THREE, { map: tex(THREE, 256, 256, (g, w, h) => worn(g, w, h, '#e4e8ea', 5)), roughness: 0.42, metalness: 0.08 });
  const red = std(THREE, { color: 0xb3161d, roughness: 0.45, metalness: 0.15 });
  const dark = std(THREE, { color: 0x1d2024, roughness: 0.6, metalness: 0.3 });
  const steel = std(THREE, { color: 0xa4abb2, roughness: 0.3, metalness: 1 });
  const lit = glow(THREE, 0xff2a2a, 1.5), green = glow(THREE, 0x52ff8a, 2);
  k.add(new RB(0.34, 0.1, 0.24, 3, 0.022), white, 0, 0.055, 0);
  k.add(new RB(0.34, 0.082, 0.24, 3, 0.022), white, 0, 0.151, 0);
  k.add(new RB(0.326, 0.012, 0.226, 1, 0.004), dark, 0, 0.108, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    k.add(new RB(0.05, 0.06, 0.05, 2, 0.014), red, x * 0.151, 0.033, z * 0.101);
    k.add(new RB(0.05, 0.05, 0.05, 2, 0.014), red, x * 0.151, 0.172, z * 0.101);
  }
  for (const z of [-1, 1]) {
    for (const x of [-0.085, 0.085]) { k.add(new RB(0.036, 0.052, 0.012, 2, 0.004), steel, x, 0.112, z * 0.123); k.add(new RB(0.024, 0.014, 0.01, 1, 0.003), dark, x, 0.097, z * 0.13); }
    k.add(new RB(0.078, 0.078, 0.008, 2, 0.003), dark, 0, 0.1, z * 0.121);
    k.add(new THREE.BoxGeometry(0.052, 0.017, 0.006), lit, 0, 0.1, z * 0.1265); k.add(new THREE.BoxGeometry(0.017, 0.052, 0.006), lit, 0, 0.1, z * 0.1266);
    k.add(new THREE.SphereGeometry(0.005, 10, 8), green, 0.056, 0.152, z * 0.121);
  }
  k.add(new RB(0.15, 0.008, 0.15, 2, 0.003), dark, 0, 0.193, 0);
  k.add(new THREE.BoxGeometry(0.11, 0.006, 0.036), lit, 0, 0.1985, 0); k.add(new THREE.BoxGeometry(0.036, 0.006, 0.11), lit, 0, 0.1987, 0);
  // carry handle, folded down along the back edge
  for (const x of [-0.06, 0.06]) k.add(new RB(0.016, 0.03, 0.022, 2, 0.004), steel, x, 0.2, 0.095);
  k.add(new THREE.CylinderGeometry(0.009, 0.009, 0.12, 14), dark, 0, 0.211, 0.095, 0, 0, PI / 2);
  return k.done();
}

// ---------- keycard: Ryan's concept art on a solid card (about 0.15 x 0.22, centred, both sides) ----------
// color: 'blue' (the art as drawn), 'red', 'yellow', 'green' or 'purple'. Only the painted blue parts and the light strip
// change; the gold badge, chip and dark frame stay the same, so all the cards look like one set.
const CARD = { blue: null, red: { body: [196, 34, 40], lit: 0xff5a48 }, yellow: { body: [226, 168, 20], lit: 0xffe066 }, green: { body: [34, 150, 74], lit: 0x7dffa0 }, purple: { body: [124, 62, 206], lit: 0xc79bff } };
const cardTex = {};
function cardMaterial(THREE, color) {
  if (cardTex[color]) return cardTex[color];
  const c = document.createElement('canvas'); c.width = 1152; c.height = 768; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#2c4568'; g.fillRect(0, 0, 1152, 768);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const lit = tex(THREE, 576, 384, (q) => { q.fillStyle = '#000'; q.fillRect(0, 0, 576, 384); q.strokeStyle = '#fff'; q.lineWidth = 15; q.lineCap = 'round'; q.beginPath(); q.moveTo(100, 197); q.lineTo(333, 197); q.stroke(); });
  const m = std(THREE, { map, color: 0x8c8c8c, emissiveMap: lit, emissive: CARD[color] ? CARD[color].lit : 0x6ef3ff, emissiveIntensity: 1.5, roughness: 0.42, metalness: 0.35 });
  const img = new Image();
  img.onload = () => {
    g.drawImage(img, 0, 0, 1152, 768); const to = CARD[color];
    if (to) {
      const d = g.getImageData(0, 0, 1152, 768), p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        const r = p[i], gr = p[i + 1], b = p[i + 2], k = Math.min(1, Math.max(0, (b - r - 10) / 26)); if (!k) continue;
        const l = (r * 0.3 + gr * 0.5 + b * 0.2) / 88, hi = Math.max(0, l - 1.5) * 90;   // 88 = how bright the blue paint is on average
        p[i] = r + (Math.min(255, to.body[0] * l + hi) - r) * k; p[i + 1] = gr + (Math.min(255, to.body[1] * l + hi) - gr) * k; p[i + 2] = b + (Math.min(255, to.body[2] * l + hi) - b) * k;
      }
      g.putImageData(d, 0, 0);
    }
    map.needsUpdate = true;
  };
  img.src = new URL('./keycard.jpg', import.meta.url).href;
  return (cardTex[color] = m);
}
export function buildKeycard(THREE, RB, color = 'blue') {
  if (!(color in CARD)) color = 'blue';
  const k = kit(THREE), S = 0.225 / 1436, HT = 0.0085;   // picture pixels (1536 x 1024) to game size
  const line = [[128, 68], [470, 64], [512, 92], [1085, 86], [1124, 56], [1438, 50], [1482, 116], [1482, 255], [1520, 300], [1520, 738], [1484, 780], [1484, 890], [1418, 964], [1100, 966], [500, 966], [128, 960], [58, 906], [54, 770], [52, 686], [67, 660], [66, 384], [52, 350], [52, 128]];
  // the badge stands upright, so the card is taller than it is wide: picture right = down
  const P = line.map(([x, y]) => new THREE.Vector2(-(y - 508) * S, -(x - 786) * S)), shape = new THREE.Shape(P);
  const face = cardMaterial(THREE, color), dark = std(THREE, { color: 0x24272c, metalness: 0.6, roughness: 0.5 }), gold = std(THREE, { color: 0xb8923f, metalness: 1, roughness: 0.35 });
  const trim = std(THREE, { color: CARD[color] ? new THREE.Color(`rgb(${CARD[color].body.join(',')})`) : 0x2c5596, metalness: 0.3, roughness: 0.45 });
  k.add(new THREE.ExtrudeGeometry(shape, { depth: HT * 2, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 1 }), dark, 0, 0, -HT);
  const top = new THREE.ShapeGeometry(shape), pos = top.attributes.position, uv = top.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (-pos.getY(i) / S + 786) / 1536, 1 - (-pos.getX(i) / S + 508) / 1024);
  k.add(top, face, 0, 0, HT + 0.0014); k.add(top, face, 0, 0, -HT - 0.0014, 0, PI, 0);
  // coloured bumpers round the corners, gold contacts along the edges
  const w = 0.0725, h = 0.112;
  for (const x of [-1, 1]) for (const y of [-1, 1]) { k.add(new RB(0.007, 0.03, 0.009, 1, 0.002), trim, x * (w - 0.0025), y * (h - 0.032), 0); k.add(new RB(0.03, 0.006, 0.009, 1, 0.002), trim, x * (w - 0.028), y * (h - 0.0015), 0); }
  for (const x of [-1, 1]) for (const y of [-0.032, 0.024]) k.add(new RB(0.006, 0.011, 0.011, 1, 0.0015), gold, x * (w - 0.0035), y, 0);
  const g = k.done();
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.2, 48), new THREE.MeshBasicMaterial({ color: CARD[color] ? CARD[color].lit : 0x6ef3ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.userData.halo = true; g.add(halo);
  return g;
}

// ---------- the spare transformation cog in its open navy crate (0.6 x 0.36 x 0.45) ----------
function cogShape(THREE, rIn, rOut, teeth, holes) {
  const s = new THREE.Shape(), st = PI * 2 / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * st;
    for (const [f, r] of [[0, rIn], [0.22, rIn], [0.34, rOut], [0.66, rOut], [0.78, rIn]]) { const x = Math.cos(a + f * st) * r, y = Math.sin(a + f * st) * r; (i || f) ? s.lineTo(x, y) : s.moveTo(x, y); }
  }
  const hub = new THREE.Path(); hub.absarc(0, 0, rIn * 0.2, 0, PI * 2, true); s.holes.push(hub);
  for (let i = 0; i < holes; i++) { const a = (i + 0.5) / holes * PI * 2, p = new THREE.Path(); p.absarc(Math.cos(a) * rIn * 0.6, Math.sin(a) * rIn * 0.6, rIn * 0.19, 0, PI * 2, true); s.holes.push(p); }
  return s;
}
export function buildCogCrate(THREE, RB) {
  const k = kit(THREE);
  const paint = (label) => tex(THREE, 512, 300, (g, w, h) => {
    worn(g, w, h, '#4a5743', label ? 3 : 8);
    g.fillStyle = 'rgba(0,0,0,0.28)'; for (const y of [h / 3, h * 2 / 3]) g.fillRect(0, y - 2, w, 4);
    if (!label) return;
    g.fillStyle = 'rgba(238,236,218,0.88)'; g.font = 'bold 54px sans-serif'; g.fillText('G.N. SPARES', 40, 118); g.font = 'bold 32px sans-serif'; g.fillText('TRANSFORM COG  MK II', 40, 172);
    g.fillStyle = '#d8a11e'; g.fillRect(0, h - 44, w, 30); g.fillStyle = '#1c1c1c'; for (let x = -20; x < w; x += 44) { g.beginPath(); g.moveTo(x, h - 14); g.lineTo(x + 20, h - 14); g.lineTo(x + 40, h - 44); g.lineTo(x + 20, h - 44); g.fill(); }
  });
  const front = std(THREE, { map: paint(true), roughness: 0.7, metalness: 0.2 }), side = std(THREE, { map: paint(false), roughness: 0.75, metalness: 0.2 });
  const steel = std(THREE, { color: 0x7c848b, roughness: 0.38, metalness: 0.95 }), foam = std(THREE, { color: 0x17181a, roughness: 1 });
  const W = 0.6, H = 0.36, D = 0.45, T = 0.025;
  for (const z of [-1, 1]) { k.add(new THREE.BoxGeometry(W - 0.01, H - 0.02, T), side, 0, H / 2, z * (D / 2 - T / 2)); k.add(new THREE.PlaneGeometry(W - 0.06, H - 0.05), front, 0, H / 2, z * (D / 2 + 0.001), 0, z < 0 ? PI : 0, 0); }
  for (const x of [-1, 1]) { k.add(new THREE.BoxGeometry(T, H - 0.02, D - 0.01), side, x * (W / 2 - T / 2), H / 2, 0); k.add(new THREE.PlaneGeometry(D - 0.06, H - 0.05), front, x * (W / 2 + 0.001), H / 2, 0, 0, x * PI / 2, 0); }
  k.add(new THREE.BoxGeometry(W - 0.04, 0.2, D - 0.04), foam, 0, 0.11, 0);
  k.add(new THREE.TorusGeometry(0.15, 0.028, 10, 36), foam, 0, 0.215, 0, PI / 2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    k.add(new RB(0.045, H + 0.01, 0.045, 2, 0.008), steel, x * (W / 2 - 0.014), H / 2 + 0.002, z * (D / 2 - 0.014));
    for (const y of [0.05, H - 0.05]) k.add(new THREE.SphereGeometry(0.007, 8, 6), steel, x * (W / 2 - 0.018), y, z * (D / 2 + 0.009));
  }
  for (const y of [0.015, H - 0.012]) { for (const z of [-1, 1]) k.add(new RB(W, 0.028, 0.034, 2, 0.006), steel, 0, y, z * (D / 2 - 0.012)); for (const x of [-1, 1]) k.add(new RB(0.034, 0.028, D, 2, 0.006), steel, x * (W / 2 - 0.012), y, 0); }
  for (const x of [-1, 1]) { k.add(new THREE.TorusGeometry(0.045, 0.008, 8, 18, PI), steel, x * (W / 2 + 0.004), 0.31, 0, 0, PI / 2, PI); }
  // the lid, pulled off and leaning on one end
  k.add(new RB(0.03, W * 0.8, D, 2, 0.008), side, W / 2 + 0.1, 0.232, 0.02, 0, 0, 0.3);
  const g = k.done();
  // the cog itself: brass teeth, a steel hub and a thin light ring
  const brass = std(THREE, { color: 0xcf9f3c, metalness: 1, roughness: 0.24 }), hubM = std(THREE, { color: 0x596067, metalness: 1, roughness: 0.3 });
  const c = kit(THREE);
  c.add(new THREE.ExtrudeGeometry(cogShape(THREE, 0.16, 0.21, 14, 6), { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 2, curveSegments: 18 }), brass, 0, 0, -0.0225);
  for (const z of [-1, 1]) {
    c.add(new THREE.TorusGeometry(0.142, 0.006, 8, 48), hubM, 0, 0, z * 0.031);
    c.add(new THREE.TorusGeometry(0.052, 0.004, 8, 32), glow(THREE, 0xffb84a, 2.4), 0, 0, z * 0.037);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; c.add(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 6), hubM, Math.cos(a) * 0.096, Math.sin(a) * 0.096, z * 0.032, PI / 2); }
  }
  const hub = new THREE.Shape(); hub.absarc(0, 0, 0.045, 0, PI * 2); const bore = new THREE.Path(); for (let i = 0; i <= 6; i++) { const a = -i / 6 * PI * 2; i ? bore.lineTo(Math.cos(a) * 0.02, Math.sin(a) * 0.02) : bore.moveTo(0.02, 0); } hub.holes.push(bore);
  c.add(new THREE.ExtrudeGeometry(hub, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 24 }), hubM, 0, 0, -0.035);
  const cog = c.done(); cog.userData.cog = true; cog.position.y = 0.62; g.add(cog);
  const l = new THREE.PointLight(0xffd070, 0.8, 2.2, 2); l.position.y = 0.7; g.add(l);
  return g;
}

// ---------- servitor drone: the Red Comet's little helper (body about 0.3 wide plus its limbs, looks along -z) ----------
export function buildDrone(THREE, RB) {
  const k = kit(THREE);
  const shell = std(THREE, { map: tex(THREE, 512, 256, (g, w, h) => {
    worn(g, w, h, '#d5dade', 12, 0.6); g.strokeStyle = 'rgba(20,28,36,0.6)'; g.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, h); g.stroke(); } g.beginPath(); g.moveTo(0, h * 0.27); g.lineTo(w, h * 0.27); g.stroke();
  }), metalness: 0.35, roughness: 0.36 });
  const red = std(THREE, { color: 0xa5141c, metalness: 0.4, roughness: 0.35 }), dark = std(THREE, { color: 0x1a1e23, metalness: 0.6, roughness: 0.45 });
  const steel = std(THREE, { color: 0x8b939b, metalness: 1, roughness: 0.3 }), cyan = glow(THREE, 0x6ef3ff, 2.6);
  const half = (a, b) => new THREE.SphereGeometry(0.12, 40, 16, 0, PI * 2, a, b - a);
  k.add(half(0, PI * 0.46), shell, 0, 0.006); k.add(half(PI * 0.54, PI), shell, 0, -0.006);
  k.add(new THREE.CylinderGeometry(0.115, 0.115, 0.034, 40), dark); k.add(new THREE.TorusGeometry(0.1165, 0.0035, 8, 48), cyan, 0, 0, 0, PI / 2);
  // face: a dark socket with a glowing lens and a little brow
  k.add(new THREE.CylinderGeometry(0.06, 0.07, 0.035, 36), dark, 0, 0.014, -0.103, PI / 2);
  k.add(new THREE.TorusGeometry(0.058, 0.006, 10, 36), steel, 0, 0.014, -0.121);
  k.add(new THREE.TorusGeometry(0.039, 0.0035, 8, 32), cyan, 0, 0.014, -0.1215);
  k.add(new THREE.SphereGeometry(0.025, 20, 12), cyan, 0, 0.014, -0.11);
  k.add(new RB(0.1, 0.014, 0.035, 2, 0.005), red, 0, 0.083, -0.108, 0.35);
  // side pods: little hover engines
  for (const s of [-1, 1]) {
    k.add(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 16), steel, s * 0.13, 0, 0.005, 0, 0, PI / 2);
    k.add(new RB(0.044, 0.085, 0.1, 3, 0.016), shell, s * 0.163, 0, 0.005); k.add(new RB(0.047, 0.02, 0.102, 2, 0.006), red, s * 0.163, 0.018, 0.005);
    k.add(new THREE.CylinderGeometry(0.015, 0.02, 0.02, 18), dark, s * 0.163, -0.048, 0.005); k.add(new THREE.CylinderGeometry(0.013, 0.013, 0.004, 18), cyan, s * 0.163, -0.058, 0.005);
  }
  // antenna on top, scanner underneath
  k.add(new THREE.CylinderGeometry(0.026, 0.034, 0.016, 24), dark, 0, 0.124); k.add(new THREE.CylinderGeometry(0.0025, 0.0035, 0.075, 8), steel, 0.012, 0.165, 0.008);
  k.add(new THREE.SphereGeometry(0.0065, 10, 8), glow(THREE, 0xff4030, 3), 0.012, 0.204, 0.008);
  k.add(new THREE.CylinderGeometry(0.03, 0.02, 0.018, 24), dark, 0, -0.124); k.add(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 20), cyan, 0, -0.134);

  // four ribbed metal tentacles: two hang in front, two arch up over the back.
  // Every joint is placed from the one before it, so the limbs can curl but never come apart.
  const brass = std(THREE, { color: 0xb98a3a, metalness: 1, roughness: 0.32 }), up = new THREE.Vector3(0, 1, 0);
  const N = 18, L = 0.019, limbs = [];
  for (const s of [-1, 1]) {
    limbs.push({ s, dir: [s * 0.62, -0.72, -0.32], size: 1, ph: s * 1.3, bend: u => [u < 0.45 ? 0.02 : 0.13, s * (u < 0.4 ? -0.07 : 0.14)] });
    limbs.push({ s, dir: [s * 0.6, 0.42, 0.68], size: 0.95, ph: s * 2.1 + 2, bend: u => [u < 0.2 ? -0.02 : -0.17, s * (u < 0.5 ? -0.02 : 0.05)] });
  }
  const one = (fn) => { const q = kit(THREE); fn(q); return q.done().children[0].geometry; };   // several shapes, one geometry
  const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; return m; };
  const ribs = inst(one(q => { q.add(new THREE.CylinderGeometry(0.0125, 0.0155, L * 0.42, 14), steel, 0, L * 0.3); q.add(new THREE.CylinderGeometry(0.0155, 0.0125, L * 0.26, 14), steel, 0, L * 0.64); }), steel, N * 4);
  const core = inst(one(q => { q.add(new THREE.CylinderGeometry(0.0095, 0.0095, L * 1.5, 10), dark, 0, L * 0.5); q.add(new THREE.SphereGeometry(0.0112, 10, 8), dark); }), dark, N * 4);
  const bands = inst(new THREE.TorusGeometry(0.0155, 0.003, 8, 18).rotateX(PI / 2), brass, 4 * 4);
  const palms = inst(one(q => { q.add(new THREE.CylinderGeometry(0.019, 0.012, 0.016, 16), brass, 0, 0.005); q.add(new THREE.SphereGeometry(0.0165, 16, 8, 0, PI * 2, 0, PI / 2), brass, 0, 0.012); }), brass, 4);
  const eyes = inst(new THREE.SphereGeometry(0.0075, 12, 8), cyan, 4);
  // a hooked finger: starts inside the palm, bows out, comes back to a point
  const hook = new THREE.CatmullRomCurve3([[0, -0.005], [0.011, 0.012], [0.015, 0.03], [0.004, 0.05]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const fingers = inst(one(q => { q.add(new THREE.TubeGeometry(hook, 12, 0.0036, 7), steel); q.add(new THREE.SphereGeometry(0.006, 10, 8), steel, 0.0015, 0); q.add(new THREE.SphereGeometry(0.005, 10, 8), steel, 0.0145, 0.026); q.add(new THREE.ConeGeometry(0.0036, 0.013, 7), steel, 0.0015, 0.0545, 0, 0, 0, 0.5); }), steel, 4 * 4);
  for (const l of limbs) {   // ball sockets that join the limbs to the body
    const d = new THREE.Vector3(...l.dir).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d));
    l.d = d; k.add(new THREE.CylinderGeometry(0.025, 0.033, 0.018, 20), dark, d.x * 0.119, d.y * 0.119, d.z * 0.119, e.x, e.y, e.z);
    k.add(new THREE.TorusGeometry(0.025, 0.0035, 8, 24).rotateX(PI / 2), brass, d.x * 0.127, d.y * 0.127, d.z * 0.127, e.x, e.y, e.z);
    k.add(new THREE.SphereGeometry(0.0205, 16, 10), steel, d.x * 0.129, d.y * 0.129, d.z * 0.129);
  }
  const g = k.done(); g.add(ribs, core, bands, palms, eyes, fingers);
  const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
  g.userData.sway = (t) => {   // call every frame with the time in seconds
    limbs.forEach((l, li) => {
      M.compose(l.d.clone().multiplyScalar(0.134), q.setFromUnitVectors(up, l.d), new THREE.Vector3(1, 1, 1));
      let size = l.size;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1), b = l.bend(u), w = 0.012 + 0.035 * u;
        size = l.size * (1 - 0.36 * u);
        M.multiply(A.makeRotationFromEuler(e.set(b[0] + Math.sin(t * 1.1 + l.ph - u * 3) * w, 0, b[1] + Math.sin(t * 0.8 + l.ph * 2 - u * 2.4) * w)));
        B.copy(M).multiply(A.makeScale(size, size, size));
        ribs.setMatrixAt(li * N + i, B); core.setMatrixAt(li * N + i, B);
        if (i % 5 === 1) bands.setMatrixAt(li * 4 + (i - 1) / 5, B);
        M.multiply(A.makeTranslation(0, L * size, 0));
      }
      B.copy(M).multiply(A.makeScale(l.size, l.size, l.size)); palms.setMatrixAt(li, B);
      eyes.setMatrixAt(li, A.makeTranslation(0, 0.025, 0).premultiply(B));
      const open = 0.16 + 0.2 * Math.sin(t * 1.6 + l.ph * 3);
      for (let f = 0; f < 4; f++) fingers.setMatrixAt(li * 4 + f, A.makeRotationY(f * PI / 2 + PI / 4).multiply(new THREE.Matrix4().makeTranslation(0.0125, 0.014, 0)).multiply(new THREE.Matrix4().makeRotationZ(-open)).premultiply(B));
    });
    for (const m of [ribs, core, bands, palms, eyes, fingers]) m.instanceMatrix.needsUpdate = true;
  };
  g.userData.sway(0);
  return g;
}

// ---------- the old navy repair base on the Moon, for the landing (about 460 wide, hangar faces -z) ----------
export function buildMoonBase(THREE, RB) {
  const k = kit(THREE), R = rnd(23);
  const COLS = 24, ROWS = 8, cw = 1024 / COLS, rh = 512 / ROWS;
  const lit = []; for (let y = 5; y < 7; y++) for (let x = 0; x < COLS; x++) if (R() < 0.36) lit.push([x, y]);
  const hullMap = tex(THREE, 1024, 512, (g, w, h) => {
    worn(g, w, h, '#78818a', 31, 2); const r = rnd(4);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(0,0,0,${v * 0.3})` : `rgba(255,255,255,${(v - 0.5) * 0.2})`; g.fillRect(x * cw, y * rh, cw, rh); }
    g.strokeStyle = 'rgba(18,22,27,0.75)'; g.lineWidth = 3; for (let x = 0; x <= COLS; x++) { g.beginPath(); g.moveTo(x * cw, 0); g.lineTo(x * cw, h); g.stroke(); } for (let y = 0; y <= ROWS; y++) { g.beginPath(); g.moveTo(0, y * rh); g.lineTo(w, y * rh); g.stroke(); }
    const d = g.createLinearGradient(0, h * 0.8, 0, h); d.addColorStop(0, 'rgba(150,148,142,0)'); d.addColorStop(1, 'rgba(150,148,142,0.75)'); g.fillStyle = d; g.fillRect(0, h * 0.8, w, h * 0.2);   // Moon dust blown up against the walls
    g.fillStyle = '#14181c'; for (const [x, y] of lit) g.fillRect(x * cw + 9, y * rh + 20, cw - 18, rh - 40);
  });
  const hullLit = tex(THREE, 1024, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd79a'; for (const [x, y] of lit) g.fillRect(x * cw + 11, y * rh + 22, cw - 22, rh - 44); });
  const hull = std(THREE, { map: hullMap, emissiveMap: hullLit, emissive: 0xffffff, emissiveIntensity: 1.6, metalness: 0.35, roughness: 0.62 });
  const plain = std(THREE, { color: 0x6a727a, metalness: 0.45, roughness: 0.6 }), dark = std(THREE, { color: 0x2b3036, metalness: 0.5, roughness: 0.6 });
  const red = std(THREE, { color: 0x8e1a20, metalness: 0.3, roughness: 0.5 }), cyan = glow(THREE, 0x6ef3ff, 1.6), amber = glow(THREE, 0xffb060, 2.2), white = glow(THREE, 0xeaf4ff, 2);
  const tube = (a, b, r, m, seg = 14) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const c = A.clone().add(new THREE.Vector3(...b)).multiplyScalar(0.5); k.add(g, m, c.x, c.y, c.z); };
  const domes = [], lamps = [];
  for (let i = 0; i < 6; i++) {
    const r = 22 + i % 3 * 9, x = -190 + i * 76, z = i === 2 ? 48 : (i % 2) * 60; domes.push([x, z, r]);
    k.add(new THREE.SphereGeometry(r, 48, 20, 0, PI * 2, 0, PI / 2), hull, x, 4, z, 0, i);
    for (let j = 0; j < 6; j++) k.add(new THREE.TorusGeometry(r + 0.3, 0.7, 6, 20, PI / 2), dark, x, 4, z, 0, j / 6 * PI * 2, 0);
    k.add(new THREE.CylinderGeometry(r + 2, r + 5, 5, 40), plain, x, 2.5, z); k.add(new THREE.TorusGeometry(r + 2.1, 0.5, 8, 56), cyan, x, 4.6, z, PI / 2);
    k.add(new THREE.CylinderGeometry(r * 0.2, r * 0.26, 4, 20), dark, x, r + 5, z); k.add(new THREE.CylinderGeometry(r * 0.12, r * 0.12, 1, 16), white, x, r + 7.4, z);
    k.add(new RB(11, 11, 12, 2, 2), plain, x, 5.5, z - r - 3); k.add(new THREE.BoxGeometry(6, 7, 0.6), amber, x, 4.6, z - r - 9.1);   // airlock
    // mast: a lattice tower with a dish or aerials on top
    const tx = -150 + i * 76, tz = 30 + (i % 2) * 40;
    for (let a = 0; a < 3; a++) { const c = [Math.cos(a / 3 * PI * 2), Math.sin(a / 3 * PI * 2)], n = [Math.cos((a + 1) / 3 * PI * 2), Math.sin((a + 1) / 3 * PI * 2)]; tube([tx + c[0] * 4.6, 0, tz + c[1] * 4.6], [tx + c[0] * 1.6, 58, tz + c[1] * 1.6], 0.5, plain, 6); for (let s = 0; s < 6; s++) { const p = 4.6 - s * 0.5, q = 4.6 - (s + 1) * 0.5; tube([tx + c[0] * p, s * 9.6, tz + c[1] * p], [tx + n[0] * q, (s + 1) * 9.6, tz + n[1] * q], 0.26, plain, 5); } }
    k.add(new THREE.CylinderGeometry(3.4, 2.6, 2, 12), dark, tx, 58.5, tz);
    if (i % 2 === 0) { k.add(new THREE.SphereGeometry(9, 28, 10, 0, PI * 2, 0, 0.95), std(THREE, { color: 0xaeb6bd, metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }), tx, 49, tz - 9.5, PI / 2 - 0.5 + PI); tube([tx, 47, tz], [tx, 48.5, tz - 4], 0.9, dark, 8); }
    else for (const o of [-1.6, 1.6]) tube([tx + o, 59, tz], [tx + o, 66 + o, tz], 0.18, plain, 5);
    lamps.push([tx, 62, tz]);
  }
  // tunnels joining the domes, with ribs
  for (let i = 0; i < 5; i++) { const [ax, az, ar] = domes[i], [bx, bz, br] = domes[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; tube([ax + ux * ar, 5, az + uz * ar], [bx - ux * br, 5, bz - uz * br], 5, plain, 18); for (let d = ar + 6; d < L - br - 3; d += 7) tube([ax + ux * d, 5, az + uz * d], [ax + ux * (d + 1.4), 5, az + uz * (d + 1.4)], 5.8, dark, 18); }
  // fuel tanks
  for (let i = 0; i < 3; i++) { const x = 74 + i * 15; k.add(new THREE.CapsuleGeometry(5.5, 14, 6, 20), plain, x, 13, -42); k.add(new THREE.CylinderGeometry(5.65, 5.65, 2.4, 24), red, x, 15, -42); k.add(new THREE.CylinderGeometry(6.4, 6.8, 3, 20), dark, x, 1.5, -42); }
  tube([74, 4, -49], [104, 4, -49], 0.9, plain, 8);
  // hangar into the repair base: thick walls, half-open striped door, warm light inside
  const stripe = std(THREE, { map: tex(THREE, 512, 128, (g, w, h) => { worn(g, w, h, '#59626b', 14); g.fillStyle = '#d8a11e'; g.fillRect(0, h - 34, w, 34); g.fillStyle = '#1a1a1a'; for (let x = -20; x < w; x += 46) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 22, h); g.lineTo(x + 44, h - 34); g.lineTo(x + 22, h - 34); g.fill(); } g.fillStyle = 'rgba(240,240,235,0.85)'; g.font = 'bold 46px sans-serif'; g.textAlign = 'center'; g.fillText('REPAIR BASE 7', w / 2, 62); }), metalness: 0.5, roughness: 0.55 });
  for (const s of [-1, 1]) { k.add(new RB(13, 36, 38, 2, 2.5), plain, s * 32.5, 18, -36); k.add(new THREE.BoxGeometry(1.6, 24, 0.6), amber, s * 27.6, 14, -55.2); k.add(new RB(5, 40, 6, 2, 1), red, s * 41, 20, -50); }
  k.add(new RB(78, 11, 38, 2, 2.5), plain, 0, 35.5, -36); k.add(new THREE.BoxGeometry(52, 31, 2), dark, 0, 15.5, -20);
  k.add(new THREE.PlaneGeometry(50, 26), std(THREE, { color: 0x1a120a, emissive: 0xffa050, emissiveIntensity: 0.9 }), 0, 14, -21.2, 0, PI, 0);
  k.add(new THREE.BoxGeometry(52, 12, 1.6), dark, 0, 24.5, -50); k.add(new THREE.PlaneGeometry(52, 12), stripe, 0, 24.5, -51, 0, PI, 0);
  for (let i = -2; i <= 2; i++) k.add(new THREE.BoxGeometry(6, 0.8, 1), white, i * 10, 29.6, -53.4);
  // landing pad in front, ringed with lights
  const pad = tex(THREE, 512, 512, (g, w) => { worn(g, w, w, '#4b5157', 17, 2); g.strokeStyle = '#d8a11e'; g.lineWidth = 12; g.beginPath(); g.arc(w / 2, w / 2, 205, 0, 7); g.stroke(); g.strokeStyle = 'rgba(235,238,240,0.85)'; g.lineWidth = 16; g.beginPath(); g.moveTo(206, 170); g.lineTo(206, 342); g.moveTo(306, 170); g.lineTo(306, 342); g.moveTo(206, 256); g.lineTo(306, 256); g.stroke(); });
  k.add(new THREE.CylinderGeometry(34, 37, 2.4, 48), dark, 0, 0.6, -106); k.add(new THREE.CircleGeometry(34, 48), std(THREE, { map: pad, roughness: 0.85, metalness: 0.2 }), 0, 1.9, -106, -PI / 2, 0, PI);
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; k.add(new THREE.SphereGeometry(0.9, 10, 8), i % 4 ? cyan : amber, Math.cos(a) * 34.5, 2.4, -106 + Math.sin(a) * 34.5); }
  k.add(new THREE.BoxGeometry(22, 0.8, 22), dark, 0, 0.4, -62);
  const g = k.done();
  const lampM = std(THREE, { color: 0x300000, emissive: 0xff3030, emissiveIntensity: 3 });   // the game blinks these (userData.blink)
  for (const [x, y, z] of lamps) { const l = new THREE.Mesh(new THREE.SphereGeometry(2, 14, 10), lampM); l.position.set(x, y, z); l.userData.blink = true; g.add(l); }
  return g;
}
