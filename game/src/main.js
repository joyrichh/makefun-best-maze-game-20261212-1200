import {
  DIRECTIONS,
  canCross,
  createWorld,
  findPath,
  neighborCell,
  revealAround,
  stageExploration,
  updateGates,
} from './world.js';
import { BOARD, drawGame } from './render.js';

const canvas = document.getElementById('game');
const context = canvas.getContext('2d');
const announcer = document.getElementById('announcer');
const parameters = new URLSearchParams(location.search);
const requestedShot = parameters.get('shot');
const screenshotScene = ['1', '2', '3', 'start', 'play', 'end'].includes(requestedShot);
const seed = Number.parseInt(parameters.get('seed') || '73519', 10) || 73519;
const keyDirections = new Map([
  ['ArrowUp', DIRECTIONS[0]], ['w', DIRECTIONS[0]], ['W', DIRECTIONS[0]],
  ['ArrowRight', DIRECTIONS[1]], ['d', DIRECTIONS[1]], ['D', DIRECTIONS[1]],
  ['ArrowDown', DIRECTIONS[2]], ['s', DIRECTIONS[2]], ['S', DIRECTIONS[2]],
  ['ArrowLeft', DIRECTIONS[3]], ['a', DIRECTIONS[3]], ['A', DIRECTIONS[3]],
]);
const keysDown = new Set();
const STEP_SECONDS = .145;
const STEP_ANIMATION = .12;
const LEVEL_LIMIT = [0, 98, 104, 110];

let state;
let animationFrame = 0;
let lastFrame = performance.now();
let moveCooldown = 0;
let animationElapsed = 0;

function announce(message) {
  announcer.textContent = message;
}

function initializeLevel(level, carry) {
  const world = createWorld(level, seed);
  const player = { x: world.start.x, y: world.start.y };
  const fresh = {
    level,
    world,
    player,
    visualX: player.x,
    visualY: player.y,
    moveFrom: { ...player },
    moveProgress: 1,
    levelElapsed: 0,
    totalElapsed: carry?.totalElapsed || 0,
    levelSteps: 0,
    totalSteps: carry?.totalSteps || 0,
    trapsHit: 0,
    score: carry?.score || 0,
    status: 'active',
    path: [],
    message: `LEVEL 0${level} · Find ${level} ${level === 1 ? 'key' : 'keys'} and follow the beacon.`,
    messageTone: '#f6c86d',
    timeLeft: LEVEL_LIMIT[level],
    gateWarning: 24,
    gateOpen: false,
  };
  revealAround(world, world.start, 2);
  return fresh;
}

function restartRun() {
  state = initializeLevel(1, { score: 0, totalElapsed: 0, totalSteps: 0 });
  keysDown.clear();
  moveCooldown = 0;
  animationElapsed = 0;
  announce('New run. Collect each key and find the glowing exit beacon.');
}

function setScreenshotScene(scene) {
  if (scene === '1' || scene === 'play') {
    const key = state.world.keys[0];
    const route = findPath(state.world, state.world.start, key);
    const playerCell = key;
    state.player.x = playerCell.x;
    state.player.y = playerCell.y;
    state.visualX = playerCell.x;
    state.visualY = playerCell.y;
    stageExploration(state.world, playerCell, .88);
    revealAround(state.world, key, 1);
    key.key = false;
    state.levelElapsed = 21.6;
    state.totalElapsed = 21.6;
    state.levelSteps = route.length;
    state.totalSteps = route.length;
    state.trapsHit = 1;
    findPath(state.world, playerCell, state.world.exit).forEach((tile) => { tile.discovered = true; });
    state.path = findPath(state.world, playerCell, state.world.exit, true);
    state.message = 'KEY FOUND · WALLS SHIFT IN 3s · CLICK-ROUTE TO THE BEACON.';
    state.messageTone = '#f6c86d';
    return;
  }
  if (scene === '2' || scene === 'start') {
    stageExploration(state.world, state.world.start, .62);
    state.message = 'THE BEACON IS VISIBLE THROUGH THE FOG. FIND A WAY TO IT.';
    return;
  }
  if (scene === '3' || scene === 'end') {
    state = initializeLevel(3, { score: 2430, totalElapsed: 142.7, totalSteps: 87 });
    state.world.cells.forEach((tile) => {
      tile.discovered = true;
      tile.key = false;
      tile.trapTriggered = true;
    });
    state.player.x = state.world.exit.x;
    state.player.y = state.world.exit.y;
    state.visualX = state.player.x;
    state.visualY = state.player.y;
    state.status = 'won';
    state.score = 3875;
    state.levelElapsed = 67.3;
    state.totalElapsed = 142.7;
    state.levelSteps = 29;
    state.totalSteps = 87;
    state.trapsHit = 2;
    state.message = 'THE EXIT BEACON HAS CARRIED YOU HOME.';
    state.messageTone = '#78e7d0';
  }
}

