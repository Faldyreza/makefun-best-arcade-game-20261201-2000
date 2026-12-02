// input.js — mouse aim + fire, keyboard (Space bomb, P pause, R restart,
// M mute, Enter start). All actions answer on the same frame they arrive:
// the main loop reads input.firing and the cannon angle every rAF tick.
export function createInput(canvas, handlers) {
  const input = { mouseX: 640, mouseY: 200, firing: false };

  const toGame = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * 1280) / r.width,
      y: ((e.clientY - r.top) * 720) / r.height,
    };
  };

  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toGame(e);
    input.mouseX = p.x;
    input.mouseY = p.y;
    if (e.button === 0) {
      input.firing = true;
      handlers.onPress();
    }
  });
  window.addEventListener('mouseup', () => { input.firing = false; });
  window.addEventListener('blur', () => { input.firing = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) handlers.onBomb();
    } else if (e.code === 'KeyP' && !e.repeat) {
      handlers.onPause();
    } else if (e.code === 'KeyR' && !e.repeat) {
      handlers.onRestart();
    } else if (e.code === 'KeyM' && !e.repeat) {
      handlers.onMute();
    } else if (e.code === 'Enter' && !e.repeat) {
      handlers.onStart();
    }
  });
  return input;
}
