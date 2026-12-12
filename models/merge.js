// ============================================================
//  mergeStatic(THREE, root, keep): speed-up for the procedural models.
//  Meshes that share a parent and a material are baked into one mesh, so a model
//  costs a few dozen draw calls instead of hundreds. Meshes in `keep` (animated on
//  their own) and multi-material meshes are left alone. Parents (joints) stay, so
//  group animations still work.
// ============================================================
export function mergeStatic(THREE, root, keep = []) {
  const skip = new Set(keep), buckets = new Map();
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh || skip.has(o) || Array.isArray(o.material) || !o.parent || o.userData.live) return;
    const key = o.parent.uuid + '|' + o.material.uuid;
    if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(o);
  });
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const parent = list[0].parent, P = [], N = [], U = [], I = []; let base = 0, cast = false, recv = false;
    for (const m of list) {
      m.updateMatrix(); const g = m.geometry.clone(); g.applyMatrix4(m.matrix);
      if (!g.attributes.normal) g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); }
      if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + base); else for (let i = 0; i < p.count; i++) I.push(i + base);
      base += p.count; cast = cast || m.castShadow; recv = recv || m.receiveShadow; g.dispose(); parent.remove(m);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(base > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1)); g.computeBoundingSphere();
    const merged = new THREE.Mesh(g, list[0].material); merged.castShadow = cast; merged.receiveShadow = recv; parent.add(merged);
  }
  return root;
}
// lights off unless asked for: point lights on every enemy are the costliest thing in a scene
export function dropLights(root, on) { if (!on) root.traverse(o => { if (o.isLight) o.visible = false; }); }
