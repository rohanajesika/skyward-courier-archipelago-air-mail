// The Kestrel K-7 mailplane drawn as a detailed chase-view sprite, plus cockpit interior,
// wingtip vortices, navigation lights, parcel and the plane's ground shadow.

import { clamp, lerp } from './config.js';
import { projectPoint } from './camera.js';
import { terrainHeight } from './world.js';

export function drawPlaneShadow(ctx, view, camera, plane) {
  const ground = Math.max(terrainHeight(plane.x, plane.z), 0);
  const heightAbove = plane.y - ground;
  if (heightAbove > 900) return;
  const point = projectPoint(camera, view, plane.x + heightAbove * 0.22, ground + 2, plane.z - heightAbove * 0.1);
  if (!point) return;
  const size = clamp(30 * point.scale, 3, 120);
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(-plane.bank * 0.4);
  ctx.fillStyle = `rgba(10,24,36,${clamp(0.42 - heightAbove / 2200, 0.05, 0.42)})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 1.7, size * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.4, size * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function wingShape(ctx, side, span, rootY, tipY, chord, fill, tipFill) {
  ctx.beginPath();
  ctx.moveTo(side * 26, rootY - chord * 0.42);
  ctx.quadraticCurveTo(side * span * 0.55, rootY - chord * 0.30 + (tipY - rootY) * 0.4, side * span, tipY - chord * 0.16);
  ctx.quadraticCurveTo(side * (span + 9), tipY, side * span, tipY + chord * 0.20);
  ctx.quadraticCurveTo(side * span * 0.5, rootY + chord * 0.52, side * 30, rootY + chord * 0.55);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(side * (span - 46), tipY - chord * 0.22);
  ctx.lineTo(side * span, tipY - chord * 0.16);
  ctx.quadraticCurveTo(side * (span + 9), tipY, side * span, tipY + chord * 0.20);
  ctx.lineTo(side * (span - 46), tipY + chord * 0.24);
  ctx.closePath();
  ctx.fillStyle = tipFill;
  ctx.fill();
}

export function drawChaseAircraft(ctx, view, plane, time, paletteName) {
  const cx = view.width / 2 + Math.sin(plane.bank) * -view.width * 0.012;
  const cy = view.height * 0.63 - plane.pitch * view.height * 0.10;
  const scale = Math.min(view.width, view.height * 1.5) / 900;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.bank * 0.82);
  ctx.scale(scale, scale);

  const night = paletteName === 'night' || paletteName === 'storm';
  const bodyLight = night ? '#8fa5ba' : '#f4f0e2';
  const bodyShade = night ? '#54677c' : '#c9c2ab';
  const accent = '#c73e2c';
  const accentDark = '#93301f';
  const wingTop = night ? '#74879c' : '#e9e2cc';

  // Wingtip vortices when pulling hard.
  if (Math.abs(plane.bank) > 0.38 && plane.speed > 48) {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 252, -6);
      ctx.quadraticCurveTo(side * 285, 34, side * 268, 92);
      ctx.stroke();
    }
  }

  // Tailplane first, behind the fuselage.
  wingShape(ctx, -1, 122, 40, 30, 26, bodyShade, accentDark);
  wingShape(ctx, 1, 122, 40, 30, 26, bodyShade, accentDark);

  // Main wings with dihedral that flexes with g-force.
  const flex = clamp((plane.gForce - 1) * 9, -6, 20);
  wingShape(ctx, -1, 258, 6, -26 - flex, 62, wingTop, accent);
  wingShape(ctx, 1, 258, 6, -26 - flex, 62, wingTop, accent);
  // Aileron hinge lines and mail roundels.
  ctx.strokeStyle = 'rgba(70,60,45,0.45)';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 120, 22);
    ctx.lineTo(side * 238, -8 - flex * 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(side * 168, 2 - flex * 0.45, 17, 0, Math.PI * 2);
    ctx.fillStyle = '#2e5f8a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(side * 168, 2 - flex * 0.45, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#f4f0e2';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(side * 168, 2 - flex * 0.45, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
  }

  // Fuselage: tapered body with shaded spine and cheatline stripe.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, bodyShade);
  body.addColorStop(0.38, bodyLight);
  body.addColorStop(0.62, bodyLight);
  body.addColorStop(1, bodyShade);
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.quadraticCurveTo(26, -64, 30, -34);
  ctx.quadraticCurveTo(33, 4, 23, 40);
  ctx.quadraticCurveTo(14, 62, 0, 68);
  ctx.quadraticCurveTo(-14, 62, -23, 40);
  ctx.quadraticCurveTo(-33, 4, -30, -34);
  ctx.quadraticCurveTo(-26, -64, 0, -72);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-31, -18);
  ctx.quadraticCurveTo(0, -6, 31, -18);
  ctx.lineTo(28, 4);
  ctx.quadraticCurveTo(0, 15, -28, 4);
  ctx.closePath();
  ctx.fill();

  // Canopy with glass highlight and pilot silhouette.
  const canopy = ctx.createLinearGradient(-20, -96, 20, -40);
  canopy.addColorStop(0, night ? '#9fd0e8' : '#bfe6f7');
  canopy.addColorStop(0.55, '#3d6d8f');
  canopy.addColorStop(1, '#1d3a52');
  ctx.beginPath();
  ctx.ellipse(0, -40, 20, 22, 0, 0, Math.PI * 2);
  ctx.fillStyle = canopy;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-7, -48, 7, 11, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -34, 8, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(24,30,40,0.8)';
  ctx.fill();

  // Vertical fin with registration stripes and rudder hinge.
  ctx.beginPath();
  ctx.moveTo(-5, 46);
  ctx.quadraticCurveTo(-4, 8, 7, -10);
  ctx.quadraticCurveTo(22, 14, 19, 48);
  ctx.quadraticCurveTo(8, 56, -5, 46);
  ctx.closePath();
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = '#f4f0e2';
  ctx.fillRect(-2, 16, 19, 6);
  ctx.fillRect(-1, 28, 18, 6);

  // Propeller blur disc and spinner ahead of the nose.
  const propAlpha = clamp(0.16 + plane.throttle * 0.3, 0.16, 0.5);
  ctx.beginPath();
  ctx.ellipse(0, -76, 82, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(40,44,52,${propAlpha})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(30,34,42,${propAlpha + 0.18})`;
  ctx.lineWidth = 5;
  const bladeAngle = plane.propAngle;
  ctx.beginPath();
  ctx.moveTo(Math.cos(bladeAngle) * -80, -76 + Math.sin(bladeAngle) * 11);
  ctx.lineTo(Math.cos(bladeAngle) * 80, -76 - Math.sin(bladeAngle) * 11);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -75, 11, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = accentDark;
  ctx.fill();

  // Exhaust puffs at high throttle and gear legs when down.
  if (plane.throttle > 0.72 && plane.fuel > 0) {
    ctx.fillStyle = 'rgba(220,225,230,0.35)';
    for (let i = 0; i < 3; i++) {
      const puffY = 58 + ((time * 160 + i * 26) % 52);
      ctx.beginPath();
      ctx.arc(14 + Math.sin(time * 7 + i) * 4, puffY, 5 + (puffY - 58) * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (plane.gearDown) {
    ctx.strokeStyle = '#3a4149';
    ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 34, 30);
      ctx.lineTo(side * 52, 58);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(side * 54, 66, 10, 14, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#22262d';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(side * 54, 66, 4.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#9aa4ae';
      ctx.fill();
    }
  }
  if (plane.flaps) {
    ctx.fillStyle = 'rgba(90,80,60,0.75)';
    for (const side of [-1, 1]) ctx.fillRect(side > 0 ? 52 : -132, 26, 80, 9);
  }

  // Navigation lights: red port, green starboard, white tail strobe.
  const strobe = (time % 1.1) < 0.09;
  const lights = [
    [-258, -26 - flex, '#ff3b30'], [258, -26 - flex, '#2ee66b'], [0, 68, strobe ? '#ffffff' : '#cfd8e2'],
  ];
  for (const [lx, ly, color] of lights) {
    ctx.beginPath();
    ctx.arc(lx, ly, strobe ? 7 : 5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lx, ly, 13, 0, Math.PI * 2);
    ctx.fillStyle = color === '#ffffff' ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.10)';
    ctx.fill();
  }
  ctx.restore();
}

export function drawCockpitInterior(ctx, view, plane, time) {
  const w = view.width;
  const h = view.height;
  // Nose and propeller arc.
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.86, w * 0.16, h * 0.20, 0, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#b83a28';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.80, w * 0.30, h * 0.045, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(35,40,48,${clamp(0.14 + plane.throttle * 0.26, 0.14, 0.42)})`;
  ctx.fill();
  // Windscreen pillars and glareshield.
  ctx.fillStyle = '#1d2530';
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, h * 0.30); ctx.lineTo(w * 0.085, h * 0.62); ctx.lineTo(w * 0.13, h);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, h); ctx.lineTo(w, h * 0.30); ctx.lineTo(w * 0.915, h * 0.62); ctx.lineTo(w * 0.87, h);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, w, h * 0.045);
  const panel = ctx.createLinearGradient(0, h * 0.74, 0, h);
  panel.addColorStop(0, '#2b3542');
  panel.addColorStop(1, '#141a23');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(w * 0.10, h);
  ctx.lineTo(w * 0.14, h * 0.76);
  ctx.quadraticCurveTo(w / 2, h * 0.695, w * 0.86, h * 0.76);
  ctx.lineTo(w * 0.90, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.14, h * 0.76);
  ctx.quadraticCurveTo(w / 2, h * 0.695, w * 0.86, h * 0.76);
  ctx.stroke();
  // Control yoke that moves with bank and pitch.
  const yokeX = w / 2 + plane.bank * w * 0.035;
  const yokeY = h * 0.93 - plane.pitch * h * 0.05;
  ctx.strokeStyle = '#0d1117';
  ctx.lineWidth = Math.max(7, w * 0.008);
  ctx.beginPath();
  ctx.moveTo(w / 2, h * 1.0);
  ctx.lineTo(yokeX, yokeY);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(yokeX, yokeY, w * 0.052, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();
  void time;
}

