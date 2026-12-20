// Flight model: throttle, pitch, bank, coordinated turns, stall, ground roll and landing judgement.
// Deliberately forgiving arcade physics, but throttle and turn discipline still decide every sortie.

import { AIRCRAFT, clamp, lerp, wrapAngle } from './config.js';
import { runwayFrame, terrainHeight, windAt } from './world.js';

export function createPlaneState(start, airfields) {
  if (start.airfield) {
    const field = airfields.find((f) => f.id === start.airfield);
    const back = field.length / 2 - 160;
    return {
      x: field.x - Math.sin(field.heading) * back,
      y: field.elevation + 3,
      z: field.z - Math.cos(field.heading) * back,
      heading: field.heading,
      pitch: 0, bank: 0, speed: 0, verticalSpeed: 0,
      throttle: 0, gearDown: true, flaps: 0,
      onGround: true, crashed: false, splashed: false,
      fuel: 100, hull: 100, propAngle: 0, stallWarning: false,
      gForce: 1, touchdownSink: 0,
    };
  }
  return {
    x: start.x, y: start.y, z: start.z,
    heading: start.heading ?? 0,
    pitch: 0, bank: 0, speed: start.speed ?? 70, verticalSpeed: 0,
    throttle: 0.62, gearDown: false, flaps: 0,
    onGround: false, crashed: false, splashed: false,
    fuel: 100, hull: 100, propAngle: 0, stallWarning: false,
    gForce: 1, touchdownSink: 0,
  };
}

export function stepFlight(plane, controls, weather, time, dt) {
  const events = [];
  if (plane.crashed || plane.splashed) return events;

  // Throttle lever and fuel burn: full power drinks, idle sips.
  plane.throttle = clamp(plane.throttle + controls.throttleDelta * AIRCRAFT.maxThrottleRate * dt, 0, 1);
  const burn = lerp(AIRCRAFT.fuelBurnIdle, AIRCRAFT.fuelBurnFull, plane.throttle * plane.throttle);
  plane.fuel = Math.max(0, plane.fuel - burn * dt);
  const enginePower = plane.fuel > 0 ? plane.throttle : 0;

  // Control authority fades at low speed, exactly when a pilot wants it most.
  const authority = clamp(plane.speed / 46, 0.25, 1);
  const targetBank = controls.roll * AIRCRAFT.maxBank;
  const bankStep = AIRCRAFT.rollRate * authority * dt;
  plane.bank += clamp(targetBank - plane.bank, -bankStep, bankStep);
  if (controls.roll === 0) plane.bank = lerp(plane.bank, 0, Math.min(1, dt * 1.6));

  const pitchInput = controls.pitch * AIRCRAFT.pitchRate * authority * dt;
  plane.pitch = clamp(plane.pitch + pitchInput, -0.72, 0.62);
  if (controls.pitch === 0) plane.pitch = lerp(plane.pitch, plane.onGround ? 0 : plane.pitch * 0.4, Math.min(1, dt * 0.9));

  // Coordinated turn from bank, plus a little rudder for lining up drops.
  const turnRate = Math.sin(plane.bank) * AIRCRAFT.turnPerBank * clamp(62 / Math.max(plane.speed, 26), 0.55, 1.6);
  plane.heading = wrapAngle(plane.heading + (turnRate + controls.yaw * 0.16 * authority) * dt);

  // Energy: engine thrust, drag, gravity along the flight path, gear and flap drag.
  const flapFactor = plane.flaps ? AIRCRAFT.flapLift : 1;
  const stallSpeed = AIRCRAFT.stallSpeed / Math.sqrt(flapFactor);
  const thrust = enginePower * 15.5;
  let drag = AIRCRAFT.dragQuadratic * plane.speed * plane.speed * 100;
  if (plane.gearDown) drag += AIRCRAFT.gearDrag * plane.speed * 0.045;
  if (plane.flaps) drag += AIRCRAFT.flapDrag * plane.speed * 0.04;
  const gravityAlongPath = -Math.sin(plane.pitch) * AIRCRAFT.gravity * 0.82;
  plane.speed = clamp(plane.speed + (thrust - drag + gravityAlongPath) * dt, 0, AIRCRAFT.maxSpeed + 34);

  // Lift versus weight decides climb; below stall speed the nose drops on its own.
  const lift = plane.speed * plane.speed * AIRCRAFT.liftPerSpeed * flapFactor * Math.cos(plane.bank);
  const liftRatio = lift / AIRCRAFT.gravity;
  plane.stallWarning = !plane.onGround && plane.speed < stallSpeed * 1.18;
  if (!plane.onGround && plane.speed < stallSpeed) {
    plane.pitch = lerp(plane.pitch, -0.34, Math.min(1, dt * 2.2));
    events.push('stall');
  }
  plane.gForce = clamp(liftRatio + Math.abs(Math.sin(plane.bank)) * 0.7, 0.2, 4.2);

  const wind = windAt(weather, plane.x, plane.y, plane.z, time);
  const climbFromPitch = Math.sin(plane.pitch) * plane.speed;
  const sinkFromLift = (1 - clamp(liftRatio, 0, 1.25)) * 13;
  plane.verticalSpeed = plane.onGround ? 0 : climbFromPitch - Math.max(0, sinkFromLift);

  plane.x += (Math.sin(plane.heading) * Math.cos(plane.pitch) * plane.speed + wind.x * 0.55) * dt;
  plane.z += (Math.cos(plane.heading) * Math.cos(plane.pitch) * plane.speed + wind.z * 0.55) * dt;
  plane.y += plane.verticalSpeed * dt;
  plane.propAngle += dt * (4 + enginePower * 46 + plane.speed * 0.12);

  // Ground contact: runway, field, hillside or sea each read differently.
  const ground = terrainHeight(plane.x, plane.z);
  const floorY = Math.max(ground, 0) + 3;
  if (plane.y <= floorY) {
    const sink = -plane.verticalSpeed;
    plane.touchdownSink = sink;
    if (ground < 1.5) {
      if (plane.speed > 34 || sink > 7) {
        plane.splashed = true;
        plane.hull = Math.max(0, plane.hull - 55);
        events.push('splash');
      } else {
        plane.y = floorY;
        plane.onGround = true;
        plane.speed = Math.max(0, plane.speed - 26 * dt);
        events.push('ditch');
      }
    } else if (!plane.gearDown && plane.speed > 30) {
      plane.crashed = true;
      plane.hull = Math.max(0, plane.hull - 70);
      events.push('belly-crash');
    } else if (sink > 11 || Math.abs(plane.bank) > 0.62) {
      plane.crashed = true;
      plane.hull = Math.max(0, plane.hull - 80);
      events.push('crash');
    } else {
      if (!plane.onGround) {
        events.push(sink < 2.2 ? 'touchdown-greaser' : sink < 5 ? 'touchdown-firm' : 'touchdown-hard');
        if (sink >= 5) plane.hull = Math.max(0, plane.hull - (sink - 4) * 4);
      }
      plane.y = floorY;
      plane.onGround = true;
      plane.verticalSpeed = 0;
      plane.pitch = lerp(plane.pitch, 0, Math.min(1, dt * 6));
      plane.bank = lerp(plane.bank, 0, Math.min(1, dt * 6));
      // Rolling resistance, stronger off the prepared strip.
      const rough = ground > 2 ? 1 : 2.4;
      plane.speed = Math.max(0, plane.speed - (2.2 * rough + (controls.brake ? 15 : 0)) * dt);
      if (plane.speed > stallSpeed * 1.12 && plane.pitch > 0.1 && enginePower > 0.45) {
        plane.onGround = false;
        plane.y = floorY + 2;
        events.push('liftoff');
      }
    }
  } else if (plane.y > floorY + 6) {
    plane.onGround = false;
  }

  // Scraping terrain at speed costs hull even without a full crash.
  if (!plane.onGround && plane.y - ground < 9 && ground > 2 && plane.speed > 55) {
    plane.hull = Math.max(0, plane.hull - 9 * dt);
    events.push('scrape');
  }
  if (plane.y > 2650) plane.y = 2650;
  return events;
}

