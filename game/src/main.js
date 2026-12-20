// Skyward Courier — Archipelago Air Mail.
// Fly six mail sorties over a seven-island archipelago: thread target rings, drop parcels
// by parachute, photograph a volcano, rescue a boat in a storm and land on lit strips at night.
// Keyboard and mouse, procedural audio, no network, no libraries: canvas and mathematics only.

import { PALETTES, WORLD, clamp, wrapAngle } from './config.js';
import { AIRFIELDS, buildBirdFlocks, buildBoats, buildClouds, buildTownHouses, buildTrees, buildWindTurbines, terrainHeight, windAt } from './world.js';
import { SORTIES, gradeSortie, objectiveTarget } from './missions.js';
import { createPlaneState, judgeLanding, parcelLandingSpot, stepFlight } from './flight-model.js';
import { createCamera, cycleCameraMode, projectPoint, speedFieldOfView, updateCamera } from './camera.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  drawBoatsBirdsClouds, drawDropTarget, drawLighthousesAndTurbines, drawObjectiveBeacon,
  drawRain, drawRunways, drawSky, drawTargetRing, drawTerrainAndSea, drawTownsAndTrees,
} from './render-world.js';
import { drawChaseAircraft, drawCockpitInterior, drawFallingParcel, drawPlaneShadow, drawSpeedLines } from './render-aircraft.js';
import {
  drawAttitudeIndicator, drawCompassTape, drawDebrief, drawInstrumentCluster, drawMissionCard,
  drawPauseOverlay, drawRadarMinimap, drawSpeedAltitudeTapes, drawTargetMarker,
  drawTitleScreen, drawWarningsAndMessages,
} from './render-hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const audio = createAudio();

const scenery = {
  houses: buildTownHouses(),
  trees: buildTrees(),
  clouds: buildClouds(WORLD.cloudCount),
  boats: buildBoats(WORLD.boatCount),
  flocks: buildBirdFlocks(WORLD.birdFlocks),
  turbines: buildWindTurbines(),
};

const game = {
  phase: 'title', // title | flying | paused | debrief
  sortieIndex: 0,
  sortie: SORTIES[0],
  plane: null,
  camera: createCamera(),
  objectiveIndex: 0,
  time: 0,
  score: 0,
  parcelsLeft: 0,
  fallingParcels: [],
  message: '',
  messageUntil: 0,
  hint: '',
  target: null,
  targetDistance: null,
  targetBearing: null,
  windStrength: 0,
  result: null,
  bestGrades: {},
  landingQuality: null,
  photoTimer: 0,
  shotMode: null,
};

function viewSize() {
  return { width: canvas.width, height: canvas.height };
}

function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * ratio);
  canvas.height = Math.floor(window.innerHeight * ratio);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function say(message, seconds = 3.4) {
  game.message = message;
  game.messageUntil = game.time + seconds;
  statusLine.textContent = message;
}

function startSortie(index) {
  game.sortieIndex = index;
  game.sortie = SORTIES[index];
  game.plane = createPlaneState(game.sortie.start, AIRFIELDS);
  game.plane.fuel = game.sortie.fuel;
  game.objectiveIndex = 0;
  game.time = 0;
  game.score = 0;
  game.fallingParcels = [];
  game.parcelsLeft = game.sortie.objectives.filter((o) => o.type === 'drop').length;
  game.result = null;
  game.landingQuality = null;
  game.photoTimer = 0;
  game.camera = createCamera();
  updateCamera(game.camera, game.plane, 1, 0);
  game.phase = 'flying';
  const first = game.sortie.objectives[0];
  say(game.plane.onGround
    ? `${game.sortie.title}: throttle up with W, rotate gently, then ${first.label.toLowerCase()}`
    : `${game.sortie.title}: ${first.label}`, 5);
  game.hint = 'W/S throttle · arrows or mouse steer · G gear · F flaps · Space drop · C camera · P pause';
}

function currentObjective() {
  return game.sortie.objectives[game.objectiveIndex] ?? null;
}

function completeObjective(points, message) {
  game.score += points;
  game.objectiveIndex += 1;
  audio.objectiveDone();
  const next = currentObjective();
  say(next ? `${message}  Next: ${next.label}` : message, 4.2);
  if (!next) finishSortie(true, 'Every objective flown. The island post office salutes you.');
}

