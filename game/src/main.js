// STARLIGHT SALVAGE — boot + game loop. Serves ?shot=map|scan|planet|log&seed=N
// deterministic staged scenes for screenshots; otherwise a live playable game.

import { VIEW, STEP } from './config.js';
import { createWorld, stepWorld, resetWorld, EVENT_WIN, EVENT_OVER } from './world.js';
import { render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './render.js';
import { createInput, readControl } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const world = createWorld(seed);
const input = createInput(canvas);

let screen = SCREEN_TITLE;
let started = false;

if (shot) {
  // Staged screenshot scene: no input, just the frame.
  const staged = stageShot(shot, world);
  screen = staged.screen;
  started = screen !== SCREEN_TITLE;
  render(ctx, world, screen);
  document.title = `STARLIGHT SALVAGE — shot ${shot}`;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    // Camera for click-to-steer: recompute from the ship each frame.
    const ship = world.state.ship;
    const cam = {
      x: Math.max(0, Math.min(5200 - VIEW.width, ship.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(3600 - VIEW.height, ship.y - VIEW.height / 2)),
    };
    const ctl = readControl(input, cam);
    if (ctl.restart) {
      resetWorld(world);
      screen = SCREEN_TITLE;
      started = false;
    }
    if (screen === SCREEN_TITLE && ctl.launch) {
      started = true;
      screen = SCREEN_PLAY;
    }
    if (started && (screen === SCREEN_PLAY || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      while (acc >= STEP) {
        const ev = stepWorld(world, screen === SCREEN_PLAY ? ctl : { thrust: false, turn: 0, interact: false, target: null });
        if (ev & EVENT_WIN) screen = SCREEN_WIN;
        else if (ev & EVENT_OVER) screen = SCREEN_OVER;
        acc -= STEP;
      }
    }
    render(ctx, world, screen);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
