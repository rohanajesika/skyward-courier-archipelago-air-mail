// Keyboard and mouse controls. Mouse position steers like a stick; keys always win while held.

import { clamp } from './config.js';

export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false, down: false };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (!event.repeat) onAction(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    mouse.y = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    mouse.down = true;
    onAction('pointer', event);
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    onAction(event.deltaY < 0 ? 'wheel-up' : 'wheel-down');
  }, { passive: false });

  function readControls() {
    let roll = 0;
    let pitch = 0;
    if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
    if (keys.has('arrowright') || keys.has('d')) roll += 1;
    if (keys.has('arrowup')) pitch -= 1;    // push stick forward: nose down
    if (keys.has('arrowdown')) pitch += 1;  // pull stick back: nose up
    if (roll === 0 && mouse.active && Math.abs(mouse.x) > 0.14) roll = clamp(mouse.x * 1.5, -1, 1);
    if (pitch === 0 && mouse.active && Math.abs(mouse.y) > 0.16) pitch = clamp(-mouse.y * 1.4, -1, 1);

    let throttleDelta = 0;
    if (keys.has('w') || keys.has('shift')) throttleDelta += 1;
    if (keys.has('s') || keys.has('control')) throttleDelta -= 1;

    let yaw = 0;
    if (keys.has('q')) yaw -= 1;
    if (keys.has('e')) yaw += 1;

    return {
      roll, pitch, yaw, throttleDelta,
      brake: keys.has('b') || keys.has(' '),
    };
  }

  return { readControls, keys, mouse };
}
