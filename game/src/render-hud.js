// Heads-up display: compass tape, speed and altitude tapes, lit instrument cluster,
// mission card, radar minimap, warnings, menus and the sortie debrief.

import { KEYS_HELP, clamp, compassPoint, formatClock, headingDegrees, lerp } from './config.js';
import { AIRFIELDS, ISLANDS, placeNameNear } from './world.js';

const INK = '#eaf6ff';
const DIM = 'rgba(210,232,248,0.78)';
const AMBER = '#ffc440';
const GREEN = '#5eeaa0';
const RED = '#ff6a5e';

function panel(ctx, x, y, w, h, radius = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = 'rgba(8,20,36,0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,205,245,0.38)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function text(ctx, value, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

export function drawCompassTape(ctx, view, plane) {
  const w = Math.min(520, view.width * 0.46);
  const x = view.width / 2 - w / 2;
  const y = 14;
  panel(ctx, x, y, w, 44, 10);
  const heading = headingDegrees(plane.heading);
  const pxPerDeg = w / 120;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, 38, 8);
  ctx.clip();
  for (let offset = -70; offset <= 70; offset += 5) {
    const deg = ((Math.round((heading + offset) / 5) * 5) % 360 + 360) % 360;
    const tickX = view.width / 2 + (deg - heading > 180 ? deg - heading - 360 : deg - heading < -180 ? deg - heading + 360 : deg - heading) * pxPerDeg;
    if (tickX < x || tickX > x + w) continue;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? INK : DIM;
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(tickX, y + 30);
    ctx.lineTo(tickX, y + (major ? 18 : 24));
    ctx.stroke();
    if (major) text(ctx, deg % 90 === 0 ? compassPoint(deg) : String(deg / 10), tickX, y + 11, 13, deg % 90 === 0 ? AMBER : INK, 'center', 800);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(view.width / 2 - 8, y + 44);
  ctx.lineTo(view.width / 2 + 8, y + 44);
  ctx.lineTo(view.width / 2, y + 34);
  ctx.closePath();
  ctx.fillStyle = AMBER;
  ctx.fill();
  text(ctx, `${String(Math.round(heading)).padStart(3, '0')}° ${compassPoint(heading)}`, view.width / 2, y + 56, 15, INK, 'center', 800);
}

function drawTape(ctx, x, y, h, value, step, format, label, accent) {
  const w = 86;
  panel(ctx, x, y, w, h, 10);
  text(ctx, label, x + w / 2, y + 16, 11, DIM, 'center', 800);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 26, w - 6, h - 58, 7);
  ctx.clip();
  const pxPerUnit = (h - 70) / (step * 6);
  const base = Math.round(value / step) * step;
  for (let i = -4; i <= 4; i++) {
    const tickValue = base + i * step;
    const tickY = y + h / 2 - (tickValue - value) * pxPerUnit;
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x + 10, tickY);
    ctx.lineTo(x + 26, tickY);
    ctx.stroke();
    text(ctx, format(tickValue), x + 30, tickY, 12, DIM, 'left', 600);
  }
  ctx.restore();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(x + 8, y + h / 2 - 17, w - 16, 34, 7);
  ctx.fill();
  text(ctx, format(Math.round(value)), x + w / 2, y + h / 2 + 1, 19, '#10233a', 'center', 900);
}

export function drawSpeedAltitudeTapes(ctx, view, plane) {
  const h = Math.min(272, view.height * 0.40);
  const y = view.height / 2 - h / 2 + 34;
  drawTape(ctx, 16, y, h, plane.speed * 1.944, 20, (v) => String(v), 'KNOTS', plane.stallWarning ? RED : AMBER);
  drawTape(ctx, view.width - 102, y, h, plane.y * 3.281, 200, (v) => String(v), 'FEET', GREEN);
  // Vertical speed readout under the altitude tape.
  const vsFpm = Math.round(plane.verticalSpeed * 196.85);
  panel(ctx, view.width - 102, y + h + 8, 86, 40, 9);
  text(ctx, 'V/S', view.width - 59, y + h + 19, 10, DIM, 'center', 800);
  text(ctx, `${vsFpm > 0 ? '+' : ''}${vsFpm}`, view.width - 59, y + h + 34, 14, vsFpm < -900 ? RED : INK, 'center', 800);
}

