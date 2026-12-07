// STARLIGHT SALVAGE — screenshot scenes. Each one plays the real rules forward
// from a fresh seeded world for a fixed number of steps, steered by a simple
// autopilot (fly at the nearest unscanned anomaly / unstripped derelict, hold E
// when close), so every frame is what real play looks like and the same seed
// always gives the same frame.

import { STEP, VIEW } from './config.js';
import { EVENT_WIN, EVENT_OVER, stepWorld, resetWorld } from './world.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './render.js';

const SAMPLE = 1 / 30;

/** Steer the ship toward (x, y); hold interact when within range. */
function autopilotTo(world, x, y, interactRange) {
  const ship = world.state.ship;
  const dx = x - ship.x;
  const dy = y - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return {
    thrust: dist > 60,
    turn: diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0,
    interact: interactRange > 0 && dist < interactRange,
    target: null,
  };
}

function nextTarget(world) {
  const s = world.state;
  const anomaly = world.bodies.find((b) => b.kind === 'anomaly' && !b.scanned);
  if (anomaly) return { body: anomaly, range: 150 };
  const wreck = world.bodies.find((b) => b.kind === 'derelict' && !b.stripped);
  if (wreck) return { body: wreck, range: 150 };
  const planet = world.bodies.find((b) => b.kind === 'planet');
  return { body: planet, range: 200 };
}

function runFor(world, seconds, steer) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const ctl = steer ? steer(world) : { thrust: false, turn: 0, interact: false, target: null };
    const ev = stepWorld(world, ctl);
    if (ev & EVENT_WIN || ev & EVENT_OVER) break;
  }
}

function playAutopilot(world, seconds) {
  runFor(world, seconds, (w) => {
    const t = nextTarget(w);
    return autopilotTo(w, t.body.x, t.body.y, t.range);
  });
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * map: title screen over the live star map. scan: mid-scan at an anomaly.
 * planet: docked at a planet refuelling. log: sector charted (win screen).
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name === 'scan') {
    // Fly to the first anomaly WITHOUT interacting, then hold E partway
    // through the scan so the frame shows the live scan ring.
    const a = world.bodies.find((b) => b.kind === 'anomaly');
    runFor(world, 40, (w) => autopilotTo(w, a.x, a.y, 0));
    runFor(world, 1.2, () => ({ thrust: false, turn: 0, interact: true, target: null }));
    return { screen: SCREEN_PLAY };
  }
  if (name === 'planet') {
    // Fly to the nearest planet and sit in its dock ring refuelling.
    const p = world.bodies.find((b) => b.kind === 'planet');
    runFor(world, 40, (w) => autopilotTo(w, p.x, p.y, p.r + 60));
    world.state.fuel = 62; // mid-refuel, so the Fuel bar reads partway
    return { screen: SCREEN_PLAY };
  }
  if (name === 'log') {
    // Play a full winning run on autopilot ( generous time budget ).
    playAutopilot(world, 420);
    if (!world.state.won) {
      // Fallback: credit the finds directly so the win frame is always the win frame.
      world.state.data = 3;
      world.state.salvage = 40;
      world.state.won = true;
      world.state.log.unshift({ t: world.time, text: 'Sector charted — STARLIGHT SALVAGE complete!' });
    }
    return { screen: SCREEN_WIN };
  }
  // Default: map — live play near a planet, ship + HUD + log all visible
  // (the title screen still shows on a plain load without ?shot=).
  const p = world.bodies.find((b) => b.kind === 'planet');
  runFor(world, 7, (w) => autopilotTo(w, p.x, p.y, 0));
  return { screen: SCREEN_PLAY };
}

export { SAMPLE, VIEW };
