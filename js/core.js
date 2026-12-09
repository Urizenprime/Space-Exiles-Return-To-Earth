'use strict';
// ============================================================
//  CORE: screen, input (keyboard, mouse, controller), sound,
//  text, dialogue, scene manager, save data
// ============================================================

let W = 960; const H = 540;          // logical screen size: 540 tall, 16:9 up to 20:9 wide
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let SCALE = 1;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = Math.round(Math.min(1200, Math.max(960, H * innerWidth / Math.max(1, innerHeight))));
  if (typeof Cam !== 'undefined') Cam.cx = W / 2;
  const s = Math.min(innerWidth / W, innerHeight / H);
  const cw = Math.floor(W * s), ch = Math.floor(H * s);
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  canvas.width = Math.floor(cw * dpr);
  canvas.height = Math.floor(ch * dpr);
  SCALE = canvas.width / W;
}
addEventListener('resize', resize);
resize();

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

// ------------------------------------------------------------
//  INPUT
// ------------------------------------------------------------
const KEYMAP = {
  confirm: ['Enter', 'Space', 'KeyE'],
  back: ['Escape', 'Backspace'],
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  fire: ['Space', 'KeyF', 'ControlLeft', 'ControlRight'],
  use: ['KeyE', 'Enter'],
  transform: ['KeyT'],
  boost: ['ShiftLeft', 'ShiftRight'],
  pause: ['Escape', 'KeyP'],
  skip: ['Tab'],
};
// Standard gamepad layout: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 12-15 d-pad
// 100-103: left stick pushed up/down/left/right (for menus)
const PADMAP = {
  confirm: [0], back: [1],
  up: [12, 100], down: [13, 101], left: [14, 102], right: [15, 103],
  fire: [7, 5], use: [0, 2], transform: [3], boost: [4, 6], pause: [9], skip: [8],
};

const Input = {
  keys: {}, prevKeys: {},
  pad: [], prevPad: [],
  axes: [0, 0, 0, 0],
  mouse: { x: 0, y: 0, dx: 0, dy: 0, down: false, clicked: false },
  lastDevice: 'kb',
  locked: false,
  wantLock: false,

  poll() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    for (const p of pads) if (p && p.connected) { gp = p; break; }
    const b = [];
    this.axes = [0, 0, 0, 0];
    if (gp) {
      for (let i = 0; i < gp.buttons.length; i++) b[i] = gp.buttons[i].pressed || gp.buttons[i].value > 0.4;
      const dz = v => Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82;
      for (let i = 0; i < 4; i++) this.axes[i] = dz(gp.axes[i] || 0);
      b[100] = gp.axes[1] < -0.55; b[101] = gp.axes[1] > 0.55;
      b[102] = gp.axes[0] < -0.55; b[103] = gp.axes[0] > 0.55;
      if (b.some(x => x) || this.axes.some(a => a !== 0)) this.lastDevice = 'pad';
    }
    this.pad = b;
  },
  endFrame() {
    this.prevKeys = Object.assign({}, this.keys);
    this.prevPad = this.pad.slice();
    this.mouse.dx = this.mouse.dy = 0;
    this.mouse.clicked = false;
  },
  held(a) {
    if ((KEYMAP[a] || []).some(k => this.keys[k])) return true;
    if ((PADMAP[a] || []).some(i => this.pad[i])) return true;
    if (a === 'fire' && this.mouse.down) return true;
    return false;
  },
  pressed(a) {
    if ((KEYMAP[a] || []).some(k => this.keys[k] && !this.prevKeys[k])) return true;
    if ((PADMAP[a] || []).some(i => this.pad[i] && !this.prevPad[i])) return true;
    return false;
  },
  // movement axis from WASD/arrows or left stick
  move() {
    let x = this.axes[0], y = this.axes[1];
    if (this.keys.KeyA) x -= 1; if (this.keys.KeyD) x += 1;
    if (this.keys.KeyW) y -= 1; if (this.keys.KeyS) y += 1;
    return { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
  },
  look() {
    let x = this.axes[2], y = this.axes[3];
    if (this.keys.ArrowLeft) x -= 1; if (this.keys.ArrowRight) x += 1;
    if (this.keys.ArrowUp) y -= 1; if (this.keys.ArrowDown) y += 1;
    return { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
  },
  btn(a) { // label for on-screen prompts
    const pad = this.lastDevice === 'pad';
    const L = {
      confirm: pad ? 'A' : 'Enter', use: pad ? 'A' : 'E', fire: pad ? 'RT' : 'Click',
      transform: pad ? 'Y' : 'T', boost: pad ? 'LB' : 'Shift', back: pad ? 'B' : 'Esc', pause: pad ? 'Menu' : 'Esc',
    };
    return L[a] || a;
  },
};

addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyF' && e.altKey) return;
  Input.keys[e.code] = true; Input.lastDevice = 'kb';
  Sfx.init();
  if (e.code === 'F11' || (e.code === 'KeyF' && e.shiftKey)) { e.preventDefault(); toggleFullscreen(); }
});
addEventListener('keyup', e => { Input.keys[e.code] = false; });
addEventListener('blur', () => { Input.keys = {}; Input.mouse.down = false; });
function mousePos(e) {
  const r = canvas.getBoundingClientRect();
  Input.mouse.x = (e.clientX - r.left) / r.width * W;
  Input.mouse.y = (e.clientY - r.top) / r.height * H;
}
canvas.addEventListener('mousemove', e => {
  mousePos(e);
  Input.mouse.dx += e.movementX || 0; Input.mouse.dy += e.movementY || 0;
});
document.addEventListener('mousemove', e => {
  if (Input.locked) { /* handled above when locked: canvas still gets events */ }
});
canvas.addEventListener('mousedown', e => {
  mousePos(e); Input.lastDevice = 'kb'; Sfx.init();
  if (e.button === 0) { Input.mouse.down = true; Input.mouse.clicked = true; }
  if (Input.wantLock && !Input.locked && canvas.requestPointerLock) {
    try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { }
  }
});
addEventListener('mouseup', e => { if (e.button === 0) Input.mouse.down = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('pointerlockchange', () => { Input.locked = document.pointerLockElement === canvas; });
addEventListener('gamepadconnected', () => { Input.lastDevice = 'pad'; Sfx.init(); });
function releaseLock() { Input.wantLock = false; if (document.pointerLockElement) document.exitPointerLock(); }
function autoFullscreen() {
  // go full screen when a game starts (handhelds, phones, TV); harmless if not allowed
  try { if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) { }
}
function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen();
  } catch (e) { }
}