function drawGauge(ctx, cx, cy, radius, label, fraction, valueText, color, ticks = 9) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,22,38,0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(170,215,250,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const start = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;
  for (let i = 0; i < ticks; i++) {
    const angle = start + (i / (ticks - 1)) * sweep;
    ctx.strokeStyle = i >= ticks - 2 ? RED : DIM;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * (radius - 9), cy + Math.sin(angle) * (radius - 9));
    ctx.lineTo(cx + Math.cos(angle) * (radius - 3), cy + Math.sin(angle) * (radius - 3));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 13, start, start + sweep * clamp(fraction, 0, 1));
  ctx.strokeStyle = color;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  const needle = start + sweep * clamp(fraction, 0, 1);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (radius - 12), cy + Math.sin(needle) * (radius - 12));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = AMBER;
  ctx.fill();
  text(ctx, label, cx, cy + radius * 0.52, 10.5, DIM, 'center', 800);
  text(ctx, valueText, cx, cy + radius * 0.78, 13.5, INK, 'center', 900);
}

export function drawInstrumentCluster(ctx, view, plane, game) {
  const radius = clamp(view.height * 0.072, 40, 58);
  const cy = view.height - radius - 18;
  const spacing = radius * 2 + 14;
  const startX = view.width / 2 - spacing * 2;
  panel(ctx, startX - radius - 12, cy - radius - 12, spacing * 4 + radius * 2 + 24, radius * 2 + 24, 16);
  drawGauge(ctx, startX, cy, radius, 'THROTTLE', plane.throttle, `${Math.round(plane.throttle * 100)}%`, AMBER);
  drawGauge(ctx, startX + spacing, cy, radius, 'FUEL', plane.fuel / 100, `${Math.round(plane.fuel)}`, plane.fuel < 18 ? RED : GREEN);
  drawGauge(ctx, startX + spacing * 2, cy, radius, 'HULL', plane.hull / 100, `${Math.round(plane.hull)}%`, plane.hull < 35 ? RED : '#6ec6ff');
  drawGauge(ctx, startX + spacing * 3, cy, radius, 'G-FORCE', plane.gForce / 4, `${plane.gForce.toFixed(1)}g`, '#c9a6ff');
  drawGauge(ctx, startX + spacing * 4, cy, radius, 'WIND', game.windStrength / 16, `${Math.round(game.windStrength * 1.944)}kt`, '#8fe3d4');
  // Gear and flap indicator lamps.
  const lampY = cy - radius - 30;
  const lamps = [
    ['GEAR', plane.gearDown, GREEN],
    ['FLAPS', plane.flaps > 0, AMBER],
    ['STALL', plane.stallWarning, RED],
    ['PARCEL', game.parcelsLeft > 0, '#6ec6ff'],
  ];
  lamps.forEach(([label, on, color], i) => {
    const lx = view.width / 2 + (i - 1.5) * 92;
    panel(ctx, lx - 42, lampY - 13, 84, 26, 8);
    ctx.beginPath();
    ctx.arc(lx - 28, lampY, 6, 0, Math.PI * 2);
    ctx.fillStyle = on ? color : 'rgba(120,140,160,0.4)';
    ctx.fill();
    text(ctx, label, lx + 8, lampY + 1, 12, on ? INK : DIM, 'center', 800);
  });
}

