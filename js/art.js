'use strict';
// ============================================================
//  ART: everything is drawn with code (original designs)
// ============================================================

// ---------- stars ----------
const STARS = [];
for (let i = 0; i < 260; i++) {
  // random direction on a sphere, used for far background stars
  const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
  STARS.push({ x: r * Math.cos(th), y: u, z: r * Math.sin(th), b: Math.random(), s: Math.random() < 0.08 ? 2 : 1 });
}

// Camera projection used by the space scenes.
const Cam = {
  yaw: 0, pitch: 0, roll: 0, f: 520, cx: W / 2, cy: H / 2 - 20, shakeX: 0, shakeY: 0,
  // returns {x,y,z} on screen (z = depth) or null if behind
  project(px, py, pz) {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    const x1 = px * cy - pz * sy, z1 = px * sy + pz * cy;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const y2 = py * cp - z1 * sp, z2 = py * sp + z1 * cp;
    if (z2 < 1) return null;
    let sx = x1 / z2 * this.f, sy2 = -y2 / z2 * this.f;
    const cr = Math.cos(this.roll), sr = Math.sin(this.roll);
    return { x: this.cx + sx * cr - sy2 * sr + this.shakeX, y: this.cy + sx * sr + sy2 * cr + this.shakeY, z: z2 };
  },
};

function drawStars(t = 0, alpha = 1) {
  for (const s of STARS) {
    const p = Cam.project(s.x * 1000, s.y * 1000, s.z * 1000);
    if (!p || p.x < 0 || p.x > W || p.y < 0 || p.y > H) continue;
    const tw = 0.6 + 0.4 * Math.sin(t * 2 + s.b * 20);
    ctx.fillStyle = `rgba(255,255,255,${(0.3 + 0.7 * s.b) * tw * alpha})`;
    ctx.fillRect(p.x, p.y, s.s, s.s);
  }
}

// ---------- planets ----------
function drawEarth(x, y, r, sand = 0, t = 0) {
  ctx.save();
  const glow = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 1.15);
  glow.addColorStop(0, 'rgba(90,170,255,0.5)'); glow.addColorStop(1, 'rgba(90,170,255,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 1.15, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#4fa3ff'); g.addColorStop(1, '#0b2a6b');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  // continents (fixed blobs)
  const blobs = [[-0.4, -0.2, 0.35], [0.1, 0.3, 0.3], [0.45, -0.35, 0.22], [-0.1, 0.65, 0.2], [0.55, 0.3, 0.18], [-0.6, 0.35, 0.16]];
  blobs.forEach(([bx, by, br], i) => {
    ctx.fillStyle = i % 2 ? '#3f8f3a' : '#2f7a34';
    ctx.beginPath(); ctx.ellipse(x + bx * r, y + by * r, br * r, br * r * 0.7, i, 0, 7); ctx.fill();
    if (sand > 0) {
      ctx.fillStyle = `rgba(214,170,90,${Math.min(1, sand * (1 + i * 0.3))})`;
      ctx.beginPath(); ctx.ellipse(x + bx * r + br * r * 0.2, y + by * r, br * r * 0.8, br * r * 0.5, i, 0, 7); ctx.fill();
    }
  });
  // clouds
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + t * 0.01;
    ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a * 1.7) * r * 0.6, r * 0.25, r * 0.05, a, 0, 7); ctx.fill();
  }
  // night side
  const n = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  n.addColorStop(0, 'rgba(0,0,0,0)'); n.addColorStop(0.6, 'rgba(0,0,0,0.1)'); n.addColorStop(1, 'rgba(0,0,10,0.75)');
  ctx.fillStyle = n; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function drawPlanet(x, y, r, c1, c2, bands = true) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  if (bands) {
    ctx.globalAlpha = 0.25;
    for (let i = -5; i <= 5; i++) {
      ctx.fillStyle = i % 2 ? '#000' : '#fff';
      ctx.fillRect(x - r, y + i * r * 0.18, r * 2, r * 0.07);
    }
    ctx.globalAlpha = 1;
    // craters
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    [[0.3, 0.2, 0.12], [-0.4, -0.1, 0.08], [0.1, -0.5, 0.1], [-0.2, 0.5, 0.07]].forEach(([a, b, c]) => {
      ctx.beginPath(); ctx.arc(x + a * r, y + b * r, c * r, 0, 7); ctx.fill();
    });
  }
  const n = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  n.addColorStop(0, 'rgba(0,0,0,0)'); n.addColorStop(1, 'rgba(0,0,0,0.8)');
  ctx.fillStyle = n; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// Earth's Moon: grey and cratered
