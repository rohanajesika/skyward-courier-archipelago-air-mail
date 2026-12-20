// The archipelago: islands, heightfield, airfields, towns, lighthouses, boats and weather.
// Coordinates are metres: x east, z north, y up. Sea level is y = 0.

import { clamp, lerp, seededRandom, smoothstep } from './config.js';

export const ISLANDS = [
  { name: 'Ternwick', x: 0, z: 0, radius: 3400, peak: 620, seed: 11 },
  { name: 'Bramble Cay', x: 5200, z: 2600, radius: 2300, peak: 430, seed: 23 },
  { name: 'Mount Sable', x: -4600, z: 4200, radius: 3000, peak: 1180, seed: 37 },
  { name: 'Port Lumen', x: 1800, z: -5200, radius: 2800, peak: 380, seed: 41 },
  { name: 'Gullspire', x: -3800, z: -3400, radius: 1900, peak: 760, seed: 53 },
  { name: 'Farthing Holm', x: 6800, z: -1800, radius: 1700, peak: 300, seed: 67 },
  { name: 'Cinder Rock', x: -1200, z: 7800, radius: 2100, peak: 920, seed: 71 },
];

export const AIRFIELDS = [
  { id: 'ternwick', name: 'Ternwick Field', x: -900, z: -1400, heading: 0.5, length: 1500, width: 90, elevation: 46 },
  { id: 'lumen', name: 'Port Lumen Strip', x: 1500, z: -4700, heading: -0.35, length: 1250, width: 80, elevation: 34 },
  { id: 'bramble', name: 'Bramble Cay Strip', x: 5000, z: 2200, heading: 1.1, length: 1050, width: 72, elevation: 58 },
];

export const TOWNS = [
  { name: 'Ternwick Town', x: -350, z: -700, houses: 46, seed: 101 },
  { name: 'Port Lumen', x: 2100, z: -5600, houses: 58, seed: 202 },
  { name: 'Bramble Village', x: 5450, z: 2750, houses: 30, seed: 303 },
  { name: 'Gullspire Hamlet', x: -3600, z: -3150, houses: 22, seed: 404 },
];

export const LIGHTHOUSES = [
  { name: 'Ternwick Light', x: 2350, z: -1750 },
  { name: 'Sable Light', x: -2350, z: 2850 },
  { name: 'Farthing Light', x: 7350, z: -1250 },
];

export const HARBORS = [
  { name: 'Lumen Harbor', x: 2550, z: -6100 },
  { name: 'Ternwick Harbor', x: 900, z: -2350 },
];

function ridgeNoise(x, z, seed) {
  const a = Math.sin(x * 0.0011 + seed) * Math.cos(z * 0.0013 - seed * 0.7);
  const b = Math.sin((x + z) * 0.0027 + seed * 2.1);
  const c = Math.sin(x * 0.006 - z * 0.0045 + seed * 3.7);
  const d = Math.cos(z * 0.011 + x * 0.003 + seed);
  return 0.52 + 0.30 * a + 0.22 * b + 0.13 * c + 0.06 * d;
}

function islandHeight(island, x, z) {
  const dx = x - island.x;
  const dz = z - island.z;
  const dist = Math.hypot(dx, dz);
  if (dist > island.radius * 1.35) return -60;
  const falloff = Math.pow(Math.max(0, 1 - dist / island.radius), 1.35);
  const ridge = ridgeNoise(x, z, island.seed);
  const shelf = -46 * smoothstep(island.radius * 0.92, island.radius * 1.35, dist);
  return island.peak * falloff * ridge + 26 * falloff + shelf;
}

function flattenNearAirfield(height, x, z) {
  let result = height;
  for (const field of AIRFIELDS) {
    const dx = x - field.x;
    const dz = z - field.z;
    const along = dx * Math.sin(field.heading) + dz * Math.cos(field.heading);
    const across = dx * Math.cos(field.heading) - dz * Math.sin(field.heading);
    const margin = 420;
    if (Math.abs(along) < field.length / 2 + margin && Math.abs(across) < field.width / 2 + margin) {
      const edge = Math.max(
        Math.abs(along) - field.length / 2,
        Math.abs(across) - field.width / 2,
      );
      const blend = smoothstep(margin, 0, Math.max(0, edge));
      result = lerp(result, field.elevation, blend);
    }
  }
  return result;
}

export function terrainHeight(x, z) {
  let height = -52;
  for (const island of ISLANDS) {
    height = Math.max(height, islandHeight(island, x, z));
  }
  return flattenNearAirfield(height, x, z);
}

export function terrainSlope(x, z) {
  const step = 60;
  const dx = terrainHeight(x + step, z) - terrainHeight(x - step, z);
  const dz = terrainHeight(x, z + step) - terrainHeight(x, z - step);
  return Math.hypot(dx, dz) / (step * 2);
}

export function isOverWater(x, z) {
  return terrainHeight(x, z) < 1.5;
}

export function nearestAirfield(x, z) {
  let best = null;
  let bestDist = Infinity;
  for (const field of AIRFIELDS) {
    const dist = Math.hypot(x - field.x, z - field.z);
    if (dist < bestDist) { bestDist = dist; best = field; }
  }
  return { field: best, distance: bestDist };
}

