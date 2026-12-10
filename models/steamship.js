// ============================================================
//  DAD'S MODEL STEAMSHIP (original design), a collector's model on a display stand
//  buildSteamship(THREE) -> group, about 1 unit long (bow toward +x), stand base at y = 0
// ============================================================
export function buildSteamship(THREE) {
  const g = new THREE.Group();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
  const M = {
    black: mat(0x16161a, { roughness: 0.35, metalness: 0.2 }), red: mat(0xa8141c, { roughness: 0.45 }), white: mat(0xf1efe8, { roughness: 0.45 }),
    deck: mat(0xb88a55, { roughness: 0.7 }), wood: mat(0x5a3720, { roughness: 0.55 }), brass: mat(0xc9a04a, { metalness: 0.9, roughness: 0.3 }),
    buff: mat(0xd2a24c, { roughness: 0.5 }), dark: mat(0x0c0c0e, { roughness: 0.6 }), glass: mat(0x203040, { metalness: 0.6, roughness: 0.1 }),
  };
  const mesh = (geo, m, p = g) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const ship = new THREE.Group(); ship.position.y = 0.16; g.add(ship);

  // ---------- hull: lofted, pointed bow, rounded stern; black topsides, red below the waterline ----------
  const L = 1.0, N = 40, R = 12;
  const halfW = t => { const x = t * 2 - 1; return 0.075 * (x > 0.55 ? Math.sqrt(Math.max(0, 1 - ((x - 0.55) / 0.45) ** 2)) * (1 - (x - 0.55) * 0.3) : x < -0.8 ? Math.sqrt(Math.max(0.05, 1 - ((x + 0.8) / 0.2) ** 2)) : 1); };
  const sheer = t => 0.012 * ((t * 2 - 1) ** 2) * 2;            // deck line rises at bow and stern
  const depth = 0.1;
  const pos = [], col = [], idx = [];
  const cBlack = new THREE.Color(0x16161a), cRed = new THREE.Color(0xa8141c), cWhite = new THREE.Color(0xf1efe8);
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = (t - 0.5) * L, w = halfW(t), top = sheer(t);
    for (let j = 0; j <= R; j++) {
      const a = Math.PI * j / R;                             // 0 = starboard deck edge .. PI = port deck edge
      const y = top - Math.sin(a) * (depth + top) * (0.6 + 0.4 * Math.min(1, w / 0.05));
      const z = Math.cos(a) * w * (1 - 0.25 * Math.sin(a) ** 4);
      pos.push(x, y, z);
      const c = y < -0.055 ? cRed : y > top - 0.008 ? cWhite : cBlack; col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); hg.setIndex(idx); hg.computeVertexNormals();
  mesh(hg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.15, side: THREE.DoubleSide }), ship);
  // deck planking
  const ds = new THREE.Shape(); for (let i = 0; i <= N; i++) { const t = i / N; ds[i ? 'lineTo' : 'moveTo']((t - 0.5) * L, halfW(t) * 0.97); } for (let i = N; i >= 0; i--) { const t = i / N; ds.lineTo((t - 0.5) * L, -halfW(t) * 0.97); }
  const dg = new THREE.ShapeGeometry(ds); dg.rotateX(-Math.PI / 2);
  const deck = mesh(dg, M.deck, ship); deck.position.y = 0.006;
  // railings: posts and a top rail all around
  const railPts = []; for (let i = 2; i <= N - 1; i++) { const t = i / N; railPts.push(V((t - 0.5) * L, sheer(t) + 0.025, halfW(t) * 0.95)); }
  for (let i = N - 1; i >= 2; i--) { const t = i / N; railPts.push(V((t - 0.5) * L, sheer(t) + 0.025, -halfW(t) * 0.95)); }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts, true), 200, 0.0016, 4, true), M.white, ship);
  railPts.forEach((p, k) => { if (k % 2) return; const post = mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.022, 4), M.white, ship); post.position.set(p.x, p.y - 0.011, p.z); });
  // portholes along both sides
  for (const s of [-1, 1]) for (let k = 0; k < 16; k++) { const x = -0.36 + k * 0.045, t = x / L + 0.5; const ph = mesh(new THREE.CircleGeometry(0.006, 10), M.brass, ship); ph.position.set(x, -0.02, s * (halfW(t) + 0.0012)); ph.rotation.y = s > 0 ? 0 : Math.PI; }

  // ---------- superstructure: two white decks with windows, a bridge ----------
  const winTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#f1efe8'; x.fillRect(0, 0, 256, 32); for (let i = 0; i < 16; i++) { x.fillStyle = '#1c2a3a'; x.fillRect(6 + i * 16, 9, 9, 13); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const winMat = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.5 });
  const deckHouse = (x, y, w, h, d) => { const m = mesh(new THREE.BoxGeometry(w, h, d), [winMat, winMat, M.white, M.white, winMat, winMat], ship); m.position.set(x, y, 0); return m; };
  deckHouse(-0.03, 0.03, 0.52, 0.045, 0.12);
  deckHouse(0.0, 0.075, 0.36, 0.04, 0.1);
  const bridge = deckHouse(0.14, 0.113, 0.08, 0.036, 0.13);
  const roof = mesh(new THREE.BoxGeometry(0.1, 0.006, 0.15), M.white, ship); roof.position.set(0.14, 0.134, 0);
  for (const [x, y, w, d] of [[-0.03, 0.054, 0.53, 0.13], [0.0, 0.096, 0.37, 0.11]]) { const r = mesh(new THREE.BoxGeometry(w, 0.004, d), M.deck, ship); r.position.set(x, y, 0); }
  // ---------- two funnels: buff with black tops and a red band ----------
  for (const fx of [-0.12, 0.04]) {
    const f = new THREE.Group(); f.position.set(fx, 0.095, 0); f.rotation.z = 0.12; ship.add(f);
    const body = mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.15, 20), M.buff, f); body.position.y = 0.075; body.scale.z = 0.8;
    const top = mesh(new THREE.CylinderGeometry(0.0265, 0.0265, 0.03, 20), M.black, f); top.position.y = 0.14; top.scale.z = 0.8;
    const band = mesh(new THREE.CylinderGeometry(0.0268, 0.0268, 0.012, 20), M.red, f); band.position.y = 0.11; band.scale.z = 0.8;
    const lip = mesh(new THREE.TorusGeometry(0.026, 0.003, 6, 20), M.black, f); lip.rotation.x = Math.PI / 2; lip.position.y = 0.155; lip.scale.y = 0.8;
    const inside = mesh(new THREE.CircleGeometry(0.024, 16), M.dark, f); inside.rotation.x = -Math.PI / 2; inside.position.y = 0.152; inside.scale.y = 0.8;
  }
  // ---------- masts with yards and rigging ----------
  const mastTops = [];
  for (const [mx, h] of [[0.34, 0.24], [-0.34, 0.21]]) {
    const m = mesh(new THREE.CylinderGeometry(0.003, 0.005, h, 8), M.wood, ship); m.position.set(mx, h / 2 + 0.01, 0);
    const yard = mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.09, 6), M.wood, ship); yard.position.set(mx, h * 0.75, 0); yard.rotation.x = Math.PI / 2;
    const crow = mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.01, 10), M.wood, ship); crow.position.set(mx, h * 0.62, 0);
    mastTops.push(V(mx, h + 0.01, 0));
  }
  const rig = [];
  const bow = V(0.5, 0.03, 0), stern = V(-0.49, 0.03, 0);
  rig.push(mastTops[0], bow, mastTops[0], mastTops[1], mastTops[1], stern);
  for (const s of [-1, 1]) for (const t of mastTops) rig.push(t, V(t.x - 0.03, 0.02, s * 0.07), t, V(t.x + 0.03, 0.02, s * 0.07));
  ship.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(rig), new THREE.LineBasicMaterial({ color: 0x3a2a1a })));
  // ---------- lifeboats on davits ----------
  for (const s of [-1, 1]) for (const lx of [-0.2, -0.06, 0.08]) {
    const b = mesh(new THREE.CapsuleGeometry(0.01, 0.045, 4, 10), M.white, ship); b.rotation.z = Math.PI / 2; b.position.set(lx, 0.07, s * 0.062); b.scale.set(1, 1, 0.8);
    for (const dx of [-0.026, 0.026]) { const dv = mesh(new THREE.TorusGeometry(0.012, 0.0015, 4, 8, Math.PI / 2), M.black, ship); dv.position.set(lx + dx, 0.07, s * 0.052); dv.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; }
  }
  // anchor + bow details
  for (const s of [-1, 1]) { const a = mesh(new THREE.BoxGeometry(0.012, 0.016, 0.003), M.dark, ship); a.position.set(0.43, -0.012, s * 0.035); }
  const flag = mesh(new THREE.PlaneGeometry(0.03, 0.02), new THREE.MeshStandardMaterial({ color: 0xc8141f, side: THREE.DoubleSide }), ship); flag.position.set(-0.51, 0.075, 0);
  const staff = mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.07, 6), M.wood, ship); staff.position.set(-0.495, 0.055, 0);

  // ---------- display stand: wooden plinth, brass cradles, name plaque ----------
  const base = mesh(new THREE.BoxGeometry(0.8, 0.04, 0.2), M.wood); base.position.y = 0.02;
  const bevel = mesh(new THREE.BoxGeometry(0.76, 0.012, 0.17), M.wood); bevel.position.y = 0.046;
  for (const cx of [-0.22, 0.2]) { const p = mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.08, 10), M.brass); p.position.set(cx, 0.09, 0); const c = mesh(new THREE.TorusGeometry(0.05, 0.005, 6, 20, Math.PI), M.brass); c.position.set(cx, 0.115, 0); c.rotation.set(0, Math.PI / 2, Math.PI); }
  const pl = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, '#e6c26a'); gr.addColorStop(1, '#a8802e'); x.fillStyle = gr; x.fillRect(0, 0, 512, 96); x.strokeStyle = '#5a4416'; x.lineWidth = 6; x.strokeRect(6, 6, 500, 84); x.fillStyle = '#3a2a0a'; x.font = 'bold 52px serif'; x.textAlign = 'center'; x.fillText('S.S. RYDER', 256, 66); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const plaque = mesh(new THREE.PlaneGeometry(0.2, 0.0375), new THREE.MeshStandardMaterial({ map: pl, metalness: 0.7, roughness: 0.35 })); plaque.position.set(0, 0.022, 0.1012);
  return g;
}
