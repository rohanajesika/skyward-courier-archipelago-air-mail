// Six mail sorties over the archipelago. Each objective is a ring, a parcel drop,
// a photo pass, a climb, or a runway landing — flown in order against fuel and hull.

export const SORTIES = [
  {
    id: 'first-post',
    title: 'Sortie 1 — First Post',
    brief: 'Take off from Ternwick, thread the harbour rings, and land back home before the kettle boils.',
    palette: 'morning',
    weather: { windFrom: 0.6, windSpeed: 3, gustiness: 0.25, rain: 0, label: 'Light sea breeze' },
    start: { airfield: 'ternwick', airborne: false },
    fuel: 100,
    parTime: 300,
    objectives: [
      { type: 'ring', label: 'Harbour ring', x: 500, y: 240, z: -1900, radius: 95 },
      { type: 'ring', label: 'Lighthouse ring', x: 2350, y: 330, z: -1750, radius: 90 },
      { type: 'ring', label: 'Town ring', x: -200, y: 300, z: -500, radius: 90 },
      { type: 'land', label: 'Land at Ternwick Field', airfield: 'ternwick' },
    ],
  },
  {
    id: 'parcel-run',
    title: 'Sortie 2 — Parcel Run',
    brief: 'Two parcels for Port Lumen. Drop them inside the painted circles, low and slow, then land on the strip.',
    palette: 'noon',
    weather: { windFrom: 2.2, windSpeed: 5, gustiness: 0.4, rain: 0, label: 'Crosswind off the strait' },
    start: { x: -600, y: 520, z: -1600, heading: 2.85, speed: 68 },
    fuel: 88,
    parTime: 360,
    objectives: [
      { type: 'drop', label: 'Drop parcel: Lumen Harbor', x: 2550, z: -6100, radius: 230 },
      { type: 'drop', label: 'Drop parcel: Port Lumen square', x: 2100, z: -5600, radius: 210 },
      { type: 'ring', label: 'Cliff ring', x: 900, y: 380, z: -3900, radius: 85 },
      { type: 'land', label: 'Land at Port Lumen Strip', airfield: 'lumen' },
    ],
  },
  {
    id: 'sable-photo',
    title: 'Sortie 3 — Sable Photo Recon',
    brief: 'The survey office wants Mount Sable photographed from three sides. Fly the passes close, keep the wing level.',
    palette: 'morning',
    weather: { windFrom: 4.0, windSpeed: 6, gustiness: 0.55, rain: 0, label: 'Mountain wave, gusty' },
    start: { x: -1500, y: 760, z: 1200, heading: -0.7, speed: 74 },
    fuel: 92,
    parTime: 420,
    objectives: [
      { type: 'photo', label: 'Photograph Sable south face', x: -4600, y: 980, z: 2700, radius: 650 },
      { type: 'photo', label: 'Photograph Sable summit', x: -4600, y: 1350, z: 4200, radius: 700 },
      { type: 'photo', label: 'Photograph Sable Light', x: -2350, y: 320, z: 2850, radius: 520 },
      { type: 'land', label: 'Land at Ternwick Field', airfield: 'ternwick' },
    ],
  },
  {
    id: 'bramble-slalom',
    title: 'Sortie 4 — Bramble Slalom',
    brief: 'Festival day at Bramble Cay: a slalom of rings down the coast, then a short-field landing with the crowd watching.',
    palette: 'dusk',
    weather: { windFrom: 1.2, windSpeed: 4, gustiness: 0.35, rain: 0, label: 'Golden hour calm' },
    start: { x: 2600, y: 560, z: 600, heading: 0.85, speed: 78 },
    fuel: 80,
    parTime: 330,
    objectives: [
      { type: 'ring', label: 'Festival ring 1', x: 3600, y: 420, z: 1400, radius: 80 },
      { type: 'ring', label: 'Festival ring 2', x: 4500, y: 300, z: 2100, radius: 75 },
      { type: 'ring', label: 'Festival ring 3', x: 5450, y: 380, z: 2750, radius: 75 },
      { type: 'ring', label: 'Festival ring 4', x: 6100, y: 260, z: 1900, radius: 80 },
      { type: 'land', label: 'Land at Bramble Cay Strip', airfield: 'bramble' },
    ],
  },
  {
    id: 'storm-rescue',
    title: 'Sortie 5 — Storm Rescue',
    brief: 'A fishing boat is missing off Gullspire in rising weather. Find the flare, drop the rescue raft, get home.',
    palette: 'storm',
    weather: { windFrom: 5.3, windSpeed: 11, gustiness: 0.9, rain: 0.8, label: 'Storm, severe gusts' },
    start: { x: -900, y: 640, z: -1400, heading: -2.2, speed: 72 },
    fuel: 96,
    parTime: 480,
    objectives: [
      { type: 'ring', label: 'Through the squall gate', x: -2200, y: 480, z: -2300, radius: 110 },
      { type: 'drop', label: 'Drop rescue raft at the flare', x: -4300, z: -4200, radius: 280 },
      { type: 'climb', label: 'Climb clear of the storm to 1,400 m', altitude: 1400 },
      { type: 'land', label: 'Land at Ternwick Field', airfield: 'ternwick' },
    ],
  },
  {
    id: 'night-mail',
    title: 'Sortie 6 — Night Mail',
    brief: 'The last post of the day flies by lighthouse and runway lamps. Follow the lit rings to Farthing Holm and back.',
    palette: 'night',
    weather: { windFrom: 3.1, windSpeed: 4, gustiness: 0.3, rain: 0, label: 'Clear night, light wind' },
    start: { x: 400, y: 700, z: -2600, heading: 1.65, speed: 76 },
    fuel: 100,
    parTime: 540,
    objectives: [
      { type: 'ring', label: 'Lumen Light ring', x: 2350, y: 360, z: -1750, radius: 95 },
      { type: 'drop', label: 'Drop night parcel: Farthing Holm', x: 6800, z: -1800, radius: 240 },
      { type: 'ring', label: 'Farthing Light ring', x: 7350, y: 320, z: -1250, radius: 90 },
      { type: 'land', label: 'Land at Port Lumen Strip', airfield: 'lumen' },
    ],
  },
];

export function objectiveTarget(objective, airfields) {
  if (objective.type === 'land') {
    const field = airfields.find((f) => f.id === objective.airfield);
    return { x: field.x, y: field.elevation, z: field.z, field };
  }
  if (objective.type === 'climb') return { x: null, y: objective.altitude, z: null };
  return { x: objective.x, y: objective.y ?? 0, z: objective.z };
}

export function gradeSortie({ time, parTime, hull, fuelLeft, objectivesDone, objectivesTotal, landingQuality }) {
  const completion = objectivesDone / objectivesTotal;
  let score = Math.round(completion * 600);
  score += Math.max(0, Math.round((parTime - time) * 0.8));
  score += Math.round(hull * 1.6);
  score += Math.round(fuelLeft * 1.1);
  if (landingQuality === 'greaser') score += 180;
  if (landingQuality === 'firm') score += 90;
  if (landingQuality === 'hard') score += 25;
  let grade = 'D';
  if (score >= 1050) grade = 'S';
  else if (score >= 900) grade = 'A';
  else if (score >= 720) grade = 'B';
  else if (score >= 520) grade = 'C';
  return { score, grade };
}
