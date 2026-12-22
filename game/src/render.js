// Drawing the race: the pre-rendered island, then everything that moves —
// karts with drivers and shadows, item boxes, boost pads, projectiles,
// oil slicks, skid marks, sparks, exhaust and confetti.

import { WORLD, pointAt } from './track.js';

export function drawStaticWorld(ctx, world, camera) {
  const { canvas, scale } = world;
  ctx.fillStyle = '#1565a8';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  ctx.translate(640, 360);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(
    canvas,
    WORLD.minX, WORLD.minY,
    (WORLD.maxX - WORLD.minX), (WORLD.maxY - WORLD.minY),
  );
  void scale;
  ctx.restore();
}

export function worldToScreen(camera, x, y) {
  return {
    x: 640 + (x - camera.x) * camera.zoom,
    y: 360 + (y - camera.y) * camera.zoom,
  };
}

export function withCamera(ctx, camera, fn) {
  ctx.save();
  ctx.translate(640, 360);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  fn();
  ctx.restore();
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

export function drawBoostPads(ctx, pads, time) {
  for (const pad of pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = `rgba(255,143,0,${0.85 * pulse})`;
    roundRect(ctx, -30, -26, 60, 52, 9);
    ctx.fill();
    ctx.strokeStyle = '#fff3e0';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const off of [-14, 4]) {
      ctx.beginPath();
      ctx.moveTo(off - 8, -15);
      ctx.lineTo(off + 10, 0);
      ctx.lineTo(off - 8, 15);
      ctx.lineTo(off - 2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawItemBoxes(ctx, boxes, time) {
  for (const box of boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3.2 + box.phase) * 4;
    ctx.save();
    ctx.translate(box.x, box.y + bob * 0.4);
    ctx.rotate(Math.sin(time * 1.7 + box.phase) * 0.22);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(3, 16 - bob * 0.4, 17, 6, 0, 0, 6.29); ctx.fill();
    const grad = ctx.createLinearGradient(-17, -17, 17, 17);
    grad.addColorStop(0, '#b3e5fc');
    grad.addColorStop(0.5, '#4fc3f7');
    grad.addColorStop(1, '#0277bd');
    ctx.fillStyle = grad;
    roundRect(ctx, -17, -17, 34, 34, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1.5);
    // Sparkle corners so boxes read at a glance from across the track.
    ctx.fillStyle = `rgba(255,255,255,${0.55 + Math.sin(time * 5 + box.phase) * 0.4})`;
    for (const [sx, sy] of [[-20, -20], [20, -14], [-15, 20]]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy - 6); ctx.lineTo(sx + 2.4, sy); ctx.lineTo(sx, sy + 6);
      ctx.lineTo(sx - 2.4, sy); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

export function drawSlicks(ctx, slicks) {
  for (const slick of slicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    ctx.rotate(slick.angle);
    ctx.fillStyle = 'rgba(24,18,38,0.88)';
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 20, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(126,87,194,0.55)';
    ctx.beginPath(); ctx.ellipse(-8, -5, 15, 8, 0.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(9, 4, 8, 3.6, -0.3, 0, 6.29); ctx.fill();
    ctx.restore();
  }
}

export function drawProjectiles(ctx, projectiles, time) {
  for (const p of projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
    glow.addColorStop(0, 'rgba(255,213,79,0.85)');
    glow.addColorStop(1, 'rgba(255,143,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, 6.29); ctx.fill();
    ctx.rotate(p.angle);
    // A paper lantern with a flame inside, trailing sparks.
    ctx.fillStyle = '#ff7043';
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 12, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#bf360c';
    ctx.lineWidth = 2;
    for (const off of [-8, 0, 8]) {
      ctx.beginPath(); ctx.ellipse(off * 0.5, 0, 6, 11.4, 0, 0, 6.29); ctx.stroke();
    }
    ctx.fillStyle = `rgba(255,241,118,${0.8 + Math.sin(time * 22) * 0.2})`;
    ctx.beginPath(); ctx.arc(0, 0, 5.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#4e342e';
    ctx.fillRect(-17, -3.4, 5, 6.8);
    ctx.restore();
  }
}

function drawWheel(ctx, x, y, steer) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer * 0.42);
  ctx.fillStyle = '#161a20';
  roundRect(ctx, -8.5, -5.5, 17, 11, 4);
  ctx.fill();
  ctx.fillStyle = '#90a4ae';
  ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, 6.29); ctx.fill();
  ctx.restore();
}

// One kart, drawn nose-up along +x: shadow, wheels, body, spoiler, driver.
export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Soft shadow stays on the ground even while the kart hops on a hit.
  const hop = kart.flash > 0.55 ? (kart.flash - 0.55) * 26 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(3, 6, 27, 19, 0, 0, 6.29); ctx.fill();
  ctx.translate(0, -hop);
  ctx.rotate(kart.angle);

  const boosting = kart.boostTime > 0 || kart.cometTime > 0;
  if (boosting) {
    const flame = 26 + Math.sin(time * 46 + kart.index * 2) * 9;
    const grad = ctx.createLinearGradient(-24, 0, -24 - flame - 22, 0);
    grad.addColorStop(0, kart.cometTime > 0 ? '#fff59d' : '#ffecb3');
    grad.addColorStop(0.45, kart.cometTime > 0 ? '#ffd54f' : '#ff9800');
    grad.addColorStop(1, 'rgba(230,81,0,0)');
    ctx.fillStyle = grad;
    for (const side of [-8, 8]) {
      ctx.beginPath();
      ctx.moveTo(-23, side - 5);
      ctx.lineTo(-24 - flame - 20, side);
      ctx.lineTo(-23, side + 5);
      ctx.closePath(); ctx.fill();
    }
  }

  drawWheel(ctx, 15, -17, kart.steerVis);
  drawWheel(ctx, 15, 17, kart.steerVis);
  drawWheel(ctx, -15, -18, 0);
  drawWheel(ctx, -15, 18, 0);

  // Body shell with a pointed nose and side pods.
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.quadraticCurveTo(24, -13, 10, -15);
  ctx.lineTo(-14, -16);
  ctx.quadraticCurveTo(-25, -15, -25, -6);
  ctx.lineTo(-25, 6);
  ctx.quadraticCurveTo(-25, 15, -14, 16);
  ctx.lineTo(10, 15);
  ctx.quadraticCurveTo(24, 13, 27, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Racing stripe and nose roundel with the kart number.
  ctx.fillStyle = kart.trim;
  ctx.fillRect(-24, -4.5, 44, 9);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(16, 0, 8.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.index + 1), 16, 0.5);
  // Cockpit, seat and driver helmet with visor.
  ctx.fillStyle = '#263238';
  roundRect(ctx, -17, -10.5, 22, 21, 7);
  ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-6, 0, 9.6, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(-6, 0, 9.6, -0.85, 0.85); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#102027';
  roundRect(ctx, -1.5, -6.4, 6.4, 12.8, 3);
  ctx.fill();
  // Rear spoiler on two struts.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(-27, -13, 4, 5);
  ctx.fillRect(-27, 8, 4, 5);
  ctx.fillStyle = kart.trim;
  roundRect(ctx, -31, -19, 8, 38, 3.4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Exhaust pipes.
  ctx.fillStyle = '#78909c';
  ctx.fillRect(-27, -10.5, 6, 5);
  ctx.fillRect(-27, 5.5, 6, 5);
  ctx.restore();

  if (kart.shieldTime > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y - hop);
    const r = 36 + Math.sin(time * 5 + kart.index) * 2.4;
    const grad = ctx.createRadialGradient(-10, -12, 4, 0, 0, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.5)');
    grad.addColorStop(0.55, 'rgba(79,195,247,0.18)');
    grad.addColorStop(1, 'rgba(2,119,189,0.42)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(179,229,252,0.9)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }
  if (kart.cometTime > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y - hop);
    ctx.strokeStyle = `rgba(255,213,79,${0.55 + Math.sin(time * 9) * 0.3})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 39, time * 4, time * 4 + 4.4); ctx.stroke();
    ctx.restore();
  }
}

// Name tags for rivals; the player gets a bouncing marker instead.
export function drawKartLabels(ctx, karts, camera, time) {
  ctx.save();
  ctx.textAlign = 'center';
  for (const kart of karts) {
    const p = worldToScreen(camera, kart.x, kart.y);
    if (p.x < -60 || p.x > 1340 || p.y < -40 || p.y > 760) continue;
    if (kart.isPlayer) {
      const bob = Math.sin(time * 5) * 4;
      ctx.fillStyle = '#ffd54f';
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 46 + bob);
      ctx.lineTo(p.x - 11, p.y - 64 + bob);
      ctx.lineTo(p.x + 11, p.y - 64 + bob);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.font = 'bold 13px system-ui, sans-serif';
      const label = `${kart.position}. ${kart.name}`;
      const w = ctx.measureText(label).width + 14;
      ctx.fillStyle = 'rgba(10,18,28,0.62)';
      const labelY = p.y - 58 - (kart.index % 2) * 17;
      roundRect(ctx, p.x - w / 2, labelY, w, 20, 10);
      ctx.fill();
      ctx.fillStyle = kart.color;
      ctx.beginPath(); ctx.arc(p.x - w / 2 + 11, labelY + 10, 5, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, p.x + 6, labelY + 14.5);
    }
  }
  ctx.restore();
}

// Start gantry with lights, drawn over the road at the start line.
export function drawGantry(ctx, track, lights, time) {
  const a = pointAt(track, track.startS + 6, -104);
  const b = pointAt(track, track.startS + 6, 104);
  const mid = pointAt(track, track.startS + 6, 0);
  ctx.save();
  ctx.strokeStyle = '#37474f';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.fillStyle = '#263238';
  for (const end of [a, b]) {
    ctx.beginPath(); ctx.arc(end.x, end.y, 13, 0, 6.29); ctx.fill();
  }
  // Chequered banner hanging from the beam.
  ctx.save();
  ctx.translate(mid.x, mid.y);
  ctx.rotate(mid.angle + Math.PI / 2);
  for (let i = 0; i < 14; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#14181f' : '#f7f7f7';
      ctx.fillRect(-98 + i * 14, -4 + j * 13, 14, 13);
    }
  }
  ctx.restore();
  // Countdown lights: reds fill, then all green.
  for (let i = 0; i < 3; i++) {
    const p = pointAt(track, track.startS + 6, -34 + i * 34);
    const on = lights === 'green' || (typeof lights === 'number' && lights > i);
    ctx.fillStyle = on ? (lights === 'green' ? '#00e676' : '#ff1744') : '#263238';
    ctx.beginPath(); ctx.arc(p.x, p.y - 17, 12.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#eceff1';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    if (on) {
      ctx.fillStyle = lights === 'green' ? 'rgba(0,230,118,0.3)' : 'rgba(255,23,68,0.3)';
      ctx.beginPath(); ctx.arc(p.x, p.y - 17, 21 + Math.sin(time * 7) * 2, 0, 6.29); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawSkidMarks(ctx, marks) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const m of marks) {
    ctx.strokeStyle = `rgba(18,18,22,${Math.min(0.5, m.life * 0.14)})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const t = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.6);
    ctx.translate(p.x, p.y);
    if (p.kind === 'confetti') {
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else if (p.kind === 'smoke') {
      ctx.fillStyle = 'rgba(236,239,241,0.75)';
      ctx.beginPath(); ctx.arc(0, 0, p.size * (1.6 - t), 0, 6.29); ctx.fill();
    } else if (p.kind === 'dirt') {
      ctx.fillStyle = '#8d6e63';
      ctx.beginPath(); ctx.arc(0, 0, p.size * t + 1, 0, 6.29); ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(0, 0, p.size * t + 0.6, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }
}
