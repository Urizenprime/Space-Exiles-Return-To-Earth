'use strict';
// ============================================================
//  SPACE BATTLE (seen from inside the Red Comet's cockpit)
// ============================================================

class SpaceBattle {
  constructor(opt) {
    this.o = Object.assign({
      goalKills: 8, maxEnemies: 4, allies: false, capital: false, planet: 'earth',
      title: '', subtitle: '', comms: [], scripted: null, onWin: () => {}, objective: 'Destroy the Duster fighters',
    }, opt);
    this.t = 0; this.kills = 0; this.shield = 1; this.lastHit = -10; this.enemies = []; this.shots = []; this.bolts = [];
    this.allies = []; this.fireCd = 0; this.gun = 0; this.roll = 0; this.rollCd = 0; this.hurtFlash = 0;
    this.parts = new Particles(); this.comms = new Comms(); this.ended = false; this.white = 0; this.black = 0;
    this.capHurt = 0; this.capGone = false; this.starsZ = [];
    for (let i = 0; i < 90; i++) this.starsZ.push({ x: rand(-600, 600), y: rand(-400, 400), z: rand(10, 900) });
    Cam.yaw = 0; Cam.pitch = 0; Cam.roll = 0;
    for (let i = 0; i < this.o.maxEnemies; i++) this.spawn(true);
    if (this.o.allies) for (let i = 0; i < 4; i++) this.allies.push({ x: rand(-500, 500), y: rand(-200, 200), z: rand(400, 900), ph: rand(0, 7), sp: rand(0.3, 0.6) });
    this.timeline = new Timeline(this.o.comms.map(c => ({ t: c.t, fn: () => c.fn ? c.fn(this) : this.comms.say(c.who, c.text, c.dur || 3.8) })));
  }
  enter() { Input.wantLock = true; Sfx.startHum(48, 0.035); }
  exit() { releaseLock(); Sfx.stopHum(); }

  spawn(initial = false) {
    const z = initial ? rand(700, 1300) : rand(1100, 1500);
    this.enemies.push({
      x: rand(-500, 500), y: rand(-260, 260), z, hp: 2, t: rand(0, 6), flash: 0,
      ax: rand(-320, 320), ay: use3D() ? rand(-40, 190) : rand(-170, 170), az: rand(260, 460), phase: 'in', life: 0, fireT: rand(1.5, 3.5), w: rand(0.6, 1.3),
    });
  }

  update(dt) {
    this.t += dt;
    this.timeline.update(dt);
    this.comms.update(dt);
    this.parts.update(dt);
    if (this.o.scripted) this.o.scripted(this, dt);
    const frozen = this.ended;

    // ---- steering ----
    if (!frozen) {
      const m = Input.move(), l = Input.look();
      const sx = m.x + l.x, sy = m.y + l.y;
      Cam.yaw += clamp(sx, -1, 1) * 1.5 * dt + Input.mouse.dx * 0.0022;
      Cam.pitch -= clamp(sy, -1, 1) * 1.2 * dt + Input.mouse.dy * 0.0022;
      Cam.yaw = clamp(Cam.yaw, -0.85, 0.85);
      Cam.pitch = clamp(Cam.pitch, -0.5, 0.5);
      // barrel roll dodge
      this.rollCd -= dt;
      if (Input.pressed('boost') && this.rollCd <= 0) { this.roll = 0.0001; this.rollCd = 1.3; Sfx.noise(0.5, 0.12, 800, 3000); }
      // fire
      this.fireCd -= dt;
      if (Input.held('fire') && this.fireCd <= 0) { this.fire(); this.fireCd = 0.15; }
    }
    if (this.roll > 0) { this.roll += dt / 0.55; if (this.roll >= 1) this.roll = 0; }
    Cam.roll = this.roll > 0 ? ease(this.roll) * Math.PI * 2 : 0;

    // ---- shake ----
    const shake = Math.max(this.hurtFlash * 10, this.white * 22);
    Cam.shakeX = rand(-shake, shake); Cam.shakeY = rand(-shake, shake);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2);

