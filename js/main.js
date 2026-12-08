'use strict';
// ============================================================
//  MAIN LOOP + PAUSE MENU
// ============================================================
let paused = false;
const pauseMenu = new Menu([
  { label: 'Resume', fn: () => { paused = false; } },
  { label: 'Restart this part', fn: () => { paused = false; Game.go(Game.scene.name); } },
  { label: 'Full Screen', fn: () => toggleFullscreen() },
  { label: 'Quit to Title', fn: () => { paused = false; Game.go('title'); } },
]);

let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  Input.poll();
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  try {
    const sc = Game.scene;
    if (sc && sc.name !== 'title' && sc.name !== 'controls' && Input.pressed('pause')) {
      paused = !paused; pauseMenu.i = 0;
      if (paused) releaseLock(); else if (sc.enter && (sc instanceof SpaceBattle || sc instanceof Dungeon)) Input.wantLock = true;
    }
    if (paused) {
      sc.draw();
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
      text('PAUSED', W / 2, 80, { size: 48, align: 'center' });
      pauseMenu.update(); pauseMenu.draw(W / 2, 170, 380);
      if (!paused && (sc instanceof SpaceBattle || sc instanceof Dungeon)) Input.wantLock = true;
    } else if (sc) {
      sc.update(dt);
      if (Game.scene === sc) sc.draw(); else Game.scene.draw();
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
