import { createRng, hashInts } from './prng.js';
import { getDifficultyById, getShapeById, isInsideShape } from './shapes.js';

/**
 * Unified Graph-Based Procedural Maze Generator
 * Supports 3 topologies:
 *  - 'grid'  : Square grid with arbitrary silhouette masks (rect, heart, star, dino, butterfly, castle)
 *  - 'polar' : Concentric polar ring maze (circle / snail)
 *  - 'hex'   : Hexagonal honeycomb maze (hex / bee)
 *
 * Every generated maze returns the same unified interface:
 *  - cells: Array<{ id, cx, cy, radius, polygon?, neighbors: number[], open: Set<number> }>
 *  - walls: Array<{ type: 'line'|'arc', isOuter: boolean, seed: number, ... }>
 *  - startId, goalId
 *  - solutionPath: number[]
 *  - cellByPoint(x, y): number (-1 if none)
 *  - bounds: { minX, maxX, minY, maxY, width, height }
 *  - cellSize: number (nominal corridor width in world units)
 */

export function generateMaze(shapeId, difficultyId, seed) {
  const shape = getShapeById(shapeId);
  const diff = getDifficultyById(difficultyId);
  const rng = createRng(seed);

  let raw;
  if (shape.topology === 'polar') {
    raw = buildPolarTopology(diff, seed);
  } else if (shape.topology === 'hex') {
    raw = buildHexTopology(diff, seed);
  } else {
    raw = buildGridTopology(shape, diff, seed);
  }

  // Carve spanning tree using Growing Tree algorithm
  carveGrowingTree(raw.cells, rng, diff.newestWeight);

  // Pick Start and Goal for maximum fun & path length
  let startId;
  let goalId;
  if (shape.topology === 'polar') {
    // Goal at cozy center cell 0, Start at farthest outer-ring cell
    goalId = 0;
    const distFromCenter = bfsDistances(raw.cells, goalId);
    let bestId = raw.outerRingIds[0];
    let bestDist = -1;
    for (const cid of raw.outerRingIds) {
      if (distFromCenter[cid] > bestDist) {
        bestDist = distFromCenter[cid];
        bestId = cid;
      }
    }
    startId = bestId;
  } else {
    // 2-pass BFS tree diameter: guarantees longest possible Start -> Goal path inside the shape!
    const firstNode = raw.cells[0].id;
    const d1 = bfsDistances(raw.cells, firstNode);
    let farA = firstNode;
    for (const c of raw.cells) {
      if (d1[c.id] > d1[farA]) farA = c.id;
    }
    const d2 = bfsDistances(raw.cells, farA);
    let farB = farA;
    for (const c of raw.cells) {
      if (d2[c.id] > d2[farB]) farB = c.id;
    }
    // Orient Start on the left/bottom or top consistently for visual appeal
    const cellA = raw.cells[farA];
    const cellB = raw.cells[farB];
    if (cellA.cx <= cellB.cx) {
      startId = farA;
      goalId = farB;
    } else {
      startId = farB;
      goalId = farA;
    }
  }

  const solutionPath = findShortestPath(raw.cells, startId, goalId);

  // Build final visible walls list (only closed edges + outer boundaries)
  const walls = raw.buildWalls();

  // Order walls nicely for the live "parent sketching the maze" animation:
  // Outer outline walls draw first, then interior walls sweep gently across!
  const outerWalls = walls.filter((w) => w.isOuter);
  const innerWalls = walls.filter((w) => !w.isOuter);
  innerWalls.sort((a, b) => (a.sortKey ?? 0) - (b.sortKey ?? 0));
  const orderedWalls = [...outerWalls, ...innerWalls];

  return {
    shapeId: shape.id,
    difficultyId: diff.id,
    seed,
    topology: shape.topology,
    cells: raw.cells,
    walls: orderedWalls,
    startId,
    goalId,
    solutionPath,
    cellByPoint: raw.cellByPoint,
    bounds: raw.bounds,
    cellSize: raw.cellSize,
  };
}

/* ---------- Graph Algorithms ---------- */

