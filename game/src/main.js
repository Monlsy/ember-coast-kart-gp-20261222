// Ember Coast Kart GP — race director. Owns the state machine (menu,
// countdown, race, results), laps and positions, item effects, projectiles,
// particles and the camera, and ties the track, karts, renderer and HUD
// together. Eight karts, three laps, one seaside circuit.

import { buildTrack, renderStaticWorld, itemBoxRows, boostPads, pointAt, wrapS } from './track.js';
import { makeKart, updateKart, aiIntent, collideKarts, kartSpeed, forwardSpeed } from './karts.js';
import { rollItem, ITEMS, ITEM_KEYS } from './items.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import {
  drawStaticWorld, withCamera, worldToScreen, drawBoostPads, drawItemBoxes,
  drawSlicks, drawProjectiles, drawKart, drawKartLabels, drawGantry,
  drawSkidMarks, drawParticles,
} from './render.js';
import { drawHud, drawCountdown, drawMenu, drawResults, drawPaused, ordinal } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new Input(canvas);
const sfx = new Sfx();

const track = buildTrack();
const world = renderStaticWorld(track);
const pads = boostPads(track);

const state = {
  phase: 'menu', // menu | countdown | race | results
  paused: false,
  time: 0,
  raceTime: 0,
  countdown: 0,
  lastCountBeep: 4,
  goFlashUntil: 0,
  totalLaps: 3,
  track,
  karts: [],
  boxes: itemBoxRows(track),
  projectiles: [],
  slicks: [],
  particles: [],
  skidMarks: [],
  camera: { x: 0, y: 0, zoom: 0.8 },
  message: '',
  messageColor: '#ffd54f',
  messageUntil: 0,
  resultsAt: 0,
  shotFreeze: false,
  autopilot: false,
};

function resetRace() {
  state.karts = Array.from({ length: 8 }, (_, i) => makeKart(i, track));
  for (const kart of state.karts) {
    kart.prevRel = wrapS(track, kart.s - track.startS);
    kart.padCooldown = 0;
    kart.itemCount = 0;
  }
  state.boxes = itemBoxRows(track);
  state.projectiles = [];
  state.slicks = [];
  state.particles = [];
  state.skidMarks = [];
  state.raceTime = 0;
  state.message = '';
  updatePositions();
  const grid = pointAt(track, track.startS - 110, 0);
  state.camera.x = grid.x;
  state.camera.y = grid.y - 40;
  state.camera.zoom = 0.8;
}

function showMessage(text, color = '#ffd54f', seconds = 2.2) {
  state.message = text;
  state.messageColor = color;
  state.messageUntil = state.time + seconds;
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

// Progress is accumulated arc length from the start line, so laps, positions
// and wrong-way driving all fall out of one number per kart.
function updateProgress(kart, dt) {
  const rel = wrapS(track, kart.s - track.startS);
  let delta = rel - kart.prevRel;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  kart.prevRel = rel;
  if (state.phase !== 'race' && state.phase !== 'results') return;
  const before = kart.progress;
  kart.progress += delta;
  const lapBefore = Math.floor(Math.max(0, before) / track.length);
  const lapAfter = Math.floor(Math.max(0, kart.progress) / track.length);
  if (lapAfter > lapBefore && !kart.finished) {
    const lapTime = state.raceTime - kart.lapStart;
    if (lapBefore >= 0 && before > 0) {
      kart.lastLapTime = lapTime;
      kart.bestLap = Math.min(kart.bestLap, lapTime);
    }
    kart.lapStart = state.raceTime;
    kart.lap = lapAfter + 1;
    if (kart.isPlayer) {
      if (kart.progress >= state.totalLaps * track.length) {
        // handled by finish check below
      } else if (kart.lap === state.totalLaps) {
        showMessage('FINAL LAP!', '#ff7043', 2.6);
        sfx.lap();
        announce('Final lap');
      } else if (kart.lap > 1) {
        showMessage(`LAP ${kart.lap}/${state.totalLaps}`, '#ffffff', 1.8);
        sfx.lap();
      }
    }
  }
  if (!kart.finished && kart.progress >= state.totalLaps * track.length) {
    kart.finished = true;
    kart.finishTime = state.raceTime;
    kart.lap = state.totalLaps;
    if (kart.isPlayer) {
      updatePositions();
      showMessage(kart.position === 1 ? 'YOU WIN!' : `FINISHED ${ordinal(kart.position).toUpperCase()}`, '#ffd54f', 3);
      sfx.fanfare();
      announce(`You finished ${ordinal(kart.position)}`);
      burstConfetti(kart.x, kart.y, 130);
      state.resultsAt = state.time + 1.6;
    } else {
      burstConfetti(kart.x, kart.y, 40);
    }
  }
  void dt;
}

function updatePositions() {
  const order = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.position = i + 1; });
}

