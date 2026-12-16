'use strict';
// ============================================================
//  FIRST-PERSON DUNGEON: the abandoned navy repair base on the dark side
//  of the Moon (a rebel base captured in the Moon War)
//  (a ray-cast 3D view, drawn at low resolution for a
//   chunky pixel look, then scaled up cleanly)
// ============================================================

let RW = 480; const RH = 270, TEX = 64;

// ---------- textures (made with code) ----------
function texFrom(drawFn, w = TEX, h = TEX) {
  const c = makeCanvas(w, h, drawFn);
  const d = c.getContext('2d').getImageData(0, 0, w, h);
  return { w, h, px: new Uint32Array(d.data.buffer.slice(0)) };
}
function noiseFill(g, w, h, base, vary, n = 400, sz = 2) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = (Math.random() - 0.5) * vary;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    g.fillRect(Math.random() * w | 0, Math.random() * h | 0, sz, sz);
  }
}
const TEXTURES = {};
// Colour-coded keycards, like the old-school shooters: each card opens the doors of its own colour.
// In a level map, "item" places the card and "door" places its door.
const KEYCARDS = window.KEYCARDS = {
  blue:   { item: 'k', door: 'L', css: '#2a7bff' },
  red:    { item: 'r', door: '1', css: '#e8262e' },
  yellow: { item: 'y', door: '2', css: '#f5c211' },
  green:  { item: 'g', door: '3', css: '#27c05a' },
  purple: { item: 'v', door: '4', css: '#9a4dff' },
};
const keyByItem = c => Object.keys(KEYCARDS).find(k => KEYCARDS[k].item === c), keyByDoor = c => Object.keys(KEYCARDS).find(k => KEYCARDS[k].door === c);

function buildTextures() {
  TEXTURES['#'] = texFrom((g, w, h) => { // metal panels
    noiseFill(g, w, h, '#5d6670', 0.15, 300);
    g.strokeStyle = '#2b3036'; g.lineWidth = 2; g.strokeRect(1, 1, 30, 30); g.strokeRect(33, 1, 30, 30); g.strokeRect(1, 33, 62, 30);
    g.fillStyle = '#8a949e'; [[4, 4], [27, 4], [36, 4], [59, 4], [4, 27], [27, 27], [36, 27], [59, 27], [4, 36], [59, 36], [4, 59], [59, 59]].forEach(([x, y]) => g.fillRect(x, y, 2, 2));
    g.fillStyle = '#a3222b'; g.fillRect(0, 44, 64, 5);
  });
  TEXTURES['R'] = texFrom((g, w, h) => { // rock
    noiseFill(g, w, h, '#64646a', 0.3, 900, 3);
    g.strokeStyle = 'rgba(20,20,25,0.7)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(5, 10); g.lineTo(20, 22); g.lineTo(18, 40); g.moveTo(40, 0); g.lineTo(45, 18); g.lineTo(60, 25); g.moveTo(30, 50); g.lineTo(50, 60); g.stroke();
  });
  TEXTURES['C'] = texFrom((g, w, h) => { // computer wall
    noiseFill(g, w, h, '#2a2f38', 0.1, 200);
    g.fillStyle = '#081018'; g.fillRect(6, 6, 52, 26);
    g.fillStyle = '#2fd3e0'; for (let i = 0; i < 5; i++) g.fillRect(10, 10 + i * 4, 10 + Math.random() * 36, 2);
    ['#e33', '#3e3', '#ee3', '#39f'].forEach((c, i) => { g.fillStyle = c; g.fillRect(8 + i * 13, 40, 6, 4); });
    g.fillStyle = '#111'; g.fillRect(6, 50, 52, 8);
  });
  TEXTURES['S'] = texFrom((g, w, h) => { // sand-covered rock
    noiseFill(g, w, h, '#64646a', 0.3, 600, 3);
    g.fillStyle = '#c9a265';
    g.beginPath(); g.moveTo(0, 64); g.lineTo(0, 30); g.quadraticCurveTo(20, 20, 32, 34); g.quadraticCurveTo(48, 18, 64, 28); g.lineTo(64, 64); g.fill();
    for (let i = 0; i < 200; i++) { g.fillStyle = Math.random() < 0.5 ? '#b38c50' : '#dcb878'; g.fillRect(Math.random() * 64, 30 + Math.random() * 34, 1, 1); }
  });
  TEXTURES['D'] = texFrom((g, w, h) => { // door
    noiseFill(g, w, h, '#4c535a', 0.1, 150);
    for (let i = -4; i < 10; i++) { g.fillStyle = i % 2 ? '#e7b416' : '#151515'; g.beginPath(); g.moveTo(i * 8, 0); g.lineTo(i * 8 + 8, 0); g.lineTo(i * 8 + 18, 10); g.lineTo(i * 8 + 10, 10); g.fill(); }
    g.fillStyle = '#222'; g.fillRect(31, 10, 2, 54);
    g.fillStyle = '#3e3'; g.fillRect(26, 30, 3, 6);
  });
  for (const k in KEYCARDS) TEXTURES[KEYCARDS[k].door] = texFrom((g, w, h) => { // locked security door, in its keycard's colour
    noiseFill(g, w, h, '#343a42', 0.15, 200);
    g.fillStyle = KEYCARDS[k].css; g.fillRect(0, 0, 64, 7); g.fillRect(0, 57, 64, 7); g.fillRect(4, 10, 5, 44); g.fillRect(55, 10, 5, 44);
    g.fillStyle = '#111'; g.fillRect(31, 0, 2, 64); g.fillRect(20, 20, 24, 22);
    g.fillStyle = KEYCARDS[k].css; g.fillRect(24, 25, 16, 12);
  });
  TEXTURES['B'] = texFrom((g, w, h) => { // vault door with a cog symbol
    noiseFill(g, w, h, '#3b4048', 0.12, 200);
    g.save(); g.translate(32, 32); g.fillStyle = '#8a7340';
    for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.fillRect(-4, -22, 8, 8); }
    g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill(); g.fillStyle = '#3b4048'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.restore();
    g.strokeStyle = '#222'; g.lineWidth = 3; g.strokeRect(2, 2, 60, 60);
  });
  TEXTURES['E'] = texFrom((g, w, h) => { // lift
    noiseFill(g, w, h, '#30363c', 0.1, 150);
    g.strokeStyle = '#1b1f23'; for (let y = 4; y < 64; y += 6) { g.beginPath(); g.moveTo(4, y); g.lineTo(60, y); g.stroke(); }
    g.fillStyle = '#4fe36b';
    g.beginPath(); g.moveTo(32, 10); g.lineTo(44, 26); g.lineTo(20, 26); g.fill();
    g.beginPath(); g.moveTo(32, 30); g.lineTo(44, 46); g.lineTo(20, 46); g.fill();
  });
  TEXTURES.floorMetal = texFrom((g, w, h) => {
    noiseFill(g, w, h, '#3a3f45', 0.12, 300);
    g.strokeStyle = '#25292d'; g.lineWidth = 2;
    for (let i = 0; i <= 64; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.moveTo(0, i); g.lineTo(64, i); g.stroke(); }
  });
  TEXTURES.floorSand = texFrom((g, w, h) => {
    noiseFill(g, w, h, '#a57d48', 0.25, 900, 2);
    g.strokeStyle = 'rgba(80,50,20,0.35)'; g.lineWidth = 2;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, 10 + i * 16); g.quadraticCurveTo(32, 2 + i * 16, 64, 10 + i * 16); g.stroke(); }
  });
  TEXTURES.ceil = texFrom((g, w, h) => {
    noiseFill(g, w, h, '#1d2025', 0.1, 200);
    g.fillStyle = '#121417'; g.fillRect(0, 30, 64, 4); g.fillRect(30, 0, 4, 64);
    g.fillStyle = '#ffe8a8'; g.fillRect(8, 8, 14, 4);
  });
  TEXTURES.ceilRock = texFrom((g, w, h) => noiseFill(g, w, h, '#36363a', 0.3, 700, 3));
}

