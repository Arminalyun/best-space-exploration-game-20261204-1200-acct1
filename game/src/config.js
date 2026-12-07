// STARLIGHT SALVAGE — configuration. Top-down space exploration: pilot a salvage
// ship across a procedurally generated star map, scan anomalies, strip derelicts,
// dock at planets for fuel, and fill the discovery log. Canvas 1280x720.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 5200, height: 3600 };
export const STEP = 1 / 60;

export const SHIP = {
  radius: 26,
  thrust: 340,
  maxSpeed: 300,
  turn: 5.2,
  drag: 0.55,
  fuelDrain: 0.9, // per second while thrusting
  fuelMax: 100,
};

export const SCAN = { range: 170, seconds: 2.2 };
export const DOCK = { range: 120, refuelRate: 26 }; // per second while docked
export const WIN = { data: 3, salvage: 40 };

// Palette: deep-space navy, warm salvage orange, teal HUD, gold data.
export const COLORS = {
  spaceTop: '#050914',
  spaceBottom: '#0a1230',
  hudPanel: 'rgba(6, 18, 38, 0.82)',
  hudEdge: '#2e6f8e',
  hudText: '#d9f2ff',
  hudDim: '#8fb8cc',
  fuel: '#ffb03a',
  salvage: '#ff7a3d',
  data: '#ffd94d',
  good: '#7dff9b',
  bad: '#ff5d6c',
  title: '#ffe9a8',
};