// ------------------------------------------------------------
//  SOUND (all made with code, no files)
// ------------------------------------------------------------
const Sfx = {
  ac: null, master: null, noiseBuf: null, volume: 0.6,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    try {
      this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ac.createGain(); this.master.gain.value = this.volume;
      this.master.connect(this.ac.destination);
      const len = this.ac.sampleRate * 2;
      this.noiseBuf = this.ac.createBuffer(1, len, this.ac.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ac = null; }
  },
  tone(f, dur, type = 'square', vol = 0.2, f2 = null, delay = 0) {
    if (!this.ac) return;
    const t = this.ac.currentTime + delay;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol = 0.3, freq = 1200, freq2 = 200, delay = 0) {
    if (!this.ac) return;
    const t = this.ac.currentTime + delay;
    const s = this.ac.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ac.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, freq2), t + dur);
    const g = this.ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.05);
  },
  laser() { this.tone(1400, 0.12, 'square', 0.07, 300); },
  blaster() { this.tone(900, 0.14, 'sawtooth', 0.08, 120); this.noise(0.08, 0.08, 3000, 500); },
  enemyShot() { this.tone(300, 0.25, 'sawtooth', 0.05, 900); },
  boom() { this.noise(0.6, 0.35, 1600, 60); this.tone(110, 0.4, 'sine', 0.2, 40); },
  bigBoom() { this.noise(2.5, 0.6, 2000, 30); this.tone(70, 2.0, 'sine', 0.4, 20); },
  hit() { this.tone(220, 0.08, 'square', 0.08, 110); },
  hurt() { this.noise(0.25, 0.3, 900, 100); this.tone(140, 0.2, 'square', 0.1, 60); },
  pickup() { this.tone(660, 0.1, 'square', 0.08); this.tone(990, 0.15, 'square', 0.08, null, 0.08); },
  door() { this.noise(0.5, 0.15, 400, 100); this.tone(80, 0.5, 'sawtooth', 0.06, 50); },
  blip() { this.tone(880, 0.04, 'square', 0.04); },
  select() { this.tone(520, 0.06, 'square', 0.06); },
  good() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, 'square', 0.06, null, i * 0.09)); },
  bad() { this.tone(200, 0.25, 'square', 0.07, 120); },
  alarm() { this.tone(740, 0.18, 'square', 0.05); this.tone(560, 0.18, 'square', 0.05, null, 0.2); },
  sand() { this.noise(0.9, 0.18, 4000, 600); },
  transform() { this.tone(120, 1.2, 'sawtooth', 0.1, 480); this.noise(1.2, 0.12, 600, 2400); this.tone(980, 0.2, 'square', 0.06, null, 1.2); },
  jump() { this.tone(80, 2.5, 'sawtooth', 0.15, 1600); this.noise(2.5, 0.25, 200, 6000); },
  // gentle background hum
  hum: null,
  startHum(freq = 55, vol = 0.04) {
    if (!this.ac) return; this.stopHum();
    const o1 = this.ac.createOscillator(), o2 = this.ac.createOscillator(), g = this.ac.createGain();
    o1.type = 'sine'; o2.type = 'sine'; o1.frequency.value = freq; o2.frequency.value = freq * 1.505;
    g.gain.value = 0; g.gain.linearRampToValueAtTime(vol, this.ac.currentTime + 2);
    o1.connect(g); o2.connect(g); g.connect(this.master); o1.start(); o2.start();
    this.hum = { o1, o2, g };
  },
  stopHum() {
    if (!this.hum || !this.ac) return;
    const h = this.hum; this.hum = null;
    h.g.gain.linearRampToValueAtTime(0, this.ac.currentTime + 0.8);
    setTimeout(() => { try { h.o1.stop(); h.o2.stop(); } catch (e) { } }, 1000);
  },
};