// ---------- sprites (made with code) ----------
const SPR = {};
function wraithFrame(g, w, h, pose, t) {
  // sand ghost: solid upper body that dissolves into swirling sand
  const cx = w / 2;
  for (let i = 0; i < 160; i++) { // sand swirl at the bottom
    const yy = h * 0.55 + Math.random() * h * 0.45, spread = (yy - h * 0.5) * 0.5;
    g.fillStyle = Math.random() < 0.5 ? '#c9a265' : '#a8834e';
    g.fillRect(cx + Math.sin(yy * 0.3 + t) * 4 + (Math.random() - 0.5) * spread, yy, 2, 2);
  }
  g.fillStyle = '#c9a265';
  g.beginPath(); g.moveTo(cx - 12, h * 0.3); g.lineTo(cx + 12, h * 0.3); g.lineTo(cx + 8, h * 0.68); g.lineTo(cx - 8, h * 0.68); g.fill();
  // arms
  g.strokeStyle = '#b8914f'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath();
  if (pose === 'attack') { g.moveTo(cx - 11, h * 0.33); g.lineTo(cx - 20, h * 0.12); g.moveTo(cx + 11, h * 0.33); g.lineTo(cx + 20, h * 0.12); }
  else { g.moveTo(cx - 11, h * 0.33); g.lineTo(cx - 19, h * 0.55 + t); g.moveTo(cx + 11, h * 0.33); g.lineTo(cx + 19, h * 0.55 - t); }
  g.stroke();
  // head
  g.fillStyle = '#d4ad6e'; g.beginPath(); g.ellipse(cx, h * 0.2, 9, 11, 0, 0, 7); g.fill();
  g.fillStyle = '#8e6b38'; g.beginPath(); g.moveTo(cx - 10, h * 0.16); g.lineTo(cx, h * 0.04); g.lineTo(cx + 10, h * 0.16); g.fill();
  // ember eyes
  g.fillStyle = '#ff7a1a'; g.fillRect(cx - 6, h * 0.19, 4, 3); g.fillRect(cx + 2, h * 0.19, 4, 3);
  if (pose === 'attack') { g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(cx, h * 0.08, 6, 0, 7); g.fill(); }
  // grains
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(90,60,20,0.6)'; g.fillRect(cx - 12 + Math.random() * 24, h * 0.3 + Math.random() * h * 0.38, 1, 1); }
}
function buildSprites() {
  SPR.wraith = [texFrom((g, w, h) => wraithFrame(g, w, h, 'idle', 0)), texFrom((g, w, h) => wraithFrame(g, w, h, 'idle', 3))];
  SPR.wraithAtk = texFrom((g, w, h) => wraithFrame(g, w, h, 'attack', 0));
  SPR.cloud = [0, 1, 2].map(k => texFrom((g, w, h) => {
    for (let i = 0; i < 220; i++) {
      const a = Math.random() * 7, r = Math.random() * (14 + k * 6);
      g.fillStyle = ['#c9a265', '#a8834e', '#e0c08a'][i % 3];
      g.fillRect(w / 2 + Math.cos(a) * r * 1.3, h * 0.6 + Math.sin(a) * r * 0.8, 2, 2);
    }
  }));
  SPR.mimic = texFrom((g, w, h) => { // a "navy mechanic"... who is not what they seem
    const cx = w / 2;
    g.fillStyle = '#333'; g.fillRect(cx - 8, h * 0.72, 6, h * 0.28); g.fillRect(cx + 2, h * 0.72, 6, h * 0.28);
    g.fillStyle = '#2a3f6e'; g.beginPath(); g.moveTo(cx - 13, h * 0.3); g.lineTo(cx + 13, h * 0.3); g.lineTo(cx + 15, h * 0.78); g.lineTo(cx - 15, h * 0.78); g.fill();
    g.fillStyle = '#d2202c'; g.fillRect(cx - 13, h * 0.5, 26, 3);
    g.fillStyle = '#2a3f6e'; g.fillRect(cx - 19, h * 0.32, 6, h * 0.3); g.fillRect(cx + 13, h * 0.32, 6, h * 0.3);
    g.fillStyle = '#888'; g.fillRect(cx + 18, h * 0.58, 3, 10);
    g.fillStyle = '#e9b993'; g.beginPath(); g.ellipse(cx, h * 0.2, 9, 11, 0, 0, 7); g.fill();
    g.fillStyle = '#6b4a2a'; g.beginPath(); g.ellipse(cx, h * 0.12, 10, 6, 0, 0, 7); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = 1; g.strokeRect(cx - 7, h * 0.19, 5, 4); g.strokeRect(cx + 2, h * 0.19, 5, 4);
    // a faint trickle of sand from one sleeve: the clue
    g.fillStyle = '#c9a265'; for (let i = 0; i < 8; i++) g.fillRect(cx + 15 + (i % 2), h * 0.62 + i * 3, 2, 2);
  });
  SPR.boss = [0, 1].map(k => texFrom((g, w, h) => { // Dune Colossus
    const cx = w / 2;
    for (let i = 0; i < 700; i++) {
      const yy = h * 0.6 + Math.random() * h * 0.4;
      g.fillStyle = ['#c9a265', '#a8834e', '#8e6b38'][i % 3];
      g.fillRect(cx + (Math.random() - 0.5) * (40 + (yy - h * 0.6) * 1.2), yy, 3, 3);
    }
    g.fillStyle = '#9b7540';
    g.beginPath(); g.moveTo(cx - 40, h * 0.25); g.lineTo(cx + 40, h * 0.25); g.lineTo(cx + 30, h * 0.66); g.lineTo(cx - 30, h * 0.66); g.fill();
    // huge arms
    g.fillStyle = '#86632f';
    const up = k ? -18 : 0;
    g.fillRect(cx - 60, h * 0.27 + up, 20, 50); g.fillRect(cx + 40, h * 0.27 + up, 20, 50);
    g.beginPath(); g.arc(cx - 50, h * 0.27 + up + 54, 14, 0, 7); g.arc(cx + 50, h * 0.27 + up + 54, 14, 0, 7); g.fill();
    // rock crown + head
    g.fillStyle = '#5a3a1e';
    g.beginPath(); g.moveTo(cx - 24, h * 0.18); g.lineTo(cx - 20, h * 0.02); g.lineTo(cx - 8, h * 0.12); g.lineTo(cx, h * 0.0); g.lineTo(cx + 8, h * 0.12); g.lineTo(cx + 20, h * 0.02); g.lineTo(cx + 24, h * 0.18); g.fill();
    g.fillStyle = '#c9a265'; g.beginPath(); g.ellipse(cx, h * 0.2, 20, 16, 0, 0, 7); g.fill();
    g.fillStyle = '#ff7a1a'; g.fillRect(cx - 12, h * 0.19, 8, 5); g.fillRect(cx + 4, h * 0.19, 8, 5);
    // ember core in the chest
    const gr = g.createRadialGradient(cx, h * 0.42, 2, cx, h * 0.42, 18);
    gr.addColorStop(0, '#fff3c0'); gr.addColorStop(0.4, '#ff8a1a'); gr.addColorStop(1, 'rgba(255,90,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, h * 0.42, 18, 0, 7); g.fill();
    for (let i = 0; i < 200; i++) { g.fillStyle = 'rgba(60,40,10,0.5)'; g.fillRect(cx - 38 + Math.random() * 76, h * 0.25 + Math.random() * h * 0.4, 2, 2); }
  }, 128, 128));
  SPR.health = texFrom((g, w, h) => {
    g.fillStyle = '#eee'; g.fillRect(18, 40, 28, 22); g.fillStyle = '#d22'; g.fillRect(29, 43, 6, 16); g.fillRect(24, 48, 16, 6);
    g.strokeStyle = '#888'; g.strokeRect(18, 40, 28, 22);
  });
  for (const k in KEYCARDS) SPR['key_' + k] = texFrom((g, w, h) => {
    g.fillStyle = KEYCARDS[k].css; g.globalAlpha = 0.35; g.beginPath(); g.arc(32, 52, 16, 0, 7); g.fill(); g.globalAlpha = 1;
    g.fillRect(20, 44, 24, 16); g.fillStyle = '#fff'; g.fillRect(23, 47, 8, 6); g.fillStyle = '#ffd04a'; g.fillRect(34, 47, 7, 3);
  });
  SPR.engine = texFrom((g, w, h) => { // spare transformation cog on an open navy crate
    g.fillStyle = 'rgba(110,243,255,0.22)'; g.beginPath(); g.arc(32, 36, 26, 0, 7); g.fill();
    g.fillStyle = '#4a3a22'; g.fillRect(12, 52, 40, 12); g.fillStyle = '#2a3f6e'; g.fillRect(12, 52, 40, 3);
    g.save(); g.translate(32, 34); g.fillStyle = '#b8c2cc';
    for (let i = 0; i < 10; i++) { g.rotate(Math.PI / 5); g.fillRect(-3, -17, 6, 6); }
    g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill();
    g.fillStyle = '#d2202c'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill();
    g.restore();
  });
  SPR.bolt = texFrom((g, w, h) => {
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 12); gr.addColorStop(0, '#fff'); gr.addColorStop(0.4, '#ffa23a'); gr.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 12, 0, 7); g.fill();
  });
  SPR.spark = texFrom((g, w, h) => { g.fillStyle = '#ff5050'; g.beginPath(); g.arc(32, 32, 7, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 3, 0, 7); g.fill(); });
}