export function drawMissionCard(ctx, view, game) {
  const sortie = game.sortie;
  const objective = sortie.objectives[game.objectiveIndex];
  const w = Math.min(360, view.width * 0.34);
  panel(ctx, 16, 14, w, objective ? 118 : 92, 13);
  text(ctx, sortie.title.toUpperCase(), 32, 36, 14.5, AMBER, 'left', 900);
  text(ctx, `⏱ ${formatClock(game.time)}   par ${formatClock(sortie.parTime)}   ★ ${game.score}`, 32, 59, 13.5, INK, 'left', 700);
  // Objective pips.
  sortie.objectives.forEach((_, i) => {
    ctx.beginPath();
    ctx.arc(38 + i * 22, 82, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < game.objectiveIndex ? GREEN : i === game.objectiveIndex ? AMBER : 'rgba(160,190,215,0.35)';
    ctx.fill();
    text(ctx, String(i + 1), 38 + i * 22, 82.5, 10, '#10233a', 'center', 900);
  });
  if (objective) {
    text(ctx, objective.label, 32, 108, 14.5, INK, 'left', 800);
    if (game.targetDistance !== null) {
      text(ctx, `${(game.targetDistance / 1000).toFixed(1)} km`, 16 + w - 16, 108, 14, GREEN, 'right', 900);
    }
  }
  text(ctx, placeNameNear(game.plane.x, game.plane.z), 16 + w - 16, 36, 12.5, DIM, 'right', 700);
}

export function drawRadarMinimap(ctx, view, game) {
  const size = clamp(view.height * 0.205, 118, 152);
  const x = view.width - size - 16;
  const y = 14;
  panel(ctx, x, y, size, size + 30, 13);
  text(ctx, 'ARCHIPELAGO', x + size / 2, y + 15, 11, DIM, 'center', 800);
  const cx = x + size / 2;
  const cy = y + 30 + size / 2;
  const scale = (size / 2 - 8) / 9500;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2 - 6, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(16,58,96,0.85)';
  ctx.fillRect(x, y + 30, size, size);
  for (const island of ISLANDS) {
    ctx.beginPath();
    ctx.ellipse(cx + island.x * scale, cy - island.z * scale, island.radius * scale, island.radius * scale * 0.88, 0, 0, Math.PI * 2);
    ctx.fillStyle = island.peak > 800 ? '#7d8b7a' : '#4d8a58';
    ctx.fill();
    ctx.strokeStyle = 'rgba(236,217,160,0.8)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  for (const field of AIRFIELDS) {
    const fx = cx + field.x * scale;
    const fy = cy - field.z * scale;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(fx - Math.sin(field.heading) * 9, fy + Math.cos(field.heading) * 9);
    ctx.lineTo(fx + Math.sin(field.heading) * 9, fy - Math.cos(field.heading) * 9);
    ctx.stroke();
  }
  const target = game.target;
  if (target && target.x !== null) {
    const tx = cx + target.x * scale;
    const ty = cy - target.z * scale;
    ctx.strokeStyle = AMBER;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + game.plane.x * scale, cy - game.plane.z * scale);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(tx, ty, 6 + Math.sin(game.time * 4) * 1.6, 0, Math.PI * 2);
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2 - 6, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(150,205,245,0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Plane marker with heading wedge.
  const px = cx + game.plane.x * scale;
  const py = cy - game.plane.z * scale;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.plane.heading);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 3.5);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
  text(ctx, 'N', cx, y + 40, 12, AMBER, 'center', 900);
}