function carveGrowingTree(cells, rng, newestWeight) {
  const n = cells.length;
  const visited = new Uint8Array(n);
  const active = [];

  const startIdx = Math.floor(rng() * n);
  visited[startIdx] = 1;
  active.push(startIdx);

  while (active.length > 0) {
    const pickNewest = rng() < newestWeight;
    const activeIdx = pickNewest
      ? active.length - 1
      : Math.floor(rng() * active.length);
    const currentId = active[activeIdx];
    const cell = cells[currentId];

    // Collect unvisited neighbors
    const unvisited = [];
    for (const nbId of cell.neighbors) {
      if (!visited[nbId]) unvisited.push(nbId);
    }

    if (unvisited.length > 0) {
      const nextId = unvisited[Math.floor(rng() * unvisited.length)];
      cell.open.add(nextId);
      cells[nextId].open.add(currentId);
      visited[nextId] = 1;
      active.push(nextId);
    } else {
      // Remove from active list
      active[activeIdx] = active[active.length - 1];
      active.pop();
    }
  }
}

function bfsDistances(cells, startId) {
  const dist = new Int32Array(cells.length).fill(-1);
  const queue = [startId];
  dist[startId] = 0;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const nextDist = dist[cur] + 1;
    for (const nb of cells[cur].open) {
      if (dist[nb] === -1) {
        dist[nb] = nextDist;
        queue.push(nb);
      }
    }
  }
  return dist;
}

export function findShortestPath(cells, fromId, toId) {
  if (fromId === toId) return [fromId];
  const prev = new Int32Array(cells.length).fill(-1);
  const queue = [fromId];
  prev[fromId] = fromId;
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === toId) break;
    for (const nb of cells[cur].open) {
      if (prev[nb] === -1) {
        prev[nb] = cur;
        queue.push(nb);
      }
    }
  }

  if (prev[toId] === -1) return [];
  const path = [];
  let cur = toId;
  while (cur !== fromId) {
    path.push(cur);
    cur = prev[cur];
  }
  path.push(fromId);
  path.reverse();
  return path;
}

/* ---------- 1. Square Grid + Silhouette Mask Topology ---------- */

function buildGridTopology(shape, diff, seed) {
  const isMasked = shape.id !== 'rect';
  const baseRows = isMasked ? Math.max(diff.gridBase, diff.maskMinGrid) : diff.gridBase;
  const rows = Math.round(baseRows * (shape.gridScale || 1));
  const cols = Math.round(rows * shape.aspect);

  // Build active mask
  const activeGrid = Array.from({ length: rows }, () => new Uint8Array(cols));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nx = ((c + 0.5) / cols) * 2 - 1;
      const ny = ((r + 0.5) / rows) * 2 - 1;
      if (isInsideShape(shape.id, nx, ny)) {
        activeGrid[r][c] = 1;
      }
    }
  }

  // Keep ONLY the largest 4-connected component so zero unreachable islands exist
  keepLargestComponent(activeGrid, rows, cols);

  const cellSize = 1;
  const idGrid = Array.from({ length: rows }, () => new Int32Array(cols).fill(-1));
  const cells = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!activeGrid[r][c]) continue;
      const id = cells.length;
      idGrid[r][c] = id;
      cells.push({
        id,
        row: r,
        col: c,
        cx: (c + 0.5) * cellSize,
        cy: (r + 0.5) * cellSize,
        radius: cellSize * 0.5,
        neighbors: [],
        open: new Set(),
      });
    }
  }

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (const cell of cells) {
    for (const [dr, dc] of dirs) {
      const nr = cell.row + dr;
      const nc = cell.col + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && idGrid[nr][nc] !== -1) {
        cell.neighbors.push(idGrid[nr][nc]);
      }
    }
  }

  // Compute tight bounds of active cells
  let minC = cols;
  let maxC = 0;
  let minR = rows;
  let maxR = 0;
  for (const cell of cells) {
    if (cell.col < minC) minC = cell.col;
    if (cell.col > maxC) maxC = cell.col;
    if (cell.row < minR) minR = cell.row;
    if (cell.row > maxR) maxR = cell.row;
  }

  const bounds = {
    minX: minC * cellSize,
    maxX: (maxC + 1) * cellSize,
    minY: minR * cellSize,
    maxY: (maxR + 1) * cellSize,
    width: (maxC - minC + 1) * cellSize,
    height: (maxR - minR + 1) * cellSize,
  };

  function cellByPoint(x, y) {
    const c = Math.floor(x / cellSize);
    const r = Math.floor(y / cellSize);
    if (r >= 0 && r < rows && c >= 0 && c < cols && idGrid[r][c] !== -1) {
      return idGrid[r][c];
    }
    return -1;
  }

  function buildWalls() {
    const walls = [];
    const seen = new Set();

    function addWall(x1, y1, x2, y2, isOuter) {
      const key =
        x1 < x2 || (x1 === x2 && y1 < y2)
          ? `${x1},${y1}-${x2},${y2}`
          : `${x2},${y2}-${x1},${y1}`;
      if (seen.has(key)) return;
      seen.add(key);
      walls.push({
        type: 'line',
        x1,
        y1,
        x2,
        y2,
        isOuter,
        seed: hashInts(Math.round(x1 * 17 + y1 * 31), Math.round(x2 * 13 + y2 * 29), seed),
        sortKey: (y1 + y2) * 0.5 + (x1 + x2) * 0.15,
      });
    }

    for (const cell of cells) {
      const { row: r, col: c } = cell;
      const x0 = c * cellSize;
      const y0 = r * cellSize;
      const x1 = x0 + cellSize;
      const y1 = y0 + cellSize;

      // Top
      const topId = r > 0 ? idGrid[r - 1][c] : -1;
      if (topId === -1) addWall(x0, y0, x1, y0, true);
      else if (!cell.open.has(topId)) addWall(x0, y0, x1, y0, false);

      // Bottom
      const botId = r < rows - 1 ? idGrid[r + 1][c] : -1;
      if (botId === -1) addWall(x0, y1, x1, y1, true);
      else if (!cell.open.has(botId)) addWall(x0, y1, x1, y1, false);

      // Left
      const leftId = c > 0 ? idGrid[r][c - 1] : -1;
      if (leftId === -1) addWall(x0, y0, x0, y1, true);
      else if (!cell.open.has(leftId)) addWall(x0, y0, x0, y1, false);

      // Right
      const rightId = c < cols - 1 ? idGrid[r][c + 1] : -1;
      if (rightId === -1) addWall(x1, y0, x1, y1, true);
      else if (!cell.open.has(rightId)) addWall(x1, y0, x1, y1, false);
    }

    return walls;
  }

  return { cells, bounds, cellSize, cellByPoint, buildWalls };
}

