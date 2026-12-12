export const GRID_WIDTH = 21;
export const GRID_HEIGHT = 15;
export const DIRECTIONS = [
  { x: 0, y: -1, wall: 0, opposite: 2, name: 'north' },
  { x: 1, y: 0, wall: 1, opposite: 3, name: 'east' },
  { x: 0, y: 1, wall: 2, opposite: 0, name: 'south' },
  { x: -1, y: 0, wall: 3, opposite: 1, name: 'west' },
];

export function makeRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ result >>> 15, result | 1);
    result ^= result + Math.imul(result ^ result >>> 7, result | 61);
    return ((result ^ result >>> 14) >>> 0) / 4294967296;
  };
}

function cellAt(world, x, y) {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return null;
  return world.cells[y * world.width + x];
}

function placeItems(world, random, level, distances) {
  const count = level;
  const candidates = world.cells
    .filter((cell) => cell !== world.start && cell !== world.exit)
    .sort((left, right) => distances[right.index] - distances[left.index]);
  const keys = [];
  const keyBands = [0.42, 0.64, 0.84];
  for (let index = 0; index < count; index++) {
    const band = keyBands[index];
    const target = distances[world.exit.index] * band;
    const pool = candidates.filter((cell) => !keys.includes(cell) && Math.abs(distances[cell.index] - target) < 9);
    const options = pool.length ? pool : candidates.filter((cell) => !keys.includes(cell));
    const choice = options[Math.floor(random() * Math.min(options.length, 8))];
    keys.push(choice);
    choice.key = true;
  }

  const traps = [];
  const trapCount = level + 1;
  while (traps.length < trapCount) {
    const candidate = world.cells[Math.floor(random() * world.cells.length)];
    if (candidate !== world.start && candidate !== world.exit && !candidate.key && !traps.includes(candidate)) {
      candidate.trap = true;
      traps.push(candidate);
    }
  }
  return { keys, traps };
}

export function createWorld(level, seed) {
  const random = makeRandom(seed + level * 9709);
  const world = {
    width: GRID_WIDTH,
    height: GRID_HEIGHT,
    cells: Array.from({ length: GRID_WIDTH * GRID_HEIGHT }, (_, index) => ({
      index,
      x: index % GRID_WIDTH,
      y: Math.floor(index / GRID_WIDTH),
      walls: [true, true, true, true],
      gates: [null, null, null, null],
      discovered: false,
      key: false,
      trap: false,
      trapTriggered: false,
    })),
    gates: [],
    level,
  };
  world.start = world.cells[0];

  const visited = new Set([world.start.index]);
  const stack = [world.start];
  while (stack.length) {
    const current = stack[stack.length - 1];
    const choices = DIRECTIONS
      .map((direction) => ({ direction, next: cellAt(world, current.x + direction.x, current.y + direction.y) }))
      .filter(({ next }) => next && !visited.has(next.index));
    if (!choices.length) {
      stack.pop();
      continue;
    }
    const { direction, next } = choices[Math.floor(random() * choices.length)];
    current.walls[direction.wall] = false;
    next.walls[direction.opposite] = false;
    visited.add(next.index);
    stack.push(next);
  }

  const distances = Array(world.cells.length).fill(-1);
  const queue = [world.start];
  distances[world.start.index] = 0;
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const current = queue[cursor];
    for (const direction of DIRECTIONS) {
      const next = cellAt(world, current.x + direction.x, current.y + direction.y);
      if (next && !current.walls[direction.wall] && distances[next.index] < 0) {
        distances[next.index] = distances[current.index] + 1;
        queue.push(next);
      }
    }
  }
  world.exit = world.cells.reduce((farthest, cell) => distances[cell.index] > distances[farthest.index] ? cell : farthest, world.start);
  const items = placeItems(world, random, level, distances);
  world.keys = items.keys;
  world.traps = items.traps;

  const gateCandidates = [];
  for (const cell of world.cells) {
    for (const direction of [DIRECTIONS[1], DIRECTIONS[2]]) {
      const next = cellAt(world, cell.x + direction.x, cell.y + direction.y);
      if (next && cell.walls[direction.wall] && next.walls[direction.opposite]) gateCandidates.push({ cell, next, direction });
    }
  }
  for (let index = 0; index < level + 2 && gateCandidates.length; index++) {
    const choice = gateCandidates.splice(Math.floor(random() * gateCandidates.length), 1)[0];
    const gate = { a: choice.cell, b: choice.next, dir: choice.direction, open: false };
    choice.cell.gates[choice.direction.wall] = gate;
    choice.next.gates[choice.direction.opposite] = gate;
    world.gates.push(gate);
  }

  world.distances = distances;
  return world;
}

export function revealAround(world, center, radius = 2) {
  for (let y = Math.max(0, center.y - radius); y <= Math.min(world.height - 1, center.y + radius); y++) {
    for (let x = Math.max(0, center.x - radius); x <= Math.min(world.width - 1, center.x + radius); x++) {
      if (Math.abs(x - center.x) + Math.abs(y - center.y) <= radius + 1) cellAt(world, x, y).discovered = true;
    }
  }
}

export function updateGates(world, elapsed) {
  const cycle = Math.floor(elapsed / 24);
  const warning = 24 - (elapsed % 24);
  for (const gate of world.gates) gate.open = cycle % 2 === 1;
  return warning;
}

export function neighborCell(world, cell, direction) {
  return cellAt(world, cell.x + direction.x, cell.y + direction.y);
}

export function canCross(cell, direction) {
  return !cell.walls[direction.wall] || Boolean(cell.gates[direction.wall]?.open);
}

export function findPath(world, start, target, knownOnly = false) {
  if (!target) return [];
  const previous = new Map([[start.index, null]]);
  const queue = [start];
  for (let cursor = 0; cursor < queue.length && !previous.has(target.index); cursor++) {
    const current = queue[cursor];
    for (const direction of DIRECTIONS) {
      const next = neighborCell(world, current, direction);
      if (!next || previous.has(next.index) || !canCross(current, direction) || (knownOnly && !next.discovered)) continue;
      previous.set(next.index, current.index);
      queue.push(next);
    }
  }
  if (!previous.has(target.index)) return [];
  const path = [];
  let index = target.index;
  while (index !== start.index) {
    path.push(world.cells[index]);
    index = previous.get(index);
  }
  return path.reverse();
}

export function stageExploration(world, current, fraction = 0.68) {
  const ordered = [...world.cells].sort((left, right) => world.distances[left.index] - world.distances[right.index]);
  const revealedCount = Math.floor(ordered.length * fraction);
  for (let index = 0; index < revealedCount; index++) ordered[index].discovered = true;
  revealAround(world, current, 2);
}
