// World rendering: sky and sun, sea, projected terrain mesh, runways, towns, trees,
// lighthouses, wind turbines, boats, clouds, target rings and weather effects.

import { WORLD, clamp, lerp } from './config.js';
import { projectPoint, horizonScreenY } from './camera.js';
import { AIRFIELDS, HARBORS, LIGHTHOUSES, terrainHeight } from './world.js';

function mixColor(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t));
  const bl = Math.round(lerp(a & 255, b & 255, t));
  return `rgb(${r},${g},${bl})`;
}

export function drawSky(ctx, view, camera, palette, time, paletteName) {
  const horizon = clamp(horizonScreenY(camera, view), -view.height * 0.4, view.height * 1.2);
  const gradient = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 1));
  gradient.addColorStop(0, palette.skyTop);
  gradient.addColorStop(0.45, palette.skyMid);
  gradient.addColorStop(0.82, palette.skyLow);
  gradient.addColorStop(1, palette.horizon);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, view.width, view.height);

  // Sun (or moon) placed by heading so it sweeps across the sky as the pilot turns.
  const sunBearing = paletteName === 'dusk' ? 4.4 : paletteName === 'night' ? 2.4 : 0.9;
  const sunElevation = paletteName === 'dusk' ? 0.10 : paletteName === 'night' ? 0.55 : 0.62;
  const sun = projectPoint(camera, view,
    camera.x + Math.sin(sunBearing) * 14000,
    camera.y + Math.tan(sunElevation) * 14000,
    camera.z + Math.cos(sunBearing) * 14000);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, view.height * 0.42);
    glow.addColorStop(0, palette.sunGlow);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, paletteName === 'night' ? 24 : 34, 0, Math.PI * 2);
    ctx.fillStyle = palette.sun;
    ctx.fill();
    if (paletteName === 'night') {
      ctx.beginPath();
      ctx.arc(sun.x + 11, sun.y - 6, 20, 0, Math.PI * 2);
      ctx.fillStyle = palette.skyMid;
      ctx.fill();
    }
  }

  if (paletteName === 'night') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 130; i++) {
      const sx = ((i * 733) % 1280) / 1280 * view.width;
      const sy = ((i * 389) % 520) / 720 * view.height;
      if (sy < horizon) ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.3, i % 7 === 0 ? 2.4 : 1.3);
    }
  }
  return horizon;
}

function terrainCellColor(height, slope, palette, checker) {
  if (height < -14) return palette.seaDeep;
  if (height < 1.5) return palette.seaShallow;
  if (height < 9) return palette.sand;
  if (height > 780) return palette.snow;
  if (height > 560 || slope > 0.72) return mixColor(palette.rock, palette.snow, clamp((height - 560) / 420, 0, 0.7));
  if (slope > 0.42) return mixColor(palette.forest, palette.rock, 0.45);
  if (height > 300) return mixColor(palette.grassHigh, palette.forest, 0.35 + checker * 0.12);
  const base = mixColor(palette.grassLow, palette.grassHigh, clamp(height / 300, 0, 1));
  return checker ? mixColor(base.startsWith('#') ? base : '#5da85c', palette.forest, 0.13) : base;
}