function keepLargestComponent(grid, rows, cols) {
  const visited = Array.from({ length: rows }, () => new Uint8Array(cols));
  let largest = [];

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!grid[r][c] || visited[r][c]) continue;
      const comp = [];
      const queue = [[r, c]];
      visited[r][c] = 1;
      let head = 0;
      while (head < queue.length) {
        const [cr, cc] = queue[head++];
        comp.push([cr, cc]);
        for (const [dr, dc] of dirs) {
          const nr = cr + dr;
          const nc = cc + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] && !visited[nr][nc]) {
            visited[nr][nc] = 1;
            queue.push([nr, nc]);
          }
        }
      }
      if (comp.length > largest.length) largest = comp;
    }
  }

  for (let r = 0; r < rows; r++) grid[r].fill(0);
  for (const [r, c] of largest) grid[r][c] = 1;
}

/* ---------- 2. Polar Concentric Ring Topology (Snail / Circle) ---------- */

function buildPolarTopology(diff, seed) {
  const numRings = diff.polarRings + 1; // Ring 0 (center) .. Ring polarRings
  const ringWidth = 1;
  const ringCounts = [1];

  for (let r = 1; r < numRings; r++) {
    if (r === 1) {
      ringCounts.push(6);
    } else {
      const prevCount = ringCounts[r - 1];
      const estimatedArc = (2 * Math.PI * r * ringWidth) / prevCount;
      ringCounts.push(estimatedArc >= 1.65 * ringWidth ? prevCount * 2 : prevCount);
    }
  }

  const ringStartId = [];
  const cells = [];

  // Ring 0: center cell
  ringStartId.push(0);
  cells.push({
    id: 0,
    ring: 0,
    sector: 0,
    cx: 0,
    cy: 0,
    radius: ringWidth * 0.85,
    neighbors: [],
    open: new Set(),
  });

  // Outer rings 1 .. numRings - 1
  for (let r = 1; r < numRings; r++) {
    ringStartId.push(cells.length);
    const count = ringCounts[r];
    const step = (2 * Math.PI) / count;
    const midR = (r + 0.5) * ringWidth;

    for (let i = 0; i < count; i++) {
      const a0 = i * step;
      const a1 = (i + 1) * step;
      const aMid = (a0 + a1) * 0.5;
      const id = cells.length;
      cells.push({
        id,
        ring: r,
        sector: i,
        a0,
        a1,
        cx: Math.cos(aMid) * midR,
        cy: Math.sin(aMid) * midR,
        radius: ringWidth * 0.48,
        neighbors: [],
        open: new Set(),
      });
    }
  }

  // Connect neighbors
  for (let r = 1; r < numRings; r++) {
    const count = ringCounts[r];
    const base = ringStartId[r];
    const prevCount = ringCounts[r - 1];
    const prevBase = ringStartId[r - 1];
    const ratio = count / prevCount;

    for (let i = 0; i < count; i++) {
      const id = base + i;
      const cwId = base + ((i + 1) % count);
      const ccwId = base + ((i - 1 + count) % count);
      cells[id].neighbors.push(cwId, ccwId);

      // Inward connection
      const parentSector = r === 1 ? 0 : Math.floor(i / ratio);
      const parentId = prevBase + parentSector;
      cells[id].neighbors.push(parentId);
      cells[parentId].neighbors.push(id);
    }
  }

  const outerRadius = numRings * ringWidth;
  const bounds = {
    minX: -outerRadius,
    maxX: outerRadius,
    minY: -outerRadius,
    maxY: outerRadius,
    width: outerRadius * 2,
    height: outerRadius * 2,
  };

  const outerRingIds = [];
  const lastBase = ringStartId[numRings - 1];
  for (let i = 0; i < ringCounts[numRings - 1]; i++) {
    outerRingIds.push(lastBase + i);
  }

  function cellByPoint(x, y) {
    const dist = Math.hypot(x, y);
    if (dist > outerRadius + ringWidth * 0.35) return -1;
    const r = Math.min(numRings - 1, Math.floor(dist / ringWidth));
    if (r === 0) return 0;
    let angle = Math.atan2(y, x);
    if (angle < 0) angle += 2 * Math.PI;
    const count = ringCounts[r];
    const sector = Math.floor((angle / (2 * Math.PI)) * count) % count;
    return ringStartId[r] + sector;
  }

  function buildWalls() {
    const walls = [];

    for (let r = 1; r < numRings; r++) {
      const count = ringCounts[r];
      const base = ringStartId[r];
      const prevCount = ringCounts[r - 1];
      const prevBase = ringStartId[r - 1];
      const ratio = count / prevCount;
      const innerR = r * ringWidth;
      const outerR = (r + 1) * ringWidth;

      for (let i = 0; i < count; i++) {
        const cell = cells[base + i];
        const cwId = base + ((i + 1) % count);

        // Clockwise radial wall at cell.a1
        if (!cell.open.has(cwId)) {
          walls.push({
            type: 'line',
            x1: Math.cos(cell.a1) * innerR,
            y1: Math.sin(cell.a1) * innerR,
            x2: Math.cos(cell.a1) * outerR,
            y2: Math.sin(cell.a1) * outerR,
            isOuter: false,
            seed: hashInts(r * 101 + i, 1, seed),
            sortKey: r + i * 0.02,
          });
        }

        // Inward arc wall at innerR
        const parentSector = r === 1 ? 0 : Math.floor(i / ratio);
        const parentId = prevBase + parentSector;
        if (!cell.open.has(parentId)) {
          walls.push({
            type: 'arc',
            cx: 0,
            cy: 0,
            r: innerR,
            a0: cell.a0,
            a1: cell.a1,
            isOuter: false,
            seed: hashInts(r * 101 + i, 2, seed),
            sortKey: r - 0.3 + i * 0.02,
          });
        }

        // Outermost boundary circle wall
        if (r === numRings - 1) {
          walls.push({
            type: 'arc',
            cx: 0,
            cy: 0,
            r: outerR,
            a0: cell.a0,
            a1: cell.a1,
            isOuter: true,
            seed: hashInts(r * 101 + i, 3, seed),
            sortKey: -1,
          });
        }
      }
    }

    return walls;
  }

  return { cells, bounds, cellSize: ringWidth, cellByPoint, buildWalls, outerRingIds };
}

