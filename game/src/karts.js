// Kart physics and the rival drivers. Arcade handling: velocity is a vector,
// grip pulls it toward the heading, and drifting loosens that grip so a
// well-held slide charges a boost. Rivals follow a racing line with their
// own offsets, braking for corners and using items like everyone else.

import { pointAt, nearestOnTrack, surfaceAt, wrapS, TRACK_HALF_WIDTH } from './track.js';

export const RACERS = [
  { name: 'You', color: '#e53935', trim: '#ffd54f', helmet: '#fff3e0', skill: 1 },
  { name: 'Pippa', color: '#1e88e5', trim: '#bbdefb', helmet: '#e3f2fd', skill: 0.95822 },
  { name: 'Marco', color: '#43a047', trim: '#c8e6c9', helmet: '#f1f8e9', skill: 0.962 },
  { name: 'Yuna', color: '#fb8c00', trim: '#ffe0b2', helmet: '#fff3e0', skill: 0.99 },
  { name: 'Bram', color: '#8e24aa', trim: '#e1bee7', helmet: '#f3e5f5', skill: 0.948 },
  { name: 'Suki', color: '#00acc1', trim: '#b2ebf2', helmet: '#e0f7fa', skill: 0.9582 },
  { name: 'Otto', color: '#6d4c41', trim: '#d7ccc8', helmet: '#efebe9', skill: 0.936 },
  { name: 'Lina', color: '#ec407a', trim: '#f8bbd0', helmet: '#fce4ec', skill: 0.958 },
];

const BASE_TOP_SPEED = 430;

export function makeKart(index, track) {
  const row = Math.floor(index / 2), col = index % 2;
  const slot = pointAt(track, track.startS - 74 - row * 78, col === 0 ? -34 : 34);
  const def = RACERS[index];
  return {
    index, name: def.name, color: def.color, trim: def.trim, helmet: def.helmet,
    skill: def.skill, isPlayer: index === 0,
    x: slot.x, y: slot.y, angle: slot.angle,
    vx: 0, vy: 0, steerVis: 0, wheelSpin: 0,
    s: wrapS(track, track.startS - 74 - row * 78), hint: slot.index, lateral: col === 0 ? -34 : 34,
    lap: 1, progress: -74 - row * 78, position: index + 1,
    finished: false, finishTime: 0, bestLap: Infinity, lapStart: 0, lastLapTime: 0,
    item: null, roulette: 0, rouletteItem: null, itemCooldown: 0,
    boostTime: 0, boostPower: 0, shieldTime: 0, cometTime: 0, spinTime: 0,
    drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
    offroad: false, surface: 'road', wrongWay: false,
    aiOffset: (Math.random() - 0.5) * 70, aiWander: Math.random() * 6.28,
    aiItemTimer: 2 + Math.random() * 5, stuckTimer: 0, prevS: 0,
    flash: 0,
  };
}

export function kartSpeed(kart) {
  return Math.hypot(kart.vx, kart.vy);
}

export function forwardSpeed(kart) {
  return kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
}

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Rival intent: aim at a point up the road, brake when the road bends hard,
// swing wide to overtake a slower kart directly ahead.
export function aiIntent(kart, track, state, dt) {
  const speed = kartSpeed(kart);
  kart.aiWander += dt * 0.22;
  let offset = kart.aiOffset + Math.sin(kart.aiWander) * 26;
  // Overtaking: if a kart is just ahead in our lane, pull out around it.
  for (const other of state.karts) {
    if (other === kart || other.finished) continue;
    const gap = other.progress - kart.progress;
    if (gap > 4 && gap < 95 && Math.abs(other.lateral - kart.lateral) < 34) {
      offset = kart.lateral + (other.lateral >= kart.lateral ? -52 : 52);
      break;
    }
  }
  offset = Math.max(-TRACK_HALF_WIDTH + 22, Math.min(TRACK_HALF_WIDTH - 22, offset));
  const lookAhead = 120 + speed * 0.42;
  const target = pointAt(track, kart.s + lookAhead, offset);
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const turn = angleDelta(desired, kart.angle);
  // Corner speed from how much the centreline bends over the next stretch.
  const here = pointAt(track, kart.s + 60, 0);
  const ahead = pointAt(track, kart.s + 60 + speed * 0.75, 0);
  const bend = Math.abs(angleDelta(ahead.angle, here.angle));
  let targetSpeed = BASE_TOP_SPEED * kart.skill * (1 - Math.min(0.46, bend * 0.5));
  // Gentle rubber-banding keeps the pack honest but beatable.
  const player = state.karts[0];
  const gapToPlayer = kart.progress - player.progress;
  if (gapToPlayer < -900) targetSpeed *= 1.032;
  if (gapToPlayer > 900) targetSpeed *= 0.978;
  if (kart.boostTime > 0 || kart.cometTime > 0) targetSpeed *= 1.35;
  const throttle = speed < targetSpeed ? 1 : (speed > targetSpeed + 60 ? -0.6 : 0.25);
  const drift = Math.abs(turn) > 0.62 && speed > 300;
  return { throttle, steer: Math.max(-1, Math.min(1, turn * 2.4)), drift, useItem: false };
}

