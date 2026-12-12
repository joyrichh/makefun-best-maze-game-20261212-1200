import { DIRECTIONS, canCross, neighborCell } from './world.js';

export const BOARD = { x: 58, y: 186, cell: 34 };
const COLORS = {
  ink: '#e9e3d1',
  muted: '#9aaba6',
  faint: '#60716d',
  gold: '#f6c86d',
  cyan: '#78e7d0',
  red: '#ff806f',
  wall: '#78827a',
  floor: '#1d3432',
  fog: '#10191c',
};

function label(ctx, value, x, y, color = COLORS.muted, size = 14, weight = 500) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  ctx.fillText(value, x, y);
}

function panel(ctx, x, y, width, height, fill = '#152124') {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = '#354544';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + .5, y + .5, width - 1, height - 1);
}

function drawBackdrop(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 900);
  gradient.addColorStop(0, '#152225');
  gradient.addColorStop(1, '#0d1518');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1280, 900);
  ctx.strokeStyle = 'rgba(190, 207, 181, .025)';
  ctx.lineWidth = 1;
  for (let x = 18; x < 1280; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 900);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(218, 191, 126, .045)';
  ctx.beginPath();
  ctx.ellipse(390, 420, 390, 330, -.22, 0, Math.PI * 2);
  ctx.fill();
}

function drawHeader(ctx, state) {
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(246, 200, 109, .28)';
  ctx.shadowBlur = 16;
  ctx.font = '800 42px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.lineWidth = 2.3;
  ctx.strokeStyle = '#f6c86d';
  ctx.strokeText('LANTERN LABYRINTH — 3 TIMED MAZES', 58, 76);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f1ead9';
  ctx.fillText('LANTERN LABYRINTH — 3 TIMED MAZES', 58, 76);
  label(ctx, 'FOG MAPPING · KEYS & TRAPS · SHIFTING GATES · CLICK-TO-ROUTE', 60, 108, '#bdcabe', 16, 600);

  const statusText = state.status === 'won' ? 'ALL THREE LANTERNS LIT' : state.status === 'lost' ? 'THE DARKNESS CLOSED IN' : `LEVEL 0${state.level} / 03`;
  const statusColor = state.status === 'won' ? COLORS.cyan : state.status === 'lost' ? COLORS.red : COLORS.gold;
  panel(ctx, 966, 35, 256, 64, '#182527');
  ctx.fillStyle = statusColor;
  ctx.fillRect(966, 35, 4, 64);
  label(ctx, state.status === 'active' ? 'CURRENT DESCENT' : 'RUN REPORT', 986, 59, COLORS.muted, 11, 700);
  label(ctx, statusText, 986, 82, statusColor, 14, 700);
  ctx.strokeStyle = '#354544';
  ctx.beginPath();
  ctx.moveTo(58, 132);
  ctx.lineTo(1222, 132);
  ctx.stroke();
}