function burst(x, y, count, color, speed = 190, size = 4.5, kind = 'spark') {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.45 + Math.random() * 0.55, maxLife: 1,
      size: size * (0.6 + Math.random() * 0.8), color, kind,
      rot: Math.random() * 6.28, vrot: (Math.random() - 0.5) * 12,
    });
  }
}

function burstConfetti(x, y, count) {
  const colors = ['#ef5350', '#42a5f5', '#ffee58', '#66bb6a', '#ab47bc', '#ffa726', '#ec407a'];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 90 + Math.random() * 330;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 1.4 + Math.random() * 1.5, maxLife: 2.6,
      size: 8 + Math.random() * 8, color: colors[i % colors.length], kind: 'confetti',
      rot: Math.random() * 6.28, vrot: (Math.random() - 0.5) * 16,
    });
  }
}

// A hit spins the victim exactly once — unless a shield pops or a comet
// shrugs it off.
function hitKart(victim, by) {
  if (victim.finished || victim.spinTime > 0) return;
  if (victim.cometTime > 0) return;
  if (victim.shieldTime > 0) {
    victim.shieldTime = 0;
    victim.flash = 0.7;
    burst(victim.x, victim.y, 22, '#81d4fa', 230, 4);
    if (victim.isPlayer) { sfx.shieldPop(); showMessage('SHIELD POPPED!', '#81d4fa', 1.6); }
    return;
  }
  victim.spinTime = 1.15;
  victim.flash = 1;
  victim.drifting = false;
  victim.driftCharge = 0;
  victim.boostTime = 0;
  burst(victim.x, victim.y, 20, '#ffd54f', 240, 5);
  if (victim.isPlayer) {
    sfx.hit();
    sfx.spinOut();
    showMessage(by ? `${by.name.toUpperCase()} GOT YOU!` : 'SPUN OUT!', '#ff5252', 1.8);
  } else if (by && by.isPlayer) {
    sfx.hit();
    showMessage(`YOU SPUN ${victim.name.toUpperCase()}!`, '#a5d6a7', 1.8);
  }
}

function useItem(kart) {
  if (!kart.item || kart.roulette > 0 || kart.spinTime > 0 || kart.finished) return;
  const item = kart.item;
  if (item === 'pepper' || item === 'triplePepper') {
    kart.boostTime = Math.max(kart.boostTime, 1.25);
    kart.boostPower = Math.max(kart.boostPower, 295);
    burst(kart.x, kart.y, 16, '#ff7043', 180, 5);
    if (kart.isPlayer) sfx.boost();
    if (item === 'triplePepper') {
      kart.itemCount = (kart.itemCount || 3) - 1;
      if (kart.itemCount > 0) return; // keep the remaining peppers
    }
  } else if (item === 'shield') {
    kart.shieldTime = 13;
    if (kart.isPlayer) sfx.shieldUp();
  } else if (item === 'slick') {
    const bx = kart.x - Math.cos(kart.angle) * 42;
    const by = kart.y - Math.sin(kart.angle) * 42;
    state.slicks.push({ x: bx, y: by, angle: kart.angle, owner: kart, age: 0, life: 26 });
    if (kart.isPlayer) sfx.slickDrop();
  } else if (item === 'lantern') {
    // Target the kart one place ahead; the leader's lantern hunts second.
    const ahead = state.karts.find((k) => k.position === Math.max(1, kart.position - 1) && k !== kart)
      || state.karts.find((k) => k !== kart && !k.finished);
    state.projectiles.push({
      x: kart.x + Math.cos(kart.angle) * 34,
      y: kart.y + Math.sin(kart.angle) * 34,
      angle: kart.angle, speed: 430, owner: kart, target: ahead, age: 0, life: 7,
    });
    if (kart.isPlayer) sfx.launch();
  } else if (item === 'comet') {
    kart.cometTime = 4.6;
    kart.boostTime = Math.max(kart.boostTime, 4.6);
    kart.boostPower = Math.max(kart.boostPower, 265);
    burst(kart.x, kart.y, 30, '#ffd54f', 260, 5.5);
    if (kart.isPlayer) { sfx.boost(); showMessage('COMET CROWN!', '#ffd54f', 1.8); }
  }
  kart.item = null;
  kart.itemCount = 0;
  kart.itemCooldown = 0.6;
}