// Advance one kart by dt under an intent {throttle, steer, drift}.
export function updateKart(kart, intent, track, dt, events) {
  const near = nearestOnTrack(track, kart.x, kart.y, kart.hint);
  kart.hint = near.index;
  kart.s = near.s;
  kart.lateral = near.lateral;
  kart.surface = surfaceAt(track, kart.x, kart.y, near);
  kart.offroad = kart.surface === 'grass';

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  const fSpeed = kart.vx * fx + kart.vy * fy;
  const speed = kartSpeed(kart);

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.angle += dt * 11 * (kart.spinTime > 0.35 ? 1 : 0.4);
    kart.vx *= Math.pow(0.12, dt);
    kart.vy *= Math.pow(0.12, dt);
    kart.drifting = false;
    kart.driftCharge = 0;
  } else {
    // Steering bites harder at speed, and a drift turns tighter still.
    const steerAuthority = 2.55 * Math.min(1, Math.abs(fSpeed) / 190 + 0.12);
    const wantDrift = intent.drift && Math.abs(intent.steer) > 0.25 && fSpeed > 215 && kart.surface !== 'grass';
    if (wantDrift && !kart.drifting) {
      kart.drifting = true;
      kart.driftDir = Math.sign(intent.steer);
      kart.driftCharge = 0;
    }
    if (kart.drifting) {
      if (!intent.drift || fSpeed < 150) {
        // Release: pay out the charged boost.
        const tier = kart.driftCharge > 1.55 ? 2 : kart.driftCharge > 0.75 ? 1 : 0;
        if (tier > 0) {
          kart.boostTime = Math.max(kart.boostTime, tier === 2 ? 1.15 : 0.7);
          kart.boostPower = Math.max(kart.boostPower, tier === 2 ? 300 : 215);
          events.push({ type: 'driftBoost', kart, tier });
        }
        kart.drifting = false;
        kart.driftCharge = 0;
        kart.driftTier = 0;
      } else {
        kart.driftCharge += dt * (intent.steer * kart.driftDir > 0.4 ? 1.25 : 0.8);
        kart.driftTier = kart.driftCharge > 1.55 ? 2 : kart.driftCharge > 0.75 ? 1 : 0;
        kart.angle += kart.driftDir * steerAuthority * 1.28 * dt * Math.sign(fSpeed || 1);
      }
    }
    if (!kart.drifting) {
      kart.angle += intent.steer * steerAuthority * dt * (fSpeed < -8 ? -1 : 1);
    }
    kart.steerVis += ((kart.drifting ? kart.driftDir : intent.steer) - kart.steerVis) * Math.min(1, dt * 10);

    // Engine, brake/reverse, and the surface speed caps.
    let topSpeed = BASE_TOP_SPEED * (kart.isPlayer ? 1.005 : kart.skill + 0.02);
    if (kart.surface === 'grass') topSpeed *= 0.46;
    if (kart.surface === 'dirt') topSpeed *= 0.8;
    if (kart.boostTime > 0) topSpeed += kart.boostPower;
    if (kart.cometTime > 0) topSpeed += 265;
    const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
    if (intent.throttle > 0) {
      const accel = (kart.boostTime > 0 || kart.cometTime > 0 ? 640 : 395) * intent.throttle;
      if (fSpeed < topSpeed) { kart.vx += nfx * accel * dt; kart.vy += nfy * accel * dt; }
    } else if (intent.throttle < 0) {
      if (fSpeed > 24) { kart.vx -= nfx * 620 * dt; kart.vy -= nfy * 620 * dt; }
      else if (fSpeed > -150) { kart.vx -= nfx * 300 * dt; kart.vy -= nfy * 300 * dt; }
    }
    // Grip: bleed off sideways velocity; drifting keeps the slide alive.
    const grip = kart.drifting ? 2.1 : kart.surface === 'grass' ? 5.2 : 8.5;
    const latX = -nfy, latY = nfx;
    const latSpeed = kart.vx * latX + kart.vy * latY;
    const bleed = latSpeed * Math.min(1, grip * dt);
    kart.vx -= latX * bleed;
    kart.vy -= latY * bleed;
    // Rolling drag, stronger off-road and when sliding.
    const drag = kart.surface === 'grass' ? 1.15 : kart.drifting ? 0.34 : 0.16;
    const keep = Math.pow(1 - drag * 0.32, dt * 3.2);
    kart.vx *= keep; kart.vy *= keep;
    // Soft cap so boosts feel fast without breaking corners entirely.
    const newSpeed = kartSpeed(kart);
    const hardCap = topSpeed + 130;
    if (newSpeed > hardCap) {
      kart.vx *= hardCap / newSpeed;
      kart.vy *= hardCap / newSpeed;
    }
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += fSpeed * dt * 0.09;
  kart.flash = Math.max(0, kart.flash - dt * 3);

  for (const key of ['boostTime', 'shieldTime', 'cometTime', 'itemCooldown']) {
    if (kart[key] > 0) kart[key] = Math.max(0, kart[key] - dt);
  }
  if (kart.boostTime === 0) kart.boostPower = 0;

  // Wrong-way detection for the HUD warning.
  const headingDot = Math.cos(kart.angle - near.angle);
  kart.wrongWay = headingDot < -0.55 && speed > 90;
}

// Push two overlapping karts apart; a comet kart bowls rivals over.
export function collideKarts(a, b, events) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = 34;
  if (dist === 0 || dist >= minDist) return;
  const nx = dx / dist, ny = dy / dist;
  const push = (minDist - dist) / 2;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const impulse = -rel * 0.72;
    a.vx -= nx * impulse; a.vy -= ny * impulse;
    b.vx += nx * impulse; b.vy += ny * impulse;
    if (-rel > 130) events.push({ type: 'bump', kart: a });
  }
  for (const [hitter, victim] of [[a, b], [b, a]]) {
    if (hitter.cometTime > 0 && victim.cometTime <= 0 && victim.spinTime <= 0) {
      events.push({ type: 'cometHit', kart: victim, by: hitter });
    }
  }
}
