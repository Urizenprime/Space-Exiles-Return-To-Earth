'use strict';
// ============================================================
//  STORY SCENES: title, opening battle, waking up, the coded
//  message puzzle, the deadline, Quest 1 space fight, landing,
//  flying out, the cog repair and the first jump.
// ============================================================

// ---------- simple menu helper ----------
class Menu {
  constructor(items) { this.items = items; this.i = 0; }
  update() {
    const n = this.items.length;
    if (Input.pressed('up')) { this.i = (this.i + n - 1) % n; Sfx.select(); }
    if (Input.pressed('down')) { this.i = (this.i + 1) % n; Sfx.select(); }
    // mouse hover / click
    this.items.forEach((it, k) => {
      if (it._box && Input.mouse.x > it._box[0] && Input.mouse.x < it._box[0] + it._box[2] && Input.mouse.y > it._box[1] && Input.mouse.y < it._box[1] + it._box[3]) {
        if (Input.mouse.dx || Input.mouse.dy) this.i = k;
        if (Input.mouse.clicked) { this.i = k; Sfx.good(); it.fn(); }
      }
    });
    if (Input.pressed('confirm')) { Sfx.good(); this.items[this.i].fn(); }
  }
  draw(x, y, w = 360) {
    this.items.forEach((it, k) => {
      const yy = y + k * 62, sel = k === this.i;
      it._box = [x - w / 2, yy, w, 52];
      panel(x - w / 2, yy, w, 52, { stroke: sel ? '#ffd04a' : '#5a2025', fill: sel ? 'rgba(80,10,16,0.9)' : 'rgba(10,10,18,0.8)' });
      text(it.label, x, yy + 12, { max: w - 30, size: 28, align: 'center', color: sel ? '#fff' : '#bbb' });
    });
  }
}

// ---------- TITLE ----------
SCENES.title = () => {
  const s = { t: 0 };
  const saved = Game.load();
  const items = [];
  if (saved && saved.step && saved.step !== 'opening') items.push({ label: 'Continue', fn: () => { autoFullscreen(); Game.state = saved; Game.go(saved.step); } });
  items.push({ label: 'New Game', fn: () => { autoFullscreen(); Game.state = Game.newState(); Game.go('opening'); } });
  items.push({ label: 'Controls', fn: () => Game.go('controls') });
  items.push({ label: 'Full Screen', fn: () => toggleFullscreen() });
  s.menu = new Menu(items);
  s.update = dt => { s.t += dt; Cam.yaw = Math.sin(s.t * 0.05) * 0.3; Cam.pitch = 0; Cam.roll = 0; s.menu.update(); };
  // 3D: the real Red Comet model, slowly showing off its transformation
  s.gl3d = () => {
    const t = s.t, m = clamp(Math.sin(t * 0.45 - 1.2) * 1.6 + 0.5, 0, 1);
    return ['comet', {
      pos: GFX.plane(260, 290 + Math.sin(t) * 8), rot: window._rot || [0.45 + Math.sin(t * 0.5) * 0.04, 0.75 + Math.sin(t * 0.3) * 0.1, 0.25], scale: 1.5, mode: m,
      earth: { p: GFX.plane(780, 520, -260), r: 270 * GFX.planeScale(-260) },
      cam: GFX.planeCam,
    }];
  };
  s.draw = () => {
    if (gfxLoading()) { ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, W, H); if (performance.now() > 1500) text('Loading 3D' + '.'.repeat(1 + ((performance.now() / 400) | 0) % 3), 250, 280, { size: 18, align: 'center', color: '#55667a' }); }   // black until the 3D ship is ready
    else if (!use3D()) {
    ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, W, H);
    drawStars(s.t);
    drawEarth(760, 470, 260, 0.15 + 0.1 * Math.sin(s.t * 0.2), s.t);
    // (the old flat 2D Red Comet is gone from the title: only the 3D ship is ever shown here)
    }
    if (use3D() && GFX.readyAt) { const f = 1 - (performance.now() - GFX.readyAt) / 700; if (f > 0) { ctx.fillStyle = `rgba(2,3,10,${f})`; ctx.fillRect(0, 0, W, H); } }   // fade the 3D in
    text('SPACE EXILES', W / 2 + 140, 30, { size: 68, align: 'center', color: '#ff3b3b' });
    text('RETURN TO EARTH', W / 2 + 140, 104, { size: 30, align: 'center', color: '#ffffff' });
    text('Quest 1: The Broken Cog', W / 2 + 140, 146, { size: 22, align: 'center', color: '#ffd9a0' });
    s.menu.draw(W / 2 + 140, 190);
    if (window.GFX && GFX.error) text('3D view unavailable on this device (' + GFX.error + ')', W / 2, H - 14, { max: W - 60, size: 12, align: 'center', color: '#556070' });
    text('Plays with keyboard + mouse or a controller.  Full screen: F11', W / 2, H - 34, { max: W - 60, size: 18, align: 'center', color: '#8899aa' });
  };
  return s;
};

SCENES.controls = () => {
  const s = { t: 0 };
  s.update = dt => { s.t += dt; if (s.t > 0.2 && (Input.pressed('confirm') || Input.pressed('back') || Input.mouse.clicked)) Game.go('title'); };
  s.draw = () => {
    ctx.fillStyle = '#05060c'; ctx.fillRect(0, 0, W, H);
    text('CONTROLS', W / 2, 30, { size: 44, align: 'center', color: '#ff3b3b' });
    const col = (x, title, rows) => {
      panel(x, 100, 420, 384, { stroke: '#ffd04a' });
      text(title, x + 20, 116, { max: 380, size: 26, color: '#ffd04a' });
      rows.forEach(([a, b], i) => { text(a, x + 20, 156 + i * 39, { max: 170, size: 21, color: '#6ef3ff' }); text(b, x + 400, 156 + i * 39, { max: 200, size: 21, align: 'right', weight: 'normal' }); });
    };
    const k = a => Input.btn(a, 'k'), p = a => Input.btn(a, 'p');
    col(50, 'Keyboard + Mouse', [[k('move'), 'move / steer'], [k('look'), 'look / aim'], [k('fire') + ' ' + Input.btn('Space', 'k'), 'fire'], [k('use') + ' ' + k('confirm'), 'use / talk'], [k('boost'), 'barrel roll'], [k('transform'), 'transform'], [k('glance') + ' ' + Input.btn('Right click', 'k'), 'look at consoles'], [k('pause'), 'pause menu']]);
    col(490, Input.padType === 'ps' ? 'Controller (PlayStation)' : 'Controller', [[p('move'), 'move / steer'], [p('look'), 'look / aim'], [p('fire'), 'fire'], [p('use'), 'use / talk'], [p('boost'), 'barrel roll'], [p('transform'), 'transform'], [p('glance'), 'look at consoles'], [p('pause'), 'pause menu']]);
    text('Press ' + Input.btn('confirm') + ' to go back', W / 2, H - 50, { size: 22, align: 'center', color: '#ffd04a' });
  };
  return s;
};