function updateItemsAndHazards(dt) {
  // Item boxes: pickup starts the roulette.
  for (const box of state.boxes) {
    if (!box.active) {
      if (state.raceTime >= box.respawnAt) box.active = true;
      continue;
    }
    for (const kart of state.karts) {
      if (kart.finished || kart.item || kart.roulette > 0) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 36) {
        box.active = false;
        box.respawnAt = state.raceTime + 6;
        kart.roulette = 0.95;
        kart.rouletteItem = ITEM_KEYS[Math.floor(Math.random() * ITEM_KEYS.length)];
        kart.rouletteResult = rollItem(kart.position, state.karts.length);
        burst(box.x, box.y, 14, '#81d4fa', 170, 4);
        if (kart.isPlayer) sfx.pickup();
        break;
      }
    }
  }
  for (const kart of state.karts) {
    if (kart.roulette > 0) {
      kart.roulette -= dt;
      if (Math.random() < dt * 14) {
        kart.rouletteItem = ITEM_KEYS[Math.floor(Math.random() * ITEM_KEYS.length)];
      }
      if (kart.roulette <= 0) {
        kart.item = kart.rouletteResult || 'pepper';
        kart.itemCount = kart.item === 'triplePepper' ? 3 : 1;
        kart.aiItemTimer = 1.2 + Math.random() * 4.5;
        if (kart.isPlayer) {
          sfx.rouletteDone();
          showMessage(`${ITEMS[kart.item].name.toUpperCase()}!`, ITEMS[kart.item].color, 1.5);
          announce(`You got ${ITEMS[kart.item].name}. ${ITEMS[kart.item].blurb}.`);
        }
      }
    }
  }
  // Boost pads.
  for (const kart of state.karts) {
    kart.padCooldown = Math.max(0, (kart.padCooldown || 0) - dt);
    if (kart.padCooldown > 0 || kart.spinTime > 0) continue;
    for (const pad of pads) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 44) {
        kart.boostTime = Math.max(kart.boostTime, 0.95);
        kart.boostPower = Math.max(kart.boostPower, 255);
        kart.padCooldown = 1.4;
        burst(kart.x, kart.y, 12, '#ffb300', 190, 4.5);
        if (kart.isPlayer) sfx.pad();
        break;
      }
    }
  }
  // Homing lanterns.
  for (const p of state.projectiles) {
    p.age += dt;
    p.life -= dt;
    p.speed = Math.min(660, p.speed + dt * 330);
    if (p.target && !p.target.finished) {
      const desired = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      let turn = desired - p.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      p.angle += Math.max(-2.9 * dt, Math.min(2.9 * dt, turn));
    }
    p.x += Math.cos(p.angle) * p.speed * dt;
    p.y += Math.sin(p.angle) * p.speed * dt;
    if (Math.random() < dt * 40) {
      state.particles.push({
        x: p.x, y: p.y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
        life: 0.4, maxLife: 0.4, size: 4, color: '#ffb300', kind: 'spark', rot: 0, vrot: 0,
      });
    }
    for (const kart of state.karts) {
      if (kart === p.owner && p.age < 0.6) continue;
      if (kart.finished) continue;
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 34) {
        hitKart(kart, p.owner);
        burst(p.x, p.y, 24, '#ffb300', 260, 5);
        p.life = 0;
        break;
      }
    }
  }
  state.projectiles = state.projectiles.filter((p) => p.life > 0);
  // Oil slicks.
  for (const slick of state.slicks) {
    slick.age += dt;
    slick.life -= dt;
    for (const kart of state.karts) {
      if (kart.finished || kart.spinTime > 0) continue;
      if (kart === slick.owner && slick.age < 1.1) continue;
      if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < 33) {
        hitKart(kart, slick.owner);
        slick.life = Math.min(slick.life, 0.01);
        break;
      }
    }
  }
  state.slicks = state.slicks.filter((s) => s.life > 0);
}