function finishSortie(success, note) {
  if (game.phase === 'debrief') return;
  const graded = gradeSortie({
    time: game.time,
    parTime: game.sortie.parTime,
    hull: game.plane.hull,
    fuelLeft: game.plane.fuel,
    objectivesDone: game.objectiveIndex,
    objectivesTotal: game.sortie.objectives.length,
    landingQuality: game.landingQuality,
  });
  game.result = {
    success,
    note,
    grade: success ? graded.grade : 'D',
    score: game.score + (success ? Math.max(0, graded.score - 600) : 0),
    landingQuality: game.landingQuality,
  };
  const previous = game.bestGrades[game.sortie.id];
  if (!previous || game.result.score > previous.score) {
    game.bestGrades[game.sortie.id] = { grade: game.result.grade, score: game.result.score };
  }
  game.phase = 'debrief';
  if (success) audio.fanfare();
}

function dropParcel() {
  const objective = currentObjective();
  if (!objective || objective.type !== 'drop' || game.parcelsLeft <= 0 || game.plane.onGround) {
    if (objective && objective.type !== 'drop') say('No drop called for — save the parcel', 2);
    return;
  }
  game.parcelsLeft -= 1;
  game.fallingParcels.push({
    x: game.plane.x, y: game.plane.y - 4, z: game.plane.z,
    vx: Math.sin(game.plane.heading) * game.plane.speed * 0.92,
    vz: Math.cos(game.plane.heading) * game.plane.speed * 0.92,
    vy: game.plane.verticalSpeed * 0.6,
    chuteOpen: false, age: 0, objective,
  });
  audio.parcelDrop();
  const spot = parcelLandingSpot(game.plane, game.sortie.weather, game.time);
  const miss = Math.hypot(spot.x - objective.x, spot.z - objective.z);
  say(miss <= objective.radius ? 'Parcel away — that line looks true…' : 'Parcel away — the wind has opinions…', 2.6);
}

function stepParcels(dt) {
  for (const parcel of game.fallingParcels) {
    parcel.age += dt;
    if (parcel.age > 0.85) parcel.chuteOpen = true;
    const wind = windAt(game.sortie.weather, parcel.x, parcel.y, parcel.z, game.time);
    const dragRate = parcel.chuteOpen ? 0.55 : 0.08;
    parcel.vx += (wind.x - parcel.vx) * dragRate * dt;
    parcel.vz += (wind.z - parcel.vz) * dragRate * dt;
    parcel.vy = Math.max(parcel.vy - 9.81 * dt, parcel.chuteOpen ? -17 : -52);
    parcel.x += parcel.vx * dt;
    parcel.z += parcel.vz * dt;
    parcel.y += parcel.vy * dt;
    const ground = Math.max(terrainHeight(parcel.x, parcel.z), 0);
    if (parcel.y <= ground + 2 && !parcel.landed) {
      parcel.landed = true;
      parcel.y = ground + 2;
      const objective = parcel.objective;
      const miss = Math.hypot(parcel.x - objective.x, parcel.z - objective.z);
      const good = miss <= objective.radius;
      audio.parcelLand(good);
      if (good && currentObjective() === objective) {
        const bullseye = miss <= objective.radius * 0.38;
        completeObjective(bullseye ? 260 : 180,
          bullseye ? `Bullseye drop, ${Math.round(miss)} m from the centre!` : `Parcel delivered, ${Math.round(miss)} m out.`);
      } else if (currentObjective() === objective) {
        game.parcelsLeft += 1; // the post office always sends a spare
        say(`Parcel missed by ${Math.round(miss - objective.radius)} m — spare loaded, come round again`, 4);
      }
    }
  }
  game.fallingParcels = game.fallingParcels.filter((p) => !p.landed || p.age < 30);
}

