// STARLIGHT SALVAGE — canvas rendering. Everything is drawn in code: nebulas,
// planets with terrain bands and rings, derelict wrecks, pulsing anomalies, a big
// detailed salvage ship, and a clean HUD (Fuel / Salvage / Data + discovery log)
// that stays visible in every screenshot.

import { VIEW, WORLD, SHIP, SCAN, WIN, COLORS } from './config.js';
import { KIND_PLANET, KIND_DERELICT, KIND_ANOMALY, objectiveHint } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function camera(world) {
  const s = world.state.ship;
  return {
    x: clamp(s.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(s.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

function drawBackdrop(ctx, world, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, COLORS.spaceTop);
  g.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const n of world.nebulas) {
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    if (x < -n.r || x > VIEW.width + n.r || y < -n.r || y > VIEW.height + n.r) continue;
    const rg = ctx.createRadialGradient(x, y, 0, x, y, n.r);
    rg.addColorStop(0, n.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = rg;
    ctx.fillRect(x - n.r, y - n.r, n.r * 2, n.r * 2);
    ctx.globalAlpha = 1;
  }
  for (const st of world.stars) {
    const x = st.x - cam.x;
    const y = st.y - cam.y;
    if (x < 0 || x > VIEW.width || y < 0 || y > VIEW.height) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.6 + st.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = st.warm ? '#ffe9c4' : '#cfe8ff';
    ctx.beginPath();
    ctx.arc(x, y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, b, cam, time) {
  const x = b.x - cam.x;
  const y = b.y - cam.y;
  if (x < -b.r - 200 || x > VIEW.width + b.r + 200 || y < -b.r - 200 || y > VIEW.height + b.r + 200) return;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, b.r * 0.7, x, y, b.r * 1.7);
  glow.addColorStop(0, b.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = glow;
  ctx.fillRect(x - b.r * 1.7, y - b.r * 1.7, b.r * 3.4, b.r * 3.4);
  ctx.globalAlpha = 1;
  // Body with terrain bands.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, b.r, 0, Math.PI * 2);
  ctx.clip();
  const body = ctx.createRadialGradient(x - b.r * 0.35, y - b.r * 0.4, b.r * 0.1, x, y, b.r);
  body.addColorStop(0, b.glow);
  body.addColorStop(0.55, b.color);
  body.addColorStop(1, '#0a0f1e');
  ctx.fillStyle = body;
  ctx.fillRect(x - b.r, y - b.r, b.r * 2, b.r * 2);
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = b.kind === 'ice' ? '#ffffff' : '#1a0f2e';
  for (let i = 0; i < 4; i += 1) {
    const by = y - b.r * 0.6 + i * b.r * 0.42 + Math.sin(time * 0.2 + i) * 4;
    ctx.beginPath();
    ctx.ellipse(x, by, b.r * 0.95, b.r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (b.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(227, 184, 242, 0.75)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.r * 1.75, b.r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.r * 1.5, b.r * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Name tag.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(b.name.toUpperCase(), x, y + b.r + 24);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(b.sub + ' — dock to refuel', x, y + b.r + 42);
}

function drawDerelict(ctx, b, cam, time) {
  const x = b.x - cam.x;
  const y = b.y - cam.y;
  if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(b.spin + Math.sin(time * 0.3) * 0.06);
  // Broken hull: two hull plates, torn spine, blinking beacon.
  ctx.fillStyle = b.stripped ? '#5a6673' : '#9aa7b5';
  roundRect(ctx, -52, -16, 104, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#6b7885';
  roundRect(ctx, -70, -8, 26, 16, 5);
  ctx.fill();
  ctx.fillStyle = '#39424d';
  ctx.fillRect(-14, -16, 10, 32);
  ctx.fillStyle = b.stripped ? '#3d4a55' : '#ff7a3d';
  ctx.beginPath();
  ctx.arc(34, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  const blink = 0.5 + 0.5 * Math.sin(time * 4);
  ctx.globalAlpha = 0.4 + 0.6 * blink;
  ctx.fillStyle = '#ff5d6c';
  ctx.beginPath();
  ctx.arc(-46, -12, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = b.stripped ? COLORS.hudDim : COLORS.salvage;
  ctx.fillText(b.stripped ? `${b.name} — STRIPPED` : `${b.name} — SALVAGE ${b.salvage}`, x, y + 74);
}

function drawAnomaly(ctx, b, cam, time) {
  const x = b.x - cam.x;
  const y = b.y - cam.y;
  if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
  const pulse = 1 + 0.18 * Math.sin(time * 2.4 + b.pulse);
  const rg = ctx.createRadialGradient(x, y, 0, x, y, b.r * 2.2 * pulse);
  rg.addColorStop(0, 'rgba(255, 243, 168, 0.85)');
  rg.addColorStop(0.5, 'rgba(255, 217, 77, 0.28)');
  rg.addColorStop(1, 'rgba(255, 217, 77, 0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(x, y, b.r * 2.2 * pulse, 0, Math.PI * 2);
  ctx.fill();
  // Crystal shards.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.25);
  ctx.fillStyle = '#ffe9a8';
  for (let i = 0; i < 5; i += 1) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.moveTo(0, -b.r * 0.9);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, b.r * 0.5);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = b.scanned ? COLORS.hudDim : COLORS.data;
  ctx.fillText(b.scanned ? `${b.name} — SCANNED` : `${b.name} — SCAN ME`, x, y + b.r + 40);
}

function drawAsteroid(ctx, a, cam) {
  const x = a.x - cam.x;
  const y = a.y - cam.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a.rot);
  ctx.fillStyle = '#7a6a58';
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const ang = (i / 8) * Math.PI * 2;
    const rr = a.r * (0.78 + 0.22 * Math.sin(i * 2.7));
    const px = Math.cos(ang) * rr;
    const py = Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d5145';
  ctx.beginPath();
  ctx.arc(-a.r * 0.25, -a.r * 0.2, a.r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShip(ctx, world, cam) {
  const s = world.state.ship;
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.angle + Math.PI / 2);
  // Engine flame.
  if (s.thrusting) {
    const fl = 26 + Math.random() * 14;
    const fg = ctx.createLinearGradient(0, 22, 0, 22 + fl);
    fg.addColorStop(0, '#fff3a8');
    fg.addColorStop(0.5, '#ff7a3d');
    fg.addColorStop(1, 'rgba(255, 93, 108, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-9, 20);
    ctx.lineTo(0, 22 + fl);
    ctx.lineTo(9, 20);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: white arrow body, teal stripe, orange livery band, cockpit.
  ctx.fillStyle = '#e8f1f7';
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(20, 16);
  ctx.lineTo(10, 10);
  ctx.lineTo(0, 18);
  ctx.lineTo(-10, 10);
  ctx.lineTo(-20, 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1f9d8a';
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(7, -6);
  ctx.lineTo(-7, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff7a3d';
  ctx.fillRect(-13, 6, 26, 5);
  ctx.fillStyle = '#12324a';
  ctx.beginPath();
  ctx.arc(0, -12, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7dd7ff';
  ctx.beginPath();
  ctx.arc(0, -12, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // Side pods.
  ctx.fillStyle = '#c7d6e2';
  roundRect(ctx, -26, -2, 10, 18, 3);
  ctx.fill();
  roundRect(ctx, 16, -2, 10, 18, 3);
  ctx.fill();
  ctx.restore();
  // Scan ring while scanning.
  if (world.state.scan) {
    const p = world.state.scan.progress;
    ctx.strokeStyle = 'rgba(255, 217, 77, 0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, SHIP.radius + 26, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.data;
    ctx.fillText(`SCANNING ${Math.round(p * 100)}%`, x, y - SHIP.radius - 34);
  }
}

function drawHud(ctx, world, screen) {
  const s = world.state;
  // Top bar.
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, 12, 10, VIEW.width - 24, 46, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = COLORS.title;
  ctx.fillText('★ STARLIGHT SALVAGE', 26, 34);
  // Resources.
  const items = [
    { label: 'FUEL', value: `${Math.round(s.fuel)}`, color: COLORS.fuel, frac: s.fuel / 100 },
    { label: 'SALVAGE', value: `${s.salvage}/${WIN.salvage}`, color: COLORS.salvage, frac: Math.min(1, s.salvage / WIN.salvage) },
    { label: 'DATA', value: `${s.data}/${WIN.data}`, color: COLORS.data, frac: Math.min(1, s.data / WIN.data) },
    { label: 'CREDITS', value: `${s.credits}`, color: COLORS.good, frac: null },
  ];
  let rx = 330;
  for (const it of items) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText(it.label, rx, 21);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = it.color;
    ctx.fillText(it.value, rx, 39);
    if (it.frac !== null) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(rx, 51, 110, 3);
      ctx.fillStyle = it.color;
      ctx.fillRect(rx, 51, 110 * it.frac, 3);
    }
    rx += 190;
  }
  ctx.textAlign = 'right';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('SECTOR 7G · KESTREL DRIFT', VIEW.width - 26, 34);
  ctx.textAlign = 'left';
  // Discovery log panel (right).
  const lx = VIEW.width - 296;
  const ly = 66;
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, lx, ly, 284, 196, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudEdge;
  ctx.stroke();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.title;
  ctx.fillText('DISCOVERY LOG', lx + 14, ly + 20);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(`${s.found} finds`, lx + 270, ly + 20);
  ctx.textAlign = 'left';
  ctx.font = '12px system-ui, sans-serif';
  if (s.log.length === 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('No discoveries yet.', lx + 14, ly + 48);
    ctx.fillText('Fly to a gold ◆ anomaly', lx + 14, ly + 68);
    ctx.fillText('and hold E to scan it.', lx + 14, ly + 88);
  } else {
    let yy = ly + 46;
    for (const entry of s.log) {
      ctx.fillStyle = '#cfe8ff';
      const wrapped = wrapText(ctx, entry.text, 246);
      wrapped.slice(0, 2).forEach((line, i) => {
        ctx.fillText((i === 0 ? '◆ ' : '   ') + line, lx + 14, yy);
        yy += 16;
      });
      yy += 4;
      if (yy > ly + 182) break;
    }
  }
  // Objective hint + transient message (bottom).
  const hint = objectiveHint(world);
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, 12, VIEW.height - 44, 560, 32, 8);
  ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(hint ? `OBJECTIVE: ${hint.text}` : 'OBJECTIVE: sector charted — nice flying!', 24, VIEW.height - 27);
  if (s.message && world.time - s.messageAt < 4) {
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.good;
    ctx.fillText(s.message, VIEW.width / 2, 96);
    ctx.textAlign = 'left';
  }
  // Controls footnote.
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('WASD / arrows — fly · E — scan / salvage · click — steer · F — log · R — restart', 24, VIEW.height - 52);
  // Objective edge arrow.
  if (hint && screen === SCREEN_PLAY) {
    const ship = s.ship;
    const dx = hint.body.x - ship.x;
    const dy = hint.body.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 520) {
      const ang = Math.atan2(dy, dx);
      const ax = VIEW.width / 2 + Math.cos(ang) * 240;
      const ay = VIEW.height / 2 + Math.sin(ang) * 180;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.fillStyle = COLORS.data;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-8, -10);
      ctx.lineTo(-8, 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.data;
      ctx.fillText(`${Math.round(d / 50)}u`, ax, ay + 26);
      ctx.textAlign = 'left';
    }
  }
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 8, 20, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(title, VIEW.width / 2, 250);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#eaf6ff';
  let y = 310;
  for (const line of lines) {
    ctx.fillText(line, VIEW.width / 2, y);
    y += 34;
  }
  ctx.textAlign = 'left';
}

export function render(ctx, world, screen) {
  const cam = camera(world);
  drawBackdrop(ctx, world, cam);
  for (const b of world.bodies) {
    if (b.kind === KIND_PLANET) drawPlanet(ctx, b, cam, world.time);
    else if (b.kind === KIND_DERELICT) drawDerelict(ctx, b, cam, world.time);
    else if (b.kind === KIND_ANOMALY) drawAnomaly(ctx, b, cam, world.time);
  }
  for (const a of world.asteroids) drawAsteroid(ctx, a, cam);
  drawShip(ctx, world, cam);
  drawHud(ctx, world, screen);
  if (screen === SCREEN_TITLE) {
    overlay(ctx, 'STARLIGHT SALVAGE', [
      'Pilot a salvage ship across the Kestrel Drift.',
      'Scan anomalies, strip derelicts, dock at planets to refuel.',
      'Chart the sector: 3 Data + 40 Salvage. Press ENTER to launch.',
    ], COLORS.title);
  } else if (screen === SCREEN_OVER) {
    const s = world.state;
    overlay(ctx, 'ADRIFT', [
      `Fuel exhausted — ${s.found} discoveries logged, ${s.salvage} salvage aboard.`,
      'Press R to fly again.',
    ], COLORS.bad);
  } else if (screen === SCREEN_WIN) {
    const s = world.state;
    overlay(ctx, 'SECTOR CHARTED', [
      `All anomalies scanned, derelicts stripped: ${s.data} Data, ${s.salvage} Salvage, ${s.credits} credits.`,
      'The Kestrel Drift is yours. Press R to chart it again.',
    ], COLORS.good);
  }
}
