// STARLIGHT SALVAGE — world model: generation, ship physics, scanning, docking,
// salvage, anomalies, discovery log, win/lose. Pure state + step(); rendering lives
// in render.js, input in input.js.

import { WORLD, SHIP, SCAN, DOCK, WIN, STEP } from './config.js';
import { makeRng, range, pick, int } from './random.js';

export const KIND_PLANET = 'planet';
export const KIND_DERELICT = 'derelict';
export const KIND_ANOMALY = 'anomaly';
export const KIND_ASTEROID = 'asteroid';

export const EVENT_NONE = 0;
export const EVENT_FOUND = 1;
export const EVENT_WIN = 2;
export const EVENT_OVER = 4;

const PLANET_DEFS = [
  { name: 'Vermilion', kind: 'lava', color: '#e8492f', glow: '#ff8a5c', desc: 'lava world, rivers of molten rock' },
  { name: 'Halcyon', kind: 'ocean', color: '#2f8fe8', glow: '#6fc4ff', desc: 'ocean world, storm seas' },
  { name: 'Thessaly', kind: 'jungle', color: '#3fae5a', glow: '#8fe6a0', desc: 'jungle world, bio-luminescent canopy' },
  { name: 'Kharun', kind: 'desert', color: '#d9a441', glow: '#f2cd7d', desc: 'desert world, buried ruins' },
  { name: 'Ostra', kind: 'gas', color: '#c98fd6', glow: '#e3b8f2', desc: 'gas giant, ringed storms' },
  { name: 'Nivalis', kind: 'ice', color: '#bfe6f2', glow: '#ffffff', desc: 'ice world, frozen methane lakes' },
];

const DERELICT_NAMES = ['SS Meridian', 'Kestrel-9', 'The Hollow Star'];
const ANOMALY_NAMES = [
  'Whisper Signal',
  'Gravity Ripple',
  'Crystal Bloom',
  'Dead Beacon',
  'Ion Storm Eye',
];

function farFrom(rng, placed, x, y, minDist) {
  return placed.every((p) => {
    const dx = p.x - x;
    const dy = p.y - y;
    return dx * dx + dy * dy > minDist * minDist;
  });
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    time: 0,
    state: freshState(),
    stars: [],
    nebulas: [],
    bodies: [],
    asteroids: [],
  };
  // Backdrop: 3 soft nebulas + 420 stars.
  const nebColors = ['#173a6e', '#5b2a6e', '#0f5a52'];
  for (let i = 0; i < 3; i += 1) {
    world.nebulas.push({
      x: range(rng, 400, WORLD.width - 400),
      y: range(rng, 300, WORLD.height - 300),
      r: range(rng, 700, 1100),
      color: nebColors[i % nebColors.length],
    });
  }
  for (let i = 0; i < 420; i += 1) {
    world.stars.push({
      x: range(rng, 0, WORLD.width),
      y: range(rng, 0, WORLD.height),
      r: range(rng, 0.6, 2.1),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }
  // 6 planets, spread out.
  const placed = [];
  PLANET_DEFS.forEach((def, i) => {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries += 1) {
      x = range(rng, 500, WORLD.width - 500);
      y = range(rng, 420, WORLD.height - 420);
      if (farFrom(rng, placed, x, y, 900)) break;
    }
    placed.push({ x, y });
    world.bodies.push({
      id: `planet-${i}`,
      kind: KIND_PLANET,
      name: def.name,
      sub: def.kind,
      desc: def.desc,
      color: def.color,
      glow: def.glow,
      x,
      y,
      r: def.kind === 'gas' ? 150 : int(rng, 86, 118),
      ring: def.kind === 'gas',
      docked: false,
    });
  });
  // 3 derelict ships worth stripping.
  DERELICT_NAMES.forEach((name, i) => {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries += 1) {
      x = range(rng, 420, WORLD.width - 420);
      y = range(rng, 360, WORLD.height - 360);
      if (farFrom(rng, placed, x, y, 700)) break;
    }
    placed.push({ x, y });
    world.bodies.push({
      id: `derelict-${i}`,
      kind: KIND_DERELICT,
      name,
      sub: 'derelict',
      desc: pick(rng, ['abandoned freighter', 'dead survey ship', 'burned-out hauler']),
      color: '#9aa7b5',
      glow: '#ffb03a',
      x,
      y,
      r: 54,
      salvage: int(rng, 14, 22),
      stripped: false,
      spin: range(rng, 0, Math.PI * 2),
    });
  });
  // 5 anomalies worth scanning for Data.
  ANOMALY_NAMES.forEach((name, i) => {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries += 1) {
      x = range(rng, 420, WORLD.width - 420);
      y = range(rng, 360, WORLD.height - 360);
      if (farFrom(rng, placed, x, y, 620)) break;
    }
    placed.push({ x, y });
    world.bodies.push({
      id: `anomaly-${i}`,
      kind: KIND_ANOMALY,
      name,
      sub: 'anomaly',
      desc: pick(rng, ['unknown signal source', 'spatial distortion', 'alien artefact field']),
      color: '#ffd94d',
      glow: '#fff3a8',
      x,
      y,
      r: 34,
      scanned: false,
      pulse: range(rng, 0, Math.PI * 2),
    });
  });
  // Asteroid drift hazards.
  for (let i = 0; i < 26; i += 1) {
    world.asteroids.push({
      x: range(rng, 200, WORLD.width - 200),
      y: range(rng, 200, WORLD.height - 200),
      r: range(rng, 12, 34),
      rot: range(rng, 0, Math.PI * 2),
      spin: range(rng, -0.4, 0.4),
      vx: range(rng, -8, 8),
      vy: range(rng, -8, 8),
    });
  }
  return world;
}

