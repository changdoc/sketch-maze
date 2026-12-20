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

  // Pick Start (outer top-left) and Goal (outer bottom-right) with maximum maze path length!
  const { startId, goalId } = pickOuterStartAndGoal(raw.cells, raw.boundaryIds, raw.bounds);

  const solutionPath = findShortestPath(raw.cells, startId, goalId);

  // Build final visible walls list (opening one outer doorway at Start and one at Goal!)
  const { walls, startGate, goalGate } = raw.buildWalls(startId, goalId);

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
    startGate,
    goalGate,
    solutionPath,
    cellByPoint: raw.cellByPoint,
    bounds: raw.bounds,
    cellSize: raw.cellSize,
  };
}

/**
 * Picks Start on the outer top-left edge and Goal on the outer bottom-right edge,
 * choosing the pair with the longest winding maze path between them.
 */
function pickOuterStartAndGoal(cells, boundaryIds, bounds) {
  const w = Math.max(1e-6, bounds.width);
  const h = Math.max(1e-6, bounds.height);

  const scored = boundaryIds.map((id) => {
    const c = cells[id];
    const nx = (c.cx - bounds.minX) / w;
    const ny = (c.cy - bounds.minY) / h;
    return {
      id,
      // Smaller = closer to top-left (0, 0)
      tlDist: nx + ny,
      // Smaller = closer to bottom-right (1, 1)
      brDist: (1 - nx) + (1 - ny),
    };
  });

  const k = Math.max(3, Math.min(6, Math.ceil(boundaryIds.length * 0.08)));
  const tlCandidates = [...scored].sort((a, b) => a.tlDist - b.tlDist).slice(0, k);
  const brCandidates = [...scored].sort((a, b) => a.brDist - b.brDist).slice(0, k);

  let bestStart = tlCandidates[0].id;
  let bestGoal = brCandidates[0].id;
  let bestScore = -Infinity;

  for (const s of tlCandidates) {
    const dists = bfsDistances(cells, s.id);
    for (const g of brCandidates) {
      if (s.id === g.id) continue;
      const pathLen = dists[g.id];
      // Strongly prefer long maze paths while gently rewarding crisp outer corners
      const cornerBonus = -(s.tlDist + g.brDist) * 2.5;
      const score = pathLen + cornerBonus;
      if (score > bestScore) {
        bestScore = score;
        bestStart = s.id;
        bestGoal = g.id;
      }
    }
  }

  return { startId: bestStart, goalId: bestGoal };
}

/**
 * Given a list of candidate outer walls for a gate cell, removes the single wall
 * facing most closely toward preferredDir [dx, dy] and returns its gate metadata.
 */
function openBestOuterGate(walls, gateCellId, preferredDir) {
  let bestIdx = -1;
  let bestDot = -Infinity;

  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    if (!w.isOuter || w.cellId !== gateCellId) continue;
    const dot = w.outNx * preferredDir[0] + w.outNy * preferredDir[1];
    if (dot > bestDot) {
      bestDot = dot;
      bestIdx = i;
    }
  }

  if (bestIdx === -1) return null;
  const [removed] = walls.splice(bestIdx, 1);
  return {
    x: removed.midX,
    y: removed.midY,
    nx: removed.outNx,
    ny: removed.outNy,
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

  const boundaryIds = cells.filter((c) => c.neighbors.length < 4).map((c) => c.id);

  function buildWalls(startId, goalId) {
    const walls = [];
    const seen = new Set();

    function addWall(x1, y1, x2, y2, isOuter, cellId = -1, outNx = 0, outNy = 0) {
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
        cellId,
        midX: (x1 + x2) * 0.5,
        midY: (y1 + y2) * 0.5,
        outNx,
        outNy,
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
      if (topId === -1) addWall(x0, y0, x1, y0, true, cell.id, 0, -1);
      else if (!cell.open.has(topId)) addWall(x0, y0, x1, y0, false);

      // Bottom
      const botId = r < rows - 1 ? idGrid[r + 1][c] : -1;
      if (botId === -1) addWall(x0, y1, x1, y1, true, cell.id, 0, 1);
      else if (!cell.open.has(botId)) addWall(x0, y1, x1, y1, false);

      // Left
      const leftId = c > 0 ? idGrid[r][c - 1] : -1;
      if (leftId === -1) addWall(x0, y0, x0, y1, true, cell.id, -1, 0);
      else if (!cell.open.has(leftId)) addWall(x0, y0, x0, y1, false);

      // Right
      const rightId = c < cols - 1 ? idGrid[r][c + 1] : -1;
      if (rightId === -1) addWall(x1, y0, x1, y1, true, cell.id, 1, 0);
      else if (!cell.open.has(rightId)) addWall(x1, y0, x1, y1, false);
    }

    const startGate = openBestOuterGate(walls, startId, [-0.78, -0.62]);
    const goalGate = openBestOuterGate(walls, goalId, [0.78, 0.62]);
    return { walls, startGate, goalGate };
  }

  return { cells, bounds, cellSize, cellByPoint, buildWalls, boundaryIds };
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

  function buildWalls(startId, goalId) {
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
          const aMid = (cell.a0 + cell.a1) * 0.5;
          const outNx = Math.cos(aMid);
          const outNy = Math.sin(aMid);
          walls.push({
            type: 'arc',
            cx: 0,
            cy: 0,
            r: outerR,
            a0: cell.a0,
            a1: cell.a1,
            isOuter: true,
            cellId: cell.id,
            midX: outNx * outerR,
            midY: outNy * outerR,
            outNx,
            outNy,
            seed: hashInts(r * 101 + i, 3, seed),
            sortKey: -1,
          });
        }
      }
    }

    const startGate = openBestOuterGate(walls, startId, [-0.71, -0.71]);
    const goalGate = openBestOuterGate(walls, goalId, [0.71, 0.71]);
    return { walls, startGate, goalGate };
  }

  return {
    cells,
    bounds,
    cellSize: ringWidth,
    cellByPoint,
    buildWalls,
    boundaryIds: outerRingIds,
  };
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

  const boundaryIds = cells.filter((c) => c.neighbors.length < 6).map((c) => c.id);

  function buildWalls(startId, goalId) {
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
        const midX = (x1 + x2) * 0.5;
        const midY = (y1 + y2) * 0.5;
        const outLen = Math.hypot(midX - cell.cx, midY - cell.cy) || 1;
        walls.push({
          type: 'line',
          x1,
          y1,
          x2,
          y2,
          isOuter,
          cellId: isOuter ? cell.id : -1,
          midX,
          midY,
          outNx: (midX - cell.cx) / outLen,
          outNy: (midY - cell.cy) / outLen,
          seed: hashInts(cell.id * 11 + d, isOuter ? 99 : nbId, seed),
          sortKey: (y1 + y2) * 0.5 + (x1 + x2) * 0.15,
        });
      }
    }

    const startGate = openBestOuterGate(walls, startId, [-0.71, -0.71]);
    const goalGate = openBestOuterGate(walls, goalId, [0.71, 0.71]);
    return { walls, startGate, goalGate };
  }

  return { cells, bounds, cellSize: size * sqrt3, cellByPoint, buildWalls, boundaryIds };
}