    // ---- speed stars ----
    for (const s of this.starsZ) { s.z -= dt * 260; if (s.z < 10) { s.z += 900; s.x = rand(-600, 600); s.y = rand(-400, 400); } }

    // ---- enemies ----
    for (const e of this.enemies) {
      e.t += dt; e.life += dt; e.flash = Math.max(0, e.flash - dt * 6);
      if (e.phase === 'in') {
        e.x = lerp(e.x, e.ax, dt * 0.7); e.y = lerp(e.y, e.ay, dt * 0.7); e.z = lerp(e.z, e.az, dt * 0.6);
        if (Math.abs(e.z - e.az) < 60) e.phase = 'fight';
      } else if (e.phase === 'fight') {
        e.x = e.ax + Math.sin(e.t * e.w) * 140; e.y = e.ay + Math.sin(e.t * e.w * 1.6) * 70; e.z = e.az + Math.sin(e.t * 0.5) * 60;
        e.fireT -= dt;
        if (e.fireT <= 0 && !frozen) { this.enemyFire(e); e.fireT = rand(2.2, 4.2); }
        if (e.life > rand(9, 30)) e.phase = 'out';
      } else {
        e.z -= dt * 500; e.x += Math.sign(e.x || 1) * dt * 200;
        if (e.z < 0) { e.dead = true; e.respawn = true; }
      }
    }
    this.enemies = this.enemies.filter(e => !e.dead);
    const want = this.o.maxEnemies;
    if (!frozen && this.kills < this.o.goalKills) {
      const left = this.o.goalKills - this.kills;
      while (this.enemies.length < Math.min(want, left)) this.spawn();
    }

    // ---- enemy shots ----
    for (const s of this.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.t += dt;
      if (s.z < 30) {
        s.dead = true;
        const missBy = Math.hypot(s.x, s.y);
        if (this.roll > 0 || missBy > 40) continue;   // dodged
        this.damage(0.12);
      }
    }
    this.shots = this.shots.filter(s => !s.dead);
    for (const b of this.bolts) b.t += dt;
    this.bolts = this.bolts.filter(b => b.t < b.dur);

    // ---- shields ----
    if (this.t - this.lastHit > 2.5) this.shield = Math.min(1, this.shield + dt * 0.05);

    // ---- allies ----
    for (const a of this.allies) { a.ph += dt * a.sp; a.x = Math.sin(a.ph) * 500; a.y = Math.cos(a.ph * 1.3) * 160; a.z = 700 + Math.cos(a.ph) * 250; }

