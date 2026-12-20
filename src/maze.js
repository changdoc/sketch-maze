import { createRng, hashInts } from './prng.js';
import { getDifficultyById, getShapeById, isInsideShape } from './shapes.js';
import { DEAD_END_DOODLES, ISLAND_SPEECH, pickIslandTypes } from './island-art.js';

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

  // Pick a few well-spaced dead-end cells for tiny airy sketchbook doodles (flowers, stars, mushrooms...)
  const deadEndDoodles = pickDeadEndDoodles(
    raw.cells,
    startId,
    goalId,
    raw.cellSize,
    diff.id,
    rng
  );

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
    islands: raw.islands || [],
    deadEndDoodles,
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

function pickDeadEndDoodles(cells, startId, goalId, cellSize, diffId, rng) {
  const maxCount = diffId === 'easy' ? 3 : diffId === 'normal' ? 5 : diffId === 'hard' ? 7 : 9;
  const deadEnds = cells.filter(
    (c) => c.open.size === 1 && c.id !== startId && c.id !== goalId
  );

  // Shuffle deterministically
  for (let i = deadEnds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deadEnds[i], deadEnds[j]] = [deadEnds[j], deadEnds[i]];
  }

  const chosen = [];
  const minDist = cellSize * 2.4;
  for (const c of deadEnds) {
    if (chosen.length >= maxCount) break;
    const tooClose = chosen.some((p) => Math.hypot(c.cx - p.cx, c.cy - p.cy) < minDist);
    if (tooClose) continue;
    chosen.push({
      cellId: c.id,
      cx: c.cx,
      cy: c.cy,
      kind: DEAD_END_DOODLES[Math.floor(rng() * DEAD_END_DOODLES.length)],
    });
  }
  return chosen;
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

  // Preserve original outer shape mask BEFORE carving interior character islands
  const shapeMask = activeGrid.map((row) => Uint8Array.from(row));

  // Carve 1~4 interior "Character Islands" (Mazeverse-inspired picture pockets inside the maze!)
  const islandRng = createRng(seed ^ 0x9b31);
  const targetIslands =
    diff.id === 'easy' ? 1 : diff.id === 'normal' ? 2 : diff.id === 'hard' ? 3 : 4;
  const rawIslands = carveGridIslands(activeGrid, rows, cols, targetIslands, diff.id, islandRng);
  const islandTypes = pickIslandTypes(shape.id, rawIslands.length, islandRng);

  // Keep outer silhouette vertices crisp & true to shape; warp ONLY interior vertices for curvy paths!
  function isShapeCell(r, c) {
    return r >= 0 && r < rows && c >= 0 && c < cols && shapeMask[r][c] === 1;
  }

  function isOuterCorner(c, r) {
    // True outer silhouette corners stay crisp; interior & island corners flow smoothly!
    return !(
      isShapeCell(r - 1, c - 1) &&
      isShapeCell(r - 1, c) &&
      isShapeCell(r, c - 1) &&
      isShapeCell(r, c)
    );
  }

  const phaseRng = createRng(seed ^ 0x41a7);
  const p1 = phaseRng() * Math.PI * 2;
  const p2 = phaseRng() * Math.PI * 2;
  const p3 = phaseRng() * Math.PI * 2;
  const p4 = phaseRng() * Math.PI * 2;
  const vertexCache = new Map();

  function warpVertex(c, r) {
    const key = `${c},${r}`;
    const hit = vertexCache.get(key);
    if (hit) return hit;

    if (isOuterCorner(c, r)) {
      const pt = [c * cellSize, r * cellSize];
      vertexCache.set(key, pt);
      return pt;
    }

    // Gentle low-frequency flowing wave across interior paths
    const waveX = Math.sin(r * 0.68 + p1) * 0.17 + Math.cos((c + r) * 0.42 + p2) * 0.08;
    const waveY = Math.cos(c * 0.68 + p3) * 0.17 + Math.sin((c - r) * 0.42 + p4) * 0.08;

    // Subtle per-corner organic hand irregularity
    const vrng = createRng(hashInts(c * 73 + 17, r * 139 + 31, seed));
    const jitX = (vrng() - 0.5) * 0.18;
    const jitY = (vrng() - 0.5) * 0.18;

    // Strictly bounded so no two adjacent grid corners can ever cross or pinch a corridor!
    const dx = Math.max(-0.26, Math.min(0.26, waveX + jitX));
    const dy = Math.max(-0.26, Math.min(0.26, waveY + jitY));
    const pt = [(c + dx) * cellSize, (r + dy) * cellSize];
    vertexCache.set(key, pt);
    return pt;
  }

  const cellSize = 1;
  const idGrid = Array.from({ length: rows }, () => new Int32Array(cols).fill(-1));
  const cells = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!activeGrid[r][c]) continue;
      const id = cells.length;
      idGrid[r][c] = id;
      const tl = warpVertex(c, r);
      const tr = warpVertex(c + 1, r);
      const br = warpVertex(c + 1, r + 1);
      const bl = warpVertex(c, r + 1);
      const cx = (tl[0] + tr[0] + br[0] + bl[0]) * 0.25;
      const cy = (tl[1] + tr[1] + br[1] + bl[1]) * 0.25;
      cells.push({
        id,
        row: r,
        col: c,
        cx,
        cy,
        quad: [tl, tr, br, bl],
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

  // Compute tight bounds of warped active cells
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const cell of cells) {
    for (const [qx, qy] of cell.quad) {
      if (qx < minX) minX = qx;
      if (qx > maxX) maxX = qx;
      if (qy < minY) minY = qy;
      if (qy > maxY) maxY = qy;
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

  function pointInQuad(px, py, quad) {
    let inside = false;
    for (let i = 0, j = 3; i < 4; j = i++) {
      const xi = quad[i][0];
      const yi = quad[i][1];
      const xj = quad[j][0];
      const yj = quad[j][1];
      const intersect =
        yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function cellByPoint(x, y) {
    const c0 = Math.floor(x / cellSize);
    const r0 = Math.floor(y / cellSize);
    let nearestId = -1;
    let nearestDistSq = (cellSize * 0.72) ** 2;

    for (let dr = -1; dr <= 1; dr++) {
      const r = r0 + dr;
      if (r < 0 || r >= rows) continue;
      for (let dc = -1; dc <= 1; dc++) {
        const c = c0 + dc;
        if (c < 0 || c >= cols) continue;
        const cid = idGrid[r][c];
        if (cid === -1) continue;
        const cell = cells[cid];
        if (pointInQuad(x, y, cell.quad)) return cid;
        const dx = x - cell.cx;
        const dy = y - cell.cy;
        const dSq = dx * dx + dy * dy;
        if (dSq < nearestDistSq) {
          nearestDistSq = dSq;
          nearestId = cid;
        }
      }
    }
    return nearestId;
  }

  // Boundary cells for Start/Goal = ONLY cells on the true outer silhouette (never interior island edges!)
  const boundaryIds = cells
    .filter(
      (cell) =>
        !isShapeCell(cell.row - 1, cell.col) ||
        !isShapeCell(cell.row + 1, cell.col) ||
        !isShapeCell(cell.row, cell.col - 1) ||
        !isShapeCell(cell.row, cell.col + 1)
    )
    .map((c) => c.id);

  // Build final Organic Polyomino Island descriptors (with warped quads, main 2x2 core, extra lobe centers & adjacent playable cells!)
  const islands = rawIslands.map((isl, idx) => {
    const type = islandTypes[idx % islandTypes.length] || 'cloud';

    // Core 2x2 bounding box for main character artwork
    const coreCorners = [
      warpVertex(isl.coreC, isl.coreR),
      warpVertex(isl.coreC + 2, isl.coreR),
      warpVertex(isl.coreC + 2, isl.coreR + 2),
      warpVertex(isl.coreC, isl.coreR + 2),
    ];
    let minCX = Infinity,
      maxCX = -Infinity,
      minCY = Infinity,
      maxCY = -Infinity;
    for (const [px, py] of coreCorners) {
      if (px < minCX) minCX = px;
      if (px > maxCX) maxCX = px;
      if (py < minCY) minCY = py;
      if (py > maxCY) maxCY = py;
    }

    // All cell quads inside this organic blob (for soft seamless watercolor wash)
    const cellQuads = [];
    const lobeCenters = [];
    const adjSet = new Set();
    const dirs4 = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];

    for (const [r, c] of isl.cells) {
      const q = [
        warpVertex(c, r),
        warpVertex(c + 1, r),
        warpVertex(c + 1, r + 1),
        warpVertex(c, r + 1),
      ];
      cellQuads.push(q);

      const isCore =
        r >= isl.coreR && r < isl.coreR + 2 && c >= isl.coreC && c < isl.coreC + 2;
      if (!isCore) {
        lobeCenters.push([
          (q[0][0] + q[1][0] + q[2][0] + q[3][0]) * 0.25,
          (q[0][1] + q[1][1] + q[2][1] + q[3][1]) * 0.25,
        ]);
      }

      for (const [dr, dc] of dirs4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && idGrid[nr][nc] !== -1) {
          adjSet.add(idGrid[nr][nc]);
        }
      }
    }

    return {
      id: idx,
      type,
      speech: ISLAND_SPEECH[type] || '힘내!',
      cx: (minCX + maxCX) * 0.5,
      cy: (minCY + maxCY) * 0.5,
      width: maxCX - minCX,
      height: maxCY - minCY,
      cellQuads,
      lobeCenters,
      adjacentCellIds: adjSet,
    };
  });

  function buildWalls(startId, goalId) {
    const walls = [];
    const seen = new Set();

    function addWall(c1, r1, c2, r2, isOuter, cellId = -1, outNx = 0, outNy = 0) {
      const k1 = `${c1},${r1}`;
      const k2 = `${c2},${r2}`;
      const key = k1 < k2 ? `${k1}-${k2}` : `${k2}-${k1}`;
      if (seen.has(key)) return;
      seen.add(key);

      const [x1, y1] = warpVertex(c1, r1);
      const [x2, y2] = warpVertex(c2, r2);
      walls.push({
        type: 'line',
        v1: k1,
        v2: k2,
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
        seed: hashInts(c1 * 17 + r1 * 31, c2 * 13 + r2 * 29, seed),
        sortKey: (y1 + y2) * 0.5 + (x1 + x2) * 0.15,
      });
    }

    for (const cell of cells) {
      const { row: r, col: c } = cell;

      // Top
      const topId = r > 0 ? idGrid[r - 1][c] : -1;
      if (topId === -1) {
        const trueOuter = !isShapeCell(r - 1, c);
        addWall(c, r, c + 1, r, trueOuter, trueOuter ? cell.id : -1, 0, -1);
      } else if (!cell.open.has(topId)) {
        addWall(c, r, c + 1, r, false);
      }

      // Bottom
      const botId = r < rows - 1 ? idGrid[r + 1][c] : -1;
      if (botId === -1) {
        const trueOuter = !isShapeCell(r + 1, c);
        addWall(c, r + 1, c + 1, r + 1, trueOuter, trueOuter ? cell.id : -1, 0, 1);
      } else if (!cell.open.has(botId)) {
        addWall(c, r + 1, c + 1, r + 1, false);
      }

      // Left
      const leftId = c > 0 ? idGrid[r][c - 1] : -1;
      if (leftId === -1) {
        const trueOuter = !isShapeCell(r, c - 1);
        addWall(c, r, c, r + 1, trueOuter, trueOuter ? cell.id : -1, -1, 0);
      } else if (!cell.open.has(leftId)) {
        addWall(c, r, c, r + 1, false);
      }

      // Right
      const rightId = c < cols - 1 ? idGrid[r][c + 1] : -1;
      if (rightId === -1) {
        const trueOuter = !isShapeCell(r, c + 1);
        addWall(c + 1, r, c + 1, r + 1, trueOuter, trueOuter ? cell.id : -1, 1, 0);
      } else if (!cell.open.has(rightId)) {
        addWall(c + 1, r, c + 1, r + 1, false);
      }
    }

    const startGate = openBestOuterGate(walls, startId, [-0.78, -0.62]);
    const goalGate = openBestOuterGate(walls, goalId, [0.78, 0.62]);
    return { walls, startGate, goalGate };
  }

  return { cells, bounds, cellSize, cellByPoint, buildWalls, boundaryIds, islands };
}

function carveGridIslands(activeGrid, rows, cols, targetCount, diffId, rng) {
  const placed = [];
  const maxExtraLobes = diffId === 'easy' ? 1 : diffId === 'normal' ? 2 : 3;

  function canCarveCell(r, c, currentBlobSet) {
    if (r < 1 || r >= rows - 1 || c < 1 || c >= cols - 1) return false;
    if (!activeGrid[r][c]) return false;
    // Keep 1-cell active corridor ring around the blob (cells already in THIS blob are fine!)
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = r + dr;
        const nc = c + dc;
        if (!activeGrid[nr][nc] && !currentBlobSet.has(`${nr},${nc}`)) {
          return false;
        }
      }
    }
    return true;
  }

  for (let attempt = 0; attempt < targetCount; attempt++) {
    const candidates = [];
    for (let r0 = 1; r0 <= rows - 3; r0++) {
      for (let c0 = 1; c0 <= cols - 3; c0++) {
        // Require full 1-cell active ring around the 2x2 core
        let ok = true;
        for (let r = r0 - 1; r <= r0 + 2 && ok; r++) {
          for (let c = c0 - 1; c <= c0 + 2; c++) {
            if (!activeGrid[r][c]) {
              ok = false;
              break;
            }
          }
        }
        if (!ok) continue;

        const cx = c0 + 1;
        const cy = r0 + 1;
        let tooClose = false;
        for (const p of placed) {
          if (Math.hypot(cx - (p.coreC + 1), cy - (p.coreR + 1)) < 4.5) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) candidates.push({ r0, c0 });
      }
    }

    if (candidates.length === 0) break;

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    let chosenCore = null;
    const maxCheck = Math.min(candidates.length, 24);
    for (let i = 0; i < maxCheck; i++) {
      const cand = candidates[i];
      for (let r = cand.r0; r < cand.r0 + 2; r++) {
        for (let c = cand.c0; c < cand.c0 + 2; c++) activeGrid[r][c] = 0;
      }
      if (isGridConnected(activeGrid, rows, cols)) {
        chosenCore = cand;
        break;
      }
      for (let r = cand.r0; r < cand.r0 + 2; r++) {
        for (let c = cand.c0; c < cand.c0 + 2; c++) activeGrid[r][c] = 1;
      }
    }

    if (!chosenCore) break;

    // Organically grow 1..maxExtraLobes asymmetric lobe cells so the pocket is NEVER a rigid box!
    const blobCells = [
      [chosenCore.r0, chosenCore.c0],
      [chosenCore.r0, chosenCore.c0 + 1],
      [chosenCore.r0 + 1, chosenCore.c0],
      [chosenCore.r0 + 1, chosenCore.c0 + 1],
    ];
    const blobSet = new Set(blobCells.map(([r, c]) => `${r},${c}`));
    const desiredLobes = 1 + Math.floor(rng() * maxExtraLobes);
    const dirs4 = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];

    for (let l = 0; l < desiredLobes; l++) {
      const frontier = [];
      for (const [r, c] of blobCells) {
        for (const [dr, dc] of dirs4) {
          const nr = r + dr;
          const nc = c + dc;
          const k = `${nr},${nc}`;
          if (!blobSet.has(k) && canCarveCell(nr, nc, blobSet)) {
            frontier.push([nr, nc]);
          }
        }
      }
      if (frontier.length === 0) break;
      // Pick a random valid lobe cell that keeps the maze 100% connected
      for (let tries = 0; tries < 6 && frontier.length > 0; tries++) {
        const pickIdx = Math.floor(rng() * frontier.length);
        const [lr, lc] = frontier.splice(pickIdx, 1)[0];
        activeGrid[lr][lc] = 0;
        if (isGridConnected(activeGrid, rows, cols)) {
          blobCells.push([lr, lc]);
          blobSet.add(`${lr},${lc}`);
          break;
        }
        activeGrid[lr][lc] = 1;
      }
    }

    placed.push({ coreR: chosenCore.r0, coreC: chosenCore.c0, cells: blobCells });
  }

  return placed;
}