function drawBoard(ctx, state) {
  const { world } = state;
  const { x, y, cell } = BOARD;
  const width = world.width * cell;
  const height = world.height * cell;
  ctx.fillStyle = '#0a1214';
  ctx.fillRect(x - 8, y - 8, width + 16, height + 16);
  ctx.strokeStyle = '#53615a';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x - 8, y - 8, width + 16, height + 16);

  for (const tile of world.cells) {
    const tx = x + tile.x * cell;
    const ty = y + tile.y * cell;
    if (tile.discovered) {
      const shade = (tile.x * 7 + tile.y * 11) % 4;
      ctx.fillStyle = shade === 0 ? '#243a36' : shade === 1 ? '#203632' : COLORS.floor;
      ctx.fillRect(tx + 1, ty + 1, cell - 2, cell - 2);
      ctx.fillStyle = 'rgba(191, 190, 152, .12)';
      ctx.fillRect(tx + 5 + (tile.index * 13 % 20), ty + 8 + (tile.index * 7 % 18), 2, 2);
      ctx.strokeStyle = 'rgba(104, 143, 130, .13)';
      ctx.lineWidth = .7;
      ctx.strokeRect(tx + 3.5, ty + 3.5, cell - 7, cell - 7);
    } else {
      ctx.fillStyle = COLORS.fog;
      ctx.fillRect(tx, ty, cell, cell);
    }
  }

  ctx.lineCap = 'square';
  for (const tile of world.cells) {
    if (!tile.discovered) continue;
    for (const direction of DIRECTIONS) {
      const nx = tile.x + direction.x;
      const ny = tile.y + direction.y;
      const neighbor = nx >= 0 && ny >= 0 && nx < world.width && ny < world.height ? world.cells[ny * world.width + nx] : null;
      if ((direction.wall === 1 || direction.wall === 2) && neighbor?.discovered) continue;
      const gate = tile.gates[direction.wall];
      if (!tile.walls[direction.wall] && !gate) continue;
      if (gate?.open) {
        ctx.strokeStyle = 'rgba(120, 231, 208, .28)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 5]);
      } else {
        ctx.strokeStyle = gate ? '#dc9f53' : COLORS.wall;
        ctx.lineWidth = gate ? 3.5 : 2.4;
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      if (direction.wall === 0) { ctx.moveTo(x + tile.x * cell, y + tile.y * cell + 1); ctx.lineTo(x + (tile.x + 1) * cell, y + tile.y * cell + 1); }
      else if (direction.wall === 1) { ctx.moveTo(x + (tile.x + 1) * cell - 1, y + tile.y * cell); ctx.lineTo(x + (tile.x + 1) * cell - 1, y + (tile.y + 1) * cell); }
      else if (direction.wall === 2) { ctx.moveTo(x + tile.x * cell, y + (tile.y + 1) * cell - 1); ctx.lineTo(x + (tile.x + 1) * cell, y + (tile.y + 1) * cell - 1); }
      else { ctx.moveTo(x + tile.x * cell + 1, y + tile.y * cell); ctx.lineTo(x + tile.x * cell + 1, y + (tile.y + 1) * cell); }
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  if (state.path?.length) {
    ctx.strokeStyle = 'rgba(120, 231, 208, .85)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + (state.player.x + .5) * cell, y + (state.player.y + .5) * cell);
    for (const tile of state.path) ctx.lineTo(x + (tile.x + .5) * cell, y + (tile.y + .5) * cell);
    ctx.stroke();
  }

  const beaconX = x + (world.exit.x + .5) * cell;
  const beaconY = y + (world.exit.y + .5) * cell;
  ctx.save();
  ctx.shadowColor = '#77ead1';
  ctx.shadowBlur = 20;
  ctx.fillStyle = 'rgba(120, 231, 208, .28)';
  ctx.beginPath();
  ctx.arc(beaconX, beaconY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#8bf1db';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(beaconX, beaconY, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#d5fff2';
  ctx.beginPath();
  ctx.arc(beaconX, beaconY, 2.5, 0, Math.PI * 2);
  ctx.fill();

  for (const tile of world.cells) {
    if (!tile.discovered) continue;
    const cx = x + (tile.x + .5) * cell;
    const cy = y + (tile.y + .5) * cell;
    if (tile.key) {
      ctx.save();
      ctx.shadowColor = COLORS.gold;
      ctx.shadowBlur = 12;
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2.7;
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 4.8, 0, Math.PI * 2);
      ctx.moveTo(cx + 1, cy + 1);
      ctx.lineTo(cx + 1, cy + 9);
      ctx.lineTo(cx + 7, cy + 9);
      ctx.moveTo(cx + 1, cy + 5);
      ctx.lineTo(cx + 5, cy + 5);
      ctx.stroke();
      ctx.restore();
    }
    if (tile.trap && !tile.trapTriggered) {
      ctx.fillStyle = 'rgba(255, 128, 111, .85)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 6);
      ctx.lineTo(cx + 6, cy + 5);
      ctx.lineTo(cx - 6, cy + 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3b1718';
      ctx.fillRect(cx - 1, cy - 2, 2, 4);
    }
  }

  const px = x + (state.visualX + .5) * cell;
  const py = y + (state.visualY + .5) * cell;
  ctx.save();
  ctx.shadowColor = COLORS.gold;
  ctx.shadowBlur = 24;
  ctx.fillStyle = 'rgba(246, 200, 109, .24)';
  ctx.beginPath();
  ctx.arc(px, py, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(px, py, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff0bd';
  ctx.beginPath();
  ctx.arc(px, py - 1, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawMinimap(ctx, state) {
  const { world } = state;
  const x = 858;
  const y = 544;
  const size = 10;
  panel(ctx, 838, 505, 386, 208, '#111c1f');
  label(ctx, 'FIELD NOTES', 858, 533, COLORS.ink, 15, 700);
  label(ctx, 'charted paths glow; the blank is still unknown', 858, 732, COLORS.muted, 12, 500);
  for (const tile of world.cells) {
    const tx = x + tile.x * size;
    const ty = y + tile.y * size;
    ctx.fillStyle = tile.discovered ? '#203632' : '#172326';
    ctx.fillRect(tx, ty, size - 1, size - 1);
  }
  ctx.lineCap = 'butt';
  for (const tile of world.cells) {
    if (!tile.discovered) continue;
    const centerX = x + (tile.x + .5) * size;
    const centerY = y + (tile.y + .5) * size;
    ctx.fillStyle = '#769582';
    ctx.fillRect(centerX - 2, centerY - 2, 4, 4);
    ctx.strokeStyle = '#769582';
    ctx.lineWidth = 3;
    for (const direction of [DIRECTIONS[1], DIRECTIONS[2]]) {
      const next = neighborCell(world, tile, direction);
      if (!next?.discovered || !canCross(tile, direction)) continue;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(centerX + direction.x * size, centerY + direction.y * size);
      ctx.stroke();
    }
    if (tile.key) {
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(centerX - 3, centerY - 3, 6, 6);
    }
    if (tile.trap && !tile.trapTriggered) {
      ctx.fillStyle = COLORS.red;
      ctx.fillRect(centerX - 2, centerY - 2, 4, 4);
    }
  }
  for (const gate of world.gates) {
    if (!gate.a.discovered || !gate.b.discovered) continue;
    const gateX = x + (gate.a.x + gate.b.x + 1) * size / 2;
    const gateY = y + (gate.a.y + gate.b.y + 1) * size / 2;
    ctx.strokeStyle = gate.open ? COLORS.cyan : COLORS.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gateX - gate.dir.y * 3, gateY - gate.dir.x * 3);
    ctx.lineTo(gateX + gate.dir.y * 3, gateY + gate.dir.x * 3);
    ctx.stroke();
  }
  ctx.strokeStyle = COLORS.cyan;
  ctx.strokeRect(x + world.exit.x * size + 1, y + world.exit.y * size + 1, 8, 8);
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.arc(x + (state.player.x + .5) * size, y + (state.player.y + .5) * size, 3, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'GATES', 1086, 563, COLORS.muted, 10, 700);
  label(ctx, 'GOLD: SHUT', 1086, 584, COLORS.gold, 10, 600);
  label(ctx, 'CYAN: OPEN', 1086, 604, COLORS.cyan, 10, 600);
  label(ctx, 'EXIT: RING', 1086, 650, COLORS.cyan, 10, 600);
  label(ctx, 'YOU: DOT', 1086, 670, COLORS.gold, 10, 600);
  ctx.strokeStyle = '#52615c';
  ctx.strokeRect(x - .5, y - .5, world.width * size + 1, world.height * size + 1);
}

function drawStats(ctx, state) {
  const x = 838;
  panel(ctx, x, 155, 386, 109, '#182527');
  label(ctx, 'RUN CLOCK', 858, 181, COLORS.muted, 11, 700);
  const elapsed = state.totalElapsed;
  const clock = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(Math.floor(elapsed % 60)).padStart(2, '0')}`;
  label(ctx, clock, 858, 226, COLORS.ink, 38, 700);
  label(ctx, `${Math.ceil(state.timeLeft)}s left`, 1084, 226, state.timeLeft < 18 ? COLORS.red : COLORS.gold, 16, 700);

  panel(ctx, x, 278, 386, 94, '#182527');
  label(ctx, 'STEPS', 858, 305, COLORS.muted, 11, 700);
  label(ctx, String(state.totalSteps).padStart(3, '0'), 858, 350, COLORS.ink, 34, 700);
  label(ctx, 'LANTERN SCORE', 1042, 305, COLORS.muted, 11, 700);
  label(ctx, String(state.currentScore).padStart(4, '0'), 1042, 350, COLORS.gold, 30, 700);

  const warning = state.gateWarning;
  const urgent = warning <= 5 && state.status === 'active';
  panel(ctx, x, 386, 386, 96, urgent ? '#392b1d' : '#182527');
  ctx.fillStyle = urgent ? COLORS.gold : '#52665d';
  ctx.fillRect(x, 386, 4, 96);
  label(ctx, urgent ? 'THE BELLS ARE RINGING' : 'WALLS SHIFT IN', 858, 413, urgent ? COLORS.gold : COLORS.muted, 11, 700);
  label(ctx, `${Math.ceil(warning)}s`, 858, 459, urgent ? '#ffe6a8' : COLORS.ink, 35, 700);
  ctx.strokeStyle = '#394946';
  ctx.beginPath();
  ctx.moveTo(986, 401);
  ctx.lineTo(986, 468);
  ctx.stroke();
  const open = state.gateOpen;
  label(ctx, 'KEYS FOUND', 1007, 413, COLORS.muted, 11, 700);
  const found = state.world.keys.length - state.world.cells.filter((cell) => cell.key).length;
  label(ctx, `${found} / ${state.world.keys.length}`, 1007, 459, found === state.world.keys.length ? COLORS.cyan : COLORS.gold, 30, 700);
  label(ctx, `${state.trapsHit} ${state.trapsHit === 1 ? 'trap' : 'traps'}`, 1121, 449, state.trapsHit ? COLORS.red : COLORS.muted, 12, 600);
  label(ctx, open ? 'PASSAGES OPEN' : 'GATES WILL OPEN', 1121, 468, open ? COLORS.cyan : COLORS.muted, 10, 600);

  if (state.status !== 'active') return;
  panel(ctx, x, 746, 386, 112, '#182527');
  label(ctx, 'FIELD GUIDE', 858, 774, COLORS.gold, 12, 700);
  label(ctx, 'WASD / ARROWS  ·  MOVE', 858, 803, COLORS.ink, 12, 600);
  label(ctx, 'CLICK A LIT TILE  ·  PLOT ROUTE', 858, 825, COLORS.ink, 12, 600);
  label(ctx, 'R  ·  RESTART WHEN THE RUN ENDS', 858, 847, COLORS.muted, 11, 500);
}

function drawObjectives(ctx, state) {
  if (state.world.cells.some((cell) => cell.key)) return;
  label(ctx, 'BEACON UNLOCKED', 1007, 481, COLORS.cyan, 10, 700);
}

function drawTerminal(ctx, state) {
  if (state.status === 'active') return;
  const isWin = state.status === 'won';
  panel(ctx, 838, 746, 386, 112, isWin ? '#18312d' : '#352321');
  ctx.fillStyle = isWin ? COLORS.cyan : COLORS.red;
  ctx.fillRect(838, 746, 4, 112);
  label(ctx, isWin ? 'EXIT REACHED · 3 MAZES CLEARED' : 'RUN ENDED · THE LANTERN WENT OUT', 858, 774, isWin ? COLORS.cyan : COLORS.red, 15, 700);
  label(ctx, `FINAL SCORE ${String(state.score).padStart(5, '0')}`, 858, 799, COLORS.ink, 13, 700);
  label(ctx, `${formatClock(state.totalElapsed)} ELAPSED · ${state.totalSteps} STEPS`, 858, 821, COLORS.muted, 12, 600);
  label(ctx, 'PRESS R OR CLICK HERE TO WALK AGAIN', 858, 847, COLORS.ink, 11, 700);
}

function formatClock(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export function drawGame(ctx, state) {
  drawBackdrop(ctx);
  drawHeader(ctx, state);
  drawBoard(ctx, state);
  drawStats(ctx, state);
  drawObjectives(ctx, state);
  drawMinimap(ctx, state);
  drawTerminal(ctx, state);
  label(ctx, state.message, 64, 722, state.messageTone || COLORS.muted, 13, 600);
  ctx.textAlign = 'right';
  label(ctx, 'LANTERN LABYRINTH  ·  FIELD LOG', 1218, 884, '#64746e', 10, 600);
  ctx.textAlign = 'left';
}