    // ---- win ----
    if (!this.ended && this.kills >= this.o.goalKills && !this.o.noKillWin) {
      this.ended = true;
      this.winT = 0;
    }
    if (this.ended && !this.o.noKillWin && this.winT != null) {
      this.winT += dt;
      if (this.winT > 2.2 && !this.didWin) { this.didWin = true; this.o.onWin(); }
    }
  }

  // what the 3D cockpit view should show this frame
  gl3d() {
    const o = this.o, f = Cam.f || 520;
    const st = {
      yaw: Cam.yaw + (Cam.shakeX || 0) / f * 0.5, pitch: Cam.pitch + (Cam.shakeY || 0) / f * 0.5, roll: Cam.roll,
      speed: this.ended && this.white > 0 ? 60 : 260, shield: clamp(this.shield, 0, 1),
      mood: this.shield < 0.35 || o.warning || this.capHurt > 0 ? 'glitch' : (typeof ARTEMIS_MOOD !== 'undefined' ? ARTEMIS_MOOD : 'holo'),
      mode: 0, glance: !this.ended && Input.held('glance'),
    };
    if (o.planet === 'earth') st.earth = { p: [-150, -700, 1300], r: 900 };
    if (o.planet === 'moon') st.moon = { p: [700, -420, 1600], r: 560 };
    if (o.capital) st.aurora = { p: [-380, 130, 1300], scale: 1.5, gone: this.capGone, boom: this.boomT != null ? this.boomT / 1.6 : 0, hurt: this.capHurt };
    if (this.allies.length) st.allies = this.allies.map(a => ({ x: a.x, y: a.y, z: a.z, ph: a.ph }));
    st.dusters = this.enemies.map(e => ({ x: e.x, y: e.y, z: e.z, phase: e.phase, t: e.t, flash: e.flash }));
    st.shots = this.shots.map(s => ({ x: s.x, y: s.y, z: s.z }));
    // our lasers leave the wing cannons outside the cockpit (drawn in 3D)
    st.lasers = this.bolts.map(b => ({ k: b.t / b.dur, side: b.gun ? 1 : -1, tgt: b.tgt ? [b.tgt.x, b.tgt.y, b.tgt.z] : null }));
    return ['cockpit', st];
  }

  damage(n) {
    this.shield -= n; this.lastHit = this.t; this.hurtFlash = 1; Sfx.hurt();
    if (this.shield <= 0) {
      this.shield = 0.6;
      this.comms.say('ARTEMIS', 'Shields down! Emergency reboot... done. Try the barrel roll, Ash: ' + Input.btn('boost') + '.', 4);
    }
  }

  // the 3D cockpit has a wider view, so the Dusters are drawn a bit bigger to stay easy to hit
  dusterSize() { return use3D() ? 95 : 70; }

  enemyFire(e) {
    const tx = rand(-30, 30), ty = rand(-30, 30);
    const dx = tx - e.x, dy = ty - e.y, dz = 0 - e.z, d = Math.hypot(dx, dy, dz);
    const sp = 330;
    this.shots.push({ x: e.x, y: e.y, z: e.z, vx: dx / d * sp, vy: dy / d * sp, vz: dz / d * sp, t: 0 });
    Sfx.enemyShot();
  }

  fire() {
    Sfx.laser();
    this.gun = 1 - this.gun;
    // find a target near the crosshair
    let best = null, bestZ = 1e9, bestP = null;
    const check = (obj, radius, kind) => {
      const p = Cam.project(obj.x, obj.y, obj.z);
      if (!p) return;
      const size = radius * Cam.f / p.z;
      const d = Math.hypot(p.x - Cam.cx, p.y - Cam.cy);
      if (d < size * 0.7 + 28 && p.z < bestZ) { best = { obj, kind }; bestZ = p.z; bestP = p; }
    };
    for (const e of this.enemies) if (e.phase !== 'out' || e.z > 80) check(e, this.dusterSize(), 'enemy');
    for (const s of this.shots) check(s, 30, 'shot');
    const gx = this.gun ? W - 210 : 210, gy = H - 150;
    const tx = bestP ? bestP.x : Cam.cx, ty = bestP ? bestP.y : Cam.cy;
    this.bolts.push({ x0: gx, y0: gy, x1: tx, y1: ty, t: 0, dur: use3D() ? 0.16 : 0.12, gun: this.gun, tgt: best ? best.obj : null });
    if (!best) return;
    if (best.kind === 'shot') { best.obj.dead = true; this.parts.burst(tx, ty, 10, { colors: ['#ffb347', '#fff'], max: 120 }); Sfx.hit(); return; }
    const e = best.obj;
    e.hp--; e.flash = 1; Sfx.hit();
    if (e.hp <= 0) {
      e.dead = true; this.kills++; Sfx.boom();
      this.parts.burst(tx, ty, 40, { colors: ['#ffb347', '#ffe08a', '#c9a265', '#fff'], max: 300, size: 8 });
      this.parts.burst(tx, ty, 25, { colors: ['#c9a265', '#a8834e'], max: 90, size: 4, life: 2 }); // sand
    }
  }

  drawWorld() {
    const t = this.t, g3 = use3D();
    if (!g3) this.drawBackdrop2D(t);
    this.drawFighters(t, g3);
  }

  // the older 2D picture: used only when the 3D view can't run
  drawBackdrop2D(t) {
    ctx.fillStyle = '#02030a'; ctx.fillRect(0, 0, W, H);
    drawStars(t);
    // planet
    if (this.o.planet === 'earth') {
      const p = Cam.project(-150, -900, 1100);
      if (p) drawEarth(p.x, p.y, 1100 * Cam.f / p.z * 0.75, this.o.sand || 0, t);
    } else if (this.o.planet === 'moon') {
      const p = Cam.project(250, -300, 1300);
      if (p) drawMoon(p.x, p.y, 520 * Cam.f / p.z);
    }
    // speed streaks
    ctx.strokeStyle = 'rgba(180,200,255,0.35)'; ctx.lineWidth = 1;
    for (const s of this.starsZ) {
      const a = Cam.project(s.x, s.y, s.z), b = Cam.project(s.x, s.y, s.z + 30);
      if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    // the Aurora
    if (this.o.capital && !this.capGone) {
      const p = Cam.project(-350, 120, 1500);
      if (p) drawCapital(p.x, p.y, 300 * Cam.f / p.z * 2.2, t, this.capHurt);
    }
  }

  // Dusters, their shots and the lasers (2D, lined up with the 3D view)
  drawFighters(t, g3) {
    // draw everything sorted far to near
    const items = [], ds = this.dusterSize();
    if (!g3) for (const a of this.allies) { const p = Cam.project(a.x, a.y, a.z); if (p) items.push({ z: p.z, d: () => drawAlly(p.x, p.y, 60 * Cam.f / p.z, t + a.ph) }); }
    if (!g3) for (const e of this.enemies) { const p = Cam.project(e.x, e.y, e.z); if (p) items.push({ z: p.z, d: () => drawDuster(p.x, p.y, ds * Cam.f / p.z, t + e.t, e.flash) }); }
    // a hit flashes a ring round the 3D Duster
    if (g3) for (const e of this.enemies) if (e.flash > 0) { const p = Cam.project(e.x, e.y, e.z); if (p) items.push({ z: p.z, d: () => { ctx.strokeStyle = `rgba(255,240,200,${e.flash})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, ds * Cam.f / p.z * 0.6, 0, 7); ctx.stroke(); } }); }
    // in 3D, anything below the glare shield is behind the dash
    ctx.save();
    if (g3 && GFX.dashTop) { ctx.beginPath(); ctx.rect(-50, -50, W + 100, GFX.dashTop + 50); ctx.clip(); }
    if (!g3) for (const s of this.shots) {
      const p = Cam.project(s.x, s.y, s.z);
      if (p) items.push({
        z: p.z, d: () => {
          const r = Math.max(3, 14 * Cam.f / p.z);
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2);
          g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#ffa23a'); g.addColorStop(1, 'rgba(255,120,30,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2, 0, 7); ctx.fill();
        }
      });
    }
    items.sort((a, b) => b.z - a.z).forEach(i => i.d());
    ctx.restore();
    // ally lasers for atmosphere
    if (this.allies.length && (t * 3 | 0) % 2 === 0) {
      const a = this.allies[(t * 1.7 | 0) % this.allies.length];
      const e = this.enemies[(t * 2.3 | 0) % Math.max(1, this.enemies.length)];
      if (a && e) {
        const p1 = Cam.project(a.x, a.y, a.z), p2 = Cam.project(e.x + 80, e.y, e.z);
        if (p1 && p2) { ctx.strokeStyle = 'rgba(120,255,150,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(lerp(p1.x, p2.x, 0.6), lerp(p1.y, p2.y, 0.6)); ctx.stroke(); }
      }
    }
    // our lasers (in 3D they are drawn by the 3D view, from the wing cannons)
    if (!g3) for (const b of this.bolts) {
      const k = b.t / b.dur;
      ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 5 * (1 - k) + 1; ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.moveTo(lerp(b.x0, b.x1, k * 0.6), lerp(b.y0, b.y1, k * 0.6)); ctx.lineTo(lerp(b.x0, b.x1, Math.min(1, k + 0.4)), lerp(b.y0, b.y1, Math.min(1, k + 0.4))); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    this.parts.draw();
  }

  draw() {
    const t = this.t;
    this.drawWorld();
    // crosshair
    if (!this.ended && !(use3D() && GFX.glance > 0.3)) {   // no crosshair while glancing down at the consoles
      ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(Cam.cx, Cam.cy, 20, 0, 7); ctx.moveTo(Cam.cx - 34, Cam.cy); ctx.lineTo(Cam.cx - 12, Cam.cy); ctx.moveTo(Cam.cx + 12, Cam.cy); ctx.lineTo(Cam.cx + 34, Cam.cy);
      ctx.moveTo(Cam.cx, Cam.cy - 34); ctx.lineTo(Cam.cx, Cam.cy - 12); ctx.moveTo(Cam.cx, Cam.cy + 12); ctx.lineTo(Cam.cx, Cam.cy + 34); ctx.stroke();
    }
    // cockpit (tilts with the barrel roll); the 3D view draws its own cockpit
    if (!use3D()) {
    ctx.save();
    if (Cam.roll) { ctx.translate(W / 2, H / 2); ctx.rotate(Math.sin(Cam.roll) * 0.08); ctx.translate(-W / 2, -H / 2); }
    ctx.translate(Cam.shakeX * 0.5, Cam.shakeY * 0.5);
    drawCockpit({ t, shield: clamp(this.shield, 0, 1), warning: this.shield < 0.35 || this.o.warning });
    ctx.restore();
    }
    // HUD
    if (!this.o.hideKills) {
      panel(W - 270, 20, 250, 70, { stroke: '#ff6a6a' });
      text('DUSTERS', W - 255, 28, { max: 220, size: 18, color: '#ffb347' });
      text(`${Math.min(this.kills, this.o.goalKills)} / ${this.o.goalKills}`, W - 255, 50, { size: 30 });
    }
    if (this.t < 7 && !this.ended) {
      const a = Math.min(1, (7 - this.t));
      ctx.globalAlpha = a;
      const pad = Input.lastDevice === 'pad';
      const lines = pad
        ? [Input.btn('move') + ' steer', Input.btn('fire') + ' fire lasers', Input.btn('boost') + ' barrel roll (dodge)', 'Hold ' + Input.btn('glance') + ' look at consoles']
        : [Input.btn('look') + ' or ' + Input.btn('move') + ' steer', Input.btn('fire') + ' fire lasers', Input.btn('boost') + ' barrel roll (dodge)', 'Hold ' + Input.btn('glance') + ' look at consoles'];
      panel(20, 170, 330, 166, { stroke: '#ffd04a' });
      lines.forEach((l, i) => text(l, 38, 184 + i * 36, { max: 296, size: 22, color: '#ffe9a8' }));
      ctx.globalAlpha = 1;
    }
    if (this.hurtFlash > 0) { ctx.fillStyle = `rgba(255,30,30,${this.hurtFlash * 0.3})`; ctx.fillRect(0, 0, W, H); }
    this.comms.draw();
    if (this.o.title && this.t < 4.5) {
      const a = Math.min(1, this.t, 4.5 - this.t);
      ctx.globalAlpha = a;
      text(this.o.title, W / 2 + 120, 120, { size: 44, align: 'center', color: '#fff' });
      text(this.o.subtitle, W / 2 + 120, 172, { size: 24, align: 'center', color: '#ffb347' });
      ctx.globalAlpha = 1;
    }
    if (this.white > 0) { ctx.fillStyle = `rgba(255,250,235,${Math.min(1, this.white)})`; ctx.fillRect(0, 0, W, H); }
    if (this.black > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, this.black)})`; ctx.fillRect(0, 0, W, H); }
  }
}
