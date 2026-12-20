// Chase, cockpit and wing cameras plus the perspective projection every renderer shares.

import { clamp, lerp } from './config.js';

export function createCamera() {
  return {
    mode: 'chase', // chase | cockpit | wing
    x: 0, y: 300, z: 0,
    heading: 0, pitch: 0, bank: 0,
    fov: 1.08,
    shake: 0,
  };
}

export function updateCamera(camera, plane, dt, time) {
  const modes = {
    chase: { back: 34, up: 11, lookAhead: 260, pitchBias: -0.045, bankFollow: 0.55 },
    cockpit: { back: -2, up: 3.4, lookAhead: 400, pitchBias: -0.01, bankFollow: 1 },
    wing: { back: 6, up: 4.5, lookAhead: 320, pitchBias: -0.03, bankFollow: 0.85 },
  };
  const rig = modes[camera.mode];
  const side = camera.mode === 'wing' ? 15 : 0;
  const sinH = Math.sin(plane.heading);
  const cosH = Math.cos(plane.heading);
  const targetX = plane.x - sinH * rig.back + cosH * side;
  const targetZ = plane.z - cosH * rig.back - sinH * side;
  const targetY = plane.y + rig.up - Math.sin(plane.pitch) * rig.back * 0.55;
  const follow = camera.mode === 'cockpit' ? 1 : Math.min(1, dt * 5.5);
  camera.x = lerp(camera.x, targetX, follow);
  camera.z = lerp(camera.z, targetZ, follow);
  camera.y = lerp(camera.y, targetY, Math.min(1, dt * 4.2));
  camera.heading = plane.heading;
  camera.pitch = plane.pitch + rig.pitchBias;
  camera.bank = lerp(camera.bank, plane.bank * rig.bankFollow, Math.min(1, dt * 4.5));
  camera.lookX = plane.x + sinH * rig.lookAhead;
  camera.lookZ = plane.z + cosH * rig.lookAhead;
  camera.lookY = plane.y + Math.sin(plane.pitch) * rig.lookAhead * 0.72;
  camera.shake = Math.max(0, camera.shake - dt * 2.4);
  camera.time = time;
  return camera;
}

// Project a world point. Returns null behind the camera; scale is pixels per metre at that depth.
export function projectPoint(camera, view, x, y, z) {
  const dx = x - camera.x;
  const dy = y - camera.y;
  const dz = z - camera.z;
  const sinH = Math.sin(camera.heading);
  const cosH = Math.cos(camera.heading);
  // Camera-space: right, up-ish, forward before pitch and bank are applied.
  let right = dx * cosH - dz * sinH;
  let forward = dx * sinH + dz * cosH;
  let up = dy;
  const sinP = Math.sin(camera.pitch);
  const cosP = Math.cos(camera.pitch);
  const pitchedForward = forward * cosP + up * sinP;
  const pitchedUp = up * cosP - forward * sinP;
  forward = pitchedForward;
  up = pitchedUp;
  if (forward < 4) return null;
  const sinB = Math.sin(camera.bank);
  const cosB = Math.cos(camera.bank);
  const rolledRight = right * cosB + up * sinB;
  const rolledUp = up * cosB - right * sinB;
  right = rolledRight;
  up = rolledUp;
  const focal = (view.height * 0.5) / Math.tan(camera.fov / 2);
  const shakeX = camera.shake ? (Math.sin(camera.time * 71) * camera.shake * 7) : 0;
  const shakeY = camera.shake ? (Math.cos(camera.time * 83) * camera.shake * 6) : 0;
  return {
    x: view.width / 2 + (right / forward) * focal + shakeX,
    y: view.height / 2 - (up / forward) * focal + shakeY,
    depth: forward,
    scale: focal / forward,
  };
}

export function horizonScreenY(camera, view) {
  const focal = (view.height * 0.5) / Math.tan(camera.fov / 2);
  return view.height / 2 + Math.tan(camera.pitch) * focal;
}

export function distanceTo(camera, x, y, z) {
  return Math.hypot(x - camera.x, y - camera.y, z - camera.z);
}

export function cycleCameraMode(camera) {
  camera.mode = camera.mode === 'chase' ? 'cockpit' : camera.mode === 'cockpit' ? 'wing' : 'chase';
  return camera.mode;
}

export function speedFieldOfView(camera, speed, dt) {
  const target = 1.04 + clamp((speed - 70) / 220, 0, 0.16);
  camera.fov = lerp(camera.fov, target, Math.min(1, dt * 2));
}