export function drawFallingParcel(ctx, view, camera, parcel) {
  const point = projectPoint(camera, view, parcel.x, parcel.y, parcel.z);
  if (!point) return;
  const size = clamp(7 * point.scale, 2, 26);
  if (parcel.chuteOpen) {
    ctx.beginPath();
    ctx.arc(point.x, point.y - size * 1.5, size * 1.7, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#e8873a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,50,40,0.7)';
    ctx.lineWidth = 1.2;
    for (const side of [-1.5, 0, 1.5]) {
      ctx.beginPath();
      ctx.moveTo(point.x + side * size, point.y - size * 1.5);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#b07a45';
  ctx.fillRect(point.x - size * 0.65, point.y - size * 0.45, size * 1.3, size * 0.95);
  ctx.strokeStyle = '#7a5327';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(point.x - size * 0.65, point.y - size * 0.45, size * 1.3, size * 0.95);
  ctx.beginPath();
  ctx.moveTo(point.x, point.y - size * 0.45);
  ctx.lineTo(point.x, point.y + size * 0.5);
  ctx.stroke();
}

export function drawSpeedLines(ctx, view, plane) {
  if (plane.speed < 92) return;
  const intensity = clamp((plane.speed - 92) / 55, 0, 1);
  ctx.strokeStyle = `rgba(255,255,255,${0.16 * intensity})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const angle = (i / 22) * Math.PI * 2 + 0.2;
    const inner = Math.min(view.width, view.height) * (0.42 + (i % 5) * 0.035);
    const outer = inner + 46 * intensity + (i % 3) * 18;
    ctx.beginPath();
    ctx.moveTo(view.width / 2 + Math.cos(angle) * inner, view.height / 2 + Math.sin(angle) * inner * 0.72);
    ctx.lineTo(view.width / 2 + Math.cos(angle) * outer, view.height / 2 + Math.sin(angle) * outer * 0.72);
    ctx.stroke();
  }
  void lerp;
}