// ---------- the level ----------
const LEVEL1 = [
  '################################',
  '#.....#.......#........#.......#',
  '#..p..#...w...#....m...#...k...#',
  '#.....D.......D........D.......#',
  '#..h..#.......#........#.....h.#',
  '#.....#...w...#..C..C..#.......#',
  '###D#######################D####',
  '#..............w...............#',
  '#.....h..................w.....#',
  'RRRRRRRRRRRRRRRRLRRRRRRRRRRRRRRR',
  'R..............................R',
  'R...SS..................SS.....R',
  'R...SS.........h........SS.....R',
  'R..............................R',
  'R...........w.....w............R',
  'R...SS.........b........SS.....R',
  'R...SS..................SS.....R',
  'R..............................R',
  'RRRRRRRRRRRRRRRRBRRRRRRRRRRRRRRR',
  'RRRRRRRRRRRR.........RRRRRRRRRRR',
  'RRRRRRRRRRRR....x....RRRRRRRRRRR',
  'RRRRRRRRRRRRRRRREERRRRRRRRRRRRRR',
];

SCENES.dungeon = () => new Dungeon(LEVEL1);

class Dungeon {
  constructor(rows) {
    if (!TEXTURES['#']) { buildTextures(); buildSprites(); }
    this.ensureSize();
    this.map = rows.map(r => r.split(''));
    this.mw = rows[0].length; this.mh = rows.length;
    this.ents = []; this.bolts = []; this.fx = [];
    for (let y = 0; y < this.mh; y++) for (let x = 0; x < this.mw; x++) {
      const c = this.map[y][x];
      if ('pwmhbx'.includes(c) || keyByItem(c)) {
        this.map[y][x] = '.';
        const e = { x: x + 0.5, y: y + 0.5, kind: c };
        if (c === 'p') { this.px = e.x; this.py = e.y; continue; }
        if (c === 'w') Object.assign(e, { kind: 'wraith', hp: 3, state: 'idle', cd: rand(1, 2), t: rand(0, 5) });
        if (c === 'm') Object.assign(e, { kind: 'mimic', hp: 3, state: 'disguised', cd: 2, t: 0 });
        if (c === 'b') Object.assign(e, { kind: 'boss', hp: 24, max: 24, state: 'sleep', cd: 2, t: 0, scale: 1.7 });
        if (c === 'h') e.kind = 'health';
        if (keyByItem(c)) { e.kind = 'key'; e.color = keyByItem(c); }
        if (c === 'x') e.kind = 'engine';
        this.ents.push(e);
      }
    }
    this.pa = 0; // facing east
    this.hp = 100; this.keys = new Set(); this.hasEngine = false;
    this.check = { x: this.px, y: this.py, a: this.pa };
    this.t = 0; this.fireCd = 0; this.muzzle = 0; this.bob = 0; this.hurt = 0; this.dead = 0;
    this.msg = null; this.msgT = 0; this.flags = {};
    this.objective = 'Find a spare transformation cog';
    this.boss = this.ents.find(e => e.kind === 'boss');
    this.comms = [];
  }
  get hasKey() { return this.keys.has('blue'); }
  ensureSize() {
    RW = Math.round(W / 2);
    if (this.buf && this.buf.width === RW) return;
    this.buf = document.createElement('canvas'); this.buf.width = RW; this.buf.height = RH;
    this.bctx = this.buf.getContext('2d');
    this.img = this.bctx.createImageData(RW, RH);
    this.px32 = new Uint32Array(this.img.data.buffer);
    this.zbuf = new Float32Array(RW);
  }
  enter() {
    Input.wantLock = true; Sfx.startHum(36, 0.04);
    ARTEMIS_MOOD = 'holo';
    this.say("The spare parts store should be deep in the base, past the old repair bay. Doors open when you walk into them.", 6);
  }
  exit() { releaseLock(); Sfx.stopHum(); }