export function drawTerrainAndSea(ctx, view, camera, palette) {
  const grid = WORLD.terrainGrid;
  const span = WORLD.terrainSpan;
  const cell = span / grid;
  const originX = Math.floor((camera.x - span / 2) / cell) * cell;
  const originZ = Math.floor((camera.z - span / 2) / cell) * cell;
  const heights = [];
  for (let j = 0; j <= grid; j++) {
    heights.push([]);
    for (let i = 0; i <= grid; i++) {
      heights[j].push(terrainHeight(originX + i * cell, originZ + j * cell));
    }
  }
  const cells = [];
  for (let j = 0; j < grid; j++) {
    for (let i = 0; i < grid; i++) {
      const cx = originX + (i + 0.5) * cell;
      const cz = originZ + (j + 0.5) * cell;
      const depth = Math.hypot(cx - camera.x, cz - camera.z);
      if (depth > WORLD.viewDistance) continue;
      cells.push({ i, j, cx, cz, depth });
    }
  }
  cells.sort((a, b) => b.depth - a.depth);
  for (const { i, j, cx, cz, depth } of cells) {
    const corners = [
      [originX + i * cell, originZ + j * cell, heights[j][i]],
      [originX + (i + 1) * cell, originZ + j * cell, heights[j][i + 1]],
      [originX + (i + 1) * cell, originZ + (j + 1) * cell, heights[j + 1][i + 1]],
      [originX + i * cell, originZ + (j + 1) * cell, heights[j + 1][i]],
    ];
    const avgHeight = corners.reduce((sum, c) => sum + Math.max(c[2], 0), 0) / 4;
    const rawAvg = corners.reduce((sum, c) => sum + c[2], 0) / 4;
    const slope = (Math.max(...corners.map((c) => c[2])) - Math.min(...corners.map((c) => c[2]))) / cell;
    const points = corners.map(([x, z, h]) => projectPoint(camera, view, x, Math.max(h, 0), z));
    if (points.some((p) => !p)) continue;
    if (points.every((p) => p.x < -80 || p.x > view.width + 80 || p.y < -80 || p.y > view.height + 80)) continue;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let k = 1; k < 4; k++) ctx.lineTo(points[k].x, points[k].y);
    ctx.closePath();
    const cellColor = terrainCellColor(rawAvg, slope, palette, (i + j) % 2);
    ctx.fillStyle = cellColor;
    ctx.fill();
    ctx.strokeStyle = cellColor;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (rawAvg > 9 && rawAvg < 340 && ((i * 73 + j * 149) % 5 === 0)) {
      ctx.fillStyle = 'rgba(244,214,130,0.11)';
      ctx.fill();
    }
    // Sunlit edge on high ground and foam where land meets sea sell the coastline.
    if (rawAvg > 2 && rawAvg < 26) {
      ctx.strokeStyle = palette.foam;
      ctx.lineWidth = clamp(900 / depth, 0.6, 2.4);
      ctx.stroke();
    } else if (avgHeight > 240) {
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  // Distance haze over the far field.
  const haze = ctx.createLinearGradient(0, view.height * 0.34, 0, view.height * 0.72);
  haze.addColorStop(0, palette.fog);
  haze.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, view.height * 0.3, view.width, view.height * 0.45);
}

function polygon(ctx, points, fill) {
  if (points.some((p) => !p)) return false;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  return true;
}

export function drawRunways(ctx, view, camera, palette, time, highlightId) {
  for (const field of AIRFIELDS) {
    const sinH = Math.sin(field.heading);
    const cosH = Math.cos(field.heading);
    const corner = (along, across, lift = 1.2) => projectPoint(camera, view,
      field.x + sinH * along + cosH * across,
      field.elevation + lift,
      field.z + cosH * along - sinH * across);
    const hl = field.length / 2;
    const hw = field.width / 2;
    // Apron, strip, threshold bars, centreline dashes and edge lamps.
    polygon(ctx, [corner(-hl - 70, -hw - 55), corner(hl + 70, -hw - 55), corner(hl + 70, hw + 55), corner(-hl - 70, hw + 55)], '#6d7a68');
    polygon(ctx, [corner(-hl, -hw), corner(hl, -hw), corner(hl, hw), corner(-hl, hw)], '#333a42');
    polygon(ctx, [corner(-hl, -hw), corner(-hl + 46, -hw), corner(-hl + 46, hw), corner(-hl, hw)], '#e8e4d8');
    polygon(ctx, [corner(hl - 46, -hw), corner(hl, -hw), corner(hl, hw), corner(hl - 46, hw)], '#e8e4d8');
    for (let along = -hl + 110; along < hl - 80; along += 120) {
      polygon(ctx, [corner(along, -3.4), corner(along + 58, -3.4), corner(along + 58, 3.4), corner(along, 3.4)], '#f4f1e4');
    }
    const lampPulse = 0.65 + 0.35 * Math.sin(time * 3.2);
    for (let along = -hl; along <= hl; along += 150) {
      for (const side of [-hw - 8, hw + 8]) {
        const lamp = corner(along, side, 3);
        if (!lamp || lamp.depth > 9000) continue;
        ctx.beginPath();
        ctx.arc(lamp.x, lamp.y, clamp(lamp.scale * 2.6, 1, 4.5), 0, Math.PI * 2);
        ctx.fillStyle = field.id === highlightId ? `rgba(120,255,190,${lampPulse})` : 'rgba(255,214,140,0.9)';
        ctx.fill();
      }
    }
    // Approach light gantry: a line of sequenced flashers guiding the pilot in.
    if (field.id === highlightId) {
      for (let i = 1; i <= 7; i++) {
        const lamp = corner(-hl - i * 95, 0, 4 + i * 1.5);
        if (!lamp) continue;
        const on = Math.floor(time * 4 - i) % 7 === 0;
        ctx.beginPath();
        ctx.arc(lamp.x, lamp.y, clamp(lamp.scale * 4, 1.5, 6), 0, Math.PI * 2);
        ctx.fillStyle = on ? '#ffffff' : 'rgba(160,230,255,0.75)';
        ctx.fill();
      }
    }
  }
}