// ------------------------------------------------------------
//  TEXT
// ------------------------------------------------------------
const FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';
function text(str, x, y, o = {}) {
  ctx.font = `${o.weight || 'bold'} ${o.size || 26}px ${o.font || FONT}`;
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.base || 'top';
  if (o.shadow !== false) {
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    if (o.max) ctx.fillText(str, x + 2, y + 2, o.max); else ctx.fillText(str, x + 2, y + 2);
  }
  ctx.fillStyle = o.color || '#fff';
  if (o.max) ctx.fillText(str, x, y, o.max); else ctx.fillText(str, x, y);
}
function textWidth(str, size, weight = 'bold') { ctx.font = `${weight} ${size}px ${FONT}`; return ctx.measureText(str).width; }
// wrap text into at most maxLines lines, shrinking the size until it fits
function fitWrap(str, maxW, size, maxLines, weight = 'normal') {
  let s = size, lines = wrapLines(str, maxW, s, weight);
  while (lines.length > maxLines && s > 14) { s -= 1; lines = wrapLines(str, maxW, s, weight); }
  return { lines, size: s };
}
function wrapLines(str, maxW, size, weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = str.split(' '); const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}
function panel(x, y, w, h, o = {}) {
  ctx.fillStyle = o.fill || 'rgba(8,12,24,0.88)';
  ctx.strokeStyle = o.stroke || '#c3202c';
  ctx.lineWidth = o.lw || 3;
  ctx.beginPath();
  const c = 12;
  ctx.moveTo(x + c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + c); ctx.closePath();
  ctx.fill(); ctx.stroke();
}
function prompt(label, x, y, align = 'right') {
  const k = label;
  text(k, x, y, { size: 20, color: '#ffd04a', align });
}