function getCurrentCell() {
  return state.world.cells[state.player.y * state.world.width + state.player.x];
}

function resolveTimeout() {
  state.timeLeft = Math.max(0, LEVEL_LIMIT[state.level] - state.levelElapsed);
  if (state.timeLeft > 0) return false;
  state.status = 'lost';
  state.path = [];
  state.moveProgress = 1;
  state.visualX = state.player.x;
  state.visualY = state.player.y;
  state.message = 'THE LAST GRAIN FELL · PRESS R TO LIGHT YOUR LANTERN AGAIN.';
  state.messageTone = '#ff806f';
  announce('Time is up. Press R or click restart to try again.');
  return true;
}

function moveTo(next, direction) {
  if (state.status !== 'active' || resolveTimeout()) return false;
  const current = getCurrentCell();
  if (!next || !canCross(current, direction)) return false;
  state.moveFrom = { ...state.player };
  state.player = { x: next.x, y: next.y };
  state.moveProgress = 0;
  state.levelSteps++;
  state.totalSteps++;
  state.path = state.path.filter((tile) => tile.index !== next.index);
  revealAround(state.world, next, 2);

  if (next.key) {
    next.key = false;
    state.message = `KEY FOUND · ${state.world.keys.length - state.world.cells.filter((tile) => tile.key).length} OF ${state.world.keys.length} LIT.`;
    state.messageTone = '#f6c86d';
    announce(state.message);
  }
  if (next.trap && !next.trapTriggered) {
    next.trapTriggered = true;
    state.trapsHit++;
    state.levelElapsed += 8;
    state.totalElapsed += 8;
    state.message = 'SNARE SPRUNG · EIGHT SECONDS LOST. KEEP MOVING.';
    state.messageTone = '#ff806f';
    announce(state.message);
  }

  if (resolveTimeout()) return true;
  const remainingKeys = state.world.cells.some((tile) => tile.key);
  if (next === state.world.exit && !remainingKeys) completeLevel();
  else if (next === state.world.exit && remainingKeys) {
    state.message = 'THE BEACON IS LOCKED · FIND EVERY KEY FIRST.';
    state.messageTone = '#f6c86d';
  }
  return true;
}

function completeLevel() {
  if (state.status !== 'active' || resolveTimeout()) return;
  const remainingTime = Math.max(0, LEVEL_LIMIT[state.level] - state.levelElapsed);
  const points = Math.max(250, Math.floor((remainingTime * 14) + state.level * 210 - state.levelSteps * 3 - state.trapsHit * 85));
  state.score += points;
  if (state.level === 3) {
    state.status = 'won';
    state.moveProgress = 1;
    state.visualX = state.player.x;
    state.visualY = state.player.y;
    state.message = `ALL THREE MAZES CLEARED · ${points} POINTS EARNED THIS LEVEL.`;
    state.messageTone = '#78e7d0';
    announce(`The last exit is reached. Final score ${state.score}.`);
    return;
  }
  const elapsed = state.totalElapsed;
  const steps = state.totalSteps;
  state = initializeLevel(state.level + 1, { score: state.score, totalElapsed: elapsed, totalSteps: steps });
  announce(`Level ${state.level} begins. New maze, new keys.`);
}

function directionBetween(from, to) {
  return DIRECTIONS.find((direction) => from.x + direction.x === to.x && from.y + direction.y === to.y);
}

function tryStep(direction) {
  if (state.status !== 'active') return;
  if (direction) {
    state.path = [];
    const current = getCurrentCell();
    moveTo(neighborCell(state.world, current, direction), direction);
    return;
  }
  if (!state.path.length) return;
  const next = state.path[0];
  const current = getCurrentCell();
  const routeDirection = directionBetween(current, next);
  if (!routeDirection || !canCross(current, routeDirection)) {
    state.path = findPath(state.world, current, state.path[state.path.length - 1], true);
    if (!state.path.length) {
      state.message = 'A SHIFTING WALL BROKE THE ROUTE · CLICK A NEW TILE.';
      state.messageTone = '#f6c86d';
      return;
    }
  }
  const destination = state.path[0];
  const refreshedDirection = directionBetween(current, destination);
  moveTo(destination, refreshedDirection);
}