export function drawTownsAndTrees(ctx, view, camera, palette, houses, trees, paletteName) {
  const drawables = [];
  for (const tree of trees) {
    const depth = Math.hypot(tree.x - camera.x, tree.z - camera.z);
    if (depth > 190 && depth < 5200) drawables.push({ kind: 'tree', item: tree, depth });
  }
  for (const house of houses) {
    const depth = Math.hypot(house.x - camera.x, house.z - camera.z);
    if (depth > 300 && depth < 7600) drawables.push({ kind: 'house', item: house, depth });
  }
  drawables.sort((a, b) => b.depth - a.depth);
  for (const { kind, item } of drawables) {
    if (kind === 'tree') {
      const base = projectPoint(camera, view, item.x, item.ground, item.z);
      const top = projectPoint(camera, view, item.x, item.ground + item.size, item.z);
      if (!base || !top) continue;
      const width = clamp(item.size * 0.42 * base.scale, 1, 20);
      top.y = Math.max(top.y, base.y - width * 3.4);
      ctx.beginPath();
      ctx.moveTo(base.x - width, base.y);
      ctx.lineTo(top.x, top.y);
      ctx.lineTo(base.x + width, base.y);
      ctx.closePath();
      ctx.fillStyle = item.pine ? palette.forest : mixColor(palette.grassHigh, palette.forest, item.shade * 0.6);
      ctx.fill();
    } else {
      const base = projectPoint(camera, view, item.x, item.ground, item.z);
      const top = projectPoint(camera, view, item.x, item.ground + item.h, item.z);
      if (!base || !top) continue;
      const w = clamp(item.w * base.scale, 1.5, 40);
      const h = clamp(base.y - top.y, 2, w * 1.35);
      top.y = base.y - h;
      ctx.fillStyle = paletteName === 'night' ? '#2a3444' : item.wall;
      ctx.fillRect(base.x - w / 2, top.y, w, h);
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.62, top.y);
      ctx.lineTo(base.x, top.y - h * 0.42);
      ctx.lineTo(base.x + w * 0.62, top.y);
      ctx.closePath();
      ctx.fillStyle = paletteName === 'night' ? '#1c2534' : item.roof;
      ctx.fill();
      if ((paletteName === 'night' || paletteName === 'dusk') && item.lit) {
        ctx.fillStyle = 'rgba(255,205,110,0.95)';
        const win = clamp(w * 0.13, 1, 5);
        ctx.fillRect(base.x - w * 0.28, top.y + h * 0.3, win, win * 1.3);
        ctx.fillRect(base.x + w * 0.14, top.y + h * 0.52, win, win * 1.3);
      }
    }
  }
}

