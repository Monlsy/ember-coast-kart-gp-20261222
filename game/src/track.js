// Ember Coast circuit: a closed spline through a seaside park, plus everything
// painted on the ground. The static scenery is pre-rendered once to an
// offscreen canvas; the race only draws the visible slice of it.

export const TRACK_HALF_WIDTH = 78;
export const WORLD = { minX: -1420, minY: -1180, maxX: 1420, maxY: 920 };

const CONTROL_POINTS = [
  [-920, 470], [-320, 545], [320, 545], [820, 460],
  [1070, 230], [905, -60], [1060, -370], [790, -630],
  [340, -515], [140, -765], [-270, -650], [-470, -865],
  [-870, -705], [-755, -340], [-1060, -90], [-960, 250],
];

// A dirt shortcut chord across the north-west hairpin: slower than asphalt,
// far faster than grass, and guarded by cones at both mouths.
export const SHORTCUT = { ax: -735, ay: -330, bx: -485, by: -830, halfWidth: 52 };

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

export function buildTrack() {
  const pts = [];
  const n = CONTROL_POINTS.length;
  const per = 44;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i + n - 1) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < per; j++) pts.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
    const prev = pts[(i + pts.length - 1) % pts.length];
    a.angle = Math.atan2(b.y - prev.y, b.x - prev.x);
  }
  // The start line sits on the south straight, a little west of centre.
  let startIndex = 0, best = Infinity;
  pts.forEach((p, i) => {
    const d = Math.hypot(p.x + 140, p.y - 548);
    if (d < best) { best = d; startIndex = i; }
  });
  return { pts, length, startIndex, startS: pts[startIndex].s };
}

export function wrapS(track, s) {
  return ((s % track.length) + track.length) % track.length;
}

export function pointAt(track, s, lateral = 0) {
  const target = wrapS(track, s);
  const pts = track.pts;
  let lo = 0, hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (pts[mid].s <= target) lo = mid; else hi = mid - 1;
  }
  const a = pts[lo], b = pts[(lo + 1) % pts.length];
  const segLen = (lo + 1 < pts.length ? b.s : track.length) - a.s || 1;
  const t = Math.min(1, Math.max(0, (target - a.s) / segLen));
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const nx = -Math.sin(a.angle), ny = Math.cos(a.angle);
  return { x: x + nx * lateral, y: y + ny * lateral, angle: a.angle, index: lo };
}

// Nearest centreline sample near a hint index (karts move continuously, so a
// local window is enough and keeps wrong-way shortcuts honest).
export function nearestOnTrack(track, x, y, hint = -1) {
  const pts = track.pts, n = pts.length;
  let bestI = 0, bestD = Infinity;
  const scan = (i) => {
    const p = pts[((i % n) + n) % n];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; bestI = ((i % n) + n) % n; }
  };
  if (hint >= 0) {
    for (let k = -70; k <= 70; k++) scan(hint + k);
    if (bestD > 420 * 420) { bestD = Infinity; for (let i = 0; i < n; i++) scan(i); }
  } else {
    for (let i = 0; i < n; i++) scan(i);
  }
  const p = pts[bestI];
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  const lateral = (x - p.x) * nx + (y - p.y) * ny;
  const along = (x - p.x) * Math.cos(p.angle) + (y - p.y) * Math.sin(p.angle);
  return { index: bestI, s: wrapS(track, p.s + along), lateral, dist: Math.sqrt(bestD), angle: p.angle };
}

export function distanceToShortcut(x, y) {
  const { ax, ay, bx, by } = SHORTCUT;
  const dx = bx - ax, dy = by - ay;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
}

// Surface under a point: 'road' | 'dirt' | 'grass'. Kerbs count as road.
export function surfaceAt(track, x, y, near) {
  if (Math.abs(near.lateral) <= TRACK_HALF_WIDTH + 14) return 'road';
  if (distanceToShortcut(x, y) <= SHORTCUT.halfWidth) return 'dirt';
  return 'grass';
}

// Item-box rows and boost pads, placed by arc length from the start line.
export function itemBoxRows(track) {
  const rows = [0.055, 0.31, 0.55, 0.8];
  const boxes = [];
  for (const f of rows) {
    for (const lat of [-48, -16, 16, 48]) {
      const p = pointAt(track, track.startS + f * track.length, lat);
      boxes.push({ x: p.x, y: p.y, angle: p.angle, active: true, respawnAt: 0, phase: Math.random() * 6.28 });
    }
  }
  return boxes;
}