function stepObjectives(dt) {
  const objective = currentObjective();
  game.target = objective ? objectiveTarget(objective, AIRFIELDS) : null;
  if (!objective) { game.targetDistance = null; game.targetBearing = null; return; }
  const plane = game.plane;
  if (game.target.x !== null) {
    game.targetDistance = Math.hypot(plane.x - game.target.x, plane.z - game.target.z);
    const bearing = Math.atan2(game.target.x - plane.x, game.target.z - plane.z);
    game.targetBearing = wrapAngle(bearing - plane.heading);
  } else {
    game.targetDistance = Math.max(0, objective.altitude - plane.y);
    game.targetBearing = null;
  }

  if (objective.type === 'ring') {
    const dist = Math.hypot(plane.x - objective.x, plane.y - objective.y, plane.z - objective.z);
    if (dist <= objective.radius) {
      audio.ringChime();
      const centred = dist <= objective.radius * 0.42;
      completeObjective(centred ? 220 : 150, centred ? 'Threaded dead centre!' : 'Through the ring!');
    }
  } else if (objective.type === 'photo') {
    const dist = Math.hypot(plane.x - objective.x, plane.y - objective.y, plane.z - objective.z);
    if (dist <= objective.radius && Math.abs(plane.bank) < 0.45) {
      game.photoTimer += dt;
      game.hint = `Hold her steady… photographing ${Math.min(100, Math.round(game.photoTimer / 2.2 * 100))}%`;
      if (game.photoTimer >= 2.2) {
        game.photoTimer = 0;
        completeObjective(200, 'Photograph in the can — sharp as a postcard.');
      }
    } else {
      game.photoTimer = Math.max(0, game.photoTimer - dt * 1.5);
    }
  } else if (objective.type === 'climb') {
    if (plane.y >= objective.altitude) completeObjective(160, 'Clear of the storm, sun on the wing.');
  } else if (objective.type === 'land') {
    const field = AIRFIELDS.find((f) => f.id === objective.airfield);
    if (plane.onGround && plane.speed < 16) {
      const judged = judgeLanding(plane, field);
      if (judged.landed) {
        game.landingQuality = judged.quality;
        audio.touchdown(judged.quality);
        completeObjective(judged.centreBonus ? 300 : 230,
          judged.quality === 'greaser' ? 'A greaser — the passengers applaud.' : 'Down and stopped on the strip.');
      }
    }
  }
}

function handleFlightEvents(events) {
  for (const event of events) {
    if (event === 'liftoff') say('Airborne. Gear up with G when the climb is positive', 3);
    if (event.startsWith('touchdown-')) {
      const quality = event.replace('touchdown-', '');
      game.landingQuality = quality;
      game.camera.shake = quality === 'hard' ? 0.9 : quality === 'firm' ? 0.4 : 0.15;
      audio.touchdown(quality);
      if (currentObjective()?.type !== 'land') {
        say(quality === 'greaser' ? 'Touchdown — smooth as silk' : `Touchdown (${quality})`, 2.6);
      }
    }
    if (event === 'crash' || event === 'belly-crash') {
      game.camera.shake = 1.6;
      audio.crash();
      finishSortie(false, event === 'belly-crash'
        ? 'Belly landing at speed. The Kestrel needs a new underside — and the gear lever is G.'
        : 'A hard arrival. The mail survived; the airframe is being argued over.');
    }
    if (event === 'splash') {
      game.camera.shake = 1.2;
      audio.crash();
      finishSortie(false, 'Ditched in the strait. A fishing boat has the mail, and strong opinions.');
    }
    if (event === 'scrape') game.camera.shake = Math.max(game.camera.shake, 0.35);
  }
}

function stepGame(dt) {
  game.time += dt;
  const controls = input.readControls();
  const events = stepFlight(game.plane, controls, game.sortie.weather, game.time, dt);
  handleFlightEvents(events);
  stepParcels(dt);
  if (game.phase === 'flying') stepObjectives(dt);
  const wind = windAt(game.sortie.weather, game.plane.x, game.plane.y, game.plane.z, game.time);
  game.windStrength = wind.strength;
  for (const boat of scenery.boats) {
    boat.x += Math.sin(boat.heading) * boat.speed * dt;
    boat.z += Math.cos(boat.heading) * boat.speed * dt;
    if (Math.hypot(boat.x, boat.z) > 11000) boat.heading += Math.PI;
  }
  for (const cloud of scenery.clouds) {
    cloud.x += (wind.x * 0.35 + cloud.drift) * dt;
    if (cloud.x > 15000) cloud.x = -15000;
  }
  if (game.plane.hull <= 0 && game.phase === 'flying') {
    finishSortie(false, 'The hull gave out. She glides like a piano now.');
  }
  audio.updateFlightSound(game.plane.throttle, game.plane.speed, game.plane.stallWarning && Math.floor(game.time * 2) % 2 === 0);
}