function update(delta) {
  if (state.status !== 'active' || screenshotScene) return;
  state.levelElapsed += delta;
  state.totalElapsed += delta;
  if (resolveTimeout()) return;
  state.gateWarning = updateGates(state.world, state.levelElapsed);
  state.gateOpen = state.world.gates.some((gate) => gate.open);
  state.moveProgress = Math.min(1, state.moveProgress + delta / STEP_ANIMATION);
  state.visualX = state.moveFrom.x + (state.player.x - state.moveFrom.x) * state.moveProgress;
  state.visualY = state.moveFrom.y + (state.player.y - state.moveFrom.y) * state.moveProgress;
  moveCooldown -= delta;
  if (moveCooldown <= 0) {
    const direction = [...keysDown].map((key) => keyDirections.get(key)).find(Boolean);
    if (direction || state.path.length) {
      tryStep(direction || null);
      moveCooldown = STEP_SECONDS;
    }
  }
}

function prepareFrame(now) {
  const delta = Math.min(.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  animationElapsed += delta;
  update(delta);
  state.gateWarning = updateGates(state.world, state.levelElapsed);
  state.gateOpen = state.world.gates.some((gate) => gate.open);
  state.timeLeft = Math.max(0, LEVEL_LIMIT[state.level] - state.levelElapsed);
  state.currentScore = state.status === 'active'
    ? Math.max(0, state.score + Math.floor((state.timeLeft * 8) + state.level * 160 - state.totalSteps * 2 - state.trapsHit * 70))
    : state.score;
  drawGame(context, state);
  if (requestedShot === '1' || requestedShot === 'play') {
    context.save();
    context.globalAlpha = .35 + Math.sin(animationElapsed * 3) * .08;
    context.fillStyle = '#ffe7aa';
    context.beginPath();
    context.arc(BOARD.x + (state.world.gates[0].a.x + .5) * BOARD.cell, BOARD.y + (state.world.gates[0].a.y + .5) * BOARD.cell, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
  animationFrame = requestAnimationFrame(prepareFrame);
}

function pointerPosition(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * canvas.width / bounds.width,
    y: (event.clientY - bounds.top) * canvas.height / bounds.height,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  const point = pointerPosition(event);
  if (state.status !== 'active') {
    if (point.x >= 838 && point.x <= 1224 && point.y >= 746 && point.y <= 858) restartRun();
    return;
  }
  const gridX = Math.floor((point.x - BOARD.x) / BOARD.cell);
  const gridY = Math.floor((point.y - BOARD.y) / BOARD.cell);
  if (gridX < 0 || gridY < 0 || gridX >= state.world.width || gridY >= state.world.height) return;
  const target = state.world.cells[gridY * state.world.width + gridX];
  if (!target.discovered) {
    state.message = 'THE FOG HIDES THAT TILE · WALK CLOSER TO CHART IT.';
    state.messageTone = '#9aaba6';
    return;
  }
  const route = findPath(state.world, getCurrentCell(), target, true);
  if (!route.length && target !== getCurrentCell()) {
    state.message = 'NO KNOWN ROUTE · WAIT FOR THE WALLS TO SHIFT OR EXPLORE.';
    state.messageTone = '#f6c86d';
    return;
  }
  state.path = route;
  state.message = route.length ? `ROUTE PLOTTED · ${route.length} STEPS THROUGH CHARTED TILES.` : 'YOU ARE HERE · THE LANTERN HOLDS THIS TILE.';
  state.messageTone = '#78e7d0';
  moveCooldown = 0;
  announce(state.message);
});

window.addEventListener('keydown', (event) => {
  if (keyDirections.has(event.key)) {
    event.preventDefault();
    keysDown.add(event.key);
  }
  if (event.key.toLowerCase() === 'r') restartRun();
});
window.addEventListener('keyup', (event) => keysDown.delete(event.key));
window.addEventListener('blur', () => keysDown.clear());

restartRun();
if (screenshotScene) setScreenshotScene(requestedShot);
state.gateWarning = updateGates(state.world, state.levelElapsed);
state.gateOpen = state.world.gates.some((gate) => gate.open);
window.__gameReady = true;
window.__gameState = state;
animationFrame = requestAnimationFrame(prepareFrame);

window.addEventListener('beforeunload', () => cancelAnimationFrame(animationFrame));