function spawnKartParticles(kart, dt) {
  const speed = kartSpeed(kart);
  if (kart.drifting && speed > 200) {
    const color = kart.driftTier >= 2 ? '#ff7043' : kart.driftTier >= 1 ? '#29b6f6' : '#cfd8dc';
    for (const side of [-16, 16]) {
      const wx = kart.x - Math.cos(kart.angle) * 15 - Math.sin(kart.angle) * side;
      const wy = kart.y - Math.sin(kart.angle) * 15 + Math.cos(kart.angle) * side;
      state.particles.push({
        x: wx, y: wy,
        vx: -kart.vx * 0.25 + (Math.random() - 0.5) * 90,
        vy: -kart.vy * 0.25 + (Math.random() - 0.5) * 90,
        life: 0.32, maxLife: 0.32, size: 4.6, color, kind: 'spark', rot: 0, vrot: 0,
      });
      state.skidMarks.push({ x1: wx, y1: wy, x2: wx - kart.vx * dt, y2: wy - kart.vy * dt, life: 3.2 });
    }
  }
  if (kart.offroad && speed > 120 && Math.random() < dt * 26) {
    state.particles.push({
      x: kart.x - Math.cos(kart.angle) * 18, y: kart.y - Math.sin(kart.angle) * 18,
      vx: -kart.vx * 0.35 + (Math.random() - 0.5) * 70,
      vy: -kart.vy * 0.35 + (Math.random() - 0.5) * 70,
      life: 0.55, maxLife: 0.55, size: 5, color: '#8d6e63', kind: 'dirt', rot: 0, vrot: 0,
    });
  }
  if ((kart.boostTime > 0 || kart.cometTime > 0) && Math.random() < dt * 34) {
    state.particles.push({
      x: kart.x - Math.cos(kart.angle) * 30, y: kart.y - Math.sin(kart.angle) * 30,
      vx: -Math.cos(kart.angle) * 160, vy: -Math.sin(kart.angle) * 160,
      life: 0.34, maxLife: 0.34, size: 6,
      color: kart.cometTime > 0 ? '#ffd54f' : '#ff9800', kind: 'spark', rot: 0, vrot: 0,
    });
  }
  if (speed > 60 && Math.random() < dt * 7) {
    state.particles.push({
      x: kart.x - Math.cos(kart.angle) * 27, y: kart.y - Math.sin(kart.angle) * 27,
      vx: -kart.vx * 0.12, vy: -kart.vy * 0.12 - 14,
      life: 0.6, maxLife: 0.6, size: 5.5, color: '#eceff1', kind: 'smoke', rot: 0, vrot: 0,
    });
  }
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'driftBoost' && e.kart.isPlayer) {
      sfx.driftBoost(e.tier);
      if (e.tier >= 2) showMessage('SUPER DRIFT BOOST!', '#ff7043', 1.3);
    } else if (e.type === 'bump' && e.kart.isPlayer) {
      sfx.bump();
    } else if (e.type === 'cometHit') {
      hitKart(e.kart, e.by);
    }
  }
}

function updateRace(dt) {
  state.raceTime += dt;
  const player = state.karts[0];
  const playerScreen = worldToScreen(state.camera, player.x, player.y);
  const events = [];
  for (const kart of state.karts) {
    let intent;
    if (kart.finished) {
      intent = aiIntent(kart, track, state, dt);
      intent.throttle = Math.min(intent.throttle, 0.45);
    } else if (kart.isPlayer && !state.autopilot) {
      intent = input.driveIntent(playerScreen);
      if (intent.useItem) useItem(kart);
    } else {
      intent = aiIntent(kart, track, state, dt);
      // Rivals (and the autopilot) spend items after a believable pause.
      if (kart.item && kart.roulette <= 0) {
        kart.aiItemTimer -= dt;
        if (kart.aiItemTimer <= 0) useItem(kart);
      }
    }
    updateKart(kart, intent, track, dt, events);
    updateProgress(kart, dt);
    spawnKartParticles(kart, dt);
  }
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      collideKarts(state.karts[i], state.karts[j], events);
    }
  }
  handleEvents(events);
  updateItemsAndHazards(dt);
  updatePositions();
  if (player.finished && state.phase === 'race' && state.time >= state.resultsAt) {
    state.phase = 'results';
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.24, dt);
    p.vy *= Math.pow(0.24, dt);
    if (p.kind === 'confetti') { p.vy += 130 * dt; p.rot += p.vrot * dt; }
    if (p.kind === 'smoke') p.vy -= 26 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const m of state.skidMarks) m.life -= dt;
  state.skidMarks = state.skidMarks.filter((m) => m.life > 0).slice(-900);
}