function render() {
  const view = viewSize();
  const paletteName = game.sortie.palette;
  const palette = PALETTES[paletteName];
  updateCamera(game.camera, game.plane, 1 / 60, game.time);
  speedFieldOfView(game.camera, game.plane.speed, 1 / 60);
  const camera = game.camera;

  drawSky(ctx, view, camera, palette, game.time, paletteName);
  drawTerrainAndSea(ctx, view, camera, palette);
  const objective = currentObjective();
  const highlightField = objective?.type === 'land' ? objective.airfield : null;
  drawRunways(ctx, view, camera, palette, game.time, highlightField);
  drawTownsAndTrees(ctx, view, camera, palette, scenery.houses, scenery.trees, paletteName);
  drawLighthousesAndTurbines(ctx, view, camera, palette, scenery.turbines, game.time, paletteName);
  drawBoatsBirdsClouds(ctx, view, camera, palette, scenery.boats, scenery.flocks, scenery.clouds, game.time, paletteName);
  drawObjectiveBeacon(ctx, view, camera, game.target, game.time);

  // Upcoming rings faint, current objective bright.
  game.sortie.objectives.forEach((item, index) => {
    if (index < game.objectiveIndex) return;
    if (item.type === 'ring' || item.type === 'photo') {
      drawTargetRing(ctx, view, camera, item, game.time, index === game.objectiveIndex);
    } else if (item.type === 'drop' && index === game.objectiveIndex) {
      drawDropTarget(ctx, view, camera, item, game.time);
    }
  });
  for (const parcel of game.fallingParcels) drawFallingParcel(ctx, view, camera, parcel);
  drawPlaneShadow(ctx, view, camera, game.plane);
  drawRain(ctx, view, game.sortie.weather.rain, game.time, game.plane.speed);

  if (camera.mode === 'cockpit') {
    drawCockpitInterior(ctx, view, game.plane, game.time);
  } else {
    drawChaseAircraft(ctx, view, game.plane, game.time, paletteName);
  }
  drawSpeedLines(ctx, view, game.plane);

  if (game.phase === 'title') {
    drawTitleScreen(ctx, view, game, SORTIES);
    return;
  }
  drawCompassTape(ctx, view, game.plane);
  drawSpeedAltitudeTapes(ctx, view, game.plane);
  drawMissionCard(ctx, view, game);
  drawRadarMinimap(ctx, view, game);
  drawAttitudeIndicator(ctx, view, game.plane);
  drawInstrumentCluster(ctx, view, game.plane, game);
  const markerPoint = game.target && game.target.x !== null
    ? projectPoint(camera, view, game.target.x, Math.max(game.target.y ?? 0, terrainHeight(game.target.x, game.target.z) + 30), game.target.z)
    : null;
  const markerOnScreen = markerPoint
    && markerPoint.x > 40 && markerPoint.x < view.width - 40
    && markerPoint.y > 40 && markerPoint.y < view.height - 40;
  drawTargetMarker(ctx, view, game, markerOnScreen ? markerPoint : null);
  drawWarningsAndMessages(ctx, view, game);
  if (game.phase === 'paused') drawPauseOverlay(ctx, view);
  if (game.phase === 'debrief') drawDebrief(ctx, view, game);
}

const input = createInput(canvas, (key) => {
  audio.ensureStarted();
  if (key >= '1' && key <= '6') {
    const index = Number(key) - 1;
    if (game.phase === 'title' || game.phase === 'debrief') {
      game.sortieIndex = index;
      game.sortie = SORTIES[index];
      if (game.phase === 'debrief') startSortie(index);
      else previewSortie(index);
    }
    return;
  }
  if (key === ' ' || key === 'enter') {
    if (game.phase === 'title' || game.phase === 'debrief') startSortie(game.sortieIndex);
    else if (game.phase === 'flying') dropParcel();
    return;
  }
  if (key === 'pointer' && game.phase === 'title') { startSortie(game.sortieIndex); return; }
  if (key === 'g' && game.phase === 'flying') {
    if (game.plane.onGround) say('Gear stays down on the ground', 1.8);
    else {
      game.plane.gearDown = !game.plane.gearDown;
      say(game.plane.gearDown ? 'Gear down and locked' : 'Gear up', 1.8);
    }
  }
  if (key === 'f' && game.phase === 'flying') {
    game.plane.flaps = game.plane.flaps ? 0 : 1;
    say(game.plane.flaps ? 'Flaps down — slower, steeper, steadier' : 'Flaps up', 1.8);
  }
  if (key === 'c') say(`Camera: ${cycleCameraMode(game.camera)}`, 1.6);
  if (key === 'm') say(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.6);
  if (key === 'p') {
    if (game.phase === 'flying') game.phase = 'paused';
    else if (game.phase === 'paused') game.phase = 'flying';
  }
  if (key === 'r' && (game.phase === 'flying' || game.phase === 'debrief')) startSortie(game.sortieIndex);
  if (key === 'escape') {
    game.phase = 'title';
    previewSortie(game.sortieIndex);
  }
  if (key === 'wheel-up') game.plane.throttle = clamp(game.plane.throttle + 0.08, 0, 1);
  if (key === 'wheel-down') game.plane.throttle = clamp(game.plane.throttle - 0.08, 0, 1);
});