export function boostPads(track) {
  const pads = [];
  for (const [f, lat] of [[0.19, -30], [0.44, 34], [0.68, -34], [0.93, 28]]) {
    const p = pointAt(track, track.startS + f * track.length, lat);
    pads.push({ x: p.x, y: p.y, angle: p.angle });
  }
  return pads;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function tracePath(ctx, pts, offset = 0) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
    const x = p.x + nx * offset, y = p.y + ny * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function strokeOffset(ctx, pts, offset, width, style, dash = null, dashOffset = 0) {
  ctx.save();
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = dashOffset; }
  tracePath(ctx, pts, offset);
  ctx.stroke();
  ctx.restore();
}

function drawTree(ctx, x, y, r, rand) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + r * 0.4, r, r * 0.8, 0, 0, 6.29); ctx.fill();
  const greens = ['#2e7d32', '#388e3c', '#43a047', '#1b5e20'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = greens[Math.floor(rand() * greens.length)];
    const a = rand() * 6.28, d = rand() * r * 0.45;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.55 + rand() * 0.3), 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.34, 0, 6.29); ctx.fill();
}

// Pre-render grass, water, dirt, asphalt, kerbs, markings and scenery.
export function renderStaticWorld(track) {
  const scale = 0.55;
  const w = Math.ceil((WORLD.maxX - WORLD.minX) * scale);
  const h = Math.ceil((WORLD.maxY - WORLD.minY) * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, -WORLD.minX * scale, -WORLD.minY * scale);
  const rand = seededRandom(20261223);

  // Sea along the south and east edges, sand where it meets the park.
  const sea = ctx.createLinearGradient(0, 620, 0, WORLD.maxY);
  sea.addColorStop(0, '#4fc3d9'); sea.addColorStop(1, '#1565a8');
  ctx.fillStyle = sea;
  ctx.fillRect(WORLD.minX, WORLD.minY, WORLD.maxX - WORLD.minX, WORLD.maxY - WORLD.minY);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 130; i++) {
    const x = WORLD.minX + rand() * (WORLD.maxX - WORLD.minX);
    const y = 700 + rand() * 200;
    ctx.fillRect(x, y, 26 + rand() * 50, 3);
  }
  // Parkland island.
  ctx.fillStyle = '#57a047';
  ctx.beginPath();
  ctx.ellipse(-40, -130, 1330, 960, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = '#f2d492';
  ctx.beginPath();
  ctx.ellipse(-40, -130, 1362, 992, 0, 0, 6.29);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // Mowing stripes.
  ctx.save();
  ctx.beginPath(); ctx.ellipse(-40, -130, 1330, 960, 0, 0, 6.29); ctx.clip();
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,60,0,0.05)';
    ctx.fillRect(WORLD.minX + i * 130, WORLD.minY, 130, WORLD.maxY - WORLD.minY);
  }
  // Flower speckles and grass tufts.
  const petals = ['#ffd54f', '#f48fb1', '#ffffff', '#ff8a65'];
  for (let i = 0; i < 900; i++) {
    const x = WORLD.minX + rand() * (WORLD.maxX - WORLD.minX);
    const y = WORLD.minY + rand() * (WORLD.maxY - WORLD.minY);
    ctx.fillStyle = petals[Math.floor(rand() * petals.length)];
    ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 6.29); ctx.fill();
  }
  ctx.restore();

  // Dirt shortcut under the asphalt mouths.
  ctx.strokeStyle = '#b98a56';
  ctx.lineWidth = SHORTCUT.halfWidth * 2;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay); ctx.lineTo(SHORTCUT.bx, SHORTCUT.by); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,60,30,0.35)';
  ctx.lineWidth = 7;
  for (const off of [-24, 24]) {
    const dx = SHORTCUT.bx - SHORTCUT.ax, dy = SHORTCUT.by - SHORTCUT.ay;
    const len = Math.hypot(dx, dy), nx = -dy / len * off, ny = dx / len * off;
    ctx.beginPath();
    ctx.moveTo(SHORTCUT.ax + nx, SHORTCUT.ay + ny);
    ctx.lineTo(SHORTCUT.bx + nx, SHORTCUT.by + ny);
    ctx.stroke();
  }

  const pts = track.pts;
  // Run-off apron, kerbs, asphalt, edge lines, centre dashes.
  strokeOffset(ctx, pts, 0, (TRACK_HALF_WIDTH + 26) * 2, '#8d9b7a');
  strokeOffset(ctx, pts, TRACK_HALF_WIDTH + 7, 15, '#d84343', [34, 34]);
  strokeOffset(ctx, pts, -(TRACK_HALF_WIDTH + 7), 15, '#d84343', [34, 34]);
  strokeOffset(ctx, pts, TRACK_HALF_WIDTH + 7, 15, '#f5f5f5', [34, 34], 34);
  strokeOffset(ctx, pts, -(TRACK_HALF_WIDTH + 7), 15, '#f5f5f5', [34, 34], 34);
  strokeOffset(ctx, pts, 0, TRACK_HALF_WIDTH * 2, '#3d4451');
  strokeOffset(ctx, pts, 0, TRACK_HALF_WIDTH * 2 - 26, '#454e5e');
  strokeOffset(ctx, pts, TRACK_HALF_WIDTH - 5, 5, 'rgba(255,255,255,0.85)');
  strokeOffset(ctx, pts, -(TRACK_HALF_WIDTH - 5), 5, 'rgba(255,255,255,0.85)');
  strokeOffset(ctx, pts, 0, 6, 'rgba(255,213,79,0.55)', [46, 54]);

  // Start/finish chequer band across the road.
  const start = pointAt(track, track.startS, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  const cell = 13;
  for (let row = 0; row < 3; row++) {
    for (let col = -6; col < 6; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#14181f' : '#f7f7f7';
      ctx.fillRect(row * cell - cell * 1.5, col * cell, cell, cell);
    }
  }
  ctx.restore();

  // Painted grid slots behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const row = Math.floor(i / 2), col = i % 2;
    const slot = pointAt(track, track.startS - 74 - row * 78, col === 0 ? -34 : 34);
    ctx.save();
    ctx.translate(slot.x, slot.y);
    ctx.rotate(slot.angle);
    ctx.strokeRect(-24, -19, 48, 38);
    ctx.restore();
  }

  // Tyre stacks on the outside of the sharpest corners.
  for (const f of [0.16, 0.27, 0.39, 0.5, 0.62, 0.74, 0.87]) {
    for (let k = 0; k < 5; k++) {
      const p = pointAt(track, track.startS + f * track.length + k * 30, TRACK_HALF_WIDTH + 44);
      for (let ring = 0; ring < 3; ring++) {
        ctx.fillStyle = ring % 2 ? '#eceff1' : '#c62828';
        ctx.beginPath(); ctx.arc(p.x, p.y, 17 - ring * 4.5, 0, 6.29); ctx.fill();
      }
      ctx.fillStyle = '#263238';
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, 6.29); ctx.fill();
    }
  }

  // Trees and bushes, kept clear of the road and the shortcut.
  let planted = 0, guard = 0;
  while (planted < 210 && guard++ < 4000) {
    const x = WORLD.minX + 60 + rand() * (WORLD.maxX - WORLD.minX - 120);
    const y = WORLD.minY + 60 + rand() * (WORLD.maxY - WORLD.minY - 260);
    const near = nearestOnTrack(track, x, y);
    if (Math.abs(near.lateral) < TRACK_HALF_WIDTH + 85) continue;
    if (distanceToShortcut(x, y) < SHORTCUT.halfWidth + 60) continue;
    const ex = (x + 40) / 1300, ey = (y + 130) / 930;
    if (ex * ex + ey * ey > 1) continue;
    drawTree(ctx, x, y, 26 + rand() * 30, rand);
    planted++;
  }

  // Grandstand and flags by the start straight.
  const stand = pointAt(track, track.startS + 40, -TRACK_HALF_WIDTH - 120);
  ctx.save();
  ctx.translate(stand.x, stand.y);
  ctx.rotate(stand.angle);
  ctx.fillStyle = '#5d4037'; ctx.fillRect(-190, -46, 380, 92);
  const crowd = ['#ef5350', '#42a5f5', '#ffee58', '#ab47bc', '#66bb6a', '#ffa726', '#ec407a'];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 44; c++) {
      ctx.fillStyle = crowd[Math.floor(rand() * crowd.length)];
      ctx.beginPath(); ctx.arc(-178 + c * 8.2, -34 + r * 16, 3.4, 0, 6.29); ctx.fill();
    }
  }
  ctx.fillStyle = '#263238'; ctx.fillRect(-200, -58, 400, 14);
  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER COAST GRAND PRIX', 0, -47);
  ctx.restore();

  return { canvas, scale };
}