/* ---------- 3. Hexagonal Honeycomb Topology ---------- */

// Pointy-top hex axial neighbor directions matching edge index d -> vertices (d, (d+1)%6)
// Vertices are at angles -30°, +30°, +90°, +150°, +210°, +270° (edge midpoint angles: 0°, 60°, 120°, 180°, 240°, 300°)
const HEX_DIRS = [
  [1, 0],   // edge 0: East (midpoint 0°)
  [0, 1],   // edge 1: South-East (midpoint 60°)
  [-1, 1],  // edge 2: South-West (midpoint 120°)
  [-1, 0],  // edge 3: West (midpoint 180°)
  [0, -1],  // edge 4: North-West (midpoint 240°)
  [1, -1],  // edge 5: North-East (midpoint 300°)
];

function hexVertex(cx, cy, size, idx) {
  const angle = ((60 * idx - 30) * Math.PI) / 180;
  return [cx + size * Math.cos(angle), cy + size * Math.sin(angle)];
}

function buildHexTopology(diff, seed) {
  const R = diff.hexRadius;
  const size = 1; // hex circumradius
  const sqrt3 = Math.sqrt(3);

  const coordMap = new Map();
  const cells = [];

  for (let q = -R; q <= R; q++) {
    const r1 = Math.max(-R, -q - R);
    const r2 = Math.min(R, -q + R);
    for (let r = r1; r <= r2; r++) {
      const id = cells.length;
      const cx = size * sqrt3 * (q + r * 0.5);
      const cy = size * 1.5 * r;
      coordMap.set(`${q},${r}`, id);
      cells.push({
        id,
        q,
        r,
        cx,
        cy,
        radius: size * 0.82,
        neighbors: [],
        open: new Set(),
      });
    }
  }

  for (const cell of cells) {
    for (const [dq, dr] of HEX_DIRS) {
      const nbId = coordMap.get(`${cell.q + dq},${cell.r + dr}`);
      if (nbId !== undefined) {
        cell.neighbors.push(nbId);
      }
    }
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const cell of cells) {
    for (let k = 0; k < 6; k++) {
      const [vx, vy] = hexVertex(cell.cx, cell.cy, size, k);
      if (vx < minX) minX = vx;
      if (vx > maxX) maxX = vx;
      if (vy < minY) minY = vy;
      if (vy > maxY) maxY = vy;
    }
  }

  const bounds = {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };

  function cellByPoint(x, y) {
    // Exact pointy-top pixel-to-axial conversion + cube rounding
    const fq = ((sqrt3 / 3) * x - (1 / 3) * y) / size;
    const fr = ((2 / 3) * y) / size;
    const fs = -fq - fr;

    let rq = Math.round(fq);
    let rr = Math.round(fr);
    let rs = Math.round(fs);

    const dq = Math.abs(rq - fq);
    const dr = Math.abs(rr - fr);
    const ds = Math.abs(rs - fs);

    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;

    const id = coordMap.get(`${rq},${rr}`);
    return id !== undefined ? id : -1;
  }

  function buildWalls() {
    const walls = [];
    const seen = new Set();

    for (const cell of cells) {
      for (let d = 0; d < 6; d++) {
        const [dq, dr] = HEX_DIRS[d];
        const nbId = coordMap.get(`${cell.q + dq},${cell.r + dr}`);
        const isOuter = nbId === undefined;
        if (!isOuter && cell.open.has(nbId)) continue;

        if (!isOuter) {
          const edgeKey = cell.id < nbId ? `${cell.id}-${nbId}` : `${nbId}-${cell.id}`;
          if (seen.has(edgeKey)) continue;
          seen.add(edgeKey);
        }

        const [x1, y1] = hexVertex(cell.cx, cell.cy, size, d);
        const [x2, y2] = hexVertex(cell.cx, cell.cy, size, (d + 1) % 6);
        walls.push({
          type: 'line',
          x1,
          y1,
          x2,
          y2,
          isOuter,
          seed: hashInts(cell.id * 11 + d, isOuter ? 99 : nbId, seed),
          sortKey: (y1 + y2) * 0.5 + (x1 + x2) * 0.15,
        });
      }
    }

    return walls;
  }

  return { cells, bounds, cellSize: size * sqrt3, cellByPoint, buildWalls };
}