export function drawTargetMarker(ctx, view, game, screenPoint) {
  if (!screenPoint) {
    // Off-screen arrow pointing toward the objective.
    if (game.targetBearing === null) return;
    const angle = game.targetBearing;
    const radius = Math.min(view.width, view.height) * 0.34;
    const x = view.width / 2 + Math.sin(angle) * radius;
    const y = view.height / 2 - Math.cos(angle) * radius * 0.72;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(12, 11);
    ctx.lineTo(0, 4);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fillStyle = AMBER;
    ctx.fill();
    ctx.restore();
    return;
  }
  const pulse = 1 + Math.sin(game.time * 4) * 0.08;
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(screenPoint.x, screenPoint.y, 17 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(screenPoint.x, screenPoint.y - 27 * pulse);
  ctx.lineTo(screenPoint.x, screenPoint.y - 12);
  ctx.moveTo(screenPoint.x, screenPoint.y + 12);
  ctx.lineTo(screenPoint.x, screenPoint.y + 27 * pulse);
  ctx.moveTo(screenPoint.x - 27 * pulse, screenPoint.y);
  ctx.lineTo(screenPoint.x - 12, screenPoint.y);
  ctx.moveTo(screenPoint.x + 12, screenPoint.y);
  ctx.lineTo(screenPoint.x + 27 * pulse, screenPoint.y);
  ctx.stroke();
  if (game.targetDistance !== null) {
    text(ctx, `${(game.targetDistance / 1000).toFixed(1)} km`, screenPoint.x, screenPoint.y + 42, 14, AMBER, 'center', 900);
  }
}

export function drawWarningsAndMessages(ctx, view, game) {
  const warnings = [];
  if (game.plane.stallWarning) warnings.push(['STALL — nose down, add power', RED]);
  if (game.plane.fuel < 16 && game.plane.fuel > 0) warnings.push(['LOW FUEL', AMBER]);
  if (game.plane.fuel <= 0) warnings.push(['ENGINE STARVED — glide to a strip', RED]);
  if (game.plane.hull < 35) warnings.push(['HULL CRITICAL', RED]);
  if (!game.plane.gearDown && game.plane.y < 130 && game.plane.verticalSpeed < -3) warnings.push(['GEAR UP — press G', AMBER]);
  warnings.slice(0, 2).forEach(([label, color], i) => {
    const y = view.height * 0.20 + i * 42;
    const w = 430;
    panel(ctx, view.width / 2 - w / 2, y - 18, w, 36, 9);
    if (Math.floor(game.time * 2.4) % 2 === 0 || i > 0) {
      text(ctx, `⚠ ${label}`, view.width / 2, y + 1, 16, color, 'center', 900);
    }
  });
  if (game.message && game.time < game.messageUntil) {
    const alpha = clamp((game.messageUntil - game.time) / 0.5, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    const w = Math.min(600, view.width * 0.62);
    panel(ctx, view.width / 2 - w / 2, view.height * 0.262, w, 44, 12);
    text(ctx, game.message, view.width / 2, view.height * 0.262 + 23, 16.5, INK, 'center', 850);
    ctx.restore();
  }
  if (game.hint) {
    text(ctx, game.hint, view.width / 2, view.height - 12, 13, 'rgba(225,242,255,0.85)', 'center', 600);
  }
}

export function drawAttitudeIndicator(ctx, view, plane) {
  const radius = clamp(view.height * 0.058, 34, 46);
  const cx = view.width / 2;
  const cy = view.height * 0.195;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank);
  const pitchPx = plane.pitch * radius * 1.5;
  ctx.fillStyle = '#3d84c4';
  ctx.fillRect(-radius * 1.6, -radius * 1.6 + pitchPx, radius * 3.2, radius * 1.6);
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-radius * 1.6, pitchPx, radius * 3.2, radius * 1.6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-radius * 1.6, pitchPx);
  ctx.lineTo(radius * 1.6, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(170,215,250,0.65)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.62, cy);
  ctx.lineTo(cx - radius * 0.2, cy);
  ctx.lineTo(cx, cy + radius * 0.16);
  ctx.lineTo(cx + radius * 0.2, cy);
  ctx.lineTo(cx + radius * 0.62, cy);
  ctx.stroke();
}

export function drawTitleScreen(ctx, view, game, sorties) {
  ctx.fillStyle = 'rgba(5,14,28,0.42)';
  ctx.fillRect(0, 0, view.width, view.height);
  const cx = view.width / 2;
  text(ctx, '✉  SKYWARD COURIER', cx, view.height * 0.13, clamp(view.width * 0.052, 34, 68), '#ffffff', 'center', 950);
  text(ctx, 'ARCHIPELAGO AIR MAIL — six sorties, one Kestrel K-7, every island waiting on the post', cx, view.height * 0.13 + 46, 16.5, '#cfe8fa', 'center', 650);
  const cardW = Math.min(880, view.width * 0.9);
  const cardX = cx - cardW / 2;
  const cardY = view.height * 0.24;
  panel(ctx, cardX, cardY, cardW, view.height * 0.52, 18);
  sorties.forEach((sortie, i) => {
    const rowY = cardY + 38 + i * ((view.height * 0.52 - 56) / sorties.length);
    const selected = i === game.sortieIndex;
    if (selected) {
      ctx.beginPath();
      ctx.roundRect(cardX + 16, rowY - 24, cardW - 32, 50, 11);
      ctx.fillStyle = 'rgba(255,196,64,0.20)';
      ctx.fill();
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    text(ctx, `${i + 1}`, cardX + 44, rowY, 21, selected ? AMBER : DIM, 'center', 950);
    text(ctx, sortie.title.replace(/^Sortie \d+ — /, ''), cardX + 76, rowY - 9, 18, INK, 'left', 850);
    text(ctx, `${sortie.weather.label} · ${sortie.objectives.length} objectives · par ${formatClock(sortie.parTime)}`, cardX + 76, rowY + 14, 13, DIM, 'left', 600);
    const best = game.bestGrades[sortie.id];
    if (best) text(ctx, `best ${best.grade} · ${best.score}`, cardX + cardW - 30, rowY, 15, GREEN, 'right', 850);
  });
  const pulse = 0.72 + Math.sin(game.time * 3.2) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'Press 1–6 to choose a sortie, then SPACE to fly', cx, view.height * 0.815, 20, AMBER, 'center', 900);
  ctx.restore();
  const helpY = view.height * 0.865;
  KEYS_HELP.slice(0, 5).forEach(([key, action], i) => {
    const hx = cx + (i - 2) * Math.min(235, view.width * 0.19);
    text(ctx, key, hx, helpY, 13, INK, 'center', 850);
    text(ctx, action, hx, helpY + 20, 12, DIM, 'center', 600);
  });
  void lerp;
}