function isGridConnected(grid, rows, cols) {
  let total = 0;
  let sr = -1;
  let sc = -1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c]) {
        total++;
        if (sr === -1) {
          sr = r;
          sc = c;
        }
      }
    }
  }
  if (total === 0) return false;
  const visited = Array.from({ length: rows }, () => new Uint8Array(cols));
  const queue = [[sr, sc]];
  visited[sr][sc] = 1;
  let head = 0;
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  while (head < queue.length) {
    const [r, c] = queue[head++];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] && !visited[nr][nc]) {
        visited[nr][nc] = 1;
        queue.push([nr, nc]);
      }
    }
  }
  return head === total;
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
  const numRings = diff.polarRings + 1; // Ring 0 (center island) .. Ring polarRings
  const ringWidth = 1;
  const ringCounts = [0]; // Ring 0 is carved out as a cozy center Character Island!

  for (let r = 1; r < numRings; r++) {
    if (r === 1) {
      ringCounts.push(6);
    } else {
      const prevCount = ringCounts[r - 1];
      const estimatedArc = (2 * Math.PI * r * ringWidth) / prevCount;
      ringCounts.push(estimatedArc >= 1.65 * ringWidth ? prevCount * 2 : prevCount);
    }
  }

  const ringStartId = [-1];
  const cells = [];

  // Playable rings 1 .. numRings - 1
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

    for (let i = 0; i < count; i++) {
      const id = base + i;
      const cwId = base + ((i + 1) % count);
      const ccwId = base + ((i - 1 + count) % count);
      cells[id].neighbors.push(cwId, ccwId);

      // Inward connection (only for rings >= 2; ring 1 wraps around the center island!)
      if (r >= 2) {
        const prevCount = ringCounts[r - 1];
        const prevBase = ringStartId[r - 1];
        const ratio = count / prevCount;
        const parentSector = Math.floor(i / ratio);
        const parentId = prevBase + parentSector;
        cells[id].neighbors.push(parentId);
        cells[parentId].neighbors.push(id);
      }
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

  // Cozy circular Character Island right in the center!
  const islandRng = createRng(seed ^ 0x45c1);
  const centerType = pickIslandTypes('circle', 1, islandRng)[0] || 'sun';
  const ring1Adj = new Set();
  for (let i = 0; i < ringCounts[1]; i++) ring1Adj.add(ringStartId[1] + i);
  const islands = [
    {
      id: 0,
      type: centerType,
      speech: ISLAND_SPEECH[centerType] || '빙글빙글!',
      cx: 0,
      cy: 0,
      width: ringWidth * 1.9,
      height: ringWidth * 1.9,
      circleRadius: ringWidth,
      adjacentCellIds: ring1Adj,
    },
  ];

  function cellByPoint(x, y) {
    const dist = Math.hypot(x, y);
    if (dist < ringWidth * 0.95 || dist > outerRadius + ringWidth * 0.35) return -1;
    const r = Math.max(1, Math.min(numRings - 1, Math.floor(dist / ringWidth)));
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

        // Inward arc wall at innerR (always closed around center island for r === 1)
        let drawInward = r === 1;
        if (r >= 2) {
          const prevCount = ringCounts[r - 1];
          const prevBase = ringStartId[r - 1];
          const ratio = count / prevCount;
          const parentId = prevBase + Math.floor(i / ratio);
          drawInward = !cell.open.has(parentId);
        }
        if (drawInward) {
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
    islands,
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

  // Carve a cute central honeycomb Character Island (1 hex on Easy, 7-hex flower on Normal+)
  const carvedHexKeys = new Set(['0,0']);
  if (R >= 5) {
    for (const [dq, dr] of HEX_DIRS) carvedHexKeys.add(`${dq},${dr}`);
  }

  for (let q = -R; q <= R; q++) {
    const r1 = Math.max(-R, -q - R);
    const r2 = Math.min(R, -q + R);
    for (let r = r1; r <= r2; r++) {
      if (carvedHexKeys.has(`${q},${r}`)) continue;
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

  // Keep ONLY true outer hexagon boundary vertices crisp (not interior carved island!)
  function isInsideOuterHex(q, r) {
    return Math.abs(q) <= R && Math.abs(r) <= R && Math.abs(q + r) <= R;
  }

  const outerHexVertexKeys = new Set();
  for (const cell of cells) {
    for (let d = 0; d < 6; d++) {
      const [dq, dr] = HEX_DIRS[d];
      if (!isInsideOuterHex(cell.q + dq, cell.r + dr)) {
        for (const vi of [d, (d + 1) % 6]) {
          const [rx, ry] = hexVertex(cell.cx, cell.cy, size, vi);
          outerHexVertexKeys.add(`${Math.round(rx * 100)},${Math.round(ry * 100)}`);
        }
      }
    }
  }

  const phaseRng = createRng(seed ^ 0x73b9);
  const hp1 = phaseRng() * Math.PI * 2;
  const hp2 = phaseRng() * Math.PI * 2;
  const hexVertexCache = new Map();

  function warpedHexVertex(cx, cy, idx) {
    const [rawX, rawY] = hexVertex(cx, cy, size, idx);
    const key = `${Math.round(rawX * 100)},${Math.round(rawY * 100)}`;
    const hit = hexVertexCache.get(key);
    if (hit) return { key, pt: hit };
    if (outerHexVertexKeys.has(key)) {
      const pt = [rawX, rawY];
      hexVertexCache.set(key, pt);
      return { key, pt };
    }
    const wx = Math.sin(rawY * 0.55 + hp1) * 0.16;
    const wy = Math.cos(rawX * 0.55 + hp2) * 0.16;
    const pt = [rawX + wx, rawY + wy];
    hexVertexCache.set(key, pt);
    return { key, pt };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const cell of cells) {
    cell.hexVerts = [];
    let sumX = 0;
    let sumY = 0;
    for (let k = 0; k < 6; k++) {
      const { pt } = warpedHexVertex(cell.cx, cell.cy, k);
      cell.hexVerts.push(pt);
      sumX += pt[0];
      sumY += pt[1];
      if (pt[0] < minX) minX = pt[0];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[1] > maxY) maxY = pt[1];
    }
    cell.rawCx = cell.cx;
    cell.rawCy = cell.cy;
    cell.cx = sumX / 6;
    cell.cy = sumY / 6;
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
    // Undo approximate wave shift for accurate axial hit-testing
    const ux = x - Math.sin(y * 0.55 + hp1) * 0.14;
    const uy = y - Math.cos(x * 0.55 + hp2) * 0.14;
    const fq = ((sqrt3 / 3) * ux - (1 / 3) * uy) / size;
    const fr = ((2 / 3) * uy) / size;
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

  const boundaryIds = cells
    .filter((c) => {
      for (const [dq, dr] of HEX_DIRS) {
        if (!isInsideOuterHex(c.q + dq, c.r + dr)) return true;
      }
      return false;
    })
    .map((c) => c.id);

  const hexIslandRng = createRng(seed ^ 0x82f3);
  const hexType = pickIslandTypes('hex', 1, hexIslandRng)[0] || 'sun';
  const hexAdj = new Set();
  for (const c of cells) {
    for (const [dq, dr] of HEX_DIRS) {
      if (carvedHexKeys.has(`${c.q + dq},${c.r + dr}`)) hexAdj.add(c.id);
    }
  }
  const islandRadius = R >= 5 ? size * 2.25 : size * 0.92;
  const islands = [
    {
      id: 0,
      type: hexType,
      speech: ISLAND_SPEECH[hexType] || '윙윙 힘내!',
      cx: 0,
      cy: 0,
      width: islandRadius * 1.9,
      height: islandRadius * 1.9,
      circleRadius: islandRadius,
      adjacentCellIds: hexAdj,
    },
  ];

  function buildWalls(startId, goalId) {
    const walls = [];
    const seen = new Set();

    for (const cell of cells) {
      for (let d = 0; d < 6; d++) {
        const [dq, dr] = HEX_DIRS[d];
        const nq = cell.q + dq;
        const nr = cell.r + dr;
        const nbId = coordMap.get(`${nq},${nr}`);
        const isTrueOuter = !isInsideOuterHex(nq, nr);
        const isMissing = nbId === undefined;
        if (!isMissing && cell.open.has(nbId)) continue;

        if (!isMissing) {
          const edgeKey = cell.id < nbId ? `${cell.id}-${nbId}` : `${nbId}-${cell.id}`;
          if (seen.has(edgeKey)) continue;
          seen.add(edgeKey);
        }

        const vA = warpedHexVertex(cell.rawCx, cell.rawCy, d);
        const vB = warpedHexVertex(cell.rawCx, cell.rawCy, (d + 1) % 6);
        const [x1, y1] = vA.pt;
        const [x2, y2] = vB.pt;
        const midX = (x1 + x2) * 0.5;
        const midY = (y1 + y2) * 0.5;
        const outLen = Math.hypot(midX - cell.cx, midY - cell.cy) || 1;
        walls.push({
          type: 'line',
          v1: vA.key,
          v2: vB.key,
          x1,
          y1,
          x2,
          y2,
          isOuter: isTrueOuter,
          cellId: isTrueOuter ? cell.id : -1,
          midX,
          midY,
          outNx: (midX - cell.cx) / outLen,
          outNy: (midY - cell.cy) / outLen,
          seed: hashInts(cell.id * 11 + d, isMissing ? 99 : nbId, seed),
          sortKey: (y1 + y2) * 0.5 + (x1 + x2) * 0.15,
        });
      }
    }

    const startGate = openBestOuterGate(walls, startId, [-0.71, -0.71]);
    const goalGate = openBestOuterGate(walls, goalId, [0.71, 0.71]);
    return { walls, startGate, goalGate };
  }

  return { cells, bounds, cellSize: size * sqrt3, cellByPoint, buildWalls, boundaryIds, islands };
}
