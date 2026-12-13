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
  const st = document.getElementById('stage'), gl = document.getElementById('gl');
  if (st) { st.style.width = cw + 'px'; st.style.height = ch + 'px'; }
  if (gl) { gl.style.width = cw + 'px'; gl.style.height = ch + 'px'; }
  canvas.width = Math.floor(cw * dpr);
  canvas.height = Math.floor(ch * dpr);
  SCALE = canvas.width / W;
}
addEventListener('resize', resize);
resize();

// true when the realistic 3D view is running (three.js loaded and WebGL works)
const use3D = () => !!(window.GFX && GFX.ready);
// true while the 3D view is still loading (gives up after 30 s, then the 2D backup art shows)
const gfxLoading = () => !use3D() && !(window.GFX && GFX.error) && performance.now() < 30000;   // a slow PC can take a while to set up the 3D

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
  glance: ['KeyQ', 'KeyC'],   // hold: look down at the cockpit consoles
};
// Standard gamepad layout: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 12-15 d-pad
// 100-103: left stick pushed up/down/left/right (for menus)
const PADMAP = {
  confirm: [0], back: [1],
  up: [12, 100], down: [13, 101], left: [14, 102], right: [15, 103],
  fire: [7, 5], use: [0, 2], transform: [3], boost: [4, 6], pause: [9], skip: [8],
  glance: [5, 13],   // RB or d-pad down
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
    if (gp && gp.id !== this.padId) { this.padId = gp.id; this.padType = /054c|playstation|dualshock|dualsense|ps[345]|wireless controller/i.test(gp.id) ? 'ps' : 'xbox'; }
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
    if (a === 'glance' && this.mouse.right) return true;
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
  // on-screen prompt for an action: a token that text() draws as a key, mouse or controller-button icon.
  // It is drawn for whichever input was used last, so prompts switch live. dev: '' = live, 'k' = keyboard, 'p' = controller
  btn(a, dev = '') { return '\u27E6' + (dev ? dev + ':' : '') + a + '\u27E7'; },
  padType: 'xbox',   // 'xbox' (also the default for unknown pads: ROG Ally, Odin, Retroid) or 'ps'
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
  if (e.button === 2) Input.mouse.right = true;
  if (Input.wantLock && !Input.locked && canvas.requestPointerLock) {
    try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { }
  }
});
addEventListener('mouseup', e => { if (e.button === 0) Input.mouse.down = false; if (e.button === 2) Input.mouse.right = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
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
const TOKEN = /\u27E6([^\u27E7]+)\u27E7/;
function text(str, x, y, o = {}) {
  str = String(str);
  const size = o.size || 26, weight = o.weight || 'bold';
  ctx.font = `${weight} ${size}px ${o.font || FONT}`;
  ctx.textBaseline = o.base || 'top';
  if (TOKEN.test(str)) return textWithIcons(str, x, y, o, size, weight);
  ctx.textAlign = o.align || 'left';
  if (o.shadow !== false) {
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    if (o.max) ctx.fillText(str, x + 2, y + 2, o.max); else ctx.fillText(str, x + 2, y + 2);
  }
  ctx.fillStyle = o.color || '#fff';
  if (o.max) ctx.fillText(str, x, y, o.max); else ctx.fillText(str, x, y);
}
// split "Press [confirm] to jump" into text and icon parts
function textParts(str) { return String(str).split(/\u27E6([^\u27E7]+)\u27E7/).map((p, i) => i % 2 ? { icon: p } : { t: p }).filter(p => p.icon || p.t); }
function measureStr(str, size, weight = 'bold') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  let w = 0; for (const p of textParts(str)) w += p.icon ? iconWidth(p.icon, size) : ctx.measureText(p.t).width;
  return w;
}
function textWithIcons(str, x, y, o, size, weight) {
  const parts = textParts(str), total = measureStr(str, size, weight);
  const k = o.max && total > o.max ? o.max / total : 1;
  const align = o.align || 'left';
  ctx.save();
  ctx.translate(align === 'center' ? x - total * k / 2 : align === 'right' ? x - total * k : x, y); ctx.scale(k, 1);
  ctx.textAlign = 'left'; let cx = 0;
  for (const p of parts) {
    if (p.icon) { drawIcon(p.icon, cx, 0, size); cx += iconWidth(p.icon, size); ctx.font = `${weight} ${size}px ${o.font || FONT}`; ctx.textBaseline = 'top'; continue; }
    if (o.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillText(p.t, cx + 2, 2); }
    ctx.fillStyle = o.color || '#fff'; ctx.fillText(p.t, cx, 0);
    cx += ctx.measureText(p.t).width;
  }
  ctx.restore();
}
// ---- button icons (our own drawings, in the style of each controller) ----
const KB_LABEL = { glance: 'Q', confirm: 'Enter', use: 'E', transform: 'T', boost: 'Shift', back: 'Esc', pause: 'Esc', fire: 'mouse', move: 'WASD', look: 'mouse-move' };
const PAD_BTN = { glance: 'RB', confirm: 'S', use: 'S', back: 'E', transform: 'N', boost: 'LB', fire: 'RT', pause: 'MENU', move: 'LS', look: 'RS' };
function iconSpec(tok) {
  let dev = '', a = tok; const i = tok.indexOf(':'); if (i > 0) { dev = tok.slice(0, i); a = tok.slice(i + 1); }
  const pad = dev ? dev === 'p' : Input.lastDevice === 'pad';
  if (!pad) { const l = KB_LABEL[a] || a; return { kind: l === 'mouse' || l === 'mouse-move' ? l : 'key', label: l }; }
  const b = PAD_BTN[a] || a, ps = Input.padType === 'ps';
  if ('SENW'.includes(b) && b.length === 1) return { kind: 'face', b, ps };
  if (b === 'LS' || b === 'RS') return { kind: 'stick', label: b === 'LS' ? (ps ? 'L' : 'LS') : (ps ? 'R' : 'RS') };
  if (b === 'MENU') return { kind: 'menu', ps };
  const names = ps ? { LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2' } : {};
  return { kind: 'pill', label: names[b] || b };
}
function iconWidth(tok, size) {
  const sp = iconSpec(tok), h = size * 1.15;
  if (sp.kind === 'key') { ctx.save(); ctx.font = `bold ${Math.round(size * 0.62)}px ${FONT}`; const w = Math.max(h, ctx.measureText(sp.label).width + size * 0.7); ctx.restore(); return w + size * 0.25; }
  if (sp.kind === 'pill' || sp.kind === 'menu') return h * 1.45 + size * 0.25;
  return h + size * 0.25;
}
function drawIcon(tok, x, y, size) {
  const sp = iconSpec(tok), h = size * 1.15, cy = y + size * 0.52, pad = size * 0.12;
  const w = iconWidth(tok, size) - size * 0.25, x0 = x + pad;
  ctx.save(); ctx.lineWidth = Math.max(1.5, size * 0.07); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const rr = (x1, y1, w1, h1, r) => { ctx.beginPath(); ctx.moveTo(x1 + r, y1); ctx.arcTo(x1 + w1, y1, x1 + w1, y1 + h1, r); ctx.arcTo(x1 + w1, y1 + h1, x1, y1 + h1, r); ctx.arcTo(x1, y1 + h1, x1, y1, r); ctx.arcTo(x1, y1, x1 + w1, y1, r); ctx.closePath(); };
  if (sp.kind === 'key') {
    // keyboard key cap
    rr(x0, cy - h / 2 + 2, w, h, size * 0.18); ctx.fillStyle = '#9aa0aa'; ctx.fill();
    rr(x0, cy - h / 2, w, h - 3, size * 0.18); ctx.fillStyle = '#eef0f4'; ctx.fill(); ctx.strokeStyle = '#555b66'; ctx.stroke();
    ctx.fillStyle = '#1b1e24'; ctx.font = `bold ${Math.round(size * 0.62)}px ${FONT}`; ctx.fillText(sp.label, x0 + w / 2, cy - 1);
  } else if (sp.kind === 'mouse' || sp.kind === 'mouse-move') {
    // mouse, left button lit for click
    const mw = h * 0.72, mx = x0 + (w - mw) / 2;
    rr(mx, cy - h / 2, mw, h, mw / 2); ctx.fillStyle = '#eef0f4'; ctx.fill(); ctx.strokeStyle = '#555b66'; ctx.stroke();
    if (sp.kind === 'mouse') { ctx.beginPath(); ctx.moveTo(mx + mw / 2, cy - h / 2); ctx.arc(mx + mw / 2, cy - h / 2 + mw / 2, mw / 2, -Math.PI / 2, Math.PI, true); ctx.lineTo(mx, cy - h * 0.05); ctx.lineTo(mx + mw / 2, cy - h * 0.05); ctx.closePath(); ctx.fillStyle = '#ff5a5a'; ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(mx + mw / 2, cy - h / 2); ctx.lineTo(mx + mw / 2, cy - h * 0.05); ctx.moveTo(mx, cy - h * 0.05); ctx.lineTo(mx + mw, cy - h * 0.05); ctx.stroke();
  } else if (sp.kind === 'face') {
    // face button: Xbox-style coloured letters, or PlayStation-style shapes
    const r = h / 2, fx = x0 + r;
    if (!sp.ps) {
      // classic Xbox look: a coloured button with the letter on it
      const col = { S: '#3fbf4a', E: '#e8413c', W: '#2f7fe0', N: '#f2c21b' }[sp.b];
      const gr = ctx.createRadialGradient(fx - r * 0.3, cy - r * 0.35, r * 0.1, fx, cy, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, col); gr.addColorStop(1, col);
      ctx.beginPath(); ctx.arc(fx, cy, r, 0, 7); ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.stroke();
      ctx.fillStyle = sp.b === 'N' ? '#3a2c00' : '#ffffff'; ctx.font = `bold ${Math.round(size * 0.72)}px ${FONT}`; ctx.fillText({ S: 'A', E: 'B', W: 'X', N: 'Y' }[sp.b], fx, cy + 1);
    } else {
      ctx.beginPath(); ctx.arc(fx, cy, r, 0, 7); ctx.fillStyle = '#16181d'; ctx.fill(); ctx.strokeStyle = '#3c414b'; ctx.stroke();
      const q = r * 0.5; ctx.lineWidth = Math.max(2, size * 0.1);
      if (sp.b === 'S') { ctx.strokeStyle = '#8fb4ff'; ctx.beginPath(); ctx.moveTo(fx - q, cy - q); ctx.lineTo(fx + q, cy + q); ctx.moveTo(fx + q, cy - q); ctx.lineTo(fx - q, cy + q); ctx.stroke(); }
      if (sp.b === 'E') { ctx.strokeStyle = '#ff6b6b'; ctx.beginPath(); ctx.arc(fx, cy, q, 0, 7); ctx.stroke(); }
      if (sp.b === 'W') { ctx.strokeStyle = '#f08ad6'; ctx.strokeRect(fx - q * 0.9, cy - q * 0.9, q * 1.8, q * 1.8); }
      if (sp.b === 'N') { ctx.strokeStyle = '#3fd0a8'; ctx.beginPath(); ctx.moveTo(fx, cy - q); ctx.lineTo(fx + q, cy + q * 0.75); ctx.lineTo(fx - q, cy + q * 0.75); ctx.closePath(); ctx.stroke(); }
    }
  } else if (sp.kind === 'stick') {
    const r = h / 2, fx = x0 + r;
    ctx.beginPath(); ctx.arc(fx, cy, r, 0, 7); ctx.fillStyle = '#16181d'; ctx.fill(); ctx.strokeStyle = '#8a909c'; ctx.stroke();
    ctx.beginPath(); ctx.arc(fx, cy, r * 0.62, 0, 7); ctx.stroke();
    ctx.fillStyle = '#e8eaee'; ctx.font = `bold ${Math.round(size * 0.42)}px ${FONT}`; ctx.fillText(sp.label, fx, cy + 1);
  } else {
    // shoulder buttons, triggers and the menu button
    rr(x0, cy - h * 0.42, w, h * 0.84, h * 0.3); ctx.fillStyle = '#16181d'; ctx.fill(); ctx.strokeStyle = '#8a909c'; ctx.stroke();
    ctx.fillStyle = '#e8eaee';
    if (sp.kind === 'menu') { if (sp.ps) { ctx.font = `bold ${Math.round(size * 0.36)}px ${FONT}`; ctx.fillText('OPTIONS', x0 + w / 2, cy + 1); } else for (let i = -1; i <= 1; i++) ctx.fillRect(x0 + w * 0.32, cy + i * h * 0.16 - 1, w * 0.36, Math.max(2, size * 0.07)); }
    else { ctx.font = `bold ${Math.round(size * 0.55)}px ${FONT}`; ctx.fillText(sp.label, x0 + w / 2, cy + 1); }
  }
  ctx.restore();
}
function textWidth(str, size, weight = 'bold') { return measureStr(str, size, weight); }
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
    if (measureStr(t, size, weight) > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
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
