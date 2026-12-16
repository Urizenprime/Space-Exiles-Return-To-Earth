// splitAt(THREE, geometry, y) -> [below, above]: cuts a model cleanly in two at a height, so a lid can open or a deck can rise.
export function splitAt(THREE, geo, y0) {
  const names = ['position', 'normal', 'uv'].filter(n => geo.attributes[n]), at = names.map(n => geo.attributes[n]), size = at.map(a => a.itemSize);
  const idx = geo.index, n = idx ? idx.count : at[0].count, out = [0, 1].map(() => names.map(() => []));
  const vert = i => at.map(a => { const v = [a.getX(i), a.getY(i)]; if (a.itemSize > 2) v.push(a.getZ(i)); return v; });
  const mix = (a, b) => { const t = (y0 - a[0][1]) / (b[0][1] - a[0][1]); return a.map((v, k) => v.map((x, j) => x + (b[k][j] - x) * t)); };
  for (let i = 0; i < n; i += 3) {
    const V = [0, 1, 2].map(k => vert(idx ? idx.getX(i + k) : i + k));
    for (const up of [0, 1]) {
      const keep = v => up ? v[0][1] >= y0 : v[0][1] < y0, p = [];
      for (let k = 0; k < 3; k++) { const a = V[k], b = V[(k + 1) % 3]; if (keep(a)) p.push(a); if (keep(a) !== keep(b)) p.push(mix(a, b)); }
      for (let k = 2; k < p.length; k++) for (const v of [p[0], p[k - 1], p[k]]) v.forEach((x, q) => out[up][q].push(...x));
    }
  }
  return out.map(o => { const g = new THREE.BufferGeometry(); names.forEach((nm, q) => g.setAttribute(nm, new THREE.Float32BufferAttribute(o[q], size[q]))); return g; });
}
