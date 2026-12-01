// input.js — mouse aim + fire, keyboard actions, with just-pressed tracking.
// The cannon answers in the same frame: aim is read from the mouse every frame,
// keys are consumed once per frame, never debounced.
import { CX, CY } from './entities.js';

export function createInput(canvas) {
  const input = {
    mouseX: CX,
    mouseY: 180,
    firing: false,
    clicked: false,
    pressed: new Set(),
    aimAngle: -Math.PI / 2,
  };
  const toGame = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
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
    input.firing = true;
    input.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.firing = false;
  });
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
  });
  window.addEventListener('blur', () => {
    input.firing = false;
  });
  input.consumeClick = () => {
    const c = input.clicked;
    input.clicked = false;
    return c;
  };
  input.endFrame = () => {
    input.pressed.clear();
  };
  input.updateAim = () => {
    input.aimAngle = Math.atan2(input.mouseY - CY, input.mouseX - CX);
  };
  return input;
}
