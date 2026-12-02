// input.js — mouse aim + fire, keyboard: Space bomb, P pause, R restart, M mute, Enter start.
// All input is read in the frame loop, so controls answer in the same frame.
export function createInput(canvas, hooks) {
  const input = {
    mouseX: 640,
    mouseY: 200,
    firing: false,
    aimAngle: -Math.PI / 2,
  };

  function toGame(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / Math.max(1, r.width)) * 1280,
      y: ((clientY - r.top) / Math.max(1, r.height)) * 720,
    };
  }

  function track(e) {
    const p = toGame(e.clientX, e.clientY);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.aimAngle = Math.atan2(p.y - 360, p.x - 640);
  }

  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', (e) => {
    track(e);
    input.firing = true;
    hooks.onPress();
  });
  window.addEventListener('mouseup', () => { input.firing = false; });
  window.addEventListener('blur', () => { input.firing = false; });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); hooks.onBomb(); }
    else if (e.code === 'KeyP') hooks.onPause();
    else if (e.code === 'KeyR') hooks.onRestart();
    else if (e.code === 'KeyM') hooks.onMute();
    else if (e.code === 'Enter') hooks.onStart();
  });

  return input;
}