export function drawDebrief(ctx, view, game) {
  ctx.fillStyle = 'rgba(5,14,28,0.55)';
  ctx.fillRect(0, 0, view.width, view.height);
  const cx = view.width / 2;
  const result = game.result;
  const cardW = Math.min(620, view.width * 0.88);
  const cardH = Math.min(520, view.height * 0.78);
  const cardX = cx - cardW / 2;
  const cardY = view.height / 2 - cardH / 2;
  panel(ctx, cardX, cardY, cardW, cardH, 20);
  text(ctx, result.success ? '✉  POST DELIVERED' : '✉  SORTIE ENDED', cx, cardY + 52, 34, result.success ? GREEN : RED, 'center', 950);
  text(ctx, game.sortie.title, cx, cardY + 92, 17, DIM, 'center', 700);
  ctx.beginPath();
  ctx.arc(cx, cardY + 178, 56, 0, Math.PI * 2);
  ctx.fillStyle = result.grade === 'S' || result.grade === 'A' ? 'rgba(255,196,64,0.22)' : 'rgba(140,190,230,0.16)';
  ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, result.grade, cx, cardY + 180, 58, AMBER, 'center', 950);
  const rows = [
    ['Score', String(result.score)],
    ['Time', `${formatClock(game.time)}  (par ${formatClock(game.sortie.parTime)})`],
    ['Objectives', `${game.objectiveIndex} / ${game.sortie.objectives.length}`],
    ['Hull remaining', `${Math.round(game.plane.hull)}%`],
    ['Fuel remaining', `${Math.round(game.plane.fuel)}`],
    ['Landing', result.landingQuality ? result.landingQuality.toUpperCase() : '—'],
  ];
  rows.forEach(([label, value], i) => {
    const rowY = cardY + 272 + i * 34;
    text(ctx, label, cardX + 70, rowY, 15.5, DIM, 'left', 650);
    text(ctx, value, cardX + cardW - 70, rowY, 16.5, INK, 'right', 850);
  });
  text(ctx, result.note, cx, cardY + cardH - 74, 15, '#cfe8fa', 'center', 650);
  text(ctx, 'SPACE fly again · 1–6 choose sortie · Esc title', cx, cardY + cardH - 38, 15.5, AMBER, 'center', 850);
}

export function drawPauseOverlay(ctx, view) {
  ctx.fillStyle = 'rgba(5,14,28,0.5)';
  ctx.fillRect(0, 0, view.width, view.height);
  text(ctx, 'PAUSED', view.width / 2, view.height * 0.36, 44, '#ffffff', 'center', 950);
  KEYS_HELP.forEach(([key, action], i) => {
    const y = view.height * 0.44 + i * 30;
    text(ctx, key, view.width / 2 - 26, y, 15, AMBER, 'right', 850);
    text(ctx, action, view.width / 2 + 26, y, 15, INK, 'left', 600);
  });
  text(ctx, 'P to resume', view.width / 2, view.height * 0.44 + KEYS_HELP.length * 30 + 26, 16, DIM, 'center', 750);
}
