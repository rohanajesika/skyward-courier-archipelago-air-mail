// Skyward Courier tuning constants: aircraft performance, world scale, palette per time of day.

export const AIRCRAFT = {
  name: 'Kestrel K-7 Mailplane',
  stallSpeed: 24,          // m/s, below this the wing lets go
  cruiseSpeed: 62,
  maxSpeed: 118,
  maxThrottleRate: 0.55,   // throttle lever travel per second
  pitchRate: 0.85,         // rad/s at full elevator
  rollRate: 2.4,           // rad/s at full aileron
  maxBank: 1.25,           // rad, coordinated-turn bank limit
  turnPerBank: 0.42,       // heading change per rad of bank per second
  liftPerSpeed: 0.0115,
  dragQuadratic: 0.000021,
  gravity: 9.81,
  fuelCapacity: 100,
  fuelBurnIdle: 0.030,     // units per second
  fuelBurnFull: 0.235,
  hullMax: 100,
  gearDrag: 0.18,
  flapLift: 1.35,
  flapDrag: 0.30,
};

export const WORLD = {
  seaLevel: 0,
  ceiling: 2600,
  terrainGrid: 54,         // cells across the visible terrain patch
  terrainSpan: 20500,      // metres across that patch
  viewDistance: 22000,
  cloudCount: 90,
  birdFlocks: 7,
  boatCount: 14,
};

export const PALETTES = {
  morning: {
    skyTop: '#2e6fb7', skyMid: '#7db8e8', skyLow: '#dceef7', horizon: '#f6e8c8',
    sun: '#fff3c4', sunGlow: 'rgba(255,214,120,0.55)',
    seaDeep: '#14507e', seaShallow: '#2e8fb8', foam: 'rgba(255,255,255,0.5)',
    grassLow: '#5da85c', grassHigh: '#8fbf6a', forest: '#2f6b3e', rock: '#8a7f72',
    snow: '#f4f8fb', sand: '#ecd9a0', fog: 'rgba(210,230,245,0.55)',
  },
  noon: {
    skyTop: '#1f6fd0', skyMid: '#5faeef', skyLow: '#cfeafb', horizon: '#eaf6fd',
    sun: '#fffbe8', sunGlow: 'rgba(255,240,180,0.5)',
    seaDeep: '#0d4d84', seaShallow: '#1f93c4', foam: 'rgba(255,255,255,0.55)',
    grassLow: '#4fae57', grassHigh: '#93c96b', forest: '#27653a', rock: '#94887a',
    snow: '#ffffff', sand: '#f2dfa4', fog: 'rgba(200,228,248,0.5)',
  },
  dusk: {
    skyTop: '#33407e', skyMid: '#8a5a9e', skyLow: '#e8875a', horizon: '#ffc46b',
    sun: '#ffd98a', sunGlow: 'rgba(255,150,70,0.65)',
    seaDeep: '#1d3a63', seaShallow: '#4a6d96', foam: 'rgba(255,220,190,0.45)',
    grassLow: '#4a7a4e', grassHigh: '#7d9a58', forest: '#24492f', rock: '#6f6158',
    snow: '#f6d9c8', sand: '#dbb57e', fog: 'rgba(232,170,140,0.45)',
  },
  night: {
    skyTop: '#060d24', skyMid: '#12264d', skyLow: '#274a73', horizon: '#3d6a94',
    sun: '#e8f2ff', sunGlow: 'rgba(180,210,255,0.35)',
    seaDeep: '#081c36', seaShallow: '#14365c', foam: 'rgba(190,220,255,0.35)',
    grassLow: '#23402f', grassHigh: '#35563c', forest: '#162e20', rock: '#3d4148',
    snow: '#c9d8e8', sand: '#6b6248', fog: 'rgba(40,70,110,0.5)',
  },
  storm: {
    skyTop: '#2c3a4a', skyMid: '#54677a', skyLow: '#8fa3b2', horizon: '#c2cdd2',
    sun: '#e8ecec', sunGlow: 'rgba(200,210,215,0.3)',
    seaDeep: '#1c3a4e', seaShallow: '#38637c', foam: 'rgba(255,255,255,0.65)',
    grassLow: '#456b4a', grassHigh: '#6f8f5c', forest: '#24452e', rock: '#5f5a54',
    snow: '#e6ecef', sand: '#c9b98a', fog: 'rgba(150,168,180,0.6)',
  },
};

export const KEYS_HELP = [
  ['W / S or Shift / Ctrl', 'throttle up / down'],
  ['Arrow keys or A D + mouse', 'bank, climb and descend'],
  ['Q / E', 'rudder yaw'],
  ['G', 'landing gear'],
  ['F', 'flaps'],
  ['Space', 'drop parcel / confirm'],
  ['C', 'camera: chase, cockpit, wing'],
  ['1 - 6', 'choose sortie'],
  ['P', 'pause'],
  ['M', 'mute engine and wind'],
  ['R', 'restart sortie'],
];

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function headingDegrees(headingRad) {
  const deg = (headingRad * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

export function compassPoint(deg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(deg / 45) % 8];
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Deterministic seeded random so every sortie layout is stable and screenshots repeat.
export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}