function previewSortie(index) {
  game.sortieIndex = index;
  game.sortie = SORTIES[index];
  const start = game.sortie.start.airfield
    ? { x: -1500, y: 620, z: -2600, heading: 0.65, speed: 76 }
    : game.sortie.start;
  game.plane = createPlaneState(start, AIRFIELDS);
  game.plane.fuel = game.sortie.fuel;
  game.objectiveIndex = 0;
  game.target = objectiveTarget(game.sortie.objectives[0], AIRFIELDS);
  game.camera = createCamera();
  updateCamera(game.camera, game.plane, 1, 0);
}

// Deterministic screenshot scenes: the real game, posed mid-sortie by its own state.
function applyShotPreset(name) {
  game.shotMode = name;
  if (name === 'cover') {
    startSortie(0);
    Object.assign(game.plane, {
      x: -350, y: 325, z: -2920, heading: 0.56, pitch: 0.04, bank: -0.24,
      speed: 74, throttle: 0.78, gearDown: false, fuel: 86, hull: 100, onGround: false,
    });
    game.time = 74;
    game.score = 0;
    game.objectiveIndex = 0;
    say('Harbour ring ahead — thread it, then the lighthouse', 99);
  } else if (name === 'cockpit') {
    startSortie(1);
    game.objectiveIndex = 3;
    game.score = 620;
    const field = AIRFIELDS.find((f) => f.id === 'lumen');
    Object.assign(game.plane, {
      x: field.x - Math.sin(field.heading) * 1550,
      z: field.z - Math.cos(field.heading) * 1550,
      y: field.elevation + 285, heading: field.heading, pitch: -0.055, bank: 0.06,
      speed: 41, throttle: 0.34, gearDown: true, flaps: 1, fuel: 47, hull: 92, onGround: false,
      verticalSpeed: -3.4,
    });
    game.camera.mode = 'cockpit';
    game.time = 238;
    say('Final approach, Port Lumen — gear down, flaps set, lamps in sight', 99);
  } else if (name === 'drop') {
    startSortie(3);
    game.objectiveIndex = 2;
    game.score = 440;
    Object.assign(game.plane, {
      x: 4720, y: 415, z: 1920, heading: 0.57, pitch: 0.02, bank: 0.30,
      speed: 79, throttle: 0.82, gearDown: false, fuel: 63, hull: 100, onGround: false,
    });
    game.time = 156;
    say('Festival ring 3 over Bramble Village — crowd below, sun going down', 99);
  } else if (name === 'night') {
    startSortie(5);
    game.objectiveIndex = 1;
    game.score = 380;
    Object.assign(game.plane, {
      x: 4980, y: 610, z: -2420, heading: 1.10, pitch: 0.01, bank: -0.16,
      speed: 82, throttle: 0.74, gearDown: false, fuel: 71, hull: 96, onGround: false,
    });
    game.fallingParcels.push({
      x: 5960, y: 455, z: -2160, vx: 8, vz: 2, vy: -16, chuteOpen: true, age: 6,
      objective: game.sortie.objectives[1],
    });
    game.parcelsLeft = 0;
    game.time = 301;
    say('Night parcel away under its parachute — Farthing Holm below', 99);
  }
  game.windStrength = game.sortie.weather.windSpeed * 1.25;
  stepObjectives(0);
  updateCamera(game.camera, game.plane, 1, game.time);
  // Snap the chase camera to the posed plane so the first frame is the composed shot.
  game.camera.x = game.plane.x - Math.sin(game.plane.heading) * (game.camera.mode === 'cockpit' ? -2 : 34);
  game.camera.z = game.plane.z - Math.cos(game.plane.heading) * (game.camera.mode === 'cockpit' ? -2 : 34);
  game.camera.y = game.plane.y + (game.camera.mode === 'cockpit' ? 3.4 : 11);
}

const params = new URLSearchParams(window.location.search);
previewSortie(0);
if (params.get('shot')) applyShotPreset(params.get('shot'));

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
  lastTimestamp = now;
  if (game.phase === 'flying' && !game.shotMode) stepGame(dt);
  else if (game.phase === 'title') {
    // Gentle title flyover: the archipelago drifts beneath the menu.
    game.time += dt;
    game.plane.heading += dt * 0.045;
    game.plane.bank = Math.sin(game.time * 0.3) * 0.22;
    game.plane.x += Math.sin(game.plane.heading) * game.plane.speed * dt;
    game.plane.z += Math.cos(game.plane.heading) * game.plane.speed * dt;
    game.plane.propAngle += dt * 30;
    if (Math.hypot(game.plane.x, game.plane.z) > 6500) game.plane.heading += Math.PI * dt * 0.5;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