function freshState() {
  return {
    ship: {
      x: WORLD.width / 2,
      y: WORLD.height / 2 + 320,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      thrusting: false,
    },
    fuel: SHIP.fuelMax,
    salvage: 0,
    data: 0,
    credits: 0,
    scan: null, // { bodyId, progress }
    log: [],
    found: 0,
    won: false,
    over: false,
    message: '',
    messageAt: 0,
  };
}

export function resetWorld(world) {
  const keep = { stars: world.stars, nebulas: world.nebulas, bodies: world.bodies, asteroids: world.asteroids };
  world.state = freshState();
  world.time = 0;
  world.stars = keep.stars;
  world.nebulas = keep.nebulas;
  world.bodies = keep.bodies;
  world.asteroids = keep.asteroids;
  for (const b of world.bodies) {
    b.stripped = false;
    b.scanned = false;
    b.docked = false;
    b.dockLogged = false;
  }
}

function log(world, text) {
  const s = world.state;
  s.log.unshift({ t: world.time, text });
  if (s.log.length > 7) s.log.pop();
}

function nearestBody(world, maxDist) {
  const s = world.state.ship;
  let best = null;
  let bestD = maxDist;
  for (const b of world.bodies) {
    const dx = b.x - s.x;
    const dy = b.y - s.y;
    const d = Math.hypot(dx, dy) - b.r;
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function setMessage(world, text) {
  world.state.message = text;
  world.state.messageAt = world.time;
}

// One fixed step. `ctl` = { thrust, turn, interact, target } from input or autopilot.
// Returns an event bitmask.
export function stepWorld(world, ctl) {
  const s = world.state;
  if (s.won || s.over) return EVENT_NONE;
  world.time += STEP;
  const ship = s.ship;

  // Steering: turn with A/D or arrows, thrust with W/up. Mouse target steers too.
  if (ctl.target) {
    const want = Math.atan2(ctl.target.y - ship.y, ctl.target.x - ship.x);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += Math.max(-SHIP.turn * STEP, Math.min(SHIP.turn * STEP, diff));
  } else if (ctl.turn) {
    ship.angle += ctl.turn * SHIP.turn * STEP;
  }
  const thrusting = (ctl.thrust || ctl.target) && s.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * STEP;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * STEP;
    s.fuel = Math.max(0, s.fuel - SHIP.fuelDrain * STEP);
  }
  const drag = Math.exp(-SHIP.drag * STEP);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x + ship.vx * STEP));
  ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y + ship.vy * STEP));

  // Asteroids drift; a hard bump costs fuel and knocks the ship.
  for (const a of world.asteroids) {
    a.x += a.vx * STEP;
    a.y += a.vy * STEP;
    a.rot += a.spin * STEP;
    if (a.x < 60 || a.x > WORLD.width - 60) a.vx *= -1;
    if (a.y < 60 || a.y > WORLD.height - 60) a.vy *= -1;
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d < a.r + SHIP.radius * 0.7 && d > 0.01) {
      ship.vx = (dx / d) * 220;
      ship.vy = (dy / d) * 220;
      s.fuel = Math.max(0, s.fuel - 4);
      setMessage(world, 'Hull scrape! −4 fuel');
    }
  }

  // Docking: near a planet refuels.
  let events = EVENT_NONE;
  const near = nearestBody(world, DOCK.range + 40);
  const docked = near && near.kind === KIND_PLANET && Math.hypot(ship.x - near.x, ship.y - near.y) < near.r + DOCK.range;
  if (docked && s.fuel < SHIP.fuelMax) {
    s.fuel = Math.min(SHIP.fuelMax, s.fuel + DOCK.refuelRate * STEP);
    if (!near.dockLogged) {
      near.dockLogged = true;
      log(world, `Docked at ${near.name} — refuelling`);
    }
  }
  // Clear the dock log flag once the ship has flown well clear of the planet.
  for (const b of world.bodies) {
    if (b.kind === KIND_PLANET && b.dockLogged && Math.hypot(ship.x - b.x, ship.y - b.y) > b.r + 420) {
      b.dockLogged = false;
    }
  }

  // Interact: scan an anomaly (hold near it) or strip a derelict.
  if (ctl.interact) {
    const target = nearestBody(world, SCAN.range + 60);
    if (target && target.kind === KIND_ANOMALY && !target.scanned) {
      if (!s.scan || s.scan.bodyId !== target.id) s.scan = { bodyId: target.id, progress: 0 };
      s.scan.progress += STEP / SCAN.seconds;
      if (s.scan.progress >= 1) {
        target.scanned = true;
        s.data += 1;
        s.found += 1;
        s.scan = null;
        log(world, `Scanned ${target.name} — +1 Data (${target.desc})`);
        setMessage(world, `${target.name} scanned — Data +1`);
        events |= EVENT_FOUND;
      }
    } else if (target && target.kind === KIND_DERELICT && !target.stripped) {
      target.stripped = true;
      s.salvage += target.salvage;
      s.credits += target.salvage * 12;
      s.found += 1;
      log(world, `Stripped ${target.name} — +${target.salvage} Salvage`);
      setMessage(world, `${target.name} stripped — Salvage +${target.salvage}`);
      events |= EVENT_FOUND;
    } else if (target && target.kind === KIND_PLANET) {
      setMessage(world, `${target.name}: ${target.desc} — dock to refuel`);
    }
  } else {
    s.scan = null;
  }

  // Win: enough Data and Salvage to chart the sector.
  if (s.data >= WIN.data && s.salvage >= WIN.salvage) {
    s.won = true;
    log(world, 'Sector charted — STARLIGHT SALVAGE complete!');
    return events | EVENT_WIN;
  }
  // Lose: out of fuel, adrift.
  if (s.fuel <= 0 && speed < 6) {
    s.over = true;
    log(world, 'Fuel exhausted — adrift in the dark');
    return events | EVENT_OVER;
  }
  return events;
}

export function objectiveHint(world) {
  const s = world.state;
  if (s.data < WIN.data) {
    const a = world.bodies.find((b) => b.kind === KIND_ANOMALY && !b.scanned);
    return a ? { body: a, text: `Scan anomalies — ${s.data}/${WIN.data} Data` } : null;
  }
  const d = world.bodies.find((b) => b.kind === KIND_DERELICT && !b.stripped);
  return d ? { body: d, text: `Strip derelicts — ${s.salvage}/${WIN.salvage} Salvage` } : null;
}
