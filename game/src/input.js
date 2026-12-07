// STARLIGHT SALVAGE — keyboard + mouse input. WASD/arrows fly, E interacts,
// click steers toward a point, F toggles the log highlight, R restarts, Enter launches.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    target: null, // world coords to steer toward, or null
    pressed: new Set(), // keys pressed since last read, for one-shot actions
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.key.toLowerCase());
    input.keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  });
  return input;
}

function keyDown(input, ...names) {
  return names.some((n) => input.keys.has(n));
}

// Read one frame of control from the input state. `cam` maps screen clicks to world
// coords. Consumes one-shot presses.
export function readControl(input, cam) {
  const ctl = { thrust: false, turn: 0, interact: false, target: null };
  if (keyDown(input, 'w', 'arrowup')) ctl.thrust = true;
  if (keyDown(input, 'a', 'arrowleft')) ctl.turn -= 1;
  if (keyDown(input, 'd', 'arrowright')) ctl.turn += 1;
  if (keyDown(input, 's', 'arrowdown')) {
    ctl.thrust = true;
    ctl.turn = 0;
    // S brakes: thrust backwards is not modelled; treat as a gentle stop instead.
    ctl.brake = true;
  }
  if (keyDown(input, 'e')) ctl.interact = true;
  if (input.click) {
    ctl.target = { x: input.click.x + cam.x, y: input.click.y + cam.y };
    input.click = null;
  } else if (input.target) {
    ctl.target = input.target;
  }
  ctl.launch = input.pressed.has('enter');
  ctl.restart = input.pressed.has('r');
  ctl.logKey = input.pressed.has('f');
  input.pressed.clear();
  return ctl;
}