// Where a point sits relative to a runway centreline, for landing judgement.
export function runwayFrame(field, x, z) {
  const dx = x - field.x;
  const dz = z - field.z;
  const along = dx * Math.sin(field.heading) + dz * Math.cos(field.heading);
  const across = dx * Math.cos(field.heading) - dz * Math.sin(field.heading);
  return { along, across, onStrip: Math.abs(along) <= field.length / 2 && Math.abs(across) <= field.width / 2 };
}

export function buildTownHouses() {
  const houses = [];
  for (const town of TOWNS) {
    const rand = seededRandom(town.seed);
    for (let i = 0; i < town.houses; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = 60 + rand() * 520;
      const x = town.x + Math.cos(angle) * radius;
      const z = town.z + Math.sin(angle) * radius * 0.8;
      const ground = terrainHeight(x, z);
      if (ground < 3) continue;
      houses.push({
        x, z, ground,
        w: 15 + rand() * 20,
        d: 24 + rand() * 30,
        h: 10 + rand() * 24,
        rot: rand() * Math.PI,
        wall: ['#f2e4c8', '#e8d3ae', '#dfe6ea', '#f0c9a8', '#cfe0d4'][Math.floor(rand() * 5)],
        roof: ['#a8442f', '#7a4a35', '#44586e', '#8c3b34', '#5c6e52'][Math.floor(rand() * 5)],
        lit: rand() > 0.45,
      });
    }
  }
  return houses;
}

export function buildTrees() {
  const trees = [];
  const rand = seededRandom(9001);
  for (const island of ISLANDS) {
    for (let i = 0; i < 260; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = Math.sqrt(rand()) * island.radius * 0.88;
      const x = island.x + Math.cos(angle) * radius;
      const z = island.z + Math.sin(angle) * radius;
      const ground = terrainHeight(x, z);
      if (ground < 8 || ground > 520) continue;
      if (terrainSlope(x, z) > 0.85) continue;
      trees.push({ x, z, ground, size: 22 + rand() * 30, pine: rand() > 0.4, shade: rand() });
    }
  }
  return trees;
}

export function buildClouds(count) {
  const rand = seededRandom(4242);
  const clouds = [];
  for (let i = 0; i < count; i++) {
    clouds.push({
      x: (rand() - 0.5) * 26000,
      z: (rand() - 0.5) * 26000,
      y: 900 + rand() * 1100,
      radius: 260 + rand() * 620,
      puffs: 4 + Math.floor(rand() * 5),
      seed: rand() * 100,
      drift: 2 + rand() * 5,
    });
  }
  return clouds;
}

export function buildBoats(count) {
  const rand = seededRandom(777);
  const boats = [];
  for (let i = 0; i < count; i++) {
    boats.push({
      x: (rand() - 0.5) * 15000,
      z: (rand() - 0.5) * 15000,
      heading: rand() * Math.PI * 2,
      speed: 3 + rand() * 6,
      sail: rand() > 0.45,
      hull: ['#c94f38', '#e8e2d2', '#3a6ea8', '#e0a83c'][Math.floor(rand() * 4)],
    });
  }
  return boats;
}

export function buildBirdFlocks(count) {
  const rand = seededRandom(31337);
  const flocks = [];
  for (let i = 0; i < count; i++) {
    flocks.push({
      cx: (rand() - 0.5) * 12000,
      cz: (rand() - 0.5) * 12000,
      y: 260 + rand() * 420,
      radius: 300 + rand() * 500,
      phase: rand() * Math.PI * 2,
      speed: 0.05 + rand() * 0.06,
      birds: 5 + Math.floor(rand() * 6),
    });
  }
  return flocks;
}

export function buildWindTurbines() {
  const spots = [
    [-1900, 900], [-1650, 1250], [-2150, 1300], [3900, 1500], [4150, 1800], [-2900, -2300],
  ];
  return spots.map(([x, z], i) => ({ x, z, ground: terrainHeight(x, z), phase: i * 1.7 }));
}

// Wind for a sortie: steady direction plus gusts that breathe with time and altitude.
export function windAt(weather, x, y, z, time) {
  const gust = Math.sin(time * 0.45 + x * 0.0004) * 0.5 + Math.sin(time * 1.31 + z * 0.0006) * 0.3;
  const strength = weather.windSpeed * (1 + weather.gustiness * gust) * clamp(0.55 + y / 900, 0.55, 1.5);
  return {
    x: Math.sin(weather.windFrom + Math.PI) * strength,
    z: Math.cos(weather.windFrom + Math.PI) * strength,
    strength,
  };
}

export function placeNameNear(x, z) {
  let best = 'Open Sea';
  let bestDist = 2600;
  for (const island of ISLANDS) {
    const dist = Math.hypot(x - island.x, z - island.z);
    if (dist < bestDist) { bestDist = dist; best = island.name; }
  }
  for (const town of TOWNS) {
    const dist = Math.hypot(x - town.x, z - town.z);
    if (dist < 900) return town.name;
  }
  return best;
}
