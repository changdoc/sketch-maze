import { createRng } from './prng.js';
import { getShapeById } from './shapes.js';
import { ISLAND_TINT, drawDeadEndDoodle, drawIslandArt } from './island-art.js';

/**
 * Sketchbook Hand-Drawn Canvas Renderer
 * Renders warm toothy drawing paper, wobbly marker/pencil walls, textured crayon paths,
 * custom hand-drawn picture-book characters, doodles, hints, and celebration confetti.
 */
export class SketchRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 600;
    this.height = 500;

    // Offscreen caches
    this.paperCanvas = document.createElement('canvas');
    this.mazeCacheCanvas = document.createElement('canvas');
    this.mazeCacheValid = false;

    // Current viewport transform (world -> screen CSS px)
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    // Confetti & bump FX
    this.confetti = [];
    this.bumpFx = null; // { x, y, startedAt }
  }

  resize(cssWidth, cssHeight) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(200, Math.floor(cssWidth));
    this.height = Math.max(200, Math.floor(cssHeight));

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    this.buildPaperTexture();
    this.mazeCacheValid = false;
  }

  invalidateMazeCache() {
    this.mazeCacheValid = false;
  }

  computeTransform(maze) {
    const padX = clamp(this.width * 0.06, 34, 54);
    const padTop = clamp(this.height * 0.072, 38, 56);
    const padBottom = clamp(this.height * 0.075, 40, 58);
    const availW = Math.max(100, this.width - padX * 2);
    const availH = Math.max(100, this.height - padTop - padBottom);

    const sx = availW / maze.bounds.width;
    const sy = availH / maze.bounds.height;
    this.scale = Math.min(sx, sy);

    const drawW = maze.bounds.width * this.scale;
    const drawH = maze.bounds.height * this.scale;
    this.offsetX = (this.width - drawW) * 0.5 - maze.bounds.minX * this.scale;
    this.offsetY = padTop + (availH - drawH) * 0.5 - maze.bounds.minY * this.scale;
  }

  worldToScreen(wx, wy) {
    return [wx * this.scale + this.offsetX, wy * this.scale + this.offsetY];
  }

  screenToWorld(sx, sy) {
    return [(sx - this.offsetX) / this.scale, (sy - this.offsetY) / this.scale];
  }

  /* ---------- Paper Texture Cache ---------- */

  buildPaperTexture() {
    const c = this.paperCanvas;
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const ctx = c.getContext('2d');
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Warm ivory drawing paper gradient
    const grad = ctx.createRadialGradient(
      this.width * 0.48,
      this.height * 0.45,
      this.width * 0.1,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.78
    );
    grad.addColorStop(0, '#fffdf6');
    grad.addColorStop(0.75, '#fbf6e9');
    grad.addColorStop(1, '#f3ebd7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Procedural paper tooth grain (deterministic)
    const rng = createRng(90210);
    const speckleCount = Math.min(2600, Math.floor((this.width * this.height) / 140));
    for (let i = 0; i < speckleCount; i++) {
      const x = rng() * this.width;
      const y = rng() * this.height;
      const r = 0.4 + rng() * 1.1;
      const warm = rng() > 0.5;
      ctx.fillStyle = warm ? 'rgba(180, 155, 115, 0.065)' : 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(x, y, r, r);
    }

    // Subtle tiny paper fibers
    ctx.strokeStyle = 'rgba(170, 145, 110, 0.05)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 65; i++) {
      const x = rng() * this.width;
      const y = rng() * this.height;
      const len = 4 + rng() * 10;
      const ang = rng() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Faint hand-drawn sketchbook frame border
    ctx.save();
    ctx.strokeStyle = 'rgba(165, 148, 120, 0.22)';
    ctx.lineWidth = 1.2;
    const m = 10;
    this.strokeWobblyLine(ctx, m, m, this.width - m, m, 11, 1.4);
    this.strokeWobblyLine(ctx, this.width - m, m, this.width - m, this.height - m, 22, 1.4);
    this.strokeWobblyLine(ctx, this.width - m, this.height - m, m, this.height - m, 33, 1.4);
    this.strokeWobblyLine(ctx, m, this.height - m, m, m, 44, 1.4);
    ctx.restore();
  }

  /* ---------- Static Maze Layer Cache ---------- */

  buildMazeCache(maze) {
    const c = this.mazeCacheCanvas;
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const ctx = c.getContext('2d');
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    const shape = getShapeById(maze.shapeId);
    this.drawCornerDoodles(ctx, shape, maze.seed);
    this.drawShapeWash(ctx, maze, shape);
    this.drawDeadEndDoodles(ctx, maze);
    this.drawWallsSubset(ctx, maze, maze.walls.length);
    this.drawGateMarkers(ctx, maze);
    this.mazeCacheValid = true;
  }

  drawDeadEndDoodles(ctx, maze) {
    if (!maze.deadEndDoodles || maze.deadEndDoodles.length === 0) return;
    const r = clamp(maze.cellSize * this.scale * 0.28, 5, 13);
    for (const d of maze.deadEndDoodles) {
      const [sx, sy] = this.worldToScreen(d.cx, d.cy);
      drawDeadEndDoodle(ctx, d.kind, sx, sy, r);
    }
  }

  /**
   * Draws cute hand-drawn sketchbook entrance/exit arrows right outside the open doorways.
   */
  drawGateMarkers(ctx, maze) {
    const cellPx = maze.cellSize * this.scale;
    const arrowLen = clamp(cellPx * 0.48, 12, 24);
    const gap = clamp(cellPx * 0.16, 4, 9);

    if (maze.startGate) {
      const { x, y, nx, ny } = maze.startGate;
      const [gx, gy] = this.worldToScreen(x, y);
      // Arrow outside pointing IN toward doorway
      const fromX = gx + nx * (gap + arrowLen);
      const fromY = gy + ny * (gap + arrowLen);
      const toX = gx + nx * gap;
      const toY = gy + ny * gap;
      this.drawSketchArrow(ctx, fromX, fromY, toX, toY, '#2e9e5b', '출발', nx, ny, cellPx);
    }

    if (maze.goalGate) {
      const { x, y, nx, ny } = maze.goalGate;
      const [gx, gy] = this.worldToScreen(x, y);
      // Arrow outside pointing OUT away from doorway
      const fromX = gx + nx * gap;
      const fromY = gy + ny * gap;
      const toX = gx + nx * (gap + arrowLen);
      const toY = gy + ny * (gap + arrowLen);
      this.drawSketchArrow(ctx, fromX, fromY, toX, toY, '#e67e22', '도착', nx, ny, cellPx);
    }
  }

  drawSketchArrow(ctx, x1, y1, x2, y2, color, label, outNx, outNy, cellPx) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const ang = Math.atan2(dy, dx);
    const headLen = clamp(cellPx * 0.22, 6, 11);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = clamp(cellPx * 0.085, 2.2, 3.6);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Shaft
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Arrowhead
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(ang - 0.55), y2 - headLen * Math.sin(ang - 0.55));
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(ang + 0.55), y2 - headLen * Math.sin(ang + 0.55));
    ctx.stroke();

    // Cute tiny handwritten label cleanly outside the arrow without ever overlapping the shaft
    const fontSize = clamp(cellPx * 0.34, 11, 15);
    const labelOffset = fontSize * 0.95;
    const isStart = label === '출발';
    const outerX = isStart ? x1 : x2;
    const outerY = isStart ? y1 : y2;
    const anchorX = clamp(
      Math.abs(outNx) > 0.7 ? (x1 + x2) * 0.5 : outerX + outNx * labelOffset,
      24,
      this.width - 24
    );
    const anchorY = clamp(
      Math.abs(outNx) > 0.7 ? outerY - labelOffset * 0.95 : outerY + outNy * labelOffset,
      16,
      this.height - 16
    );
    ctx.font = `700 ${Math.round(fontSize)}px 'Jua', 'Gaegu', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, anchorX, anchorY);
    ctx.restore();
  }

  drawShapeWash(ctx, maze, shape) {
    ctx.save();
    ctx.fillStyle = hexToRgba(shape.accent, 0.065);

    if (maze.topology === 'polar') {
      const [cx, cy] = this.worldToScreen(0, 0);
      const r = (maze.bounds.width * 0.5) * this.scale;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (maze.topology === 'hex') {
      for (const cell of maze.cells) {
        const verts = cell.hexVerts;
        ctx.beginPath();
        for (let k = 0; k < verts.length; k++) {
          const [vx, vy] = this.worldToScreen(verts[k][0], verts[k][1]);
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
      }
    } else {
      for (const cell of maze.cells) {
        const q = cell.quad;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const [vx, vy] = this.worldToScreen(q[k][0], q[k][1]);
          if (k === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
      }
    }

    // Soft theme-matched watercolor wash inside organic Character Island pockets (blends naturally into paper!)
    if (maze.islands && maze.islands.length > 0) {
      for (const isl of maze.islands) {
        ctx.fillStyle = ISLAND_TINT[isl.type] || 'rgba(246, 195, 67, 0.09)';
        if (isl.cellQuads && isl.cellQuads.length > 0) {
          for (const q of isl.cellQuads) {
            ctx.beginPath();
            for (let k = 0; k < q.length; k++) {
              const [vx, vy] = this.worldToScreen(q[k][0], q[k][1]);
              if (k === 0) ctx.moveTo(vx, vy);
              else ctx.lineTo(vx, vy);
            }
            ctx.closePath();
            ctx.fill();
          }
        } else if (isl.circleRadius) {
          const [cx, cy] = this.worldToScreen(isl.cx, isl.cy);
          ctx.beginPath();
          ctx.arc(cx, cy, isl.circleRadius * this.scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Subtle start & goal paper circles so a 6-year-old spots them instantly
    const startCell = maze.cells[maze.startId];
    const goalCell = maze.cells[maze.goalId];
    const [sx, sy] = this.worldToScreen(startCell.cx, startCell.cy);
    const [gx, gy] = this.worldToScreen(goalCell.cx, goalCell.cy);
    const badgeR = Math.max(10, Math.min(26, maze.cellSize * this.scale * 0.42));

    ctx.fillStyle = 'rgba(110, 210, 140, 0.22)';
    ctx.beginPath();
    ctx.arc(sx, sy, badgeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 200, 70, 0.30)';
    ctx.beginPath();
    ctx.arc(gx, gy, badgeR * 1.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawCornerDoodles(ctx, shape, seed) {
    const rng = createRng(seed ^ 0x55aa33);
    ctx.save();
    ctx.strokeStyle = hexToRgba(shape.accent, 0.26);
    ctx.fillStyle = hexToRgba(shape.accent, 0.14);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const corners = [
      [34, 34],
      [this.width - 36, 36],
      [36, this.height - 34],
      [this.width - 36, this.height - 34],
    ];

    corners.forEach(([x, y], i) => {
      const jx = x + (rng() - 0.5) * 10;
      const jy = y + (rng() - 0.5) * 10;
      const rot = (rng() - 0.5) * 0.5;
      ctx.save();
      ctx.translate(jx, jy);
      ctx.rotate(rot);

      if (i % 2 === 0) {
        // Little hand-drawn 5-point star doodle
        this.drawMiniStar(ctx, 0, 0, 10, 4.8);
      } else {
        // Little hand-drawn flower / cloud / heart doodle by theme
        if (shape.doodleTheme === 'hearts') {
          this.drawMiniHeart(ctx, 0, 0, 9);
        } else if (shape.doodleTheme === 'space') {
          this.drawMiniSpiral(ctx, 0, 0, 9);
        } else {
          this.drawMiniFlower(ctx, 0, 0, 8);
        }
      }
      ctx.restore();
    });

    ctx.restore();
  }

  drawMiniStar(ctx, x, y, rOut, rIn) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? rOut : rIn;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  drawMiniHeart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.7);
    ctx.bezierCurveTo(x - s * 1.2, y - s * 0.1, x - s * 0.7, y - s, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.7, y - s, x + s * 1.2, y - s * 0.1, x, y + s * 0.7);
    ctx.fill();
    ctx.stroke();
  }

  drawMiniFlower(ctx, x, y, s) {
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  drawMiniSpiral(ctx, x, y, s) {
    ctx.beginPath();
    for (let t = 0; t <= 16; t++) {
      const a = t * 0.55;
      const r = (t / 16) * s;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  /* ---------- Hand-Drawn Curvy Wall Strokes ---------- */

  /**
   * Stitches connected INTERIOR line walls into smooth curvy Bézier chains,
   * while keeping outer silhouette walls crisp and true to the overall shape!
   */
  buildWallChains(walls, limit) {
    const innerLineWalls = [];
    const outerWalls = [];
    const arcWalls = [];

    for (let i = 0; i < limit; i++) {
      const w = walls[i];
      if (w.type === 'arc') {
        arcWalls.push(w);
      } else if (w.isOuter) {
        outerWalls.push(w);
      } else if (w.v1 && w.v2) {
        innerLineWalls.push(w);
      } else {
        arcWalls.push(w);
      }
    }

    // Track vertices touching the crisp outer silhouette so interior curves anchor cleanly to it
    const outerVertexSet = new Set();
    for (const w of outerWalls) {
      if (w.v1) outerVertexSet.add(w.v1);
      if (w.v2) outerVertexSet.add(w.v2);
    }

    const adj = new Map();
    const pos = new Map();
    for (let i = 0; i < innerLineWalls.length; i++) {
      const w = innerLineWalls[i];
      if (!adj.has(w.v1)) adj.set(w.v1, []);
      if (!adj.has(w.v2)) adj.set(w.v2, []);
      adj.get(w.v1).push(i);
      adj.get(w.v2).push(i);
      pos.set(w.v1, [w.x1, w.y1]);
      pos.set(w.v2, [w.x2, w.y2]);
    }

    function isSmoothCorner(vKey) {
      if (outerVertexSet.has(vKey)) return false;
      const list = adj.get(vKey);
      return !!list && list.length === 2;
    }

    const used = new Uint8Array(innerLineWalls.length);
    const chains = [];

    function traceFrom(startWallIdx, startVertex) {
      const w0 = innerLineWalls[startWallIdx];
      used[startWallIdx] = 1;
      const pts = [pos.get(startVertex)];
      let curV = w0.v1 === startVertex ? w0.v2 : w0.v1;
      pts.push(pos.get(curV));

      while (isSmoothCorner(curV)) {
        const pair = adj.get(curV);
        const nextIdx = !used[pair[0]] ? pair[0] : !used[pair[1]] ? pair[1] : -1;
        if (nextIdx === -1) break;
        used[nextIdx] = 1;
        const nw = innerLineWalls[nextIdx];
        curV = nw.v1 === curV ? nw.v2 : nw.v1;
        pts.push(pos.get(curV));
      }

      const closed = curV === startVertex && pts.length > 3;
      chains.push({
        pts,
        isOuter: false,
        seed: w0.seed,
        closed,
      });
    }

    for (const [vKey, list] of adj.entries()) {
      if (isSmoothCorner(vKey)) continue;
      for (const wIdx of list) {
        if (!used[wIdx]) traceFrom(wIdx, vKey);
      }
    }

    for (let i = 0; i < innerLineWalls.length; i++) {
      if (!used[i]) traceFrom(i, innerLineWalls[i].v1);
    }

    return { chains, outerWalls, others: arcWalls };
  }

  drawWallsSubset(ctx, maze, count) {
    const cellPx = maze.cellSize * this.scale;
    const outerWidth = clamp(cellPx * 0.125, 2.6, 5.2);
    const innerWidth = clamp(cellPx * 0.092, 1.9, 3.8);
    const wobble = clamp(cellPx * 0.045, 0.7, 2.2);
    const outerSubtleWobble = clamp(cellPx * 0.014, 0.25, 0.7);

    const limit = Math.min(count, maze.walls.length);
    const { chains, outerWalls, others } = this.buildWallChains(maze.walls, limit);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Crisp, faithful outer silhouette walls (minimal hand-pen texture, no distortion!)
    for (const w of outerWalls) {
      const [x1, y1] = this.worldToScreen(w.x1, w.y1);
      const [x2, y2] = this.worldToScreen(w.x2, w.y2);

      ctx.strokeStyle = '#2a2623';
      ctx.lineWidth = outerWidth;
      this.strokeWobblyLine(ctx, x1, y1, x2, y2, w.seed, outerSubtleWobble);

      ctx.strokeStyle = 'rgba(42, 38, 35, 0.25)';
      ctx.lineWidth = outerWidth * 0.52;
      this.strokeWobblyLine(ctx, x1, y1, x2, y2, w.seed ^ 0x9e37, outerSubtleWobble * 1.4);
    }

    // 2. Smooth, curvy hand-drawn interior path walls!
    for (const chain of chains) {
      const screenPts = chain.pts.map(([wx, wy]) => this.worldToScreen(wx, wy));

      ctx.strokeStyle = '#3d3731';
      ctx.lineWidth = innerWidth;
      this.strokeCurvyChain(ctx, screenPts, chain.seed, wobble, chain.closed, cellPx);

      ctx.strokeStyle = 'rgba(61, 55, 49, 0.22)';
      ctx.lineWidth = innerWidth * 0.55;
      this.strokeCurvyChain(
        ctx,
        screenPts,
        chain.seed ^ 0x9e37,
        wobble * 1.55,
        chain.closed,
        cellPx
      );
    }

    // 3. Polar arcs & radial spokes (outer circle crisp, inner paths gently curvy)
    for (const w of others) {
      const lineW = w.isOuter ? outerWidth : innerWidth;
      const mainColor = w.isOuter ? '#2a2623' : '#3d3731';
      const ghostColor = w.isOuter
        ? 'rgba(42, 38, 35, 0.25)'
        : 'rgba(61, 55, 49, 0.22)';

      if (w.type === 'line') {
        const [x1, y1] = this.worldToScreen(w.x1, w.y1);
        const [x2, y2] = this.worldToScreen(w.x2, w.y2);

        ctx.strokeStyle = mainColor;
        ctx.lineWidth = lineW;
        this.strokeBowedSegment(ctx, x1, y1, x2, y2, w.seed, wobble, cellPx);

        ctx.strokeStyle = ghostColor;
        ctx.lineWidth = lineW * 0.55;
        this.strokeBowedSegment(ctx, x1, y1, x2, y2, w.seed ^ 0x9e37, wobble * 1.4, cellPx);
      } else if (w.type === 'arc') {
        const [cx, cy] = this.worldToScreen(w.cx, w.cy);
        const r = w.r * this.scale;
        const arcWobble = w.isOuter ? outerSubtleWobble : wobble * 1.25;

        ctx.strokeStyle = mainColor;
        ctx.lineWidth = lineW;
        this.strokeWobblyArc(ctx, cx, cy, r, w.a0, w.a1, w.seed, arcWobble);

        ctx.strokeStyle = ghostColor;
        ctx.lineWidth = lineW * 0.55;
        this.strokeWobblyArc(ctx, cx, cy, r, w.a0, w.a1, w.seed ^ 0x9e37, arcWobble * 1.5);
      }
    }

    ctx.restore();
  }

  /**
   * Renders a connected wall polyline as a lush, flowing quadratic Bézier spline
   * so every corner is organically rounded and every straight run gently curves!
   */
  strokeCurvyChain(ctx, pts, seed, wobble, closed, cellPx) {
    if (pts.length < 2) return;
    const rng = createRng(seed);

    if (pts.length === 2) {
      this.strokeBowedSegment(
        ctx,
        pts[0][0],
        pts[0][1],
        pts[1][0],
        pts[1][1],
        seed,
        wobble,
        cellPx
      );
      return;
    }

    // Apply tiny deterministic sketch jitter to interior control points only (keep endpoints anchored!)
    const jPts = pts.map(([x, y], idx) => {
      const isEnd = !closed && (idx === 0 || idx === pts.length - 1);
      if (isEnd) return [x, y];
      return [x + (rng() - 0.5) * wobble * 1.4, y + (rng() - 0.5) * wobble * 1.4];
    });

    ctx.beginPath();
    if (closed) {
      const n = jPts.length - 1;
      const startMidX = (jPts[n - 1][0] + jPts[0][0]) * 0.5;
      const startMidY = (jPts[n - 1][1] + jPts[0][1]) * 0.5;
      ctx.moveTo(startMidX, startMidY);
      for (let i = 0; i < n; i++) {
        const next = jPts[(i + 1) % n];
        const mx = (jPts[i][0] + next[0]) * 0.5;
        const my = (jPts[i][1] + next[1]) * 0.5;
        ctx.quadraticCurveTo(jPts[i][0], jPts[i][1], mx, my);
      }
      ctx.closePath();
    } else {
      ctx.moveTo(jPts[0][0], jPts[0][1]);
      for (let i = 1; i < jPts.length - 1; i++) {
        const mx = (jPts[i][0] + jPts[i + 1][0]) * 0.5;
        const my = (jPts[i][1] + jPts[i + 1][1]) * 0.5;
        ctx.quadraticCurveTo(jPts[i][0], jPts[i][1], mx, my);
      }
      const last = jPts[jPts.length - 1];
      ctx.lineTo(last[0], last[1]);
    }
    ctx.stroke();
  }

  /**
   * Gently curved single wall segment (used for 1-cell walls between junctions & polar spokes).
   */
  strokeBowedSegment(ctx, x1, y1, x2, y2, seed, wobble, cellPx) {
    const rng = createRng(seed);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 0.5) return;

    const nx = -dy / len;
    const ny = dx / len;
    const bow = (rng() - 0.5) * 2 * Math.min(len * 0.14, cellPx * 0.12 + wobble);
    const cx = (x1 + x2) * 0.5 + nx * bow;
    const cy = (y1 + y2) * 0.5 + ny * bow;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }

  strokeWobblyLine(ctx, x1, y1, x2, y2, seed, wobble) {
    const rng = createRng(seed);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 0.5) return;

    const nx = -dy / len;
    const ny = dx / len;
    const steps = Math.max(2, Math.min(6, Math.ceil(len / 18)));

    // Slight hand overshoot at ends
    const over = Math.min(1.4, wobble * 0.55);
    const sx = x1 - (dx / len) * over * rng();
    const sy = y1 - (dy / len) * over * rng();
    const ex = x2 + (dx / len) * over * rng();
    const ey = y2 + (dy / len) * over * rng();

    ctx.beginPath();
    ctx.moveTo(sx + (rng() - 0.5) * wobble * 0.45, sy + (rng() - 0.5) * wobble * 0.45);

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const offset = (rng() - 0.5) * 2 * wobble;
      const px = x1 + dx * t + nx * offset;
      const py = y1 + dy * t + ny * offset;
      ctx.lineTo(px, py);
    }

    ctx.lineTo(ex + (rng() - 0.5) * wobble * 0.45, ey + (rng() - 0.5) * wobble * 0.45);
    ctx.stroke();
  }

  strokeWobblyArc(ctx, cx, cy, r, a0, a1, seed, wobble) {
    const rng = createRng(seed);
    const arcLen = Math.abs(a1 - a0) * r;
    const steps = Math.max(3, Math.min(12, Math.ceil(arcLen / 12)));

    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = a0 + (a1 - a0) * t;
      const edgeFade = i === 0 || i === steps ? 0.3 : 1.0;
      const rr = r + (rng() - 0.5) * 2 * wobble * edgeFade;
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  /* ---------- Main Frame Render ---------- */

  render(state, now) {
    const {
      maze,
      visitedPath,
      dragTipWorld,
      crayon,
      drawProgress,
      hintPath,
      hintAlpha,
      solved,
    } = state;

    if (!maze) return;

    this.computeTransform(maze);
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Paper background
    ctx.drawImage(this.paperCanvas, 0, 0, this.width, this.height);

    // 2. Maze walls (cached when fully drawn, or animated during sketch-in)
    const shape = getShapeById(maze.shapeId);
    if (drawProgress >= 1) {
      if (!this.mazeCacheValid) {
        this.buildMazeCache(maze);
      }
      ctx.drawImage(this.mazeCacheCanvas, 0, 0, this.width, this.height);
    } else {
      this.drawCornerDoodles(ctx, shape, maze.seed);
      this.drawShapeWash(ctx, maze, shape);
      const count = Math.max(1, Math.floor(drawProgress * maze.walls.length));
      this.drawWallsSubset(ctx, maze, count);
      // Draw a cute little moving pencil tip sketching the latest wall!
      const latestWall = maze.walls[Math.min(count - 1, maze.walls.length - 1)];
      if (latestWall) {
        let px, py;
        if (latestWall.type === 'line') {
          [px, py] = this.worldToScreen(latestWall.x2, latestWall.y2);
        } else {
          [px, py] = this.worldToScreen(
            latestWall.cx + Math.cos(latestWall.a1) * latestWall.r,
            latestWall.cy + Math.sin(latestWall.a1) * latestWall.r
          );
        }
        this.drawSketchingPencil(ctx, px, py);
      }
    }

    // 3. Draw Mazeverse-style Character Islands inside carved-out maze pockets!
    if (maze.islands && maze.islands.length > 0 && drawProgress >= 0.7) {
      this.drawCharacterIslands(ctx, maze, state.islandBubbles, now);
    }

    // 4. Optional hint path (soft animated dotted pencil line)
    if (hintPath && hintPath.length > 1 && hintAlpha > 0.01) {
      this.drawHintPath(ctx, maze, hintPath, hintAlpha, now);
    }

    // 4. Child's textured Crayon Trail!
    if (visitedPath.length > 0 && drawProgress >= 0.9) {
      this.drawCrayonTrail(ctx, maze, visitedPath, dragTipWorld, crayon);
    }

    // 5. Start marker (subtle flag/dot once player moves away) + Goal character + Moving Player character
    if (drawProgress >= 0.75) {
      const startCell = maze.cells[maze.startId];
      const goalCell = maze.cells[maze.goalId];
      const currentCell = maze.cells[visitedPath[visitedPath.length - 1] ?? maze.startId];

      const charRadius = clamp(maze.cellSize * this.scale * 0.36, 9, 26);

      // Start origin home dot when player has walked away
      if (visitedPath.length > 1) {
        const [sx, sy] = this.worldToScreen(startCell.cx, startCell.cy);
        ctx.save();
        ctx.fillStyle = crayon.color === 'rainbow' ? '#ff6b6b' : crayon.color;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(4, charRadius * 0.3), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Goal illustration with gentle twinkle
      const [gx, gy] = this.worldToScreen(goalCell.cx, goalCell.cy);
      const goalBob = Math.sin(now * 0.004) * 2.2;
      this.drawGoalGlow(ctx, gx, gy, charRadius * 1.28, now);
      this.drawCharacter(ctx, shape.goalChar, gx, gy + goalBob, charRadius * 0.98);

      // Player character at tip of trail!
      let [px, py] = this.worldToScreen(currentCell.cx, currentCell.cy);
      if (dragTipWorld && !solved) {
        const [tx, ty] = this.worldToScreen(dragTipWorld[0], dragTipWorld[1]);
        px = px * 0.55 + tx * 0.45;
        py = py * 0.55 + ty * 0.45;
      }

      // Gentle idle hop or wall-bump wiggle
      let hopY = Math.sin(now * 0.0055) * 2;
      let wiggleX = 0;
      if (this.bumpFx) {
        const dt = (now - this.bumpFx.startedAt) / 260;
        if (dt < 1) {
          wiggleX = Math.sin(dt * Math.PI * 5) * (1 - dt) * 4.5;
          this.drawBumpSpark(ctx, this.bumpFx.x, this.bumpFx.y, dt);
        } else {
          this.bumpFx = null;
        }
      }

      // Pulse ring when waiting at start so a 6-year-old knows "drag me!"
      if (visitedPath.length === 1 && !solved) {
        const pulse = (Math.sin(now * 0.005) + 1) * 0.5;
        ctx.save();
        ctx.strokeStyle = crayon.color === 'rainbow' ? '#ff6b6b' : crayon.color;
        ctx.globalAlpha = 0.25 + (1 - pulse) * 0.35;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(px, py, charRadius * (1.15 + pulse * 0.28), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      this.drawCharacter(ctx, shape.startChar, px + wiggleX, py + hopY, charRadius * 1.04);
    }

    // 6. Celebration confetti particles
    if (this.confetti.length > 0) {
      this.updateAndDrawConfetti(ctx);
    }
  }

  /* ---------- Character Islands & Comic Speech Bubbles ---------- */

  drawCharacterIslands(ctx, maze, islandBubbles, now) {
    const bubblesToDraw = [];

    for (const isl of maze.islands) {
      const [sx, sy] = this.worldToScreen(isl.cx, isl.cy);
      const boxW = isl.width * this.scale;
      const boxH = isl.height * this.scale;

      let wiggle = 0;
      const bubbleStart = islandBubbles ? islandBubbles.get(isl.id) : null;
      if (bubbleStart) {
        const age = now - bubbleStart;
        if (age < 2600) {
          if (age < 650) {
            wiggle = Math.sin((age / 650) * Math.PI * 4) * 0.14 * (1 - age / 650);
          }
          const alpha = age > 2000 ? Math.max(0, 1 - (age - 2000) / 600) : 1;
          bubblesToDraw.push({ sx, sy, boxH, text: isl.speech, alpha, age });
        }
      }

      const lobeScreen = (isl.lobeCenters || []).map(([lx, ly]) =>
        this.worldToScreen(lx, ly)
      );
      drawIslandArt(ctx, isl, sx, sy, boxW, boxH, wiggle, lobeScreen);
    }

    // Draw floating Korean speech bubbles on top of everything!
    for (const b of bubblesToDraw) {
      this.drawSpeechBubble(ctx, b.sx, b.sy - b.boxH * 0.52, b.text, b.alpha, b.age);
    }
  }

  drawSpeechBubble(ctx, x, y, text, alpha, age) {
    const pop = Math.min(1, age / 140);
    const scale = 0.75 + 0.25 * pop;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(clamp(x, 64, this.width - 64), clamp(y, 26, this.height - 26));
    ctx.scale(scale, scale);

    ctx.font = "700 13px 'Jua', 'Gaegu', sans-serif";
    const tw = ctx.measureText(text).width;
    const pw = tw + 18;
    const ph = 24;

    ctx.fillStyle = '#fffdf6';
    ctx.strokeStyle = '#3d3731';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-pw * 0.5, -ph - 5, pw, ph, 12);
    ctx.fill();
    ctx.stroke();

    // Little tail pointer
    ctx.beginPath();
    ctx.moveTo(-5, -6);
    ctx.lineTo(0, 1);
    ctx.lineTo(5, -6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c75b39';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, -ph * 0.5 - 4);
    ctx.restore();
  }

  /* ---------- Textured Crayon Trail ---------- */

  drawCrayonTrail(ctx, maze, visitedPath, dragTipWorld, crayon) {
    if (visitedPath.length === 0) return;

    const pts = visitedPath.map((id) => {
      const c = maze.cells[id];
      return this.worldToScreen(c.cx, c.cy);
    });

    if (dragTipWorld) {
      pts.push(this.worldToScreen(dragTipWorld[0], dragTipWorld[1]));
    }

    if (pts.length < 2) return;

    const cellPx = maze.cellSize * this.scale;
    const baseW = clamp(cellPx * 0.32, 6, 20);
    const isRainbow = crayon.color === 'rainbow';

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (!isRainbow) {
      // Layer 1: soft waxy halo
      ctx.strokeStyle = hexToRgba(crayon.color, 0.24);
      ctx.lineWidth = baseW * 1.45;
      this.traceSmoothPath(ctx, pts);
      ctx.stroke();

      // Layer 2: rich main crayon stroke
      ctx.strokeStyle = hexToRgba(crayon.color, 0.84);
      ctx.lineWidth = baseW * 0.88;
      this.traceSmoothPath(ctx, pts);
      ctx.stroke();

      // Layer 3: dry-brush paper-tooth highlight for authentic crayon wax grain!
      ctx.strokeStyle = hexToRgba('#fffdf6', 0.30);
      ctx.lineWidth = baseW * 0.26;
      ctx.setLineDash([3, 6, 1.5, 5]);
      this.traceSmoothPath(ctx, pts, 1.2, -0.9);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // Rainbow Crayon! Segment-by-segment smooth hue cycling
      for (let i = 0; i < pts.length - 1; i++) {
        const hue = (i * 22) % 360;
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[i + 1];

        ctx.strokeStyle = `hsla(${hue}, 88%, 58%, 0.25)`;
        ctx.lineWidth = baseW * 1.45;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        ctx.strokeStyle = `hsla(${hue}, 85%, 54%, 0.88)`;
        ctx.lineWidth = baseW * 0.88;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      // Subtle paper grain over rainbow
      ctx.strokeStyle = 'rgba(255, 253, 246, 0.28)';
      ctx.lineWidth = baseW * 0.24;
      ctx.setLineDash([3, 7]);
      this.traceSmoothPath(ctx, pts, 1, -1);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  traceSmoothPath(ctx, pts, ox = 0, oy = 0) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
    if (pts.length === 2) {
      ctx.lineTo(pts[1][0] + ox, pts[1][1] + oy);
      return;
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) * 0.5 + ox;
      const my = (pts[i][1] + pts[i + 1][1]) * 0.5 + oy;
      ctx.quadraticCurveTo(pts[i][0] + ox, pts[i][1] + oy, mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0] + ox, last[1] + oy);
  }

  drawHintPath(ctx, maze, hintPath, alpha, now) {
    const pts = hintPath.map((id) => {
      const c = maze.cells[id];
      return this.worldToScreen(c.cx, c.cy);
    });
    const cellPx = maze.cellSize * this.scale;

    ctx.save();
    ctx.strokeStyle = `rgba(245, 158, 11, ${0.82 * alpha})`;
    ctx.lineWidth = clamp(cellPx * 0.16, 3, 7);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -(now * 0.025);
    this.traceSmoothPath(ctx, pts);
    ctx.stroke();

    // Little arrow/dot at hint end
    const end = pts[pts.length - 1];
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(245, 158, 11, ${0.9 * alpha})`;
    ctx.beginPath();
    ctx.arc(end[0], end[1], clamp(cellPx * 0.13, 3.5, 6), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawGoalGlow(ctx, x, y, r, now) {
    const pulse = 0.7 + 0.3 * Math.sin(now * 0.006);
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.4);
    grad.addColorStop(0, `rgba(255, 214, 70, ${0.42 * pulse})`);
    grad.addColorStop(1, 'rgba(255, 214, 70, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawSketchingPencil(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.65);
    // Wooden pencil tip
    ctx.fillStyle = '#f3d098';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, -4);
    ctx.lineTo(10, 4);
    ctx.closePath();
    ctx.fill();
    // Graphite point
    ctx.fillStyle = '#2c2a29';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(4, -1.6);
    ctx.lineTo(4, 1.6);
    ctx.closePath();
    ctx.fill();
    // Yellow pencil body
    ctx.fillStyle = '#f6c343';
    ctx.strokeStyle = '#3d3731';
    ctx.lineWidth = 1.4;
    ctx.fillRect(10, -4.5, 28, 9);
    ctx.strokeRect(10, -4.5, 28, 9);
    // Pink eraser
    ctx.fillStyle = '#f48fb1';
    ctx.fillRect(38, -4.5, 7, 9);
    ctx.strokeRect(38, -4.5, 7, 9);
    ctx.restore();
  }

  triggerBump(worldX, worldY, now) {
    const [sx, sy] = this.worldToScreen(worldX, worldY);
    this.bumpFx = { x: sx, y: sy, startedAt: now };
  }

  drawBumpSpark(ctx, x, y, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = `rgba(239, 83, 80, ${1 - t})`;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    const r0 = 6 + t * 6;
    const r1 = 12 + t * 12;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- Confetti FX ---------- */

  spawnConfetti(worldX, worldY) {
    const [sx, sy] = this.worldToScreen(worldX, worldY);
    const palette = ['#ff5d8f', '#f5a623', '#4caf50', '#3b82e6', '#9c6ade', '#ff7b54', '#ffd43b'];
    for (let i = 0; i < 70; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 6.8;
      this.confetti.push({
        x: sx,
        y: sy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 3.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        size: 5 + Math.random() * 6,
        color: palette[i % palette.length],
        life: 1.0,
        isStar: i % 4 === 0,
      });
    }
  }

  clearConfetti() {
    this.confetti = [];
  }

  updateAndDrawConfetti(ctx) {
    ctx.save();
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const p = this.confetti[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.16;
      p.vx *= 0.985;
      p.rot += p.vrot;
      p.life -= 0.011;
      if (p.life <= 0) {
        this.confetti.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, p.life * 1.4);
      ctx.fillStyle = p.color;
      if (p.isStar) {
        this.drawMiniStar(ctx, 0, 0, p.size * 0.9, p.size * 0.42);
      } else {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- Hand-Drawn Picture-Book Characters ---------- */

  drawCharacter(ctx, type, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const outline = '#2c2623';
    const lw = clamp(r * 0.12, 1.3, 2.5);
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;

    // Soft white paper sticker backing so characters pop cleanly over walls & crayon!
    ctx.fillStyle = 'rgba(255, 253, 246, 0.92)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.06, 0, Math.PI * 2);
    ctx.fill();

    switch (type) {
      case 'bunny': {
        // Long ears
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(-r * 0.34, -r * 0.72, r * 0.22, r * 0.48, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(r * 0.34, -r * 0.72, r * 0.22, r * 0.48, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Pink inner ears
        ctx.fillStyle = '#ffb5c5';
        ctx.beginPath();
        ctx.ellipse(-r * 0.34, -r * 0.7, r * 0.1, r * 0.28, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(r * 0.34, -r * 0.7, r * 0.1, r * 0.28, 0.15, 0, Math.PI * 2);
        ctx.fill();
        // Face
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, r * 0.08, r * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawCuteFace(ctx, r, '#ff8aa3');
        break;
      }

      case 'carrot': {
        // Green leafy top
        ctx.fillStyle = '#4caf50';
        for (const a of [-0.45, 0, 0.45]) {
          ctx.beginPath();
          ctx.ellipse(Math.sin(a) * r * 0.3, -r * 0.62, r * 0.16, r * 0.34, a, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Orange body
        ctx.fillStyle = '#ff8533';
        ctx.beginPath();
        ctx.moveTo(-r * 0.44, -r * 0.32);
        ctx.quadraticCurveTo(0, -r * 0.52, r * 0.44, -r * 0.32);
        ctx.lineTo(0, r * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Stripes
        ctx.beginPath();
        ctx.moveTo(-r * 0.22, -r * 0.05);
        ctx.lineTo(r * 0.12, -r * 0.05);
        ctx.moveTo(-r * 0.1, r * 0.26);
        ctx.lineTo(r * 0.18, r * 0.26);
        ctx.stroke();
        break;
      }

      case 'bear': {
        ctx.fillStyle = '#c68642';
        ctx.beginPath();
        ctx.arc(-r * 0.52, -r * 0.52, r * 0.28, 0, Math.PI * 2);
        ctx.arc(r * 0.52, -r * 0.52, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, r * 0.05, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Muzzle
        ctx.fillStyle = '#f6d5b0';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.22, r * 0.32, r * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        this.drawCuteFace(ctx, r, '#ff9aa2');
        break;
      }

      case 'honey': {
        // Golden honey pot
        ctx.fillStyle = '#f5a623';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.15, r * 0.68, r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Honey drip rim
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.roundRect(-r * 0.52, -r * 0.56, r * 1.04, r * 0.34, r * 0.14);
        ctx.fill();
        ctx.stroke();
        // Label heart
        ctx.fillStyle = '#fff5d6';
        ctx.beginPath();
        ctx.arc(0, r * 0.2, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'rocket': {
        ctx.rotate(-0.4);
        // Flame
        ctx.fillStyle = '#ff9800';
        ctx.beginPath();
        ctx.moveTo(-r * 0.22, r * 0.52);
        ctx.lineTo(0, r * 0.96);
        ctx.lineTo(r * 0.22, r * 0.52);
        ctx.closePath();
        ctx.fill();
        // Fins
        ctx.fillStyle = '#ef5350';
        ctx.beginPath();
        ctx.moveTo(-r * 0.34, r * 0.1);
        ctx.lineTo(-r * 0.7, r * 0.58);
        ctx.lineTo(-r * 0.28, r * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.34, r * 0.1);
        ctx.lineTo(r * 0.7, r * 0.58);
        ctx.lineTo(r * 0.28, r * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Body
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.4, r * 0.76, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Window
        ctx.fillStyle = '#64b5f6';
        ctx.beginPath();
        ctx.arc(0, -r * 0.14, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'star': {
        ctx.fillStyle = '#ffd54f';
        this.drawMiniStar(ctx, 0, 0, r * 0.88, r * 0.44);
        // Cute sparkle eyes
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.arc(-r * 0.17, -r * 0.04, r * 0.08, 0, Math.PI * 2);
        ctx.arc(r * 0.17, -r * 0.04, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'car': {
        // Cute chunky red car
        ctx.fillStyle = '#ef5350';
        ctx.beginPath();
        ctx.roundRect(-r * 0.78, -r * 0.08, r * 1.56, r * 0.58, r * 0.18);
        ctx.fill();
        ctx.stroke();
        // Cabin roof
        ctx.beginPath();
        ctx.moveTo(-r * 0.52, -r * 0.08);
        ctx.lineTo(-r * 0.28, -r * 0.56);
        ctx.lineTo(r * 0.26, -r * 0.56);
        ctx.lineTo(r * 0.48, -r * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Window
        ctx.fillStyle = '#b3e5fc';
        ctx.beginPath();
        ctx.moveTo(-r * 0.36, -r * 0.14);
        ctx.lineTo(-r * 0.20, -r * 0.44);
        ctx.lineTo(r * 0.18, -r * 0.44);
        ctx.lineTo(r * 0.34, -r * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Wheels
        ctx.fillStyle = '#3d3731';
        ctx.beginPath();
        ctx.arc(-r * 0.42, r * 0.50, r * 0.24, 0, Math.PI * 2);
        ctx.arc(r * 0.42, r * 0.50, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff8e1';
        ctx.beginPath();
        ctx.arc(-r * 0.42, r * 0.50, r * 0.09, 0, Math.PI * 2);
        ctx.arc(r * 0.42, r * 0.50, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'flag': {
        // Checkered racing flag!
        ctx.beginPath();
        ctx.moveTo(-r * 0.46, -r * 0.72);
        ctx.lineTo(-r * 0.46, r * 0.76);
        ctx.stroke();
        // Flag cloth
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-r * 0.46, -r * 0.68, r * 1.08, r * 0.72);
        const cols = 4;
        const rows = 3;
        const cw = (r * 1.08) / cols;
        const ch = (r * 0.72) / rows;
        ctx.fillStyle = '#2c2623';
        for (let rr = 0; rr < rows; rr++) {
          for (let cc = 0; cc < cols; cc++) {
            if ((rr + cc) % 2 === 0) {
              ctx.fillRect(-r * 0.46 + cc * cw, -r * 0.68 + rr * ch, cw, ch);
            }
          }
        }
        ctx.strokeRect(-r * 0.46, -r * 0.68, r * 1.08, r * 0.72);
        break;
      }

      case 'train': {
        // Cute green steam locomotive!
        // Chimney
        ctx.fillStyle = '#3d3731';
        ctx.fillRect(r * 0.22, -r * 0.68, r * 0.24, r * 0.42);
        ctx.strokeRect(r * 0.22, -r * 0.68, r * 0.24, r * 0.42);
        // Little puff of steam
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(r * 0.34, -r * 0.84, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Boiler
        ctx.fillStyle = '#43a047';
        ctx.beginPath();
        ctx.roundRect(-r * 0.22, -r * 0.28, r * 0.92, r * 0.68, r * 0.14);
        ctx.fill();
        ctx.stroke();
        // Cab
        ctx.fillStyle = '#ef5350';
        ctx.beginPath();
        ctx.roundRect(-r * 0.72, -r * 0.58, r * 0.56, r * 0.98, r * 0.10);
        ctx.fill();
        ctx.stroke();
        // Cab window
        ctx.fillStyle = '#b3e5fc';
        ctx.fillRect(-r * 0.58, -r * 0.42, r * 0.28, r * 0.30);
        ctx.strokeRect(-r * 0.58, -r * 0.42, r * 0.28, r * 0.30);
        // Wheels
        ctx.fillStyle = '#3d3731';
        for (const wx of [-r * 0.44, r * 0.04, r * 0.46]) {
          ctx.beginPath();
          ctx.arc(wx, r * 0.50, r * 0.20, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        break;
      }

      case 'station': {
        // Cute train station house with clock!
        ctx.fillStyle = '#fff3e0';
        ctx.fillRect(-r * 0.64, -r * 0.10, r * 1.28, r * 0.78);
        ctx.strokeRect(-r * 0.64, -r * 0.10, r * 1.28, r * 0.78);
        // Red pitched roof
        ctx.fillStyle = '#ef5350';
        ctx.beginPath();
        ctx.moveTo(-r * 0.80, -r * 0.06);
        ctx.lineTo(0, -r * 0.76);
        ctx.lineTo(r * 0.80, -r * 0.06);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Station clock
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -r * 0.34, r * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Arch doorway
        ctx.fillStyle = '#8d6e63';
        ctx.beginPath();
        ctx.roundRect(-r * 0.22, r * 0.14, r * 0.44, r * 0.54, [r * 0.22, r * 0.22, 0, 0]);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'astronaut': {
        // Helmet
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Visor
        ctx.fillStyle = '#4fc3f7';
        ctx.beginPath();
        ctx.roundRect(-r * 0.48, -r * 0.34, r * 0.96, r * 0.64, r * 0.28);
        ctx.fill();
        ctx.stroke();
        // Visor shine
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.22, -r * 0.14, r * 0.14, r * 0.08, -0.4, 0, Math.PI * 2);
        ctx.fill();
        // Antenna
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.74);
        ctx.lineTo(0, -r * 0.94);
        ctx.stroke();
        ctx.fillStyle = '#ff7043';
        ctx.beginPath();
        ctx.arc(0, -r * 0.95, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'planet': {
        // Saturn ringed planet
        ctx.fillStyle = '#ffb74d';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Ring
        ctx.strokeStyle = '#ff7043';
        ctx.lineWidth = Math.max(2, r * 0.16);
        ctx.beginPath();
        ctx.ellipse(0, r * 0.04, r * 0.94, r * 0.26, -0.32, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = outline;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.04, r * 0.94, r * 0.26, -0.32, -0.1, Math.PI + 0.1);
        ctx.stroke();
        break;
      }

      case 'plane': {
        ctx.rotate(-0.55);
        // Wings
        ctx.fillStyle = '#64b5f6';
        ctx.beginPath();
        ctx.moveTo(-r * 0.12, -r * 0.18);
        ctx.lineTo(-r * 0.78, r * 0.18);
        ctx.lineTo(-r * 0.72, r * 0.36);
        ctx.lineTo(-r * 0.10, r * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.12, -r * 0.18);
        ctx.lineTo(r * 0.78, r * 0.18);
        ctx.lineTo(r * 0.72, r * 0.36);
        ctx.lineTo(r * 0.10, r * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Tail
        ctx.beginPath();
        ctx.moveTo(0, r * 0.42);
        ctx.lineTo(-r * 0.38, r * 0.72);
        ctx.lineTo(r * 0.38, r * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Fuselage
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.24, r * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Cockpit
        ctx.fillStyle = '#29b6f6';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.36, r * 0.13, r * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'rainbow': {
        // Rainbow arcs + fluffy clouds
        const colors = ['#ef5350', '#ffa726', '#ffee58', '#66bb6a', '#42a5f5'];
        colors.forEach((col, i) => {
          ctx.strokeStyle = col;
          ctx.lineWidth = Math.max(1.8, r * 0.15);
          ctx.beginPath();
          ctx.arc(0, r * 0.32, r * (0.82 - i * 0.12), Math.PI, 0);
          ctx.stroke();
        });
        // Clouds at base
        ctx.strokeStyle = outline;
        ctx.lineWidth = lw;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-r * 0.56, r * 0.36, r * 0.24, 0, Math.PI * 2);
        ctx.arc(r * 0.56, r * 0.36, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'dino': {
        // Cute baby green dinosaur head
        ctx.fillStyle = '#66bb6a';
        // Back spikes
        ctx.fillStyle = '#ffa726';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(-r * 0.55 + i * r * 0.22, -r * 0.56 + i * r * 0.06, r * 0.16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#66bb6a';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.06, r * 0.72, r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawCuteFace(ctx, r, '#ffab91');
        break;
      }

      case 'egg': {
        ctx.fillStyle = '#fff8e1';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.06, r * 0.58, r * 0.74, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Cute spots
        ctx.fillStyle = '#66bb6a';
        ctx.beginPath();
        ctx.arc(-r * 0.18, -r * 0.16, r * 0.14, 0, Math.PI * 2);
        ctx.arc(r * 0.22, r * 0.16, r * 0.16, 0, Math.PI * 2);
        ctx.arc(-r * 0.12, r * 0.36, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'caterpillar': {
        // Antennae
        ctx.beginPath();
        ctx.moveTo(-r * 0.2, -r * 0.52);
        ctx.lineTo(-r * 0.42, -r * 0.88);
        ctx.moveTo(r * 0.2, -r * 0.52);
        ctx.lineTo(r * 0.42, -r * 0.88);
        ctx.stroke();
        ctx.fillStyle = '#ab47bc';
        ctx.beginPath();
        ctx.arc(-r * 0.42, -r * 0.88, r * 0.12, 0, Math.PI * 2);
        ctx.arc(r * 0.42, -r * 0.88, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#81c784';
        ctx.beginPath();
        ctx.arc(0, r * 0.05, r * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawCuteFace(ctx, r, '#ff8aa3');
        break;
      }

      case 'flower': {
        ctx.fillStyle = '#f48fb1';
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r * 0.46, Math.sin(a) * r * 0.46, r * 0.34, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'puppy': {
        // Floppy ears
        ctx.fillStyle = '#8d6e63';
        ctx.beginPath();
        ctx.ellipse(-r * 0.66, r * 0.04, r * 0.24, r * 0.48, 0.2, 0, Math.PI * 2);
        ctx.ellipse(r * 0.66, r * 0.04, r * 0.24, r * 0.48, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Face
        ctx.fillStyle = '#f5e1c8';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawCuteFace(ctx, r, '#ff9aa2');
        break;
      }

      case 'bone': {
        ctx.rotate(-0.35);
        ctx.fillStyle = '#fff9f0';
        for (const [bx, by] of [
          [-r * 0.56, -r * 0.22],
          [-r * 0.56, r * 0.22],
          [r * 0.56, -r * 0.22],
          [r * 0.56, r * 0.22],
        ]) {
          ctx.beginPath();
          ctx.arc(bx, by, r * 0.24, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillRect(-r * 0.54, -r * 0.2, r * 1.08, r * 0.4);
        ctx.beginPath();
        ctx.moveTo(-r * 0.42, -r * 0.2);
        ctx.lineTo(r * 0.42, -r * 0.2);
        ctx.moveTo(-r * 0.42, r * 0.2);
        ctx.lineTo(r * 0.42, r * 0.2);
        ctx.stroke();
        break;
      }

      case 'snail': {
        // Shell
        ctx.fillStyle = '#ffab91';
        ctx.beginPath();
        ctx.arc(-r * 0.14, -r * 0.06, r * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawMiniSpiral(ctx, -r * 0.14, -r * 0.06, r * 0.42);
        // Cute snail head
        ctx.fillStyle = '#a5d6a7';
        ctx.beginPath();
        ctx.ellipse(r * 0.42, r * 0.34, r * 0.36, r * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r * 0.44, r * 0.08);
        ctx.lineTo(r * 0.56, -r * 0.28);
        ctx.moveTo(r * 0.58, r * 0.1);
        ctx.lineTo(r * 0.74, -r * 0.22);
        ctx.stroke();
        break;
      }

      case 'leaf': {
        ctx.fillStyle = '#66bb6a';
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, r * 0.6);
        ctx.quadraticCurveTo(-r * 0.5, -r * 0.7, r * 0.72, -r * 0.62);
        ctx.quadraticCurveTo(r * 0.62, r * 0.65, -r * 0.7, r * 0.6);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, r * 0.5);
        ctx.lineTo(r * 0.46, -r * 0.42);
        ctx.stroke();
        break;
      }

      case 'bee': {
        // Little wings
        ctx.fillStyle = '#e0f7fa';
        ctx.beginPath();
        ctx.ellipse(-r * 0.26, -r * 0.55, r * 0.28, r * 0.22, -0.4, 0, Math.PI * 2);
        ctx.ellipse(r * 0.26, -r * 0.55, r * 0.28, r * 0.22, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Striped body
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.ellipse(0, r * 0.08, r * 0.72, r * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2c2623';
        ctx.fillRect(-r * 0.18, -r * 0.42, r * 0.18, r * 0.98);
        ctx.fillRect(r * 0.16, -r * 0.36, r * 0.16, r * 0.86);
        // Eye
        ctx.beginPath();
        ctx.arc(-r * 0.42, 0, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'sunflower': {
        ctx.fillStyle = '#ffca28';
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.ellipse(
            Math.cos(a) * r * 0.52,
            Math.sin(a) * r * 0.52,
            r * 0.28,
            r * 0.18,
            a,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#6d4c41';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }

      default: {
        ctx.fillStyle = '#ff7043';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  drawCuteFace(ctx, r, cheekColor) {
    // Rosy cheeks
    ctx.fillStyle = cheekColor;
    ctx.beginPath();
    ctx.arc(-r * 0.34, r * 0.16, r * 0.13, 0, Math.PI * 2);
    ctx.arc(r * 0.34, r * 0.16, r * 0.13, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#2c2623';
    ctx.beginPath();
    ctx.arc(-r * 0.22, -r * 0.02, r * 0.09, 0, Math.PI * 2);
    ctx.arc(r * 0.22, -r * 0.02, r * 0.09, 0, Math.PI * 2);
    ctx.fill();

    // Little smile
    ctx.beginPath();
    ctx.arc(0, r * 0.12, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