export function drawLighthousesAndTurbines(ctx, view, camera, palette, turbines, time, paletteName) {
  for (const light of LIGHTHOUSES) {
    const ground = Math.max(terrainHeight(light.x, light.z), 0);
    const base = projectPoint(camera, view, light.x, ground, light.z);
    const top = projectPoint(camera, view, light.x, ground + 88, light.z);
    if (!base || !top || base.depth > 12000) continue;
    const w = clamp(15 * base.scale, 2, 30);
    for (let band = 0; band < 4; band++) {
      const y0 = lerp(base.y, top.y, band / 4);
      const y1 = lerp(base.y, top.y, (band + 1) / 4);
      ctx.fillStyle = band % 2 ? '#f2ede0' : '#c23b2e';
      ctx.fillRect(base.x - w / 2 + band * w * 0.05, y1, w - band * w * 0.1, y0 - y1);
    }
    ctx.beginPath();
    ctx.arc(top.x, top.y - 4, clamp(7 * base.scale, 2, 10), 0, Math.PI * 2);
    ctx.fillStyle = '#ffe9a8';
    ctx.fill();
    if (paletteName === 'night' || paletteName === 'dusk' || paletteName === 'storm') {
      const sweep = Math.sin(time * 0.7 + light.x) * 0.7;
      const beam = ctx.createLinearGradient(top.x, top.y, top.x + Math.sin(sweep) * 420, top.y + 60);
      beam.addColorStop(0, 'rgba(255,236,170,0.4)');
      beam.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y - 4);
      ctx.lineTo(top.x + Math.sin(sweep) * 430 - 26, top.y + 86);
      ctx.lineTo(top.x + Math.sin(sweep) * 430 + 26, top.y + 30);
      ctx.closePath();
      ctx.fill();
    }
  }
  for (const turbine of turbines) {
    if (turbine.ground < 4) continue;
    const base = projectPoint(camera, view, turbine.x, turbine.ground, turbine.z);
    const hub = projectPoint(camera, view, turbine.x, turbine.ground + 92, turbine.z);
    if (!base || !hub || base.depth > 9000) continue;
    ctx.strokeStyle = '#e8edf0';
    ctx.lineWidth = clamp(3.4 * base.scale, 1, 5);
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(hub.x, hub.y);
    ctx.stroke();
    const blade = clamp(46 * base.scale, 3, 70);
    ctx.lineWidth = clamp(2 * base.scale, 1, 3.4);
    for (let i = 0; i < 3; i++) {
      const angle = time * 1.9 + turbine.phase + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.lineTo(hub.x + Math.cos(angle) * blade, hub.y + Math.sin(angle) * blade);
      ctx.stroke();
    }
  }
  for (const harbor of HARBORS) {
    const point = projectPoint(camera, view, harbor.x, 6, harbor.z);
    if (!point || point.depth > 8000) continue;
    ctx.strokeStyle = 'rgba(240,230,205,0.8)';
    ctx.lineWidth = clamp(5 * point.scale, 1, 6);
    ctx.beginPath();
    ctx.moveTo(point.x - 90 * point.scale, point.y);
    ctx.lineTo(point.x + 90 * point.scale, point.y - 14 * point.scale);
    ctx.stroke();
  }
}