  say(txt, dur = 5, mood = 'holo') { this.msg = txt; this.msgT = dur; ARTEMIS_MOOD = mood; Sfx.tone(1300, 0.05, 'sine', 0.05); }
  cell(x, y) { if (x < 0 || y < 0 || x >= this.mw || y >= this.mh) return 'R'; return this.map[y | 0][x | 0]; }
  solid(x, y) { return this.cell(x, y) !== '.'; }
  los(ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.15);
    for (let i = 1; i < n; i++) if (this.solid(lerp(ax, bx, i / n), lerp(ay, by, i / n))) return false;
    return true;
  }
  // in 3D the door slides open first ('o' = opening, still solid), then the way is clear
  openDoor(x, y, quiet) {
    x |= 0; y |= 0;
    if (!quiet) Sfx.door();
    if (!use3D()) { this.map[y][x] = '.'; return; }
    this.map[y][x] = 'o'; (this.opening = this.opening || []).push({ x, y, t: 0.7 });
  }
  tryOpen(x, y, auto) {
    const c = this.cell(x, y);
    if (c === 'D') { this.openDoor(x, y); return true; }
    const lock = keyByDoor(c);
    if (lock && lock !== 'blue') {   // later levels: red, yellow, green and purple doors
      if (this.keys.has(lock)) { this.openDoor(x, y); this.say(`The ${lock} keycard works. Door open!`, 4, 'glitch'); return true; }
      if (!this.flags['lock_' + lock] || !auto) { this.flags['lock_' + lock] = true; this.say(`Locked. It needs the ${lock} keycard.`, 4); }
      return false;
    }
    if (c === 'L') {
      if (this.hasKey) { this.openDoor(x, y); this.say('Keycard accepted. Careful... something big is moving in the sand down there.', 5, 'glitch'); return true; }
      if (!this.flags.lockMsg || !auto) { this.flags.lockMsg = true; this.say('Locked. It needs the blue keycard. Try the offices up to the east.', 5); }
    }
    if (c === 'B' && (!this.flags.sealMsg || !auto)) { this.flags.sealMsg = true; this.say("A vault door. It won't open while that thing is guarding it.", 4); }
    if (c === 'E') {
      if (this.hasEngine) { this.finish(); return true; }
      if (!auto) this.say('The emergency lift. No point leaving without the cog!', 4);
    }
    return false;
  }
  movePlayer(dx, dy) {
    const r = 0.22;
    const nx = this.px + dx, ny = this.py + dy;
    const sx = dx > 0 ? r : -r, sy = dy > 0 ? r : -r;
    if (!this.solid(nx + sx, this.py - r * 0.7) && !this.solid(nx + sx, this.py + r * 0.7)) this.px = nx;
    else if (Math.abs(dx) > 0.001) this.tryOpen(nx + sx, this.py, true);
    if (!this.solid(this.px - r * 0.7, ny + sy) && !this.solid(this.px + r * 0.7, ny + sy)) this.py = ny;
    else if (Math.abs(dy) > 0.001) this.tryOpen(this.px, ny + sy, true);
  }
  finish() {
    if (this.done) return; this.done = true;
    Game.state.hasEngine = true; Game.save();
    Sfx.good();
    if (!use3D()) { Game.go('flyout'); return; }
    // in 3D Ash steps onto the cargo lift, turns round and rides it up
    let ex = 0, n = 0, ey = 0; this.map.forEach((r, y) => r.forEach((c, x) => { if (c === 'E') { ex += x + 0.5; n++; ey = y; } }));
    this.ride = { t: 0, h: 0, on: 0, x: this.px, y: this.py, a: this.pa, tx: ex / n, ty: ey + 0.95, ta: this.pa + Math.atan2(Math.sin(-Math.PI / 2 - this.pa), Math.cos(-Math.PI / 2 - this.pa)) };
    Sfx.door();
  }
  damage(n) {
    if (this.dead > 0) return;
    this.hp -= n; this.hurt = 1; Sfx.hurt();
    if (this.hp <= 0) { this.hp = 0; this.dead = 0.01; }
  }

  update(dt) {
    this.t += dt;
    if (this.opening && this.opening.length) this.opening = this.opening.filter(o => { o.t -= dt; if (o.t > 0) return true; this.map[o.y][o.x] = '.'; return false; });
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) ARTEMIS_MOOD = 'holo'; }
    this.hurt = Math.max(0, this.hurt - dt * 2.5);
    this.muzzle = Math.max(0, this.muzzle - dt * 8);
    if (this.ride) {
      const r = this.ride, ease = k => { k = Math.min(1, Math.max(0, k)); return k * k * k * (k * (k * 6 - 15) + 10); };
      r.t += Math.min(dt, 0.1); const k = ease(r.t / 1.5), was = r.h;
      this.px = r.x + (r.tx - r.x) * k; this.py = r.y + (r.ty - r.y) * k; this.pa = r.a + (r.ta - r.a) * k; r.on = ease((r.t - 0.1) / 0.6);
      if (r.t < 1.5) this.bob += dt * 7;
      r.h = 1.25 * ease((r.t - 1.7) / 2.6);
      if (!was && r.h) Sfx.noise(2.4, 0.12, 300, 90);   // the rams hum as it rises
      if (r.t > 4.4) { this.ride = null; Game.go('flyout'); }
      return;
    }
    // knocked down: Artemis gets you back up at the last checkpoint
    if (this.dead > 0) {
      this.dead += dt;
      if (this.dead > 2.2) {
        this.dead = 0; this.hp = 100; this.px = this.check.x; this.py = this.check.y; this.pa = this.check.a;
        this.bolts = [];
        if (this.boss && this.boss.hp > 0 && this.boss.state !== 'sleep') this.boss.hp = Math.min(this.boss.max, this.boss.hp + 6);
        this.say('Medical nanites engaged. Up you get, Ash. Let\'s try that again.', 5, 'glitch');
      }
      return;
    }
    // ---- look + move ----
    const m = Input.move(), l = Input.look();
    this.pa += Input.mouse.dx * 0.0028 + l.x * 2.6 * dt;
    const ca = Math.cos(this.pa), sa = Math.sin(this.pa);
    const sp = 3.2 * dt;
    const fwd = -m.y, side = m.x;
    this.movePlayer((ca * fwd - sa * side) * sp, (sa * fwd + ca * side) * sp);
    if (fwd || side) this.bob += dt * 9;
    // ---- use ----
    if (Input.pressed('use')) this.tryOpen(this.px + ca * 0.9, this.py + sa * 0.9, false);
    // ---- fire ----
    this.fireCd -= dt;
    if (Input.held('fire') && this.fireCd <= 0) { this.fire(); this.fireCd = 0.3; }

    // ---- area triggers ----
    if (!this.flags.arena && this.py > 10.2 && this.py < 18) {
      this.flags.arena = true; this.check = { x: 16.5, y: 8.5, a: Math.PI / 2 }; this.objective = 'Defeat the Dune Colossus';
      if (this.boss) { this.boss.state = 'roar'; this.boss.t = 0; }
      this.say('The sand is rising... That is NOT a sand dune. Hit its glowing core!', 6, 'glitch');
      Sfx.sand(); Sfx.bigBoom();
    }
    if (!this.flags.corr && this.py > 7) { this.flags.corr = true; if (!this.hasKey) this.say("A big locked door down here. We'll need a keycard. Try the rooms up to the east.", 6); }

    // ---- pickups ----
    for (const e of this.ents) {
      if (e.gone) continue;
      const d = Math.hypot(e.x - this.px, e.y - this.py);
      if (d > 0.6) continue;
      if (e.kind === 'health' && this.hp < 100) { e.gone = true; this.hp = Math.min(100, this.hp + 35); Sfx.pickup(); }
      if (e.kind === 'key' && e.color !== 'blue') { e.gone = true; this.keys.add(e.color); Sfx.pickup(); this.say(`You found the ${e.color} keycard! It opens the ${e.color} doors.`, 5, 'solid'); continue; }
      if (e.kind === 'key') { e.gone = true; this.keys.add('blue'); Sfx.pickup(); this.check = { x: this.px, y: this.py, a: this.pa }; this.say('Security keycard! That opens the big locked door. Head back down to the long corridor.', 6, 'solid'); this.objective = 'Open the locked door with the keycard'; }
      if (e.kind === 'engine') {
        e.gone = true; this.hasEngine = true; Sfx.good(); this.check = { x: this.px, y: this.py, a: this.pa };
        this.objective = 'Take the lift back up to the ship';
        this.say('A spare transformation cog, still in its navy crate! The emergency lift is right behind it. Let\'s get back to the ship.', 7, 'solid');
      }
    }
    if (this.hasKey && !this.flags.keyObj && this.objective === 'Find a spare transformation cog') this.flags.keyObj = true;

    // ---- enemies ----
    for (const e of this.ents) {
      if (e.gone || !('hp' in e)) continue;
      e.t += dt; e.flash = Math.max(0, (e.flash || 0) - dt * 6);
      const dx = this.px - e.x, dy = this.py - e.y, d = Math.hypot(dx, dy);
      if (e.state === 'dying') { e.dt = (e.dt || 0) + dt; if (e.dt > 0.9) e.gone = true; continue; }
      if (e.kind === 'mimic' && e.state === 'disguised') {
        if (d < 3.2 && this.los(e.x, e.y, this.px, this.py)) {
          if (!e.spoke) { e.spoke = true; this.say('"Help... please... come closer..."  Hmm. A mechanic, still down here after all these years? Something feels off.', 4.5); }
          if (d < 1.9) this.unmask(e);
        }
        continue;
      }
      if (e.state === 'morph') { e.mt += dt; if (e.mt > 1.0) { e.state = 'chase'; e.kind = 'wraith'; } continue; }
      if (e.state === 'scatter') {
        e.st += dt;
        e.x = lerp(e.sx, e.tx, ease(e.st / 1.4)); e.y = lerp(e.sy, e.ty, ease(e.st / 1.4));
        if (e.st > 1.4) { e.state = 'reform'; e.st = 0; }
        continue;
      }
      if (e.state === 'reform') { e.st += dt; if (e.st > 0.5) e.state = 'chase'; continue; }
      if (e.kind === 'boss') { this.updateBoss(e, dt, d, dx, dy); continue; }
      // wraith
      if (e.state === 'idle') { if (d < 9 && this.los(e.x, e.y, this.px, this.py)) e.state = 'chase'; continue; }
      if (e.state === 'chase') {
        const see = this.los(e.x, e.y, this.px, this.py);
        if (d > 2.2) {
          const s2 = 1.3 * dt, nx = e.x + dx / d * s2, ny = e.y + dy / d * s2;
          if (!this.solid(nx, e.y)) e.x = nx; if (!this.solid(e.x, ny)) e.y = ny;
        }
        e.cd -= dt; e.atk = Math.max(0, (e.atk || 0) - dt);
        if (see && e.cd <= 0 && d < 10) { e.cd = rand(2, 3.2); e.atk = 0.5; this.shoot(e, 0, 3.6, 8); }
      }
    }
    // ---- sand bolts ----
    for (const b of this.bolts) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
      if (this.solid(b.x, b.y) || b.t > 6) b.dead = true;
      else if (Math.hypot(b.x - this.px, b.y - this.py) < 0.32) { b.dead = true; this.damage(b.dmg); }
    }
    this.bolts = this.bolts.filter(b => !b.dead);
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter(f => f.t < f.life);
  }

  unmask(e) {
    e.state = 'morph'; e.mt = 0; e.hp = 3;
    Sfx.sand(); this.say("That's no mechanic! It's a Grainwraith wearing a human face!", 5, 'glitch');
  }
  shoot(e, spread, speed, dmg) {
    const a = Math.atan2(this.py - e.y, this.px - e.x) + spread;
    this.bolts.push({ x: e.x + Math.cos(a) * 0.4, y: e.y + Math.sin(a) * 0.4, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, t: 0, dmg });
    Sfx.enemyShot();
  }
  updateBoss(e, dt, d, dx, dy) {
    if (e.state === 'sleep') return;
    this.bossMove(e, dt, d, dx, dy);
    // the Colossus is huge: keep its whole body inside the sand arena, away from the walls and the doors
    const R = 1.1; e.x = clamp(e.x, 1 + R, this.mw - 1 - R); e.y = clamp(e.y, 10 + R, 18 - R);
  }
  bossMove(e, dt, d, dx, dy) {
    if (e.state === 'roar') { if (e.t > 1.5) { e.state = 'chase'; e.cd = 1; } return; }
    if (e.state === 'storm') {
      e.st += dt;
      e.x = lerp(e.sx, e.tx, ease(e.st / 2)); e.y = lerp(e.sy, e.ty, ease(e.st / 2));
      if (e.st > 2) {
        e.state = 'chase'; e.cd = 1.5;
        // two small wisps form out of the storm
        let n = 0;
        for (let i = 0; i < 12 && n < 2; i++) {
          const wx = e.x + rand(-3, 3), wy = e.y + rand(-3, 3);
          if (!this.solid(wx, wy) && wy > 10.2 && wy < 17.8) { this.ents.push({ x: wx, y: wy, kind: 'wraith', hp: 1, state: 'reform', st: 0, cd: 2.5, t: 0 }); n++; }
        }
      }
      return;
    }
    if (d > 3) { const s2 = 0.9 * dt, nx = e.x + dx / d * s2, ny = e.y + dy / d * s2; if (!this.solid(nx, e.y)) e.x = nx; if (!this.solid(e.x, ny)) e.y = ny; }
    e.cd -= dt; e.atk = Math.max(0, (e.atk || 0) - dt);
    if (e.cd <= 0) { e.cd = rand(1.8, 2.6); e.atk = 0.7; for (const s of [-0.25, 0, 0.25]) this.shoot(e, s, 3.4, 12); }
  }
  hitEnemy(e) {
    e.flash = 1; Sfx.hit();
    if (e.kind === 'mimic' && e.state === 'disguised') { this.unmask(e); return; }
    e.hp--;
    if (e.kind === 'boss') {
      if (e.hp <= 0) {
        e.state = 'dying'; e.dt = 0; Sfx.bigBoom(); Sfx.sand();
        this.boss = null;
        for (let y = 0; y < this.mh; y++) for (let x = 0; x < this.mw; x++) if (this.map[y][x] === 'B') this.openDoor(x, y, true);
        for (const o of this.ents) if (o.kind === 'wraith' && o.hp > 0 && o.y > 10) { o.state = 'dying'; o.dt = 0; }
        this.objective = 'Grab the spare cog from the parts vault';
        this.check = { x: 16.5, y: 16.5, a: Math.PI / 2 };
        this.say('It\'s crumbling! The parts vault is opening. The cog has to be in there!', 6, 'solid');
        return;
      }
      if ([18, 12, 6].includes(e.hp)) { // scatter into a sandstorm and reform elsewhere
        e.state = 'storm'; e.st = 0; e.sx = e.x; e.sy = e.y;
        let tx, ty, tries = 0;
        do { tx = rand(2, 29); ty = rand(11, 17); tries++; } while ((this.solid(tx, ty) || Math.hypot(tx - this.px, ty - this.py) < 4) && tries < 50);
        e.tx = tx; e.ty = ty; Sfx.sand();
        this.say('It blew apart into a sandstorm! Watch out, it\'s re-forming!', 4, 'glitch');
      }
      return;
    }
    if (e.hp <= 0) { e.state = 'dying'; e.dt = 0; Sfx.sand(); return; }
    if (e.state === 'chase' && Math.random() < 0.45) { // scatter on the wind and reform near you
      e.state = 'scatter'; e.st = 0; e.sx = e.x; e.sy = e.y;
      let tx, ty, tries = 0;
      do { const a = rand(0, 7), r = rand(2, 4.5); tx = this.px + Math.cos(a) * r; ty = this.py + Math.sin(a) * r; tries++; } while ((this.solid(tx, ty) || !this.los(tx, ty, this.px, this.py)) && tries < 30);
      if (tries >= 30) { tx = e.x; ty = e.y; }
      e.tx = tx; e.ty = ty; Sfx.sand();
      if (!this.flags.scatterMsg) { this.flags.scatterMsg = true; this.say('It scattered into sand! Watch where it comes back together.', 4); }
    }
  }
  fire() {
    Sfx.blaster(); this.muzzle = 1;
    // hitscan from the middle of the screen
    const ca = Math.cos(this.pa), sa = Math.sin(this.pa);
    let best = null, bestD = 1e9;
    for (const e of this.ents) {
      if (e.gone || !('hp' in e) || ['dying', 'scatter', 'storm', 'roar', 'sleep', 'morph'].includes(e.state)) continue;
      const dx = e.x - this.px, dy = e.y - this.py;
      const along = dx * ca + dy * sa; if (along < 0.2) continue;
      const across = Math.abs(-dx * sa + dy * ca);
      const rad = e.kind === 'boss' ? 0.75 : 0.32;
      if (across < rad && along < bestD && this.los(this.px, this.py, e.x, e.y)) { best = e; bestD = along; }
    }
    const wallD = use3D() ? this.wallAhead() : (this.zbuf[RW >> 1] || 20);
    const hitD = best && bestD < wallD + 0.3 ? bestD : wallD;
    this.fx.push({ x: this.px + ca * (hitD - 0.1), y: this.py + sa * (hitD - 0.1), t: 0, life: 0.15, spr: 'spark' });
    if (best && bestD < wallD + 0.3) this.hitEnemy(best);
  }

  // ================= rendering =================
  render() {
    this.ensureSize();
    const px32 = this.px32, map = this.map, mw = this.mw, mh = this.mh;
    const dirX = Math.cos(this.pa), dirY = Math.sin(this.pa);
    const fovK = 0.66 * (RW / 480);
    const planeX = -dirY * fovK, planeY = dirX * fovK;
    const posX = this.px, posY = this.py, half = RH / 2;
    const FOG = 11;
    const shadePx = (c, f) => {
      const r = (c & 255) * f, g = ((c >> 8) & 255) * f, b = ((c >> 16) & 255) * f;
      return 0xff000000 | (b << 16) | (g << 8) | r;
    };
    // floor + ceiling
    const fm = TEXTURES.floorMetal.px, fs = TEXTURES.floorSand.px, cm = TEXTURES.ceil.px, cr = TEXTURES.ceilRock.px;
    const rx0 = dirX - planeX, ry0 = dirY - planeY, rx1 = dirX + planeX, ry1 = dirY + planeY;
    for (let y = half + 1; y < RH; y++) {
      const p = y - half, rowD = (0.5 * RH) / p;
      const stX = rowD * (rx1 - rx0) / RW, stY = rowD * (ry1 - ry0) / RW;
      let fx = posX + rowD * rx0, fy = posY + rowD * ry0;
      const f = Math.max(0.08, 1 - rowD / FOG);
      const yo = y * RW, yc = (RH - y - 1) * RW;
      for (let x = 0; x < RW; x++) {
        const cx = fx | 0, cy = fy | 0;
        const tx = ((fx - cx) * TEX) & 63, ty = ((fy - cy) * TEX) & 63, ti = ty * TEX + tx;
        const sandy = cy >= 9;
        px32[yo + x] = shadePx(sandy ? fs[ti] : fm[ti], f);
        px32[yc + x] = shadePx(sandy ? cr[ti] : cm[ti], f * 0.9);
        fx += stX; fy += stY;
      }
    }
    // walls
    for (let x = 0; x < RW; x++) {
      const camX = 2 * x / RW - 1;
      const rdx = dirX + planeX * camX, rdy = dirY + planeY * camX;
      let mx = posX | 0, my = posY | 0;
      const ddx = Math.abs(1 / rdx), ddy = Math.abs(1 / rdy);
      let sx, sy, sdx, sdy;
      if (rdx < 0) { sx = -1; sdx = (posX - mx) * ddx; } else { sx = 1; sdx = (mx + 1 - posX) * ddx; }
      if (rdy < 0) { sy = -1; sdy = (posY - my) * ddy; } else { sy = 1; sdy = (my + 1 - posY) * ddy; }
      let side = 0, c = '.', n = 0;
      while (n++ < 64) {
        if (sdx < sdy) { sdx += ddx; mx += sx; side = 0; } else { sdy += ddy; my += sy; side = 1; }
        if (mx < 0 || my < 0 || mx >= mw || my >= mh) { c = 'R'; break; }
        c = map[my][mx]; if (c !== '.') break;
      }
      const perp = side === 0 ? sdx - ddx : sdy - ddy;
      this.zbuf[x] = perp;
      const lineH = RH / perp;
      let y0 = Math.floor(half - lineH / 2), y1 = Math.floor(half + lineH / 2);
      const tex = (TEXTURES[c] || TEXTURES['#']).px;
      let wx = side === 0 ? posY + perp * rdy : posX + perp * rdx; wx -= Math.floor(wx);
      let tx = (wx * TEX) | 0; if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) tx = TEX - tx - 1;
      const f = Math.max(0.1, 1 - perp / FOG) * (side ? 0.78 : 1);
      const step = TEX / lineH;
      let tpos = (Math.max(0, y0) - half + lineH / 2) * step;
      for (let y = Math.max(0, y0); y < Math.min(RH, y1); y++) {
        px32[y * RW + x] = shadePx(tex[((tpos | 0) & 63) * TEX + tx], f);
        tpos += step;
      }
    }
    // sprites
    const list = [];
    const t = this.t;
    for (const e of this.ents) {
      if (e.gone) continue;
      let img = null, scale = 0.8, lift = 0;
      switch (e.kind) {
        case 'health': img = SPR.health; scale = 0.6; break;
        case 'key': img = SPR['key_' + (e.color || 'blue')]; scale = 0.6; lift = 0.05 + Math.sin(t * 3) * 0.04; break;
        case 'engine': img = SPR.engine; scale = 0.8; lift = Math.sin(t * 2) * 0.04; break;
        case 'mimic': img = SPR.mimic; scale = 0.85; break;
        case 'boss': img = SPR.boss[e.atk > 0 ? 1 : 0]; scale = e.scale; break;
        default: img = e.atk > 0 ? SPR.wraithAtk : SPR.wraith[(t * 3 + e.t | 0) % 2]; scale = 0.85;
      }
      if (e.state === 'morph') img = (e.mt * 10 | 0) % 2 ? SPR.mimic : SPR.wraith[0];
      if (['scatter', 'storm'].includes(e.state)) { img = SPR.cloud[(t * 8 | 0) % 3]; scale = e.kind === 'boss' ? 1.8 : 0.9; }
      if (e.state === 'reform') img = (e.st * 12 | 0) % 2 ? SPR.cloud[1] : SPR.wraith[0];
      if (e.state === 'dying') { img = SPR.cloud[Math.min(2, (e.dt * 4) | 0)]; scale = (e.kind === 'boss' ? 1.8 : 0.9) * (1 - e.dt * 0.6); }
      if (e.kind === 'boss' && e.state === 'sleep') { img = SPR.cloud[2]; scale = 1.2; }
      if (e.kind === 'boss' && e.state === 'roar') { img = (t * 8 | 0) % 2 ? SPR.boss[1] : SPR.cloud[2]; scale = e.scale * Math.min(1, e.t / 1.5); }
      list.push({ x: e.x, y: e.y, img, scale, lift, flash: e.flash });
    }
    for (const b of this.bolts) list.push({ x: b.x, y: b.y, img: SPR.bolt, scale: 0.5, lift: 0.25 });
    for (const f of this.fx) list.push({ x: f.x, y: f.y, img: SPR[f.spr], scale: 0.4, lift: 0.3 });
    const invDet = 1 / (planeX * dirY - dirX * planeY);
    for (const s of list) { const dx = s.x - posX, dy = s.y - posY; s.d = dx * dx + dy * dy; }
    list.sort((a, b) => b.d - a.d);
    for (const s of list) {
      const dx = s.x - posX, dy = s.y - posY;
      const tX = invDet * (dirY * dx - dirX * dy), tY = invDet * (-planeY * dx + planeX * dy);
      if (tY <= 0.15) continue;
      const scrX = (RW / 2) * (1 + tX / tY);
      const unit = RH / tY;
      const hgt = unit * s.scale, wid = hgt * s.img.w / s.img.h;
      const floorY = half + unit / 2 - s.lift * unit;
      const top = floorY - hgt;
      const x0 = Math.max(0, Math.floor(scrX - wid / 2)), x1 = Math.min(RW, Math.floor(scrX + wid / 2));
      const ys = Math.max(0, Math.floor(top)), ye = Math.min(RH, Math.floor(floorY));
      const f = Math.max(0.15, 1 - tY / FOG);
      const ip = s.img.px, iw = s.img.w, ih = s.img.h;
      for (let x = x0; x < x1; x++) {
        if (tY >= this.zbuf[x]) continue;
        const tx = ((x - (scrX - wid / 2)) / wid * iw) | 0;
        if (tx < 0 || tx >= iw) continue;
        for (let y = ys; y < ye; y++) {
          const ty = ((y - top) / hgt * ih) | 0;
          const c = ip[ty * iw + tx];
          if ((c >>> 24) < 128) continue;
          px32[y * RW + x] = s.flash > 0.3 ? 0xffffffff : shadePx(c, f);
        }
      }
    }
    this.bctx.putImageData(this.img, 0, 0);
    // weapon (red and black blaster, drawn chunky into the low-res view)
    const g = this.bctx;
    const bx = RW / 2 + 70 + Math.cos(this.bob) * 4, by = RH - 70 + Math.abs(Math.sin(this.bob)) * 5 + this.muzzle * 6;
    if (this.muzzle > 0.3) {
      g.fillStyle = 'rgba(255,80,80,0.85)'; g.beginPath(); g.arc(bx - 18, by - 8, 14 * this.muzzle, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(bx - 18, by - 8, 6 * this.muzzle, 0, 7); g.fill();
    }
    g.fillStyle = '#18181c'; g.beginPath(); g.moveTo(bx - 20, by - 4); g.lineTo(bx + 10, by - 14); g.lineTo(bx + 60, by + 30); g.lineTo(bx + 60, by + 80); g.lineTo(bx + 5, by + 80); g.lineTo(bx - 22, by + 6); g.fill();
    g.fillStyle = '#c3202c'; g.beginPath(); g.moveTo(bx - 12, by - 4); g.lineTo(bx + 8, by - 10); g.lineTo(bx + 48, by + 24); g.lineTo(bx + 40, by + 28); g.fill();
    g.fillStyle = '#6ef3ff'; g.fillRect(bx + 14, by + 10, 10, 4);
    g.fillStyle = '#333'; g.fillRect(bx - 24, by - 6, 10, 10);
  }

  // 3D: the base is drawn by js/dungeon3d.js from this same game state
  gl3d() { return ['dungeon', this]; }
  // distance to the wall straight ahead (the 3D view has no ray-cast depth buffer)
  wallAhead() {
    const ca = Math.cos(this.pa), sa = Math.sin(this.pa);
    for (let d = 0.05; d < 30; d += 0.05) if (this.solid(this.px + ca * d, this.py + sa * d)) return d;
    return 30;
  }

  draw() {
    if (!use3D()) {
    this.render();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.buf, 0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    }
    // crosshair
    ctx.strokeStyle = 'rgba(255,90,90,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2 - 12, H / 2); ctx.lineTo(W / 2 - 4, H / 2); ctx.moveTo(W / 2 + 4, H / 2); ctx.lineTo(W / 2 + 12, H / 2);
    ctx.moveTo(W / 2, H / 2 - 12); ctx.lineTo(W / 2, H / 2 - 4); ctx.moveTo(W / 2, H / 2 + 4); ctx.lineTo(W / 2, H / 2 + 12); ctx.stroke();
    // health
    panel(20, H - 76, 280, 56, { stroke: this.hp > 35 ? '#6ef3ff' : '#ff4040' });
    text('HEALTH', 36, H - 68, { max: 240, size: 16, color: '#6ef3ff' });
    ctx.fillStyle = '#112'; ctx.fillRect(36, H - 46, 248, 16);
    ctx.fillStyle = this.hp > 35 ? '#4fe36b' : '#ff4040'; ctx.fillRect(36, H - 46, 248 * this.hp / 100, 16);
    [...this.keys].forEach((k, i) => {   // a little card for every key you carry
      const x = 316 + i * 40, y = H - 60; ctx.fillStyle = KEYCARDS[k].css; ctx.fillRect(x, y, 34, 24); ctx.fillStyle = '#ffe08a'; ctx.fillRect(x + 4, y + 5, 8, 7); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(x + 4, y + 16, 26, 3);
    });
    if (this.hasEngine) { ctx.fillStyle = '#6ef3ff'; const cx = 316 + this.keys.size * 40; ctx.fillRect(cx, H - 60, 34, 24); text('COG', cx + 17, H - 56, { max: 30, size: 12, align: 'center', color: '#000', shadow: false }); }
    // objective
    panel(W - 420, 16, 404, 50, { stroke: '#ffd04a' });
    text('▸ ' + this.objective, W - 404, 30, { max: 372, size: 19, color: '#ffe9a8' });
    // boss bar
    if (this.boss && !['sleep'].includes(this.boss.state) && this.flags.arena) {
      text('DUNE COLOSSUS', W / 2, 74, { size: 20, align: 'center', color: '#ffb347' });
      ctx.fillStyle = '#300'; ctx.fillRect(W / 2 - 200, 100, 400, 14);
      ctx.fillStyle = '#ff8a1a'; ctx.fillRect(W / 2 - 200, 100, 400 * Math.max(0, this.boss.hp) / this.boss.max, 14);
    }
    // Artemis in your ear
    if (this.msgT > 0) {
      drawArtemis(56, 170, 0.6, this.t);
      const lines = wrapLines(this.msg, 540, 22, 'normal');
      panel(100, 100, 580, 40 + lines.length * 26, { stroke: '#6ef3ff' });
      text('ARTEMIS', 118, 108, { size: 17, color: '#6ef3ff' });
      lines.forEach((l, i) => text(l, 118, 132 + i * 26, { size: 22, weight: 'normal' }));
    }
    // controls reminder
    if (this.t < 9) {
      ctx.globalAlpha = Math.min(1, 9 - this.t);
      const pad = Input.lastDevice === 'pad';
      const B = Input.btn.bind(Input);
      const lines = pad ? [B('move') + ' move', B('look') + ' turn', B('fire') + ' fire   ' + B('use') + ' use'] : [B('move') + ' move', B('look') + ' or arrows: turn', B('fire') + ' fire   ' + B('use') + ' use'];
      panel(W - 300, H - 150, 280, 130, { stroke: '#ffd04a' });
      lines.forEach((l, i) => text(l, W - 282, H - 136 + i * 36, { max: 250, size: 21, color: '#ffe9a8' }));
      ctx.globalAlpha = 1;
    }
    if (this.hurt > 0) { ctx.fillStyle = `rgba(255,0,0,${this.hurt * 0.35})`; ctx.fillRect(0, 0, W, H); }
    if (this.dead > 0) {
      ctx.fillStyle = `rgba(80,0,0,${Math.min(0.85, this.dead)})`; ctx.fillRect(0, 0, W, H);
      text('Knocked down!', W / 2, H / 2 - 30, { size: 40, align: 'center' });
    }
  }
}