export function judgeLanding(plane, field) {
  const frame = runwayFrame(field, plane.x, plane.z);
  const headingError = Math.abs(wrapAngle(plane.heading - field.heading));
  const reverseError = Math.abs(wrapAngle(plane.heading - field.heading - Math.PI));
  const aligned = Math.min(headingError, reverseError) < 0.34;
  if (!frame.onStrip) return { landed: false, reason: 'off the strip' };
  if (!aligned) return { landed: false, reason: 'not aligned with the runway' };
  if (plane.speed > 16) return { landed: false, reason: 'still rolling fast' };
  const quality = plane.touchdownSink < 2.2 ? 'greaser' : plane.touchdownSink < 5 ? 'firm' : 'hard';
  const centreBonus = Math.abs(frame.across) < field.width * 0.22;
  return { landed: true, quality, centreBonus, across: frame.across, along: frame.along };
}

export function parcelLandingSpot(plane, weather, time) {
  // A dropped parcel keeps the plane's velocity, then wind takes it: lead the target.
  let x = plane.x;
  let z = plane.z;
  let y = plane.y;
  let vx = Math.sin(plane.heading) * plane.speed * 0.92;
  let vz = Math.cos(plane.heading) * plane.speed * 0.92;
  let vy = plane.verticalSpeed * 0.6;
  const step = 0.12;
  for (let t = 0; t < 40 && y > Math.max(terrainHeight(x, z), 0); t += step) {
    const wind = windAt(weather, x, y, z, time + t);
    vx = lerp(vx, wind.x, step * 0.55);
    vz = lerp(vz, wind.z, step * 0.55);
    vy = Math.max(vy - 9.81 * step, -17); // parachute terminal sink
    x += vx * step;
    z += vz * step;
    y += vy * step;
  }
  return { x, z, ground: terrainHeight(x, z) };
}