// ---------- OPENING: the last stand above Earth ----------
SCENES.opening = () => {
  let boomT = null;
  const b = new SpaceBattle({
    goalKills: 99, maxEnemies: 4, allies: true, capital: true, planet: 'earth', sand: 0.05, hideKills: true, noKillWin: true,
    title: 'EARTH ORBIT', subtitle: 'The last stand of the human fleet',
    comms: [
      { t: 1.0, who: 'COMMAND', text: 'All wings, this is Fleet Command. Hold the line. Ghost, cover the Aurora!' },
      { t: 5.0, who: 'ARTEMIS', text: 'Duster fighters incoming. Fire when ready, Ash.' },
      { t: 9.5, who: 'BLUE TWO', text: "Ghost! They're everywhere! I've got three on my tail!" },
      { t: 14.0, who: 'AURORA', text: "Aurora here. Shields at thirty percent. We can't take much more!" },
      { t: 19.0, who: 'COMMAND', text: "Earth's ground defences are down. All ships, cover the evacuation!" },
      { t: 24.0, who: 'ARTEMIS', text: 'Ash, the Dusters are swarming the Aurora!' },
      { t: 29.0, who: 'AURORA', text: 'Reactor breach! All fighters, get clear! Get clear!', dur: 3 },
      { t: 30.0, fn: bt => { bt.capHurt = 0.3; Sfx.alarm(); } },
      { t: 31.0, fn: bt => { bt.capHurt = 0.7; Sfx.alarm(); } },
      { t: 32.2, fn: bt => { bt.capHurt = 1; Sfx.boom(); } },
      { t: 33.0, fn: bt => { boomT = 0; bt.ended = true; Sfx.bigBoom(); } },
    ],
    scripted: (bt, dt) => {
      if (boomT == null) return;
      boomT += dt; bt.boomT = boomT;
      bt.white = boomT < 0.6 ? boomT / 0.6 : Math.max(0, 1 - (boomT - 0.6) / 1.5);
      if (boomT > 0.6) bt.capGone = true;
      Cam.yaw += dt * 2.5 * Math.max(0, 1 - boomT / 4); Cam.pitch += dt * 1.2 * Math.max(0, 1 - boomT / 4);
      Cam.yaw = Math.max(-3, Math.min(3, Cam.yaw));
      if (boomT > 1.5) bt.black = (boomT - 1.5) / 1.5;
      if (boomT > 3.6 && !bt.done) { bt.done = true; Game.go('escape'); }
    },
  });
  return b;
};