function drawMoon(x, y, r) {
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#d8d8d4'); g.addColorStop(1, '#5a5a58');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = 'rgba(60,60,60,0.35)';
  [[-0.3, -0.2, 0.25], [0.25, 0.1, 0.18], [0.0, 0.45, 0.14], [-0.5, 0.35, 0.1], [0.45, -0.4, 0.12], [0.1, -0.55, 0.08]].forEach(([a, b, c]) => { ctx.beginPath(); ctx.arc(x + a * r, y + b * r, c * r, 0, 7); ctx.fill(); });
  const n = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  n.addColorStop(0, 'rgba(0,0,0,0)'); n.addColorStop(1, 'rgba(0,0,0,0.85)');
  ctx.fillStyle = n; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// Grainwraith terraforming machine: tall spire that pours sand
function drawTerraformer(x, y, s, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  // sand plume
  for (let i = 0; i < 6; i++) {
    const k = ((t * 0.4 + i / 6) % 1);
    ctx.fillStyle = `rgba(220,170,90,${0.35 * (1 - k)})`;
    ctx.beginPath(); ctx.ellipse(Math.sin(i * 2) * 6, 40 + k * 60, 8 + k * 25, 6 + k * 8, 0, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#b8873e';
  ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(10, 30); ctx.lineTo(-10, 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a5523';
  ctx.beginPath(); ctx.moveTo(-28, 10); ctx.lineTo(0, -10); ctx.lineTo(28, 10); ctx.lineTo(20, 18); ctx.lineTo(-20, 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(255,150,40,${0.6 + 0.4 * Math.sin(t * 4)})`;
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------- ships ----------
// Duster fighter: curved sand-stone crescent with a glowing ember core
function drawDuster(x, y, size, t, flash = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 40, size / 40);
  ctx.rotate(Math.sin(t * 2) * 0.15);
  // sand trail
  ctx.fillStyle = 'rgba(220,180,110,0.25)';
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.arc(Math.sin(t * 5 + i) * 4, -i * 7, 10 - i * 2, 0, 7); ctx.fill(); }
  ctx.fillStyle = flash > 0 ? '#fff' : '#c9a265';
  ctx.beginPath();
  ctx.moveTo(-40, -6); ctx.quadraticCurveTo(0, 30, 40, -6); ctx.quadraticCurveTo(0, 12, -40, -6); ctx.fill();
  ctx.fillStyle = flash > 0 ? '#fff' : '#8e6b38';
  ctx.beginPath(); ctx.ellipse(0, 4, 14, 12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = `rgba(255,${120 + 60 * Math.sin(t * 8)},30,1)`;
  ctx.beginPath(); ctx.arc(0, 5, 6, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,200,80,0.3)';
  ctx.beginPath(); ctx.arc(0, 5, 11, 0, 7); ctx.fill();
  ctx.restore();
}
// Human fleet fighter (grey wedge)
function drawAlly(x, y, size, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 40, size / 40); ctx.rotate(Math.sin(t) * 0.3);
  ctx.fillStyle = '#9aa3ad';
  ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(36, 10); ctx.lineTo(10, 6); ctx.lineTo(0, 14); ctx.lineTo(-10, 6); ctx.lineTo(-36, 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3b7bd9'; ctx.fillRect(-4, -6, 8, 10);
  ctx.fillStyle = 'rgba(120,200,255,0.8)'; ctx.beginPath(); ctx.arc(0, 15, 4, 0, 7); ctx.fill();
  ctx.restore();
}
// Big support ship: the Aurora
function drawCapital(x, y, size, t, hurt = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 300, size / 300);
  ctx.fillStyle = '#6c7682';
  ctx.beginPath(); ctx.moveTo(-300, 10); ctx.lineTo(-240, -30); ctx.lineTo(180, -36); ctx.lineTo(300, -6); ctx.lineTo(300, 10); ctx.lineTo(160, 34); ctx.lineTo(-240, 30); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a525c';
  ctx.fillRect(-180, -60, 120, 30); ctx.fillRect(40, -54, 70, 22); ctx.fillRect(-120, 28, 200, 18);
  ctx.fillStyle = '#2e5fb0'; ctx.fillRect(-220, -6, 420, 6);
  for (let i = 0; i < 18; i++) { ctx.fillStyle = (i + (t * 3 | 0)) % 5 ? '#ffe9a8' : '#444'; ctx.fillRect(-200 + i * 22, -20, 6, 4); }
  ctx.fillStyle = '#88d4ff'; ctx.beginPath(); ctx.ellipse(-300, 0, 12, 28, 0, 0, 7); ctx.fill();
  if (hurt > 0) {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `rgba(255,${100 + i * 30},40,${0.5 + 0.5 * Math.sin(t * 9 + i)})`;
      ctx.beginPath(); ctx.arc(-150 + i * 80, -10 + (i % 2) * 20, 10 + hurt * 20 * Math.random(), 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

// Red Comet seen from above. wing = 0 battle (forward swept), 1 travel (swept back)
function drawRedComet(x, y, s, wing = 0, t = 0, engines = 1, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  // engine glow
  if (engines > 0) {
    for (const ex of [-14, 14]) {
      const g = ctx.createRadialGradient(ex, 92, 2, ex, 92, 30 * engines);
      g.addColorStop(0, 'rgba(255,240,200,0.95)'); g.addColorStop(0.4, 'rgba(255,90,60,0.6)'); g.addColorStop(1, 'rgba(255,40,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, 92 + 10 * engines, 30 * engines, 0, 7); ctx.fill();
    }
  }
  // wings (rotate around pivot near the body)
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 16, 30);
    const a = lerp(-0.5, 0.55, wing) * side;   // forward-swept vs swept-back
    ctx.rotate(a);
    ctx.fillStyle = '#16161a';
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(side * 96, -6); ctx.lineTo(side * 100, 8); ctx.lineTo(0, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d2202c';
    ctx.beginPath(); ctx.moveTo(side * 20, -4); ctx.lineTo(side * 88, -1); ctx.lineTo(side * 88, 5); ctx.lineTo(side * 20, 6); ctx.closePath(); ctx.fill();
    // wingtip claw cannon (only in battle mode)
    ctx.fillStyle = '#555';
    ctx.globalAlpha = 1 - wing;
    ctx.fillRect(side * 96 - 4, -26, 8, 26);
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  // body
  ctx.fillStyle = '#1b1b20';
  ctx.beginPath(); ctx.moveTo(0, -110); ctx.lineTo(22, -10); ctx.lineTo(26, 80); ctx.lineTo(-26, 80); ctx.lineTo(-22, -10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d2202c';
  ctx.beginPath(); ctx.moveTo(0, -100); ctx.lineTo(5, -10); ctx.lineTo(4, 78); ctx.lineTo(-4, 78); ctx.lineTo(-5, -10); ctx.closePath(); ctx.fill();
  // white nose chevron
  ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-10, -62); ctx.lineTo(0, -78); ctx.lineTo(10, -62); ctx.stroke();
  // canopy
  ctx.fillStyle = '#ff3b3b';
  ctx.beginPath(); ctx.ellipse(0, -30, 9, 20, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-3, -36, 3, 8, 0, 0, 7); ctx.fill();
  // engines
  ctx.fillStyle = '#333'; ctx.fillRect(-22, 70, 16, 18); ctx.fillRect(6, 70, 16, 18);
  ctx.restore();
}

// Dad's model steam ship on the dashboard (an old Earth steamer)
function drawSteamModel(x, y, s, t = 0) {
  // the realistic 3D model, pictured once when the game loads
  if (window.GFX && GFX.steamship) { ctx.drawImage(GFX.steamship, x - 75 * s, y - 72 * s, 150 * s, 100 * s); return; }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  // stand
  ctx.fillStyle = '#5a3a1e'; ctx.fillRect(-40, 18, 80, 8);
  ctx.fillStyle = '#3d2712'; ctx.fillRect(-24, 10, 4, 8); ctx.fillRect(20, 10, 4, 8);
  // hull
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.moveTo(-46, 0); ctx.lineTo(48, 0); ctx.lineTo(40, 12); ctx.lineTo(-40, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b3262b'; ctx.fillRect(-42, 9, 84, 3);
  ctx.fillStyle = '#eee'; ctx.fillRect(-32, -8, 60, 8);
  ctx.fillStyle = '#ddd'; ctx.fillRect(-18, -14, 30, 6);
  // two funnels
  ctx.fillStyle = '#d98b2b'; ctx.fillRect(-14, -30, 8, 16); ctx.fillRect(4, -30, 8, 16);
  ctx.fillStyle = '#111'; ctx.fillRect(-14, -30, 8, 4); ctx.fillRect(4, -30, 8, 4);
  // masts
  ctx.strokeStyle = '#6b4a28'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-36, 0); ctx.lineTo(-36, -30); ctx.moveTo(34, 0); ctx.lineTo(34, -26); ctx.stroke();
  ctx.restore();
}

// ARTEMIS: two forms (from the family's concept sheet)
//  'holo'   = see-through blue hologram (calm, normal talk)
//  'solid'  = solid and human: short dark hair, navy/teal suit, red trim (warm moments)
//  'glitch' = flickers between both (danger, alarms, damage)
let ARTEMIS_MOOD = 'holo';
function artemisBody(st) {
  // legs
  ctx.fillStyle = st.suit; ctx.strokeStyle = st.line; ctx.lineWidth = st.lw;
  const shape = pts => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); if (st.lw) ctx.stroke(); };
  shape([[-15, 22], [-2, 22], [-4, 76], [-14, 76]]);
  shape([[2, 22], [15, 22], [14, 76], [4, 76]]);
  ctx.fillStyle = st.boots; shape([[-16, 66], [-3, 66], [-2, 82], [-18, 82]]); shape([[3, 66], [16, 66], [18, 82], [2, 82]]);
  // torso
  ctx.fillStyle = st.suit; shape([[-17, -18], [17, -18], [13, 8], [16, 24], [-16, 24], [-13, 8]]);
  ctx.fillStyle = st.panel; shape([[-9, -16], [9, -16], [7, 14], [-7, 14]]);
  // arms: left hand on hip, right arm down
  ctx.fillStyle = st.suit;
  shape([[-17, -17], [-23, -14], [-28, 4], [-14, 14], [-12, 9], [-21, 2], [-16, -8]]);
  shape([[17, -17], [23, -14], [26, 20], [20, 22], [16, -6]]);
  ctx.fillStyle = st.skin; ctx.beginPath(); ctx.arc(23, 24, 3.5, 0, 7); ctx.fill();
  // red trim
  if (st.trim) {
    ctx.strokeStyle = st.trim; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-15, 22); ctx.lineTo(-13, 8); ctx.lineTo(-17, -12); ctx.moveTo(15, 22); ctx.lineTo(13, 8); ctx.lineTo(17, -12);
    ctx.moveTo(-14, 54); ctx.lineTo(-4, 54); ctx.moveTo(4, 54); ctx.lineTo(14, 54); ctx.stroke();
    ctx.fillStyle = st.trim; ctx.fillRect(-22, -10, 4, 3);
  }
  // neck + head
  ctx.fillStyle = st.skin; ctx.fillRect(-4, -26, 8, 9);
  ctx.beginPath(); ctx.ellipse(0, -37, 11, 13, 0, 0, 7); ctx.fill(); if (st.lw) { ctx.strokeStyle = st.line; ctx.lineWidth = st.lw; ctx.stroke(); }
  // short bob hair
  ctx.fillStyle = st.hair;
  ctx.beginPath(); ctx.moveTo(-13, -30); ctx.quadraticCurveTo(-15, -54, 0, -53); ctx.quadraticCurveTo(15, -54, 13, -30);
  ctx.lineTo(10, -33); ctx.lineTo(9, -42); ctx.quadraticCurveTo(0, -46, -7, -41); ctx.lineTo(-10, -32); ctx.closePath(); ctx.fill();
  // eyes + smile
  ctx.fillStyle = st.eyes; ctx.fillRect(-6, -38, 3, 2.5); ctx.fillRect(3, -38, 3, 2.5);
  ctx.strokeStyle = st.eyes; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, -32, 3.5, 0.3, Math.PI - 0.3); ctx.stroke();
  // collar
  ctx.fillStyle = st.panel; ctx.fillRect(-6, -21, 12, 4);
}
// Artemis from Ryan's concept art: see-through hologram, solid with a render line, or glitching between them
const _artC = document.createElement('canvas'); _artC.width = 180; _artC.height = 500;
function artemisSprite(form, t) {
  const g = _artC.getContext('2d'), w = 180, h = 500;
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
  g.drawImage(form === 'solid' ? GFX.artemisSolid : GFX.artemisHolo, 0, 0, w, h);
  g.globalCompositeOperation = 'source-atop';
  if (form === 'solid') {
    const ry = ((t * 0.45) % 1.6) * h;   // the glowing render line sweeps down her body now and then
    const gr = g.createLinearGradient(0, ry - 30, 0, ry + 6); gr.addColorStop(0, 'rgba(110,243,255,0)'); gr.addColorStop(0.85, 'rgba(110,243,255,0.55)'); gr.addColorStop(1, 'rgba(230,255,255,0.95)');
    g.fillStyle = gr; g.fillRect(0, ry - 30, w, 36);
  } else {
    g.fillStyle = 'rgba(0,10,20,0.35)';
    const o = (t * 40) % 4; for (let y = o; y < h; y += 4) g.fillRect(0, y, w, 1.5);
  }
  return _artC;
}
function drawArtemis(x, y, s, t, alpha = 1, mood = ARTEMIS_MOOD) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  let form = mood;
  if (mood === 'glitch') form = (Math.sin(t * 37) + Math.sin(t * 23)) > 0.4 ? 'solid' : 'holo';
  if (window.GFX && GFX.artemisHolo && GFX.artemisSolid) {
    const beam = ctx.createLinearGradient(0, 90, 0, -90);
    beam.addColorStop(0, 'rgba(110,243,255,0.28)'); beam.addColorStop(1, 'rgba(110,243,255,0)');
    ctx.globalAlpha = alpha; ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(-14, 92); ctx.lineTo(14, 92); ctx.lineTo(45, -84); ctx.lineTo(-45, -84); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(110,243,255,0.6)'; ctx.beginPath(); ctx.ellipse(0, 88, 24, 5, 0, 0, 7); ctx.fill();
    ctx.translate(0, Math.sin(t * 1.5) * 2);
    if (mood === 'glitch') ctx.translate(rand(-3, 3), 0);
    ctx.globalAlpha = alpha * (form === 'solid' ? 1 : 0.82 + Math.random() * 0.06);
    const hgt = 172, wid = hgt * 180 / 500;
    ctx.drawImage(artemisSprite(form, t), -wid / 2, 88 - hgt, wid, hgt);
    if (mood === 'glitch' && Math.random() < 0.3) { ctx.globalAlpha = alpha * 0.5; ctx.drawImage(_artC, 0, rand(100, 400), 180, 30, -wid / 2 + rand(-8, 8), 88 - hgt + rand(30, 140), wid, 10); }
    ctx.restore(); return;
  }
  // projector beam
  const beam = ctx.createLinearGradient(0, 90, 0, -90);
  beam.addColorStop(0, 'rgba(110,243,255,0.30)'); beam.addColorStop(1, 'rgba(110,243,255,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(-12, 92); ctx.lineTo(12, 92); ctx.lineTo(55, -80); ctx.lineTo(-55, -80); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(110,243,255,0.5)'; ctx.beginPath(); ctx.ellipse(0, 88, 22, 5, 0, 0, 7); ctx.fill();
  ctx.translate(0, Math.sin(t * 1.5) * 2);
  if (mood === 'glitch') ctx.translate(rand(-3, 3), 0);
  if (form === 'holo') {
    ctx.globalAlpha = alpha * (0.8 + 0.2 * Math.sin(t * 13) * Math.sin(t * 3.1));
    ctx.shadowColor = '#6ef3ff'; ctx.shadowBlur = 14;
    artemisBody({ suit: 'rgba(110,200,255,0.35)', panel: 'rgba(150,230,255,0.35)', boots: 'rgba(110,200,255,0.45)', skin: 'rgba(150,225,255,0.55)', hair: 'rgba(90,170,240,0.7)', eyes: '#e8ffff', line: '#8af4ff', lw: 1.5, trim: null });
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0,10,20,0.3)';
    for (let yy = -56; yy < 84; yy += 4) ctx.fillRect(-30, yy + ((t * 20) % 4), 60, 1.4);
  } else {
    ctx.shadowColor = 'rgba(110,243,255,0.6)'; ctx.shadowBlur = 8;
    artemisBody({ suit: '#1d2c55', panel: '#2a8f9e', boots: '#24407a', skin: '#e9b993', hair: '#151827', eyes: '#1a2233', line: null, lw: 0, trim: '#d2202c' });
    ctx.shadowBlur = 0;
    // glowing render line sweeping along her form
    const k = (t % 3.2) / 1.2;
    if (k < 1) {
      const ry = lerp(-56, 84, k);
      const g = ctx.createLinearGradient(0, ry - 6, 0, ry + 6);
      g.addColorStop(0, 'rgba(110,243,255,0)'); g.addColorStop(0.5, 'rgba(200,255,255,0.95)'); g.addColorStop(1, 'rgba(110,243,255,0)');
      ctx.fillStyle = g; ctx.fillRect(-32, ry - 6, 64, 12);
    }
  }
  if (mood === 'glitch') {
    ctx.fillStyle = 'rgba(110,243,255,0.5)';
    for (let i = 0; i < 3; i++) ctx.fillRect(rand(-30, 10), rand(-55, 80), rand(10, 40), 2);
  }
  ctx.restore();
}

// The cockpit frame drawn over space views
function drawCockpit(o = {}) {
  const t = o.t || 0;
  ctx.save();
  // canopy struts
  ctx.fillStyle = '#111116';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(70, 0); ctx.lineTo(190, H - 120); ctx.lineTo(0, H - 60); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 70, 0); ctx.lineTo(W - 190, H - 120); ctx.lineTo(W, H - 60); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, 22);
  ctx.fillStyle = '#c3202c';
  ctx.beginPath(); ctx.moveTo(70, 0); ctx.lineTo(78, 0); ctx.lineTo(198, H - 120); ctx.lineTo(190, H - 120); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W - 70, 0); ctx.lineTo(W - 78, 0); ctx.lineTo(W - 198, H - 120); ctx.lineTo(W - 190, H - 120); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 20, W, 3);
  // dashboard
  ctx.fillStyle = '#18181d';
  ctx.beginPath(); ctx.moveTo(0, H - 70); ctx.lineTo(180, H - 125); ctx.lineTo(W - 180, H - 125); ctx.lineTo(W, H - 70); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c3202c'; ctx.fillRect(180, H - 128, W - 360, 4);
  // screens (kept centred on wide screens)
  ctx.translate((W - 960) / 2, 0);
  const scr = (x, y, w, h, c) => { ctx.fillStyle = '#05080c'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); };
  scr(330, H - 108, 300, 80, '#6ef3ff');
  // shield bar
  const sh = o.shield == null ? 1 : o.shield;
  text('SHIELDS', 345, H - 100, { max: 270, size: 16, color: '#6ef3ff', shadow: false });
  ctx.fillStyle = '#123'; ctx.fillRect(345, H - 78, 270, 14);
  ctx.fillStyle = sh > 0.35 ? '#6ef3ff' : '#ff5050'; ctx.fillRect(345, H - 78, 270 * sh, 14);
  text(o.mode || 'BATTLE MODE', 345, H - 56, { max: 120, size: 14, color: '#ff6a6a', shadow: false });
  text(o.transform || 'COG: JAMMED', 615, H - 56, { max: 145, size: 14, color: o.transformColor || '#ffb347', align: 'right', shadow: false });
  // warning light
  const blink = o.warning && (t * 2 % 1) < 0.5;
  ctx.fillStyle = blink ? '#ff2a2a' : '#401010';
  ctx.beginPath(); ctx.arc(700, H - 70, 14, 0, 7); ctx.fill();
  if (blink) { ctx.fillStyle = 'rgba(255,40,40,0.25)'; ctx.beginPath(); ctx.arc(700, H - 70, 34, 0, 7); ctx.fill(); }
  // small buttons
  for (let i = 0; i < 4; i++) { ctx.fillStyle = ['#3a3', '#cc3', '#36c', '#c33'][i]; ctx.fillRect(750 + i * 22, H - 80, 14, 10); }
  // dad's model steam ship on the dash
  drawSteamModel(240, H - 100, 0.9, t);
  ctx.restore();
}

// ---------- puzzle pictures (kids' drawings) ----------
function makeCanvas(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); fn(g, w, h); return c;
}
function paperBg(g, w, h) {
  g.fillStyle = '#f6f0e0'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(80,120,200,0.18)'; g.lineWidth = 1;
  for (let y = 20; y < h; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
}
function crayon(g, pts, color, width = 6, close = false, fill = null) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    g.strokeStyle = color; g.lineWidth = width - pass * 2; g.globalAlpha = pass ? 0.6 : 0.9;
    g.beginPath();
    pts.forEach(([x, y], i) => { const jx = x + (Math.random() - 0.5) * 2.5, jy = y + (Math.random() - 0.5) * 2.5; i ? g.lineTo(jx, jy) : g.moveTo(jx, jy); });
    if (close) g.closePath();
    if (fill && pass === 0) { g.fillStyle = fill; g.globalAlpha = 0.55; g.fill(); g.globalAlpha = 0.9; }
    g.stroke();
  }
  g.globalAlpha = 1;
}
function jigsawPiece(g, x, y, s, color, notch) {
  g.fillStyle = color; g.strokeStyle = '#222'; g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x, y); g.lineTo(x + s * 0.4, y);
  g.arc(x + s * 0.5, y, s * 0.12, Math.PI, 0, notch);
  g.lineTo(x + s, y); g.lineTo(x + s, y + s * 0.4);
  g.arc(x + s, y + s * 0.5, s * 0.12, -Math.PI / 2, Math.PI / 2, !notch);
  g.lineTo(x + s, y + s); g.lineTo(x, y + s); g.closePath();
  g.fill(); g.stroke();
}
const PICTURES = {
  jigsaw: () => makeCanvas(320, 320, (g, w, h) => {
    paperBg(g, w, h);
    jigsawPiece(g, 40, 70, 80, '#e85a5a', false);
    jigsawPiece(g, 120, 70, 80, '#5ab0e8', true);
    jigsawPiece(g, 40, 150, 80, '#f0c040', true);
    // the piece that came away, with a tiny navy badge
    g.save(); g.translate(230, 220); g.rotate(0.35);
    jigsawPiece(g, -40, -40, 80, '#7ac36a', false);
    g.fillStyle = '#1d2f6e'; g.beginPath(); g.moveTo(0, -18); g.lineTo(16, -6); g.lineTo(10, 16); g.lineTo(-10, 16); g.lineTo(-16, -6); g.closePath(); g.fill();
    g.fillStyle = '#ffd24a'; g.beginPath();
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; g.lineTo(Math.cos(a) * 8, Math.sin(a) * 8 + 1); }
    g.closePath(); g.fill();
    g.restore();
    crayon(g, [[180, 210], [200, 230], [190, 238]], '#888', 3);
  }),
  steamship: () => makeCanvas(320, 320, (g, w, h) => {
    paperBg(g, w, h);
    // sea
    crayon(g, [[10, 230], [50, 220], [90, 232], [130, 220], [170, 232], [210, 220], [250, 232], [310, 222]], '#3a7bd5', 8);
    crayon(g, [[10, 260], [60, 250], [110, 262], [160, 250], [210, 262], [260, 250], [310, 260]], '#3a7bd5', 8);
    // hull
    crayon(g, [[40, 170], [280, 170], [250, 220], [70, 220]], '#222', 7, true, '#333');
    crayon(g, [[80, 140], [240, 140], [240, 170], [80, 170]], '#c33', 5, true, '#fff');
    // funnels + smoke
    crayon(g, [[120, 140], [120, 90], [145, 90], [145, 140]], '#d98b2b', 6, true, '#e8a040');
    crayon(g, [[175, 140], [175, 90], [200, 90], [200, 140]], '#d98b2b', 6, true, '#e8a040');
    crayon(g, [[130, 80], [120, 60], [140, 45], [125, 25]], '#777', 8);
    crayon(g, [[188, 80], [180, 60], [198, 45], [185, 25]], '#777', 8);
    // portholes
    for (let i = 0; i < 5; i++) { g.fillStyle = '#3a7bd5'; g.beginPath(); g.arc(95 + i * 32, 195, 6, 0, 7); g.fill(); }
    // sun
    g.fillStyle = '#ffcf3a'; g.beginPath(); g.arc(270, 50, 22, 0, 7); g.fill();
  }),
  icejail: () => makeCanvas(320, 320, (g, w, h) => {
    paperBg(g, w, h);
    // ice cube
    crayon(g, [[90, 110], [210, 110], [210, 230], [90, 230]], '#59b6e8', 7, true, '#bfe8ff');
    crayon(g, [[90, 110], [120, 80], [240, 80], [210, 110]], '#59b6e8', 6, true, '#e0f6ff');
    crayon(g, [[210, 230], [240, 200], [240, 80]], '#59b6e8', 6);
    crayon(g, [[110, 130], [130, 150]], '#fff', 6);
    // sad face
    g.fillStyle = '#245'; g.beginPath(); g.arc(130, 160, 6, 0, 7); g.arc(170, 160, 6, 0, 7); g.fill();
    crayon(g, [[125, 200], [150, 188], [175, 200]], '#245', 5);
    // bars
    for (let i = 0; i < 6; i++) crayon(g, [[60 + i * 40, 40], [60 + i * 40, 280]], '#555', 9);
    crayon(g, [[40, 40], [280, 40]], '#555', 9); crayon(g, [[40, 280], [280, 280]], '#555', 9);
    // snowflakes
    g.fillStyle = '#9cd';
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(20 + i * 35, 300 + (i % 2) * 8, 4, 0, 7); g.fill(); }
  }),
};

// ---------- particles shared by space and cutscenes ----------
class Particles {
  constructor() { this.list = []; }
  burst(x, y, n, opts = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, sp = rand(opts.min || 40, opts.max || 260);
      this.list.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(0.4, opts.life || 1), t: 0, size: rand(2, opts.size || 6), col: opts.colors ? opts.colors[randi(0, opts.colors.length - 1)] : '#ffb347' });
    }
  }
  update(dt) {
    for (const p of this.list) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97; }
    this.list = this.list.filter(p => p.t < p.life);
  }
  draw() {
    for (const p of this.list) {
      ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.col;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}