function updateCamera(dt) {
  const player = state.karts[0];
  let tx, ty, tz;
  if (state.phase === 'menu') {
    const grid = pointAt(track, track.startS - 60, 0);
    tx = grid.x + Math.sin(state.time * 0.16) * 120;
    ty = grid.y - 90;
    tz = 0.82;
  } else if (state.phase === 'countdown') {
    tx = player.x + Math.cos(player.angle) * 90;
    ty = player.y + Math.sin(player.angle) * 90 - 30;
    tz = 0.94;
  } else {
    tx = player.x + player.vx * 0.34;
    ty = player.y + player.vy * 0.34;
    tz = player.boostTime > 0 || player.cometTime > 0 ? 0.93 : 1.02;
  }
  if (state.shotZoom) tz = state.shotZoom;
  const k = Math.min(1, dt * 4.2);
  state.camera.x += (tx - state.camera.x) * k;
  state.camera.y += (ty - state.camera.y) * k;
  state.camera.zoom += (tz - state.camera.zoom) * Math.min(1, dt * 2.2);
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.6;
  state.lastCountBeep = 4;
  state.paused = false;
  sfx.ensure();
  announce('Race starting. Three laps, eight karts.');
}

function resetPlayerToTrack() {
  const player = state.karts[0];
  const spot = pointAt(track, player.s, 0);
  player.x = spot.x;
  player.y = spot.y;
  player.angle = spot.angle;
  player.vx = 0; player.vy = 0;
  player.spinTime = 0;
  player.prevRel = wrapS(track, player.s - track.startS);
  showMessage('BACK ON TRACK', '#ffffff', 1.2);
}

function update(dt) {
  state.time += dt;
  if (input.justPressed('m')) {
    sfx.ensure();
    sfx.muted = !sfx.muted;
    showMessage(sfx.muted ? 'SOUND OFF' : 'SOUND ON', '#ffffff', 1.2);
  }
  if (state.phase === 'menu') {
    if (input.justPressed('enter', ' ') || input.mouse.clicked) {
      sfx.ensure();
      sfx.click();
      startCountdown();
    }
  } else if (state.phase === 'countdown') {
    if (input.justPressed('escape', 'p')) state.paused = !state.paused;
    if (!state.paused) {
      state.countdown -= dt;
      const beep = Math.ceil(state.countdown);
      if (beep < state.lastCountBeep && beep >= 1) {
        state.lastCountBeep = beep;
        sfx.countBeep(false);
      }
      // Karts rev on the grid; a held throttle makes the launch eager.
      for (const kart of state.karts) {
        kart.steerVis = Math.sin(state.time * 9 + kart.index) * 0.06;
      }
      if (state.countdown <= 0) {
        state.phase = 'race';
        state.raceTime = 0;
        for (const kart of state.karts) kart.lapStart = 0;
        state.goFlashUntil = state.time + 0.9;
        sfx.countBeep(true);
        showMessage('GO!', '#00e676', 1.1);
        announce('Go! Lap 1 of 3.');
      }
    }
  } else if (state.phase === 'race' || state.phase === 'results') {
    if (input.justPressed('escape', 'p') && state.phase === 'race') state.paused = !state.paused;
    if (!state.paused && !state.shotFreeze) {
      if (input.justPressed('r') && state.phase === 'race') resetPlayerToTrack();
      updateRace(dt);
    }
    if (state.phase === 'results' && (input.justPressed('enter', ' ') || input.mouse.clicked)) {
      sfx.click();
      startCountdown();
    }
  }
  updateParticles(state.paused ? 0 : dt);
  updateCamera(dt);
  const player = state.karts[0];
  if (player) {
    const racing = state.phase === 'race' || state.phase === 'countdown';
    sfx.setEngine(racing && !state.paused ? forwardSpeed(player) / 560 : 0, player.boostTime > 0);
  }
}