// ---------- ESCAPE: Artemis takes the controls while Ash is unconscious ----------
// Seen through Artemis's own sensors (cyan "AI view"), then a cutaway of the
// pilot seat riding its rail down to the cabin bed with the servitor drones.
SCENES.escape = () => {
  const s = { t: 0, ship: { x: 330, y: 270, a: 0.9, eng: 0 }, dusters: [], shots: [], debris: [], booms: [], skip: 0, debrisX: 2300 };
  s.parts = new Particles();
  const L = (t, who, txt) => ({ t, who, txt });
  const lines = [
    L(1.0, 'ARTEMIS', 'Ash? Ash! ...No response.'),
    L(4.0, 'BIOSCAN', 'Pilot unconscious. Vital signs unstable.'),
    L(7.0, 'OVERRIDE', 'Pilot in imminent danger. Emergency AI flight control authorised.'),
    L(10.5, 'ARTEMIS', "I'm taking the controls, Ash. Just this once."),
    L(14.0, 'ARTEMIS', 'Two Dusters on our tail. Not today.'),
    L(19.5, 'ARTEMIS', "Into the Aurora's wreckage. Engines off. Let them think we're just more junk."),
    L(25.5, 'ARTEMIS', "...They've gone. Now let's get you patched up."),
    L(29.0, 'ARTEMIS', 'Moving the pilot seat down the rail to the cabin. Servitors, assist.'),
    L(34.0, 'BIOSCAN', 'Concussion. Cracked rib. Heavy bruising. Giving basic battlefield aid.'),
    L(39.0, 'ARTEMIS', "Rest now, Ash. I've got the ship."),
  ];
  for (let i = 0; i < 14; i++) s.debris.push({ x: W + 200 + i * 60 + rand(0, 40), y: rand(120, 440), r: rand(10, 34), a: rand(0, 7), va: rand(-1, 1), hot: Math.random() < 0.4 });
  s.tl = new Timeline([
    { t: 0.2, fn: () => { Sfx.alarm(); } },
    { t: 7.0, fn: () => { Sfx.alarm(); } },
    { t: 12.5, fn: () => { s.dusters.push({ x: -60, y: 200, hp: 1 }, { x: -120, y: 350, hp: 1 }); } },
    { t: 15.0, fn: () => s.fireAt(0) },
    { t: 16.2, fn: () => s.fireAt(1) },
    { t: 18.0, fn: () => { s.dusters.push({ x: -80, y: 160, hp: 1, pass: true }, { x: -150, y: 300, hp: 1, pass: true }, { x: -230, y: 390, hp: 1, pass: true }); } },
  ]);
  s.fireAt = i => {
    const d = s.dusters[i]; if (!d || d.dead) return;
    s.shots.push({ x0: s.ship.x, y0: s.ship.y, x1: d.x, y1: d.y, t: 0 });
    Sfx.laser(); d.dead = true; Sfx.boom();
    s.parts.burst(d.x, d.y, 40, { colors: ['#ffb347', '#ffe08a', '#c9a265', '#fff'], max: 220, size: 7 });
  };
  s.enter = () => Sfx.startHum(44, 0.03);
  s.exit = () => Sfx.stopHum();
  s.update = dt => {
    s.t += dt; s.tl.update(dt); s.parts.update(dt);
    const t = s.t, sh = s.ship;
    // the ship: tumbling, then steadied by Artemis, dodging, then drifting into the wreckage
    if (t < 7) { sh.a += dt * 2.2 * (1 - t / 8); sh.eng = 0; sh.x = 330 + Math.sin(t) * 10; }
    else if (t < 10.5) { sh.a = lerp(sh.a, Math.PI / 2, dt * 2); sh.eng = Math.min(1, (t - 7) / 2); }
    else if (t < 19.5) { sh.a = Math.PI / 2 + Math.sin(t * 3) * 0.25; sh.y = 270 + Math.sin(t * 1.7) * 90; sh.eng = 1; if (t > 13.5 && t < 14.3) sh.a += (t - 13.5) * 8; }
    else if (t < 23) { sh.x = lerp(sh.x, 560, dt * 0.8); sh.y = lerp(sh.y, 300, dt); sh.eng = Math.max(0, 1 - (t - 19.5)); sh.a += dt * 0.15; }
    else sh.a += dt * 0.1;
    const dsp = t < 19.5 ? 90 : t < 23 ? 40 : 8;
    for (const d of s.debris) { d.x -= dt * dsp; d.a += d.va * dt; }
    s.debrisX -= dt * dsp * 1.6;   // 3D wreckage field (in game pixels), drifts in from the right
    for (const d of s.dusters) {
      if (d.dead) continue;
      if (d.pass) { d.x += dt * 330; if (d.x > W + 100) d.dead = true; }
      else { d.x = lerp(d.x, sh.x - 230, dt * 0.9); d.y = lerp(d.y, sh.y + (d.y < sh.y ? -70 : 70), dt * 0.8); }
    }
    for (const b of s.shots) b.t += dt;
    if (t > 42 || s.skip > 1) Game.go('wake');
    if (Input.held('confirm') || Input.mouse.down) s.skip += dt; else s.skip = Math.max(0, s.skip - dt);
  };
  // 3D: the real Red Comet tumbling, then hiding in the Aurora's wreckage
  s.gl3d = () => {
    if (s.t >= 28) return null;
    const t = s.t, sh = s.ship, k = GFX.planeScale();
    return ['comet', {
      pos: GFX.plane(sh.x, sh.y), dir2d: sh.a, bank: 0.55 + Math.sin(t * 2) * 0.15, scale: 0.85, mode: 0,
      earth: { p: GFX.plane(W - 160, H + 140, -300), r: 330 * GFX.planeScale(-300) },
      debris: { p: [s.debrisX * k, 0, -25] },
      dusters: s.dusters.filter(d => !d.dead).map(d => ({ p: GFX.plane(d.x, d.y), dir2d: d.pass ? Math.PI / 2 : Math.atan2(sh.x - d.x, -(sh.y - d.y)) })), dusterScale: 1.3,
      cam: GFX.planeCam,
    }];
  };
  s.draw = () => {
    const t = s.t, sh = s.ship, g3 = use3D();
    if (!g3 || t >= 28) { ctx.fillStyle = '#02040a'; ctx.fillRect(0, 0, W, H); }
    if (t < 28) {
      Cam.yaw = t * 0.03; Cam.pitch = 0; Cam.roll = 0;
      if (!g3) { drawStars(t); drawEarth(W - 160, H + 120, 300, 0.1, t); }
      // wreckage of the Aurora
      if (!g3) for (const d of s.debris) {
        ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
        ctx.fillStyle = '#5b6570'; ctx.fillRect(-d.r, -d.r * 0.4, d.r * 2, d.r * 0.8);
        ctx.fillStyle = '#3d444c'; ctx.fillRect(-d.r * 0.6, -d.r * 0.9, d.r * 0.5, d.r * 1.8);
        if (d.hot) { ctx.fillStyle = `rgba(255,140,40,${0.5 + 0.4 * Math.sin(t * 6 + d.a)})`; ctx.beginPath(); ctx.arc(d.r * 0.5, 0, d.r * 0.3, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      if (!g3) for (const d of s.dusters) if (!d.dead) drawDuster(d.x, d.y, 50, t + d.y);
      for (const b of s.shots) if (b.t < 0.2) { ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke(); }
      if (!g3) drawRedComet(sh.x, sh.y, 0.6, 0, t, sh.eng * 0.8, sh.a);
      s.parts.draw();
      // Artemis's sensor view
      ctx.fillStyle = 'rgba(40,180,220,0.10)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1.5);
      ctx.strokeStyle = 'rgba(110,243,255,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sh.x, sh.y, 80, 0, 7); ctx.stroke();
      text('RED COMET', sh.x, sh.y + 86, { size: 14, align: 'center', color: '#6ef3ff' });
      for (const d of s.dusters) if (!d.dead && d.x > 0) { ctx.strokeStyle = '#ff6a6a'; ctx.strokeRect(d.x - 32, d.y - 24, 64, 48); }
      text('ARTEMIS: FLIGHT CONTROL', 24, 22, { size: 20, color: '#6ef3ff' });
      const vit = t < 7 ? 'CRITICAL' : 'UNSTABLE';
      text('PILOT: ' + vit, W - 24, 22, { size: 20, color: (t * 2 % 1) < 0.5 ? '#ff5050' : '#ff9090', align: 'right' });
    } else {
      // cutaway: pilot seat rides its rail from the cockpit to the cabin bed
      const k = clamp((t - 28) / 6, 0, 1);
      ctx.strokeStyle = '#6ef3ff'; ctx.lineWidth = 3;
      const hull = [[120, 270], [300, 170], [760, 170], [W - 80, 240], [W - 80, 330], [760, 380], [300, 380]];
      ctx.beginPath(); hull.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.stroke();
      text('COCKPIT', 250, 190, { size: 16, align: 'center', color: '#6ef3ff' });
      text('CABIN', 620, 190, { size: 16, align: 'center', color: '#6ef3ff' });
      ctx.setLineDash([10, 8]); ctx.strokeStyle = '#ffd04a';
      ctx.beginPath(); ctx.moveTo(250, 300); ctx.lineTo(620, 300); ctx.stroke(); ctx.setLineDash([]);
      text('SEAT RAIL', 435, 308, { size: 14, align: 'center', color: '#ffd04a' });
      // bed + bioscanner
      ctx.fillStyle = '#28303a'; ctx.fillRect(560, 320, 140, 26);
      ctx.strokeStyle = '#6ef3ff'; ctx.beginPath(); ctx.arc(630, 334, 70, Math.PI, 0); ctx.stroke();
      const sx = lerp(560, 700, (t * 0.7) % 1);
      if (k >= 1) { ctx.fillStyle = 'rgba(110,243,255,0.5)'; ctx.fillRect(sx, 268, 4, 66); }
      // the seat
      const px = lerp(250, 630, ease(k)), py = k >= 1 ? 318 : 290;
      ctx.fillStyle = '#d2202c'; ctx.fillRect(px - 14, py - 18, 28, 26);
      ctx.fillStyle = '#ffcf9a'; ctx.beginPath(); ctx.arc(px, py - 26, 8, 0, 7); ctx.fill();
      // servitor drones
      for (let i = 0; i < 2; i++) {
        const dx = px + (i ? 34 : -34) + Math.sin(t * 3 + i) * 4, dy = py - 50 + Math.cos(t * 2.5 + i) * 6;
        ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.arc(dx, dy, 9, 0, 7); ctx.fill();
        ctx.fillStyle = '#6ef3ff'; ctx.fillRect(dx - 3, dy - 2, 6, 3);
        ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(dx, dy + 8); ctx.lineTo(px + (i ? 10 : -10), py - 10); ctx.stroke();
      }
      text('SERVITORS', px, py - 82, { size: 14, align: 'center', color: '#9aa3ad' });
      // vitals readout
      panel(24, 60, 300, 70, { stroke: '#6ef3ff' });
      text('PILOT VITALS', 40, 70, { size: 16, color: '#6ef3ff' });
      ctx.strokeStyle = t > 36 ? '#4fe36b' : '#ffb347'; ctx.lineWidth = 2; ctx.beginPath();
      for (let x = 0; x < 260; x += 4) { const ph = (x + t * 120) % 80; const y = ph > 30 && ph < 38 ? -16 : ph > 38 && ph < 44 ? 10 : 0; x ? ctx.lineTo(44 + x, 110 + y) : ctx.moveTo(44 + x, 110 + y); }
      ctx.stroke();
      ctx.fillStyle = `rgba(0,0,0,${clamp((t - 40) / 2, 0, 1)})`; ctx.fillRect(0, 0, W, H);
    }
    // subtitles
    let cur = null; for (const l of lines) if (s.t >= l.t) cur = l;
    if (cur && s.t - cur.t < 3.8) {
      const col = cur.who === 'ARTEMIS' ? '#6ef3ff' : cur.who === 'OVERRIDE' ? '#ffd04a' : '#ff8080';
      const f = fitWrap(cur.txt, W - 140, 26, 2);
      panel(40, H - 120, W - 80, 100, { stroke: col });
      text(cur.who, 60, H - 110, { size: 18, color: col });
      f.lines.forEach((l, i) => text(l, 60, H - 84 + i * (f.size + 4), { size: f.size, weight: 'normal', max: W - 120 }));
    }
    if (s.t > 3) text('Hold ' + Input.btn('confirm') + ' to skip', W - 20, H - 150, { size: 16, align: 'right', color: s.skip > 0 ? '#ffd04a' : '#778' });
  };
  return s;
};

// ---------- WAKE UP in the cabin bed: Artemis, damage, the view of Earth, the message ----------
function drawCabin(s, t) {
  // cabin walls
  ctx.fillStyle = '#181a20'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#262a32'; ctx.lineWidth = 2;
  for (let x = 0; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  ctx.fillStyle = '#a3222b'; ctx.fillRect(0, 90, W, 5);
  // big round porthole
  const pr = s.view ? lerp(130, 175, clamp(s.viewT / 1.5, 0, 1)) : 130, px = W / 2, py = 210;
  ctx.save(); ctx.beginPath(); ctx.arc(px, py, pr, 0, 7); ctx.clip();
  ctx.fillStyle = '#02030a'; ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  Cam.yaw = 0.05 * Math.sin(t * 0.1); Cam.pitch = -0.05; Cam.roll = 0;
  drawStars(t);
  drawEarth(px, py + pr * 0.75, pr * 1.0, s.sand, t);
  if (s.view) for (const m of s.tf) { const yy = py - pr + m.y * pr / 180; if (yy < py + pr * 0.2) drawTerraformer(px + (m.x - 480) * pr / 260, yy, m.sc * pr / 200, t); }
  ctx.restore();
  ctx.strokeStyle = '#3a3f48'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(px, py, pr + 6, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#c3202c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, pr + 14, 0, 7); ctx.stroke();
  // warning light on the wall
  const blink = (t * 2 % 1) < 0.5;
  ctx.fillStyle = blink ? '#ff2a2a' : '#401010'; ctx.beginPath(); ctx.arc(110, 150, 12, 0, 7); ctx.fill();
  // shelf with dad's model steam ship
  ctx.fillStyle = '#3d2712'; ctx.fillRect(70, 290, 190, 8);
  drawSteamModel(165, 260, 1.0, t);
  // servitor drones hovering by the bed
  for (let i = 0; i < 2; i++) {
    const dx = (i ? W - 310 : 300) + Math.sin(t * 1.3 + i * 2) * 10, dy = 345 + Math.cos(t * 1.7 + i) * 8;
    ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.arc(dx, dy, 18, 0, 7); ctx.fill();
    ctx.fillStyle = '#5b6570'; ctx.fillRect(dx - 18, dy - 3, 36, 6);
    ctx.fillStyle = (t * 3 + i) % 2 < 1 ? '#6ef3ff' : '#3aa'; ctx.fillRect(dx - 6, dy - 10, 12, 5);
    ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(dx - 8, dy + 16); ctx.lineTo(dx - 14, dy + 34); ctx.moveTo(dx + 8, dy + 16); ctx.lineTo(dx + 14, dy + 34); ctx.stroke();
  }
  // bioscanner arch over the bed, with a scanning beam
  ctx.strokeStyle = '#4a515c'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(40, H); ctx.quadraticCurveTo(W / 2, 330, W - 40, H); ctx.stroke();
  const sk = (t * 0.35) % 1, bx = lerp(80, W - 80, sk);
  ctx.fillStyle = 'rgba(110,243,255,0.18)'; ctx.fillRect(bx - 6, 380, 12, H - 380);
  // blanket at the bottom (we're lying in bed)
  ctx.fillStyle = '#5a1a20'; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H - 40); ctx.quadraticCurveTo(W / 2, H - 90, W, H - 40); ctx.lineTo(W, H); ctx.fill();
  ctx.fillStyle = '#7a242c'; ctx.fillRect(0, H - 30, W, 30);
}
SCENES.wake = () => {
  const s = { t: 0, dark: 1, showArtemis: false, view: false, viewT: 0, sand: 0.25, tf: [] };
  for (let i = 0; i < 6; i++) s.tf.push({ x: rand(320, 640), y: rand(-60, 0), sp: rand(6, 12), sc: rand(0.5, 0.9) });
  Cam.yaw = 0; Cam.pitch = 0; Cam.roll = 0; Cam.shakeX = Cam.shakeY = 0;
  s.enter = () => Sfx.startHum(40, 0.03);
  s.exit = () => Sfx.stopHum();
  s.dlg = new Dialogue([
    { who: '???', text: '...Ghost... Wake up, Ghost!' },
    { who: 'ARTEMIS', mood: 'glitch', text: "Good, you're awake. Bad news: the ship's not.", fn: () => { s.wakeT = 0; s.showArtemis = true; } },
    { who: 'ARTEMIS', mood: 'solid', text: "Easy. You're in your cabin bed. The servitors brought you down from the cockpit. Concussion, a cracked rib and a lot of bruises. I've patched what I can." },
    { who: 'ASH', text: 'The last thing I remember is the Aurora... What happened?' },
    { who: 'ARTEMIS', mood: 'holo', text: "Her reactor blew. The blast threw us clear and knocked you out. I took the controls and hid us in the wreckage until the Dusters left. You've been out for six hours." },
    { who: 'ASH', text: "You flew the ship? I thought you weren't allowed to." },
    { who: 'ARTEMIS', text: "Only when the pilot's life is in danger. Yours was. You're welcome." },
    { who: 'ASH', text: 'The fleet... Earth...?' },
    { who: 'ARTEMIS', text: 'Take a look outside.', fn: () => { s.view = true; } },
    { who: 'ARTEMIS', text: "The Grainwraiths' terraforming machines. They've started turning Earth into a world of sand." },
    { who: 'ASH', text: "We lost. Maybe it's over. Maybe there's nothing left to fight for." },
    { who: 'ARTEMIS', mood: 'glitch', text: "Transformation cog's jammed. We're stuck in battle mode, so no jump drive. Also, your hair's a mess." },
    { who: 'ARTEMIS', text: "Wait. Incoming on the family band. It's encrypted... no, wait. It's pictures.", fn: () => { Sfx.alarm(); s.msg = true; } },
    { who: 'ARTEMIS', mood: 'solid', text: "It's from your kids. They scrambled it so only our family could read it. Let's put it back together." },
  ], () => Game.go('puzzle'));
  s.update = dt => {
    s.t += dt;
    if (s.wakeT != null) s.wakeT += dt;
    s.dark = s.wakeT == null ? 1 : Math.max(0, 1 - s.wakeT / 2.5);
    if (s.view) { s.viewT += dt; s.sand = Math.min(0.6, s.sand + dt * 0.01); for (const m of s.tf) m.y += m.sp * dt; }
    s.dlg.update(dt);
  };
  s.gl3d = () => ['cabin', { t: s.t, view: s.view, viewT: s.viewT, sand: s.sand }];
  s.draw = () => {
    const t = s.t;
    if (!use3D()) drawCabin(s, t);
    if (s.showArtemis) drawArtemis(W - 150, 190, 1.05, t, 1 - s.dark * 0.8);
    if (s.msg) {
      const blink = (t * 2 % 1) < 0.6;
      const msg = '✉ FAMILY BAND: NEW MESSAGE', mw = Math.min(W - 120, textWidth(msg, 20) + 40);
      panel(W - mw - 40, 34, mw, 56, { stroke: '#6ef3ff' });
      if (blink) text(msg, W - mw - 20, 50, { size: 20, color: '#6ef3ff', max: mw - 40 });
    }
    // waking: dark with the blinking warning light, eyes slowly opening
    if (s.dark > 0) {
      ctx.fillStyle = `rgba(0,0,0,${0.92 * s.dark + (s.wakeT == null ? 0.08 : 0)})`; ctx.fillRect(0, 0, W, H);
      if ((t * 1.5 % 1) < 0.5) { const g = ctx.createRadialGradient(110, 150, 5, 110, 150, 300); g.addColorStop(0, `rgba(255,40,40,${0.6 * s.dark})`); g.addColorStop(1, 'rgba(255,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
      if (s.wakeT != null) { const lid = s.dark * H / 2; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, lid); ctx.fillRect(0, H - lid, W, lid); }
    }
    s.dlg.draw();
  };
  return s;
};

// ---------- THE CODED MESSAGE PUZZLE ----------
const PUZZLES = [
  {
    pic: 'jigsaw', meaning: "We're all alive.",
    options: ["We're all alive.", 'We lost our jigsaw.', 'Our house is broken.'],
    hints: ['Four pieces... four of you?', "Look at the piece that's come away. Is that a navy badge? That piece is you."],
  },
  {
    pic: 'steamship', meaning: "We're on a ship.",
    options: ['We went on holiday.', "We're on a ship.", 'Build us a new model.'],
    hints: ["That's an old Earth steam ship, like the models you collect. A Duster wouldn't have a clue what it is.", "Where are they right now? Think: a ship."],
  },
  {
    pic: 'icejail', meaning: "They're taking us to a cold prison planet.",
    options: ["It's snowing at home.", 'We want ice cream.', "They're taking us to a cold prison planet."],
    hints: ['An ice cube. Behind bars. That drawing is trying very hard to tell us something.', "Cold. Locked up. Somewhere they're being taken..."],
  },
];
SCENES.puzzle = () => {
  const s = { t: 0, k: 0 };
  ARTEMIS_MOOD = 'solid';
  const start = k => {
    s.k = k; const P = PUZZLES[k];
    s.img = PICTURES[P.pic]();
    do { s.order = [0, 1, 2, 3].sort(() => Math.random() - 0.5); } while (s.order.every((v, i) => v === i));
    s.cur = 0; s.sel = -1; s.phase = 'tiles'; s.hintI = 0; s.artemis = 'Swap the pieces to fix the picture.'; s.opt = 0; s.flash = 0; s.wrong = -1;
    s.options = P.options;
  };
  start(0);
  const PX = 70, PY = 110, PS = 340, TS = PS / 2;
  const tileAt = (mx, my) => { if (mx < PX || my < PY || mx > PX + PS || my > PY + PS) return -1; return ((my - PY) / TS | 0) * 2 + ((mx - PX) / TS | 0); };
  const pick = i => {
    if (s.sel < 0) { s.sel = i; Sfx.select(); return; }
    if (s.sel === i) { s.sel = -1; return; }
    const a = s.order[s.sel]; s.order[s.sel] = s.order[i]; s.order[i] = a; s.sel = -1; Sfx.blip();
    if (s.order.every((v, j) => v === j)) { s.phase = 'meaning'; s.flash = 1; Sfx.good(); s.artemis = 'Picture fixed! Now, what are they telling us?'; }
  };
  const answer = i => {
    const P = PUZZLES[s.k];
    if (s.options[i] === P.meaning) {
      s.phase = 'done'; Sfx.good(); s.artemis = 'That\'s it! Message part decoded: "' + P.meaning + '"'; s.doneT = 0;
    } else {
      Sfx.bad(); s.wrong = i; s.artemis = P.hints[Math.min(s.hintI, P.hints.length - 1)]; s.hintI++;
    }
  };
  s.update = dt => {
    s.t += dt; s.flash = Math.max(0, s.flash - dt * 2);
    if (s.phase === 'tiles') {
      if (Input.pressed('left') && s.cur % 2 === 1) { s.cur--; Sfx.blip(); }
      if (Input.pressed('right') && s.cur % 2 === 0) { s.cur++; Sfx.blip(); }
      if (Input.pressed('up') && s.cur >= 2) { s.cur -= 2; Sfx.blip(); }
      if (Input.pressed('down') && s.cur < 2) { s.cur += 2; Sfx.blip(); }
      const mt = tileAt(Input.mouse.x, Input.mouse.y);
      if (mt >= 0 && (Input.mouse.dx || Input.mouse.dy)) s.cur = mt;
      if (Input.mouse.clicked && mt >= 0) pick(mt);
      else if (Input.pressed('confirm')) pick(s.cur);
    } else if (s.phase === 'meaning') {
      if (Input.pressed('up')) { s.opt = (s.opt + 2) % 3; Sfx.select(); }
      if (Input.pressed('down')) { s.opt = (s.opt + 1) % 3; Sfx.select(); }
      for (let i = 0; i < 3; i++) {
        const bx = 470, by = 200 + i * 80;
        if (Input.mouse.x > bx && Input.mouse.x < bx + 450 && Input.mouse.y > by && Input.mouse.y < by + 64) {
          if (Input.mouse.dx || Input.mouse.dy) s.opt = i;
          if (Input.mouse.clicked) { s.opt = i; answer(i); return; }
        }
      }
      if (Input.pressed('confirm')) answer(s.opt);
    } else if (s.phase === 'done') {
      s.doneT += dt;
      if (s.doneT > 0.4 && (Input.pressed('confirm') || Input.mouse.clicked)) {
        if (s.k < PUZZLES.length - 1) start(s.k + 1); else Game.go('deadline');
      }
    }
  };
  s.draw = () => {
    const t = s.t;
    ctx.fillStyle = '#06101a'; ctx.fillRect(0, 0, W, H);
    // hologram grid
    ctx.strokeStyle = 'rgba(110,243,255,0.08)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    text(`FAMILY BAND MESSAGE: PART ${s.k + 1} OF 3`, W / 2, 26, { size: 30, align: 'center', color: '#6ef3ff' });
    // decoded parts so far
    for (let i = 0; i < 3; i++) {
      const done = i < s.k || (i === s.k && s.phase === 'done');
      ctx.fillStyle = done ? '#7cff7c' : i === s.k ? '#ffd04a' : '#334';
      ctx.beginPath(); ctx.arc(W / 2 - 30 + i * 30, 76, 8, 0, 7); ctx.fill();
    }
    // picture tiles
    for (let i = 0; i < 4; i++) {
      const src = s.order[i];
      const dx = PX + (i % 2) * TS, dy = PY + (i / 2 | 0) * TS;
      const sx = (src % 2) * 160, sy = (src / 2 | 0) * 160;
      ctx.drawImage(s.img, sx, sy, 160, 160, dx + 2, dy + 2, TS - 4, TS - 4);
      if (s.phase === 'tiles') {
        if (i === s.sel) { ctx.strokeStyle = '#ffd04a'; ctx.lineWidth = 6; ctx.strokeRect(dx + 3, dy + 3, TS - 6, TS - 6); }
        if (i === s.cur) { ctx.strokeStyle = (t * 3 % 1) < 0.6 ? '#6ef3ff' : '#fff'; ctx.lineWidth = 4; ctx.strokeRect(dx + 8, dy + 8, TS - 16, TS - 16); }
      }
    }
    ctx.strokeStyle = '#6ef3ff'; ctx.lineWidth = 3; ctx.strokeRect(PX - 4, PY - 4, PS + 8, PS + 8);
    if (s.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${s.flash * 0.6})`; ctx.fillRect(PX, PY, PS, PS); }
    // right side
    if (s.phase === 'tiles') {
      panel(470, 110, 450, 200, { stroke: '#6ef3ff' });
      const pad = Input.lastDevice === 'pad';
      const lines = pad
        ? ['Fix the scrambled picture.', 'D-pad: move', 'A: pick a piece, then', 'A on another piece to swap.']
        : ['Fix the scrambled picture.', 'Click a piece, then click', 'another piece to swap them.', '(or arrows + Enter)'];
      lines.forEach((l, i) => text(l, 492, 130 + i * 40, { max: 410, size: 24, color: i ? '#fff' : '#6ef3ff', weight: i ? 'normal' : 'bold' }));
    } else {
      text('What does it mean?', 470, 150, { size: 28, color: '#ffd04a' });
      s.options.forEach((o, i) => {
        const by = 200 + i * 80, sel = i === s.opt && s.phase === 'meaning';
        const right = s.phase === 'done' && o === PUZZLES[s.k].meaning;
        panel(470, by, 450, 64, { stroke: right ? '#7cff7c' : sel ? '#ffd04a' : (i === s.wrong ? '#803030' : '#335'), fill: right ? 'rgba(20,80,20,0.9)' : sel ? 'rgba(60,40,0,0.9)' : 'rgba(8,12,24,0.88)' });
        text(o, 490, by + 18, { max: 410, size: 24, color: s.phase === 'done' && !right ? '#667' : '#fff', weight: 'normal' });
      });
    }
    // Artemis talking
    drawArtemis(56, H - 60, 0.75, t);
    panel(110, H - 104, W - 140, 90, { stroke: '#6ef3ff' });
    text('ARTEMIS', 130, H - 96, { size: 18, color: '#6ef3ff' });
    { const f = fitWrap(s.artemis, W - 190, 22, 2); f.lines.slice(0, 2).forEach((l, i) => text(l, 130, H - 72 + i * (f.size + 4), { size: f.size, weight: 'normal', max: W - 170 })); }
    if (s.phase === 'done' && (t * 2 % 1) < 0.6) text('▶ ' + Input.btn('confirm'), W - 50, H - 46, { size: 20, color: '#ffd04a', align: 'right' });
  };
  return s;
};

// ---------- THE DEADLINE ----------
function drawDays(x, y, days, label = 'PRISON SHIP REACHES SECULARIS 7 IN') {
  panel(x, y, 420, 96, { stroke: '#6ef3ff' });
  text(label, x + 210, y + 12, { max: 390, size: 17, align: 'center', color: '#6ef3ff' });
  text(days + (days === 1 ? ' DAY' : ' DAYS'), x + 210, y + 40, { max: 390, size: 40, align: 'center', color: '#fff' });
}
SCENES.deadline = () => {
  const s = { t: 0, calc: -1, result: false };
  ARTEMIS_MOOD = 'solid';
  s.dlg = new Dialogue([
    { who: 'ASH', text: "They're alive. All three of them. And they're on a prison ship... heading for an ice planet." },
    { who: 'ARTEMIS', mood: 'holo', text: 'A cold prison world... the Grainwraiths only have one that cold. Secularis 7.' },
    { who: 'ARTEMIS', text: 'Let me work it out. Our position, the prison ship\'s course, the known travel times from Earth to Secularis 7...', fn: () => { s.calc = 0; } },
    { who: 'ARTEMIS', mood: 'glitch', text: 'Got it. The prison ship reaches Secularis 7 in nine days.', fn: () => { s.result = true; Sfx.alarm(); } },
    { who: 'ARTEMIS', mood: 'holo', text: "Once they land, they'll be locked away under the ice. We have to catch that ship before it gets there." },
    { who: 'ASH', text: 'Then we jump after them. Right now.' },
    { who: 'ARTEMIS', text: "With a jammed cog? We can't switch to travel mode, so no jump drive. Without it we'd get there in about four months." },
    { who: 'ASH', text: "Wait. The Moon. After the Moon War, the navy took over the rebels' old bases on the dark side and turned one into a repair base. I was stationed there." },
    { who: 'ARTEMIS', text: "It's been abandoned for years, but it's close enough to limp to, even like this. And navy repair bases always kept spare transformation cogs." },
    { who: 'ASH', text: "Then we're going to get it. Hang on, kids. I'm coming." },
    { who: 'ARTEMIS', mood: 'solid', text: "Setting course for the dark side of the Moon. Don't worry, I won't tell anyone you got a bit teary." },
  ], () => { s.card = 0; Sfx.good(); });
  s.update = dt => {
    s.t += dt;
    if (s.calc >= 0) s.calc += dt;
    if (s.card != null) {
      s.card += dt;
      if (s.card > 0.6 && (Input.pressed('confirm') || Input.mouse.clicked)) { Game.state.daysLeft = 9; Game.go('quest1space'); }
      return;
    }
    s.dlg.update(dt);
  };
  s.draw = () => {
    const t = s.t;
    ctx.fillStyle = '#040810'; ctx.fillRect(0, 0, W, H);
    // star map
    ctx.strokeStyle = 'rgba(110,243,255,0.1)';
    for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const E = { x: 180, y: 220 }, S7 = { x: 800, y: 120 }, US = { x: 260, y: 300 }, F = { x: 250, y: 170 };
    drawEarth(E.x, E.y, 34, 0.5, t); text('EARTH', E.x, E.y + 42, { size: 16, align: 'center', color: '#9fd0ff' });
    drawPlanet(S7.x, S7.y, 30, '#e8f6ff', '#5a8ab0'); text('SECULARIS 7', S7.x, S7.y + 38, { size: 16, align: 'center', color: '#bfe8ff' });
    ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.arc(US.x, US.y, 7, 0, 7); ctx.fill(); text('RED COMET', US.x - 10, US.y + 10, { size: 14, align: 'right', color: '#ff6a6a' });
    if (s.calc >= 0) {
      const k = Math.min(1, s.calc / 2.5);
      ctx.setLineDash([8, 8]); ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(E.x, E.y); ctx.lineTo(lerp(E.x, S7.x, k), lerp(E.y, S7.y, k)); ctx.stroke();
      ctx.setLineDash([]);
      const px = lerp(E.x, S7.x, Math.min(k, 0.18)), py = lerp(E.y, S7.y, Math.min(k, 0.18));
      ctx.fillStyle = '#ffb347'; ctx.fillRect(px - 5, py - 5, 10, 10);
      text('PRISON SHIP', px, py - 26, { size: 14, align: 'center', color: '#ffb347' });
      if (!s.result) {
        const n = ((t * 30) | 0) % 97;
        text('CALCULATING... ' + n, W / 2 + 140, 300, { size: 24, align: 'center', color: '#6ef3ff' });
      }
    }
    if (s.dlg.i >= 7 || s.card != null) {
      drawMoon(F.x, F.y, 12); text('MOON', F.x - 18, F.y - 8, { size: 14, align: 'right', color: '#d8d8d4' });
    }
    if (s.result) drawDays(W - 570, 230, 9);
    drawArtemis(W - 120, 220, 0.6, t);
    if (s.card != null) {
      ctx.fillStyle = `rgba(0,0,0,${Math.min(0.75, s.card)})`; ctx.fillRect(0, 0, W, H);
      panel(160, 120, W - 320, 280, { stroke: '#ffd04a' });
      text('NEW QUEST', W / 2, 142, { max: W - 380, size: 22, align: 'center', color: '#ffd04a' });
      text('QUEST 1: THE BROKEN COG', W / 2, 176, { max: W - 380, size: 40, align: 'center' });
      text('Find a spare cog at the old navy base', W / 2, 236, { max: W - 380, size: 26, align: 'center', color: '#ffd9a0', weight: 'normal' });
      text('on the dark side of the Moon, and fix the Red Comet.', W / 2, 270, { max: W - 380, size: 26, align: 'center', color: '#ffd9a0', weight: 'normal' });
      text('Days only pass when you finish a story quest.', W / 2, 320, { max: W - 380, size: 20, align: 'center', color: '#8fb', weight: 'normal' });
      if ((t * 2 % 1) < 0.6) text('▶ ' + Input.btn('confirm'), W / 2, 356, { size: 22, align: 'center', color: '#ffd04a' });
    } else s.dlg.draw();
  };
  return s;
};

// ---------- QUEST 1: space fight above the dark side of the Moon ----------
SCENES.quest1space = () => new SpaceBattle({
  goalKills: 8, maxEnemies: 3, planet: 'moon',
  title: 'DARK SIDE OF THE MOON', subtitle: 'Quest 1: The Broken Cog',
  comms: [
    { t: 1.5, who: 'ARTEMIS', text: "Duster patrol over the Moon. They've seen us. We're stuck in battle mode anyway, so let's use it." },
    { t: 7, who: 'ARTEMIS', text: 'Their shots are slow. Shoot them down, or barrel roll out of the way with ' + Input.btn('boost') + '.' },
    { t: 20, who: 'ARTEMIS', text: 'Keep going! The landing zone is right below them.' },
  ],
  onWin: () => Game.go('landing'),
});

// the cockpit view near the Moon's surface: alt = height above the base, pitch < 0 looks down
function moonGround(alt, pitch, roll, speed) {
  const z = 600;   // far enough ahead that the base sits above the dash, not behind it
  return { yaw: 0, pitch, roll, speed, shield: 0.85, mood: 'holo', mode: 0, ground: { p: [0, -alt, z] }, base: { p: [0, -alt, z] } };
}

// ---------- ON FOOT: from the landing pad, across the dust, into the hangar (first person, 3D only) ----------
SCENES.surface = () => {
  const s = { t: 0, x: -8.5, z: -40, pa: Math.PI / 2 - 0.15, pitch: -0.05, bob: 0, walk: 0, open: 0, fade: 0, msg: null, msgT: 0, said: {} };
  const say = (k, txt, dur = 5) => { if (s.said[k]) return; s.said[k] = true; s.msg = txt; s.msgT = dur; Sfx.tone(1300, 0.05, 'sine', 0.05); };
  s.lock = true;
  s.enter = () => { Input.wantLock = true; Sfx.noise(1.2, 0.08, 200, 600); };
  s.exit = () => releaseLock();
  s.update = dt => {
    s.t += dt; s.msgT -= dt;
    if (!use3D()) { Game.go('dungeon'); return; }
    if (s.t > 0.6) say('out', "Suit seal is green. Low gravity out here, so mind your step. The hangar into the old repair base is straight ahead.", 6);
    if (s.fade > 0) { s.fade += dt / 0.9; if (s.fade >= 1) Game.go('dungeon'); return; }
    const m = Input.move(), l = Input.look();
    s.pa += Input.mouse.dx * 0.0028 + l.x * 2.6 * dt;
    s.pitch = clamp(s.pitch - Input.mouse.dy * 0.002 - l.y * 1.6 * dt, -0.6, 0.5);
    const ca = Math.cos(s.pa), sa = Math.sin(s.pa), sp = 3.4 * dt, fwd = -m.y, side = m.x;
    let nx = s.x + (ca * fwd - sa * side) * sp, nz = s.z + (sa * fwd + ca * side) * sp;
    // keep to the open ground in front of the base; the hangar's walls, the parked ship
    nx = clamp(nx, -30, 30); nz = clamp(nz, -62, -9.6);
    if (nz > -22.5 && Math.abs(nx) > 9.6) { if (s.z <= -22.5) nz = -22.5; else nx = clamp(nx, -9.6, 9.6); }
    const dx = nx - 0, dz = nz + 42.4, d = Math.hypot(dx, dz * 1.6);
    if (d < 7.5) { const k = 7.5 / Math.max(d, 0.01); nx = dx * k; nz = -42.4 + dz * k; }
    s.walk = Math.hypot(nx - s.x, nz - s.z) / Math.max(dt, 1e-3);
    s.x = nx; s.z = nz;
    if (s.walk > 0.5) { s.bob += dt * 5.5; if (Math.sin(s.bob) > 0.98) Sfx.tone(90, 0.06, 'sine', 0.03); }   // slow, bouncy Moon steps
    if (s.z > -26) say('door', "Inner doors are on emergency power... there. In you go, Ash.", 4);
    s.open = clamp(s.open + (s.z > -24 ? dt / 1.4 : -dt / 1.4), 0, 1);
    if (s.z > -10.2 && s.open > 0.9) s.fade = 0.001;
  };
  s.gl3d = () => {
    const onPad = Math.hypot(s.x, s.z + 42.4) < 13.6 ? 0.74 : 0;   // the landing pad is a low platform
    s.eye = (s.eye == null ? onPad : s.eye + (onPad - s.eye) * 0.2);
    return ['surface', { x: s.x, z: s.z, pa: s.pa, pitch: s.pitch, step: s.bob, bob: s.eye + Math.abs(Math.sin(s.bob)) * 0.09, open: s.open }];
  };
  s.draw = () => {
    panel(W - 420, 16, 404, 50, { stroke: '#ffd04a' });
    text('▸ Walk into the repair base hangar', W - 404, 30, { max: 372, size: 19, color: '#ffe9a8' });
    if (s.t < 8) text(Input.btn('move') + ' walk   ' + Input.btn('look') + ' look', W / 2, H - 40, { size: 18, align: 'center', color: '#aab4c0' });
    if (s.msg && s.msgT > 0) {
      drawArtemis(56, 170, 0.6, s.t);
      const lines = wrapLines(s.msg, 540, 22, 'normal');
      panel(100, 100, 580, 40 + lines.length * 26, { stroke: '#6ef3ff' });
      text('ARTEMIS', 118, 108, { size: 17, color: '#6ef3ff' });
      lines.forEach((l, i) => text(l, 118, 132 + i * 26, { size: 22, weight: 'normal' }));
    }
    // a faint helmet visor edge
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.55, W / 2, H / 2, H * 1.05); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (s.fade > 0) { ctx.fillStyle = `rgba(255,190,120,${Math.min(1, s.fade)})`; ctx.fillRect(0, 0, W, H); }
  };
  return s;
};

// ---------- LANDING on the dark side of the Moon (no air: black sky, grey dust) ----------
SCENES.landing = () => {
  const s = { t: 0 };
  s.dlg = null;
  s.enter = () => Sfx.noise(5, 0.15, 300, 1200);
  s.update = dt => {
    s.t += dt;
    if (s.t > 5 && !s.dlg) s.dlg = new Dialogue([
      { who: 'ARTEMIS', text: "Touchdown. The repair base entrance is just ahead. Nobody's been down there since the Moon War... supposedly." },
      { who: 'ARTEMIS', text: "Watch for sand where sand shouldn't be. Grainwraiths can scatter on the wind and pull themselves back together somewhere else." },
      { who: 'ARTEMIS', text: "And they can look human for a little while. If someone seems friendly, be careful. I'll be in your ear the whole time." },
    ], () => Game.go(use3D() ? 'surface' : 'dungeon'));   // in 3D, climb out and walk to the base (Ryan's son's idea)
    if (s.dlg) s.dlg.update(dt);
    else if (s.t > 0.5 && (Input.pressed('confirm') || Input.mouse.clicked)) s.t = 5;
  };
  // 3D: drop toward the real Moon surface and the old base's domes, from the cockpit
  s.gl3d = () => {
    const k = ease(Math.min(1, s.t / 5)), alt = lerp(520, 14, k);
    return ['cockpit', moonGround(alt, lerp(-0.5, -0.2, k), Math.sin(s.t * 3) * 0.02, lerp(160, 0, k))];
  };
  s.draw = () => {
    const k = Math.min(1, s.t / 5);
    if (use3D()) { text('LANDING: DARK SIDE OF THE MOON', W / 2, 60, { size: 34, align: 'center' }); if (s.dlg) s.dlg.draw(); return; }
    // no air on the Moon: the sky stays black and starry
    ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, W, H);
    Cam.yaw = 0; Cam.pitch = 0; Cam.roll = Math.sin(s.t * 3) * 0.02;
    drawStars(s.t);
    // grey cratered ground rising up, with the old rebel base's domes and towers
    const gy = lerp(H + 200, H - 170, k);
    ctx.fillStyle = '#6e6e6a'; ctx.fillRect(0, gy, W, H);
    ctx.fillStyle = '#55554f';
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse((i * 131) % W, gy + 20 + (i * 37 % 60), 30 + i % 3 * 14, 7, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#3d4248';
    for (let i = 0; i < 5; i++) { const x = 120 + i * 180; ctx.beginPath(); ctx.arc(x, gy, 46 * k, Math.PI, 0); ctx.fill(); ctx.fillRect(x + 50, gy - 70 * k, 14, 70 * k); }
    ctx.fillStyle = (s.t * 2 % 1) < 0.5 ? '#ff3b3b' : '#601010';
    for (let i = 0; i < 5; i++) ctx.fillRect(120 + i * 180 + 52, gy - 74 * k, 10, 5);
    // dust kicked up by the thrusters
    for (let i = 0; i < 30; i++) { ctx.fillStyle = 'rgba(200,200,195,0.12)'; ctx.fillRect((i * 97 + s.t * 200) % W, gy - 20 - (i * 13 % 50) * k, 26, 3); }
    drawCockpit({ t: s.t, shield: 0.8, warning: false });
    text('LANDING: DARK SIDE OF THE MOON', W / 2, 60, { size: 34, align: 'center' });
    if (s.dlg) s.dlg.draw();
  };
  return s;
};

// ---------- FLY OUT with the spare cog ----------
SCENES.flyout = () => {
  const s = { t: 0 };
  s.dlg = new Dialogue([
    { who: 'ARTEMIS', text: "You did it! The spare cog is aboard. Lifting off before any more sand shows up." },
    { who: 'ASH', text: 'Get us out of here, Artemis.' },
    { who: 'ARTEMIS', text: 'Already on it. Next stop: a nice quiet spot to fit that cog.' },
  ], () => Game.go('ending'));
  s.update = dt => { s.t += dt; s.dlg.update(dt); };
  s.gl3d = () => {
    const k = ease(Math.min(1, s.t / 6)), st = moonGround(lerp(14, 1400, k), lerp(-0.2, 0.45, k), 0, lerp(0, 300, k));
    st.earth = { p: [-300, 1500, 2600], r: 420 };   // Earth hanging over the horizon as you climb out
    return ['cockpit', st];
  };
  s.draw = () => {
    if (use3D()) { s.dlg.draw(); return; }
    const k = Math.min(1, s.t / 6);
    ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, W, H);
    Cam.yaw = 0; Cam.pitch = 0; Cam.roll = 0;
    drawStars(s.t);
    const gy = lerp(H - 170, H + 300, k);
    ctx.fillStyle = '#6e6e6a'; ctx.fillRect(0, gy, W, H);
    ctx.fillStyle = '#3d4248';
    for (let i = 0; i < 5; i++) { const x = 120 + i * 180; ctx.beginPath(); ctx.arc(x, gy, 46, Math.PI, 0); ctx.fill(); }
    drawCockpit({ t: s.t, shield: 0.9, transform: 'COG: NEEDS FITTING', transformColor: '#ffd04a' });
    s.dlg.draw();
  };
  return s;
};

// ---------- ENDING: fix the cog, transform, jump ----------
SCENES.ending = () => {
  const s = { t: 0, step: 'fit', fit: 0, wing: 0, wingTarget: 0, jump: 0, hold: 0 };
  ARTEMIS_MOOD = 'holo';
  s.enter = () => Sfx.startHum(60, 0.03);
  s.exit = () => Sfx.stopHum();
  s.say = 'Swapping the jammed cog for the spare from the repair base...';
  s.update = dt => {
    s.t += dt; s.talkT = Math.max(0, (s.talkT || 0) - dt);
    const wt = use3D() ? 3.2 : 1.1;   // the 3D model's 5-step transformation needs a little longer
    s.wing += clamp(s.wingTarget - s.wing, -dt / wt, dt / wt);
    if (s.step === 'fit') {
      s.fit += dt / 4;
      if ((s.t * 6 | 0) % 2 === 0 && Math.random() < 0.1) Sfx.tone(rand(200, 600), 0.05, 'square', 0.04);
      if (s.fit >= 1) { s.step = 'transform'; Sfx.good(); s.talkT = 3; s.move = 'Wave'; s.say = `Cog repaired! Press ${Input.btn('transform')} to TRANSFORM into travel mode.`; }
    } else if (s.step === 'transform') {
      if (Input.pressed('transform') || (Input.lastDevice === 'pad' && Input.pressed('confirm') && false)) {
        s.wingTarget = 1; Sfx.transform(); s.step = 'transforming'; s.tt = 0;
      }
    } else if (s.step === 'transforming') {
      s.tt += dt;
      if (s.tt > (use3D() ? 3.4 : 1.4)) { s.step = 'ready'; s.talkT = 4; s.move = 'Cheer'; s.say = `Travel mode! Wings back, guns away, jump drive online. Hold ${Input.btn('confirm')} to JUMP. (${Input.btn('transform')} switches modes.)`; }
    } else if (s.step === 'ready') {
      if (Input.pressed('transform')) { s.wingTarget = s.wingTarget ? 0 : 1; Sfx.transform(); }
      const canJump = s.wingTarget === 1 && Math.abs(s.wing - 1) < 0.01;
      if (Input.held('confirm') || Input.mouse.down) {
        if (canJump) s.hold += dt; else if (Input.pressed('confirm') || Input.mouse.clicked) { Sfx.bad(); s.say = "Can't jump in battle mode! Press " + Input.btn('transform') + ' to switch to travel mode.'; }
      } else s.hold = Math.max(0, s.hold - dt * 2);
      if (s.hold > 1.2) { s.step = 'jump'; Sfx.jump(); s.jt = 0; }
    } else if (s.step === 'jump') {
      s.jt += dt;
      if (s.jt > 3.2) {
        Game.state.day = 3; Game.state.daysLeft = 7; Game.state.hasEngine = true;
        Game.go('complete');
      }
    }
  };
  // 3D: the real Red Comet, so the transformation plays on the actual model
  s.gl3d = () => {
    if (s.step === 'jump') return null;
    const t = s.t, sh = s.step === 'transforming' ? 0.04 : 0;
    return ['comet', {
      pos: GFX.plane(W / 2 - 120 + rand(-sh, sh) * 60, 270 + Math.sin(t * 0.8) * 6), rot: [0.42 + Math.sin(t * 0.4) * 0.03, 0.85 + Math.sin(t * 0.25) * 0.12, 0.2 + rand(-sh, sh)], scale: 1.6, mode: ease(s.wing),
      moon: { p: GFX.plane(W - 140, 120, -400), r: 70 * GFX.planeScale(-400) },
      earth: { p: GFX.plane(-200, 640, -900), r: 520 * GFX.planeScale(-900) },
      cam: GFX.planeCam,
      // the ship is fixed: Artemis appears as a full 3D hologram
      artemis: s.step !== 'fit' ? { x: 96, y: H - 116, h: 250, emotion: 'happy', talking: s.talkT > 0, move: s.move } : null,
    }];
  };
  s.draw = () => {
    const t = s.t, g3 = use3D() && s.step !== 'jump';
    if (!g3) { ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, W, H); }
    Cam.yaw = t * 0.01; Cam.pitch = 0; Cam.roll = 0;
    if (s.step === 'jump') {
      // hyperspace streaks
      const k = Math.min(1, s.jt / 1.5);
      for (const st of STARS) {
        const p = Cam.project(st.x * 1000, st.y * 1000, Math.abs(st.z) * 1000 + 50);
        if (!p) continue;
        const dx = p.x - W / 2, dy = p.y - H / 2;
        ctx.strokeStyle = `rgba(${180 + st.b * 75},${200 + st.b * 55},255,0.9)`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + dx * k * 3, p.y + dy * k * 3); ctx.stroke();
      }
      if (s.jt > 2.2) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, (s.jt - 2.2))})`; ctx.fillRect(0, 0, W, H); }
      return;
    }
    const shake = s.step === 'transforming' ? 3 : 0;
    if (!g3) drawStars(t);
    if (!g3) drawMoon(820, 120, 60);
    if (!g3) drawRedComet(W / 2 - 120 + rand(-shake, shake), 270, 1.35, ease(s.wing), t, s.step === 'jump' ? 2 : 0.7 + s.hold);
    // mode label
    text(s.wing > 0.5 ? 'TRAVEL MODE' : 'BATTLE MODE', W / 2 - 120, 30, { size: 30, align: 'center', color: s.wing > 0.5 ? '#6ef3ff' : '#ff6a6a' });
    // cog fitting bar
    if (s.step === 'fit') {
      panel(W - 360, 160, 320, 100, { stroke: '#ffd04a' });
      text('FITTING NEW COG', W - 340, 174, { max: 280, size: 20, color: '#ffd04a' });
      ctx.fillStyle = '#222'; ctx.fillRect(W - 340, 210, 280, 24);
      ctx.fillStyle = '#ffd04a'; ctx.fillRect(W - 340, 210, 280 * s.fit, 24);
      // spinning cog
      ctx.save(); ctx.translate(W - 200, 330); ctx.rotate(t * 2 * s.fit);
      ctx.fillStyle = '#888';
      for (let i = 0; i < 10; i++) { ctx.rotate(Math.PI / 5); ctx.fillRect(-8, -50, 16, 20); }
      ctx.beginPath(); ctx.arc(0, 0, 38, 0, 7); ctx.fill(); ctx.fillStyle = '#02030a'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
      ctx.restore();
    }
    if (s.step === 'ready' && s.wingTarget === 1) {
      panel(W - 360, 180, 320, 90, { stroke: '#6ef3ff' });
      text('JUMP DRIVE', W - 340, 192, { max: 280, size: 20, color: '#6ef3ff' });
      ctx.fillStyle = '#123'; ctx.fillRect(W - 340, 226, 280, 24);
      ctx.fillStyle = '#6ef3ff'; ctx.fillRect(W - 340, 226, 280 * Math.min(1, s.hold / 1.2), 24);
    }
    if (!(g3 && GFX.artemis3d && s.step !== 'fit')) drawArtemis(90, H - 40, 0.55, t);   // 2D card until the ship is fixed
    panel(140, H - 112, W - 170, 96, { stroke: '#6ef3ff' });
    text('ARTEMIS', 160, H - 104, { size: 18, color: '#6ef3ff' });
    { const f = fitWrap(s.say, W - 220, 22, 2); f.lines.slice(0, 2).forEach((l, i) => text(l, 160, H - 80 + i * (f.size + 6), { size: f.size, weight: 'normal', max: W - 200 })); }
  };
  return s;
};

SCENES.complete = () => {
  const s = { t: 0 };
  s.enter = () => Sfx.good();
  s.update = dt => {
    s.t += dt;
    if (s.t > 1.5 && (Input.pressed('confirm') || Input.mouse.clicked)) Game.go('title');
  };
  s.draw = () => {
    const t = s.t;
    ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, W, H);
    Cam.yaw = t * 0.02; Cam.pitch = 0; drawStars(t);
    text('QUEST 1 COMPLETE!', W / 2, 50, { size: 54, align: 'center', color: '#ffd04a' });
    text('The Red Comet can transform and jump again.', W / 2, 124, { size: 26, align: 'center', weight: 'normal' });
    panel(W / 2 - 220, 170, 440, 70, { stroke: '#ffd04a' });
    const dayShown = t < 1.2 ? 1 : 3;
    text(`DAY ${dayShown}`, W / 2, 186, { max: 400, size: 36, align: 'center' });
    drawDays(W / 2 - 210, 260, t < 1.2 ? 9 : 7);
    text('NEXT: QUEST 2, RESCUE ON THE PRISON SHIP', W / 2, 380, { max: W - 60, size: 26, align: 'center', color: '#ff6a6a' });
    text('(coming in the next build)', W / 2, 414, { size: 22, align: 'center', color: '#aaa', weight: 'normal' });
    text('Thanks for playtesting! Tell us what was fun and what to change.', W / 2, 460, { max: W - 60, size: 22, align: 'center', color: '#8fb', weight: 'normal' });
    if (t > 1.5 && (t * 2 % 1) < 0.6) text('▶ ' + Input.btn('confirm'), W / 2, H - 40, { size: 22, align: 'center', color: '#ffd04a' });
  };
  return s;
};