export function drawBoatsBirdsClouds(ctx, view, camera, palette, boats, flocks, clouds, time, paletteName) {
  for (const boat of boats) {
    const point = projectPoint(camera, view, boat.x, 2, boat.z);
    if (!point || point.depth > 9500) continue;
    const size = clamp(34 * point.scale, 2, 46);
    ctx.fillStyle = boat.hull;
    ctx.beginPath();
    ctx.moveTo(point.x - size, point.y);
    ctx.lineTo(point.x + size, point.y);
    ctx.lineTo(point.x + size * 0.62, point.y + size * 0.3);
    ctx.lineTo(point.x - size * 0.62, point.y + size * 0.3);
    ctx.closePath();
    ctx.fill();
    if (boat.sail) {
      ctx.fillStyle = 'rgba(252,250,242,0.95)';
      ctx.beginPath();
      ctx.moveTo(point.x, point.y - size * 1.7);
      ctx.lineTo(point.x, point.y);
      ctx.lineTo(point.x + size * 0.85, point.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(point.x - size * 1.8, point.y + size * 0.34);
    ctx.lineTo(point.x - size * 0.5, point.y + size * 0.3);
    ctx.stroke();
  }
  ctx.strokeStyle = paletteName === 'night' ? 'rgba(200,220,255,0.7)' : 'rgba(30,45,60,0.75)';
  ctx.lineWidth = 1.8;
  for (const flock of flocks) {
    for (let i = 0; i < flock.birds; i++) {
      const angle = time * flock.speed + flock.phase + i * 0.16;
      const x = flock.cx + Math.cos(angle) * flock.radius + (i % 3) * 26;
      const z = flock.cz + Math.sin(angle) * flock.radius + Math.floor(i / 3) * 30;
      const point = projectPoint(camera, view, x, flock.y + Math.sin(time * 2 + i) * 8, z);
      if (!point || point.depth > 6000) continue;
      const wing = clamp(9 * point.scale, 2, 13);
      const flap = Math.sin(time * 9 + i * 1.7) * wing * 0.55;
      ctx.beginPath();
      ctx.moveTo(point.x - wing, point.y - flap);
      ctx.quadraticCurveTo(point.x, point.y + wing * 0.25, point.x + wing, point.y - flap);
      ctx.stroke();
    }
  }
  const sortedClouds = [...clouds].sort((a, b) =>
    Math.hypot(b.x - camera.x, b.z - camera.z) - Math.hypot(a.x - camera.x, a.z - camera.z));
  for (const cloud of sortedClouds) {
    const point = projectPoint(camera, view, cloud.x, cloud.y, cloud.z);
    if (!point || point.depth > 16000 || point.depth < 850) continue;
    const radius = clamp(cloud.radius * point.scale, 8, 250);
    const alpha = paletteName === 'storm' ? 0.82 : paletteName === 'night' ? 0.16 : 0.78;
    ctx.fillStyle = paletteName === 'dusk'
      ? `rgba(255,196,170,${alpha})`
      : paletteName === 'storm' ? `rgba(96,112,128,${alpha})` : paletteName === 'night' ? `rgba(150,175,205,${alpha})` : `rgba(255,255,255,${alpha})`;
    for (let puff = 0; puff < cloud.puffs; puff++) {
      const offset = (puff - cloud.puffs / 2) * radius * 0.42;
      const puffRadius = radius * (0.42 + 0.16 * Math.sin(cloud.seed + puff * 2.3));
      ctx.beginPath();
      ctx.ellipse(point.x + offset, point.y + Math.sin(cloud.seed + puff) * radius * 0.12,
        puffRadius, puffRadius * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = paletteName === 'storm' ? 'rgba(70,84,100,0.5)' : 'rgba(190,210,230,0.35)';
    ctx.beginPath();
    ctx.ellipse(point.x, point.y + radius * 0.22, radius * 0.95, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawTargetRing(ctx, view, camera, objective, time, isCurrent) {
  const centre = projectPoint(camera, view, objective.x, objective.y, objective.z);
  if (!centre) return null;
  const radiusPx = clamp(objective.radius * centre.scale, 6, 420);
  const pulse = 1 + Math.sin(time * 3.4) * 0.035;
  ctx.save();
  ctx.translate(centre.x, centre.y);
  ctx.rotate(Math.sin(time * 0.6) * 0.06);
  ctx.beginPath();
  ctx.arc(0, 0, radiusPx * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = isCurrent ? 'rgba(255,196,64,0.28)' : 'rgba(140,220,255,0.18)';
  ctx.lineWidth = radiusPx * 0.30;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radiusPx * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = isCurrent ? '#ffc440' : 'rgba(160,225,255,0.85)';
  ctx.lineWidth = clamp(radiusPx * 0.075, 2.5, 13);
  ctx.setLineDash([radiusPx * 0.34, radiusPx * 0.13]);
  ctx.lineDashOffset = -time * radiusPx * 0.55;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(0, 0, radiusPx * 0.86 * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = clamp(radiusPx * 0.03, 1.2, 4);
  ctx.stroke();
  // Chevrons on the ring point the way through.
  ctx.fillStyle = isCurrent ? '#ffe08a' : '#cfeeff';
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + time * 0.5;
    const cx = Math.cos(angle) * radiusPx * pulse;
    const cy = Math.sin(angle) * radiusPx * pulse;
    ctx.beginPath();
    ctx.moveTo(cx, cy - radiusPx * 0.09);
    ctx.lineTo(cx + radiusPx * 0.07, cy + radiusPx * 0.06);
    ctx.lineTo(cx - radiusPx * 0.07, cy + radiusPx * 0.06);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  return centre;
}

export function drawDropTarget(ctx, view, camera, objective, time) {
  const ground = Math.max(terrainHeight(objective.x, objective.z), 0);
  const rings = [1, 0.68, 0.36];
  rings.forEach((scale, index) => {
    ctx.beginPath();
    let started = false;
    for (let step = 0; step <= 40; step++) {
      const angle = (step / 40) * Math.PI * 2;
      const point = projectPoint(camera, view,
        objective.x + Math.cos(angle) * objective.radius * scale,
        ground + 3,
        objective.z + Math.sin(angle) * objective.radius * scale);
      if (!point) { started = false; continue; }
      if (!started) { ctx.moveTo(point.x, point.y); started = true; }
      else ctx.lineTo(point.x, point.y);
    }
    ctx.strokeStyle = index === 1 ? 'rgba(255,255,255,0.95)' : '#ff5a4e';
    ctx.lineWidth = index === 0 ? 5 : 3.4;
    ctx.stroke();
  });
  const centre = projectPoint(camera, view, objective.x, ground + 4, objective.z);
  if (centre) {
    const bob = Math.sin(time * 3) * 5;
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(centre.x, centre.y - 46 + bob);
    ctx.lineTo(centre.x + 13, centre.y - 22 + bob);
    ctx.lineTo(centre.x - 13, centre.y - 22 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Light pillar so the drop zone reads from altitude.
  const top = projectPoint(camera, view, objective.x, ground + 520, objective.z);
  if (centre && top) {
    const pillar = ctx.createLinearGradient(centre.x, centre.y, top.x, top.y);
    pillar.addColorStop(0, 'rgba(255,120,90,0.34)');
    pillar.addColorStop(1, 'rgba(255,120,90,0)');
    ctx.strokeStyle = pillar;
    ctx.lineWidth = clamp(objective.radius * centre.scale * 0.5, 4, 90);
    ctx.beginPath();
    ctx.moveTo(centre.x, centre.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
  }
  return centre;
}

export function drawRain(ctx, view, amount, time, speed) {
  if (amount <= 0) return;
  ctx.strokeStyle = `rgba(205,225,245,${0.24 + amount * 0.3})`;
  ctx.lineWidth = 1.3;
  const drops = Math.floor(150 * amount);
  ctx.beginPath();
  for (let i = 0; i < drops; i++) {
    const x = ((i * 613 + time * (260 + speed * 4)) % (view.width + 120)) - 60;
    const y = ((i * 389 + time * 980) % (view.height + 80)) - 40;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7 - speed * 0.05, y + 21);
  }
  ctx.stroke();
}

export function drawObjectiveBeacon(ctx, view, camera, target, time) {
  if (!target || target.x === null) return;
  const ground = Math.max(terrainHeight(target.x, target.z), 0);
  const base = projectPoint(camera, view, target.x, Math.max(target.y ?? ground, ground), target.z);
  const top = projectPoint(camera, view, target.x, Math.max(target.y ?? ground, ground) + 900, target.z);
  if (!base || !top) return;
  const beam = ctx.createLinearGradient(base.x, base.y, top.x, top.y);
  beam.addColorStop(0, 'rgba(255,205,80,0.30)');
  beam.addColorStop(1, 'rgba(255,205,80,0)');
  ctx.strokeStyle = beam;
  ctx.lineWidth = clamp(26 * base.scale, 2, 34);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
}
