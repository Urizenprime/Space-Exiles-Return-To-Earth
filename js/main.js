'use strict';
// ============================================================
//  MAIN LOOP + PAUSE MENU
// ============================================================
let paused = false;
const pauseMenu = new Menu([
  { label: 'Resume', fn: () => { paused = false; } },
  { label: 'Restart this part', fn: () => { paused = false; Game.go(Game.scene.name); } },
  { label: 'Full Screen', fn: () => toggleFullscreen() },
  { get label() { return 'Music: ' + (Music.on ? 'On' : 'Off'); }, fn: () => Music.toggle() },
  { label: 'Quit to Title', fn: () => { paused = false; Game.go('title'); } },
]);

// the 3D view (three.js) for scenes that have one: sc.gl3d() -> [view, state]
function render3d(sc, dt) {
  const g = use3D() && sc && sc.gl3d ? sc.gl3d() : null;
  const view = g && g[0];
  // line the 2D camera up with the 3D cockpit, so lasers and Dusters match the 3D world
  if (view === 'cockpit') { Cam.f = GFX.cockpitFocal(); Cam.cy = GFX.cockpitCY(); } else { Cam.f = 520; Cam.cy = H / 2 - 20; }
  if (window.GFX && GFX.ready) {
    try { GFX.render(dt, view || null, g && g[1]); } catch (e) { console.error('3D frame', e); GFX.ready = false; GFX.error = String(e); }
  }
}

let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  Input.poll();
  try { Music.update(); } catch (e) { console.error('music', e); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);   // see-through, so the 3D view below shows
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  try {
    const sc = Game.scene;
    if (sc && sc.name !== 'title' && sc.name !== 'controls' && Input.pressed('pause')) {
      paused = !paused; pauseMenu.i = 0;
      if (paused) releaseLock(); else if (sc.enter && (sc instanceof SpaceBattle || sc instanceof Dungeon || sc.lock)) Input.wantLock = true;
    }
    if (paused) {
      render3d(sc, 0);
      sc.draw();
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
      text('PAUSED', W / 2, 80, { size: 48, align: 'center' });
      pauseMenu.update(); pauseMenu.draw(W / 2, 170, 380);
      if (!paused && (sc instanceof SpaceBattle || sc instanceof Dungeon || sc.lock)) Input.wantLock = true;
    } else if (sc) {
      sc.update(dt);
      const now = Game.scene;
      render3d(now, dt);
      now.draw();
    }
  } catch (e) {
    console.error(e);
  }
  Input.endFrame();
  requestAnimationFrame(frame);
}
Game.state = Game.load() || Game.newState();
Game.go('title');
requestAnimationFrame(frame);
