// Keyboard + mouse state. main.js reads this every frame; the world never
// touches the DOM itself, so the shot staging can feed it synthetic input.

// Keys that scroll the page when the game uses them — keep the browser quiet.
const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
]);

export function createInput() {
  return {
    keys: new Set(), // currently held key values (e.key)
    pressed: new Set(), // keys pressed since the last frame was consumed
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseClicked: false, // set on mousedown, cleared after one frame is consumed
  };
}

// Wire the real keyboard and mouse to an input object. Returns a cleanup fn.
export function attachInput(input, canvas) {
  function onKeyDown(event) {
    if (GAME_KEYS.has(event.key)) event.preventDefault();
    if (!event.repeat) input.pressed.add(event.key);
    input.keys.add(event.key);
  }
  function onKeyUp(event) {
    input.keys.delete(event.key);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    input.mouseDown = true;
    input.mouseClicked = true;
  }
  function onMouseUp() {
    input.mouseDown = false;
  }
  function onBlur() {
    input.keys.clear();
    input.mouseDown = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
  };
}

// Was this key pressed since the last consume? (For one-shot actions: dash,
// pause, restart.) The caller clears `pressed` after reading.
export function wasPressed(input, ...keys) {
  return keys.some((key) => input.pressed.has(key));
}

// Held-direction vector from WASD / arrows, normalised. Zero when nothing held.
export function thrustDirection(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('ArrowLeft') || input.keys.has('a') || input.keys.has('A')) x -= 1;
  if (input.keys.has('ArrowRight') || input.keys.has('d') || input.keys.has('D')) x += 1;
  if (input.keys.has('ArrowUp') || input.keys.has('w') || input.keys.has('W')) y -= 1;
  if (input.keys.has('ArrowDown') || input.keys.has('s') || input.keys.has('S')) y += 1;
  if (x !== 0 && y !== 0) {
    const len = Math.hypot(x, y);
    x /= len;
    y /= len;
  }
  return { x, y };
}

// Clear the one-frame flags after main.js has read them.
export function consumeFrameFlags(input) {
  input.pressed.clear();
  input.mouseClicked = false;
}