// ------------------------------------------------------------
//  DIALOGUE (talking with Artemis and others)
// ------------------------------------------------------------
const SPEAKERS = {
  ARTEMIS: '#6ef3ff', ASH: '#ff6a6a', YOU: '#ff6a6a', COMMAND: '#9fd0ff', 'BLUE TWO': '#a8ffb0',
  AURORA: '#ffd27a', '???': '#cccccc', 'SCIENTIST?': '#e0e0e0', BIOSCAN: '#ff8080', OVERRIDE: '#ffd04a',
};
class Dialogue {
  constructor(lines, onDone) {
    this.lines = lines; this.i = 0; this.chars = 0; this.onDone = onDone; this.done = false; this.t = 0;
    this.started = false;
  }
  get line() { return this.lines[this.i]; }
  update(dt) {
    if (this.done) return;
    const L = this.line;
    if (!L._ran) { L._ran = true; if (L.mood && typeof ARTEMIS_MOOD !== 'undefined') ARTEMIS_MOOD = L.mood; if (L.fn) L.fn(); }
    this.t += dt;
    const before = Math.floor(this.chars);
    this.chars += dt * 48;
    if (Math.floor(this.chars) !== before && Math.floor(this.chars) % 3 === 0 && this.chars < L.text.length) {
      if (L.who === 'ARTEMIS') Sfx.tone(1200 + Math.random() * 300, 0.025, 'sine', 0.03);
    }
    const full = this.chars >= L.text.length;
    if (L.auto && full && this.t > L.auto) return this.advance();
    if (this.t > 0.15 && (Input.pressed('confirm') || Input.mouse.clicked)) {
      if (!full) this.chars = L.text.length;
      else this.advance();
    }
  }
  advance() {
    this.i++; this.chars = 0; this.t = 0;
    if (this.i >= this.lines.length) { this.done = true; if (this.onDone) this.onDone(); }
    else Sfx.blip();
  }
  draw() {
    if (this.done) return;
    const L = this.line;
    const x = 40, w = W - 80, h = 150, y = H - h - 20;
    panel(x, y, w, h, { stroke: SPEAKERS[L.who] || '#c3202c' });
    if (L.who) text(L.who, x + 24, y + 14, { size: 24, color: SPEAKERS[L.who] || '#fff' });
    // size is chosen from the whole line so the text doesn't jump while it types out
    const fit = fitWrap(L.text, w - 60, 27, 3);
    const shown = L.text.slice(0, Math.floor(this.chars));
    const lines = wrapLines(shown, w - 60, fit.size, 'normal');
    lines.slice(0, 3).forEach((ln, i) => text(ln, x + 24, y + 48 + i * (fit.size + 5), { size: fit.size, weight: 'normal', max: w - 48 }));
    if (this.chars >= L.text.length && !L.auto) {
      const blink = (performance.now() / 400 | 0) % 2;
      if (blink) text('▶ ' + Input.btn('confirm'), x + w - 20, y + h - 34, { max: 160, size: 20, color: '#ffd04a', align: 'right' });
    }
  }
}

// Radio chatter during action: shows at the top, moves on by itself
class Comms {
  constructor() { this.queue = []; this.cur = null; this.t = 0; }
  say(who, text, dur = 3.6) { this.queue.push({ who, text, dur }); }
  update(dt) {
    if (!this.cur && this.queue.length) { this.cur = this.queue.shift(); this.t = 0; Sfx.noise(0.15, 0.05, 3000, 1500); }
    if (this.cur) { this.t += dt; if (this.t > this.cur.dur) this.cur = null; }
  }
  draw() {
    if (!this.cur) return;
    const c = this.cur;
    const lines = wrapLines(c.text, 560, 22, 'normal');
    const h = 44 + lines.length * 26;
    panel(20, 20, 600, h, { stroke: SPEAKERS[c.who] || '#9fd0ff', fill: 'rgba(5,10,20,0.8)' });
    text('◉ ' + c.who, 36, 28, { max: 560, size: 20, color: SPEAKERS[c.who] || '#9fd0ff' });
    lines.forEach((l, i) => text(l, 36, 56 + i * 26, { size: 22, weight: 'normal' }));
  }
}

// ------------------------------------------------------------
//  GAME STATE + SAVE
// ------------------------------------------------------------
const Game = {
  scene: null,
  state: null,
  fade: 0, fadeTarget: 0,
  newState() { return { step: 'opening', day: 1, daysLeft: 9, hasEngine: false }; },
  save() { try { localStorage.setItem('usg_save_v1', JSON.stringify(this.state)); } catch (e) { } },
  load() { try { const s = JSON.parse(localStorage.getItem('usg_save_v1')); return s && s.step ? s : null; } catch (e) { return null; } },
  go(name) {
    if (this.scene && this.scene.exit) this.scene.exit();
    const make = SCENES[name];
    if (!make) { console.error('no scene', name); return; }
    this.scene = make();
    this.scene.name = name;
    if (this.state && name !== 'title') { this.state.step = name; this.save(); }
    if (this.scene.enter) this.scene.enter();
  },
};
const SCENES = {};

// Small helper: run a list of timed events
class Timeline {
  constructor(events) { this.events = events.slice().sort((a, b) => a.t - b.t); this.t = 0; this.i = 0; }
  update(dt) {
    this.t += dt;
    while (this.i < this.events.length && this.events[this.i].t <= this.t) { this.events[this.i].fn(); this.i++; }
  }
}
