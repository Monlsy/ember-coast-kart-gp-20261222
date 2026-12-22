// Heads-up display and screens: position, lap counter, item slot, minimap,
// standings tower, drift meter, title menu, countdown and results podium.

import { ITEMS, ITEM_KEYS } from './items.js';
import { WORLD } from './track.js';

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

export function ordinal(n) { return ORDINALS[n - 1] || `${n}th`; }

export function formatTime(sec) {
  if (!isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

function panel(ctx, x, y, w, h, r = 14) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,17,28,0.72)';
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Little vector icons for each item, drawn inside the HUD slot.
export function drawItemIcon(ctx, key, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 44;
  ctx.scale(s, s);
  if (key === 'pepper' || key === 'triplePepper') {
    const peppers = key === 'pepper' ? [[0, 0]] : [[-11, 4], [11, 4], [0, -9]];
    for (const [px, py] of peppers) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(0.7);
      ctx.fillStyle = '#e53935';
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.quadraticCurveTo(13, -6, 7, 10);
      ctx.quadraticCurveTo(3, 20, -4, 19);
      ctx.quadraticCurveTo(2, 6, -7, -4);
      ctx.quadraticCurveTo(-11, -13, 0, -17);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#43a047';
      ctx.beginPath(); ctx.ellipse(0, -16, 7, 4.4, 0, 0, 6.29); ctx.fill();
      ctx.restore();
    }
  } else if (key === 'shield') {
    const grad = ctx.createRadialGradient(-7, -9, 3, 0, 0, 21);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.5, 'rgba(79,195,247,0.55)');
    grad.addColorStop(1, 'rgba(2,119,189,0.85)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#b3e5fc'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(-7.5, -9, 4.6, 0, 6.29); ctx.fill();
  } else if (key === 'slick') {
    ctx.fillStyle = '#311b52';
    ctx.beginPath(); ctx.ellipse(0, 4, 21, 13, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7e57c2';
    ctx.beginPath(); ctx.ellipse(-6, 0, 11, 6, 0.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#4527a0';
    ctx.fillRect(-8, -20, 16, 17);
    ctx.fillStyle = '#b39ddb';
    ctx.fillRect(-8, -20, 16, 4.4);
  } else if (key === 'lantern') {
    ctx.fillStyle = '#ff7043';
    ctx.beginPath(); ctx.ellipse(0, 0, 15, 19, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#bf360c'; ctx.lineWidth = 2.2;
    for (const off of [-9, 0, 9]) {
      ctx.beginPath(); ctx.ellipse(off * 0.55, 0, 6.5, 18.4, 0, 0, 6.29); ctx.stroke();
    }
    ctx.fillStyle = '#fff176';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#4e342e';
    ctx.fillRect(-7, -23, 14, 5);
    ctx.fillRect(-7, 18, 14, 5);
  } else if (key === 'comet') {
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? 9.5 : 21;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff8f00'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath(); ctx.arc(0, 0, 5.6, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

export function drawHud(ctx, state) {
  const player = state.karts[0];
  ctx.save();
  ctx.textBaseline = 'alphabetic';

  // Item slot, top-left, with the roulette while it spins.
  panel(ctx, 22, 20, 104, 104, 18);
  const shownItem = player.roulette > 0 ? player.rouletteItem : player.item;
  if (shownItem) {
    ctx.fillStyle = ITEMS[shownItem].color + '33';
    ctx.beginPath(); ctx.arc(74, 66, 38, 0, 6.29); ctx.fill();
    drawItemIcon(ctx, shownItem, 74, 66, 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(player.roulette > 0 ? '···' : ITEMS[shownItem].name, 74, 116);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc(74, 66, 30, 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NO ITEM', 74, 116);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('E / click: use item', 22, 144);

  // Standings tower under the item slot.
  panel(ctx, 22, 158, 168, 30 + state.karts.length * 25, 14);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd54f';
  ctx.fillText('STANDINGS', 36, 182);
  const order = [...state.karts].sort((a, b) => a.position - b.position);
  order.forEach((kart, i) => {
    const y = 206 + i * 25;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,213,79,0.24)';
      ctx.fillRect(28, y - 15, 156, 21);
    }
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(42, y - 4.5, 6.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `${kart.isPlayer ? 'bold ' : ''}13.5px system-ui, sans-serif`;
    ctx.fillText(`${kart.position}. ${kart.name}`, 56, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(kart.finished ? 'FIN' : `L${Math.min(kart.lap, state.totalLaps)}`, 178, y);
    ctx.textAlign = 'left';
  });

  // Position and lap counter, top-centre: the two numbers that matter.
  panel(ctx, 472, 18, 336, 92, 18);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd54f';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(ordinal(player.position), 566, 82);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`of ${state.karts.length}`, 566, 104);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(652, 32); ctx.lineTo(652, 96); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, state.totalLaps)}/${state.totalLaps}`, 728, 72);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = 'bold 16.5px system-ui, sans-serif';
  ctx.fillText(formatTime(state.raceTime), 728, 98);

  // Minimap, top-right.
  drawMinimap(ctx, state);

  // Speedometer and drift charge, bottom-right.
  const kmh = Math.round(Math.hypot(player.vx, player.vy) * 0.32);
  panel(ctx, 1068, 606, 190, 92, 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boostTime > 0 || player.cometTime > 0 ? '#ffb300' : '#ffffff';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText(String(kmh), 1196, 662);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('km/h', 1242, 662);
  ctx.textAlign = 'left';
  ctx.font = 'bold 11.5px system-ui, sans-serif';
  ctx.fillText(player.drifting ? 'DRIFT BOOST' : 'HOLD SHIFT IN CORNERS', 1084, 684);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(1084, 688, 158, 7);
  const charge = Math.min(1, player.driftCharge / 1.55);
  ctx.fillStyle = player.driftTier >= 2 ? '#ff7043' : player.driftTier >= 1 ? '#29b6f6' : '#90a4ae';
  ctx.fillRect(1084, 688, 158 * charge, 7);

  // Best lap, bottom-left.
  panel(ctx, 22, 632, 196, 66, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('BEST LAP', 38, 656);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(formatTime(player.bestLap), 38, 686);

  // Centre messages: final lap, wrong way, item callouts.
  if (state.message && state.time < state.messageUntil) {
    const fade = Math.min(1, (state.messageUntil - state.time) / 0.4);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center';
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(8,17,28,0.85)';
    ctx.strokeText(state.message, 640, 218);
    ctx.fillStyle = state.messageColor || '#ffd54f';
    ctx.fillText(state.message, 640, 218);
    ctx.restore();
  }
  if (player.wrongWay && state.phase === 'race') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(8,17,28,0.85)';
    const label = '⚠ WRONG WAY ⚠';
    ctx.strokeText(label, 640, 300);
    ctx.fillStyle = '#ff5252';
    ctx.fillText(label, 640, 300);
    ctx.restore();
  }
  ctx.restore();
}

function drawMinimap(ctx, state) {
  const box = { x: 1032, y: 18, w: 226, h: 196 };
  panel(ctx, box.x, box.y, box.w, box.h, 16);
  const pad = 16;
  const sx = (box.w - pad * 2) / (WORLD.maxX - WORLD.minX);
  const sy = (box.h - pad * 2) / (WORLD.maxY - WORLD.minY);
  const s = Math.min(sx, sy);
  const ox = box.x + (box.w - (WORLD.maxX - WORLD.minX) * s) / 2;
  const oy = box.y + (box.h - (WORLD.maxY - WORLD.minY) * s) / 2;
  const mapX = (x) => ox + (x - WORLD.minX) * s;
  const mapY = (y) => oy + (y - WORLD.minY) * s;
  ctx.save();
  ctx.beginPath();
  state.track.pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(mapX(p.x), mapY(p.y));
    else ctx.lineTo(mapX(p.x), mapY(p.y));
  });
  ctx.closePath();
  ctx.strokeStyle = '#546e7a';
  ctx.lineWidth = 11;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#eceff1';
  ctx.lineWidth = 6.5;
  ctx.stroke();
  // Start line tick.
  const start = state.track.pts[state.track.startIndex];
  ctx.fillStyle = '#14181f';
  ctx.fillRect(mapX(start.x) - 3, mapY(start.y) - 7, 6, 14);
  for (const kart of state.karts) {
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.isPlayer ? '#ffd54f' : '#ffffff';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.6;
    ctx.beginPath();
    ctx.arc(mapX(kart.x), mapY(kart.y), kart.isPlayer ? 7 : 5.2, 0, 6.29);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = 'bold 11.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER COAST', box.x + 14, box.y + box.h - 10);
  ctx.restore();
}

export function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  ctx.save();
  ctx.textAlign = 'center';
  const frac = state.countdown - Math.floor(state.countdown);
  const scale = 1 + frac * 0.35;
  ctx.translate(640, 262);
  ctx.scale(scale, scale);
  ctx.font = '900 150px system-ui, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(8,17,28,0.88)';
  const label = state.countdown > 0.15 ? String(Math.max(1, n)) : 'GO!';
  ctx.strokeText(label, 0, 52);
  ctx.fillStyle = label === 'GO!' ? '#00e676' : '#ff5252';
  ctx.fillText(label, 0, 52);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(8,17,28,0.85)';
  ctx.strokeText('Hold ↑ to launch — drift the corners, grab the ? boxes!', 640, 548);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Hold ↑ to launch — drift the corners, grab the ? boxes!', 640, 548);
  ctx.restore();
}

export function drawMenu(ctx, state) {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, 'rgba(6,24,38,0.32)');
  grad.addColorStop(0.55, 'rgba(6,24,38,0.08)');
  grad.addColorStop(1, 'rgba(6,24,38,0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(38,16,4,0.9)';
  ctx.strokeText('EMBER COAST', 640, 128);
  const titleGrad = ctx.createLinearGradient(0, 46, 0, 132);
  titleGrad.addColorStop(0, '#fff59d');
  titleGrad.addColorStop(0.55, '#ffb300');
  titleGrad.addColorStop(1, '#e65100');
  ctx.fillStyle = titleGrad;
  ctx.fillText('EMBER COAST', 640, 128);
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeText('K A R T   G P', 640, 192);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('K A R T   G P', 640, 192);
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillStyle = '#e0f2f1';
  ctx.fillText('8 karts · 3 laps · one seaside circuit · items decide everything', 640, 232);

  // Item legend so first-time players know what the boxes hold.
  panel(ctx, 262, 500, 756, 92, 18);
  ITEM_KEYS.forEach((key, i) => {
    const x = 330 + i * 124;
    drawItemIcon(ctx, key, x, 538, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.fillText(ITEMS[key].name, x, 580);
  });

  const pulse = 1 + Math.sin(state.time * 4.2) * 0.03;
  ctx.save();
  ctx.translate(640, 652);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e53935';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-168, -30);
  ctx.arcTo(168, -30, 168, 30, 30);
  ctx.arcTo(168, 30, -168, 30, 30);
  ctx.arcTo(-168, 30, -168, -30, 30);
  ctx.arcTo(-168, -30, 168, -30, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 31px system-ui, sans-serif';
  ctx.fillText('▶  START RACE', 0, 11);
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 16.5px system-ui, sans-serif';
  ctx.fillText('↑↓←→ / WASD drive · SHIFT drift for boost · E or click uses item · hold mouse to steer · ESC pause · M mute', 640, 470);
  ctx.restore();
}

export function drawResults(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,18,30,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  const player = state.karts[0];
  ctx.textAlign = 'center';
  ctx.font = '900 66px system-ui, sans-serif';
  ctx.lineWidth = 11;
  ctx.strokeStyle = 'rgba(8,17,28,0.9)';
  const headline = player.position === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(player.position).toUpperCase()}`;
  ctx.strokeText(headline, 640, 104);
  ctx.fillStyle = player.position === 1 ? '#ffd54f' : '#ffffff';
  ctx.fillText(headline, 640, 104);

  panel(ctx, 390, 132, 500, 52 + state.karts.length * 40, 20);
  const order = [...state.karts].sort((a, b) => a.position - b.position);
  order.forEach((kart, i) => {
    const y = 182 + i * 40;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,213,79,0.26)';
      ctx.fillRect(404, y - 27, 472, 36);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? '#ffd54f' : '#ffffff';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(ordinal(kart.position), 428, y);
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(512, y - 8, 11, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `${kart.isPlayer ? '900' : 'bold'} 23px system-ui, sans-serif`;
    ctx.fillText(kart.name, 536, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : 'racing…', 856, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`Your best lap ${formatTime(player.bestLap)} · total ${formatTime(player.finishTime)}`, 640, 552);
  const pulse = 1 + Math.sin(state.time * 4.2) * 0.03;
  ctx.save();
  ctx.translate(640, 622);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#2e7d32';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-158, -29);
  ctx.arcTo(158, -29, 158, 29, 29);
  ctx.arcTo(158, 29, -158, 29, 29);
  ctx.arcTo(-158, 29, -158, -29, 29);
  ctx.arcTo(-158, -29, 158, -29, 29);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.fillText('↻  RACE AGAIN', 0, 10);
  ctx.restore();
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,18,30,0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 330);
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('ESC to resume · R resets your kart to the track', 640, 382);
  ctx.restore();
}