function lightsState() {
  if (state.phase === 'countdown') {
    if (state.countdown > 2.6) return 1;
    if (state.countdown > 1.6) return 2;
    return 3;
  }
  if (state.time < state.goFlashUntil) return 'green';
  return 0;
}

function render() {
  drawStaticWorld(ctx, world, state.camera);
  withCamera(ctx, state.camera, () => {
    drawBoostPads(ctx, pads, state.time);
    drawSkidMarks(ctx, state.skidMarks);
    drawSlicks(ctx, state.slicks);
    drawItemBoxes(ctx, state.boxes, state.time);
    const sorted = [...state.karts].sort((a, b) => a.y - b.y);
    for (const kart of sorted) drawKart(ctx, kart, state.time);
    drawProjectiles(ctx, state.projectiles, state.time);
    drawParticles(ctx, state.particles);
    drawGantry(ctx, track, lightsState(), state.time);
  });
  if (state.phase === 'race') {
    drawKartLabels(ctx, state.karts, state.camera, state.time);
  } else if (state.phase === 'countdown') {
    drawKartLabels(ctx, [state.karts[0]], state.camera, state.time);
  }
  if (state.phase === 'menu') {
    drawMenu(ctx, state);
  } else if (state.phase === 'results') {
    drawResults(ctx, state);
  } else {
    drawHud(ctx, state);
    if (state.phase === 'countdown') drawCountdown(ctx, state);
    if (state.paused) drawPaused(ctx);
  }
}

// Screenshot staging: ?shot=cover|grid|items|finish runs the real simulation
// with an autopilot so the maker can capture honest renders of the game.
function stageShot(kind, seed = 7) {
  // Deterministic staging so the maker can pick a representative render.
  let s = seed >>> 0;
  Math.random = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  state.autopilot = true;
  const step = (seconds) => {
    const dt = 1 / 60;
    for (let t = 0; t < seconds; t += dt) {
      state.time += dt;
      updateRace(dt);
      updateParticles(dt);
    }
    updateCamera(10);
  };
  if (kind === 'grid') {
    resetRace();
    state.phase = 'countdown';
    state.countdown = 2.35;
    state.shotZoom = 0.68;
    const grid = pointAt(track, track.startS - 130, 0);
    state.camera.x = grid.x + 60;
    state.camera.y = grid.y - 118;
    state.camera.zoom = 0.68;
    state.shotFreeze = true;
  } else if (kind === 'cover') {
    resetRace();
    state.phase = 'race';
    step(24);
    const player = state.karts[0];
    player.item = 'lantern';
    player.roulette = 0;
    player.boostTime = Math.max(player.boostTime, 0.8);
    player.boostPower = 260;
    state.message = '';
    state.shotZoom = 0.8;
    updateCamera(10);
    state.shotFreeze = true;
  } else if (kind === 'items') {
    resetRace();
    state.phase = 'race';
    step(15.5);
    const player = state.karts[0];
    player.item = null;
    player.roulette = 0.6;
    player.rouletteItem = 'comet';
    showMessage('ITEM BOX!', '#81d4fa', 99);
    state.shotZoom = 0.92;
    updateCamera(10);
    state.shotFreeze = true;
  } else if (kind === 'finish') {
    resetRace();
    state.phase = 'race';
    state.karts[0].skill = 1.02;
    let guard = 0;
    while (state.karts.some((k) => !k.finished) && guard++ < 60 * 420) {
      state.time += 1 / 60;
      updateRace(1 / 60);
      updateParticles(1 / 60);
    }
    state.phase = 'results';
    burstConfetti(state.karts[0].x, state.karts[0].y, 90);
    for (let i = 0; i < 26; i++) updateParticles(1 / 60);
    state.shotZoom = 0.9;
    updateCamera(10);
    state.shotFreeze = true;
  }
  state.autopilot = false;
}

resetRace();
const shotParams = new URLSearchParams(location.search);
const shotKind = shotParams.get('shot');
if (shotKind) stageShot(shotKind, Number(shotParams.get('seed') || 7));

// A small handle for automated play-testing in a real browser.
window.__emberKart = {
  state,
  startRace: () => { state.shotFreeze = false; startCountdown(); },
  player: () => state.karts[0],
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.shotFreeze) update(dt);
  else state.time += dt * 0.12; // gentle idle animation for staged shots
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
