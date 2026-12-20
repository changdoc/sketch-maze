import { generateMaze, findShortestPath } from './maze.js';
import { randomSeed } from './prng.js';
import { CRAYONS, DIFFICULTIES, SHAPES, getShapeById } from './shapes.js';
import { SketchRenderer } from './sketch-renderer.js';
import { sound } from './sound.js';
import { STICKER_CATALOG, awardSticker, loadProgress } from './stickers.js';

/* ---------- DOM Elements ---------- */
const canvas = document.getElementById('mazeCanvas');
const canvasHolder = document.getElementById('canvasHolder');
const spiralBar = document.getElementById('spiralBar');
const storyLine = document.getElementById('storyLine');
const shapePicker = document.getElementById('shapePicker');
const difficultyPicker = document.getElementById('difficultyPicker');
const crayonTray = document.getElementById('crayonTray');
const touchHint = document.getElementById('touchHint');
const stickerCountEl = document.getElementById('stickerCount');

const newMazeBtn = document.getElementById('newMazeBtn');
const undoBtn = document.getElementById('undoBtn');
const resetBtn = document.getElementById('resetBtn');
const hintBtn = document.getElementById('hintBtn');
const soundBtn = document.getElementById('soundBtn');
const printBtn = document.getElementById('printBtn');
const stickerBookBtn = document.getElementById('stickerBookBtn');
const focusBtn = document.getElementById('focusBtn');
const focusIcon = document.getElementById('focusIcon');
const focusLabel = document.getElementById('focusLabel');
const sketchbookEl = document.querySelector('.sketchbook');

const winModal = document.getElementById('winModal');
const winStickerPreview = document.getElementById('winStickerPreview');
const winSub = document.getElementById('winSub');
const winStats = document.getElementById('winStats');
const sameShapeAgainBtn = document.getElementById('sameShapeAgainBtn');
const randomNextBtn = document.getElementById('randomNextBtn');

const stickerModal = document.getElementById('stickerModal');
const stickerGrid = document.getElementById('stickerGrid');
const stickerDesc = document.getElementById('stickerDesc');
const closeStickerBtn = document.getElementById('closeStickerBtn');

/* ---------- Game State ---------- */
const renderer = new SketchRenderer(canvas);

const state = {
  shapeId: 'car',
  difficultyId: 'normal',
  crayon: CRAYONS[0],
  maze: null,
  visitedPath: [],
  dragTipWorld: null,
  isDragging: false,
  activePointerId: null,
  drawProgress: 0,
  drawStartTime: 0,
  drawDuration: 680,
  hintPath: null,
  hintStartedAt: 0,
  hintAlpha: 0,
  islandBubbles: new Map(),
  solved: false,
  startedPlayingAt: 0,
  lastBumpAt: 0,
  hasMovedOnce: false,
};

let winModalTimeout = null;

/* ---------- Spiral Binding Rings ---------- */

function buildSpiralRings() {
  const isPortraitMobile = window.innerWidth <= 760 && window.innerHeight > window.innerWidth;
  const count = isPortraitMobile ? 16 : 14;
  spiralBar.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const ring = document.createElement('div');
    ring.className = 'spiral-ring';
    spiralBar.appendChild(ring);
  }
}

/* ---------- Build Controls UI ---------- */

function buildShapePicker() {
  shapePicker.innerHTML = '';
  for (const shape of SHAPES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shape-chip';
    btn.dataset.shapeId = shape.id;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(shape.id === state.shapeId));
    btn.innerHTML = `<span class="chip-icon">${shape.icon}</span><span class="chip-name">${shape.name}</span>`;
    btn.addEventListener('click', () => {
      if (state.shapeId === shape.id) return;
      state.shapeId = shape.id;
      updateShapeSelection();
      startNewMaze();
    });
    shapePicker.appendChild(btn);
  }
  updateShapeSelection();
}

function updateShapeSelection() {
  for (const btn of shapePicker.querySelectorAll('.shape-chip')) {
    const active = btn.dataset.shapeId === state.shapeId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }
}

function buildDifficultyPicker() {
  difficultyPicker.innerHTML = '';
  for (const diff of DIFFICULTIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'diff-chip';
    btn.dataset.diffId = diff.id;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(diff.id === state.difficultyId));
    btn.innerHTML = `<span class="diff-stars">${diff.stars}</span><span class="diff-label">${diff.label}</span>`;
    btn.addEventListener('click', () => {
      if (state.difficultyId === diff.id) return;
      state.difficultyId = diff.id;
      updateDifficultySelection();
      startNewMaze();
    });
    difficultyPicker.appendChild(btn);
  }
  updateDifficultySelection();
}

function updateDifficultySelection() {
  for (const btn of difficultyPicker.querySelectorAll('.diff-chip')) {
    const active = btn.dataset.diffId === state.difficultyId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }
}

function buildCrayonTray() {
  crayonTray.innerHTML = '';
  for (const crayon of CRAYONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `crayon-btn ${crayon.id === 'rainbow' ? 'rainbow-crayon' : ''}`;
    btn.dataset.crayonId = crayon.id;
    btn.title = `${crayon.name} 크레파스`;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(crayon.id === state.crayon.id));
    if (crayon.color !== 'rainbow') {
      btn.style.setProperty('--crayon-color', crayon.color);
      btn.style.setProperty('--crayon-tip', crayon.tip);
    }
    btn.innerHTML = `<span class="crayon-tip"></span><span class="crayon-body">${crayon.name}</span>`;
    btn.addEventListener('click', () => {
      state.crayon = crayon;
      updateCrayonSelection();
      sound.playStep();
    });
    crayonTray.appendChild(btn);
  }
  updateCrayonSelection();
}

function updateCrayonSelection() {
  for (const btn of crayonTray.querySelectorAll('.crayon-btn')) {
    const active = btn.dataset.crayonId === state.crayon.id;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }
}

function updateStickerBadge() {
  const progress = loadProgress();
  stickerCountEl.textContent = String(progress.unlocked.length);
}

/* ---------- Maze Lifecycle ---------- */

function startNewMaze(animate = true) {
  if (winModalTimeout) {
    clearTimeout(winModalTimeout);
    winModalTimeout = null;
  }
  hideModal(winModal);

  const seed = randomSeed();
  const maze = generateMaze(state.shapeId, state.difficultyId, seed);
  const shape = getShapeById(state.shapeId);

  state.maze = maze;
  state.visitedPath = [maze.startId];
  state.dragTipWorld = null;
  state.isDragging = false;
  state.activePointerId = null;
  state.solved = false;
  state.hintPath = null;
  state.hintAlpha = 0;
  state.islandBubbles = new Map();
  state.startedPlayingAt = 0;
  state.drawStartTime = performance.now();
  state.drawProgress = animate ? 0 : 1;

  storyLine.textContent = shape.story;
  renderer.clearConfetti();
  renderer.invalidateMazeCache();

  if (animate) {
    sound.playSketchStart();
  }
}

function resetCurrentMaze() {
  if (!state.maze) return;
  state.visitedPath = [state.maze.startId];
  state.dragTipWorld = null;
  state.solved = false;
  state.hintPath = null;
  state.hintAlpha = 0;
  state.islandBubbles = new Map();
  state.startedPlayingAt = 0;
  renderer.clearConfetti();
  sound.playRewind();
}

function undoSteps() {
  if (!state.maze || state.solved) return;
  if (state.visitedPath.length <= 1) return;
  const steps = Math.min(3, state.visitedPath.length - 1);
  state.visitedPath.length -= steps;
  state.dragTipWorld = null;
  sound.playRewind();
}

function showHint() {
  if (!state.maze || state.solved) return;
  state.drawProgress = 1;
  const curId = state.visitedPath[state.visitedPath.length - 1];
  const full = findShortestPath(state.maze.cells, curId, state.maze.goalId);
  if (full.length > 1) {
    // Show only the next 5 steps so it helps without spoiling the whole maze!
    state.hintPath = full.slice(0, Math.min(6, full.length));
    state.hintStartedAt = performance.now();
    state.hintAlpha = 1;
    sound.playStep();
  }
}

/* ---------- Path Movement & Forgiving Wall Collision ---------- */

function findShortOpenRoute(cells, fromId, toId, maxDepth = 5) {
  if (fromId === toId) return [];
  const prev = new Map();
  const depth = new Map();
  const queue = [fromId];
  prev.set(fromId, -1);
  depth.set(fromId, 0);
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    const d = depth.get(cur);
    if (d >= maxDepth) continue;
    for (const nb of cells[cur].open) {
      if (prev.has(nb)) continue;
      prev.set(nb, cur);
      depth.set(nb, d + 1);
      if (nb === toId) {
        const route = [];
        let node = toId;
        while (node !== fromId) {
          route.push(node);
          node = prev.get(node);
        }
        route.reverse();
        return route;
      }
      queue.push(nb);
    }
  }
  return null;
}

function advanceAlongRoute(route) {
  if (!route || route.length === 0) return;

  if (!state.hasMovedOnce) {
    state.hasMovedOnce = true;
    touchHint.classList.add('fade-out');
  }
  if (!state.startedPlayingAt) {
    state.startedPlayingAt = performance.now();
  }

  let steppedForward = false;
  let rewound = false;

  for (const nextId of route) {
    if (state.solved) break;
    const prevIdx = state.visitedPath.indexOf(nextId);
    if (prevIdx !== -1 && prevIdx < state.visitedPath.length - 1) {
      state.visitedPath.length = prevIdx + 1;
      rewound = true;
    } else if (prevIdx === -1) {
      state.visitedPath.push(nextId);
      steppedForward = true;

      // Wake up any Character Island we just walked past with a cute comic speech bubble!
      if (state.maze.islands && state.maze.islands.length > 0) {
        const now = performance.now();
        for (const isl of state.maze.islands) {
          if (isl.adjacentCellIds && isl.adjacentCellIds.has(nextId)) {
            const last = state.islandBubbles.get(isl.id) || 0;
            if (now - last > 5500) {
              state.islandBubbles.set(isl.id, now);
            }
          }
        }
      }
    }
    if (nextId === state.maze.goalId) {
      handleWin();
      return;
    }
  }

  if (steppedForward) sound.playStep();
  else if (rewound) sound.playRewind();
}

function handleWin() {
  state.solved = true;
  state.isDragging = false;
  state.dragTipWorld = null;
  state.hintPath = null;
  state.hintAlpha = 0;

  const goalCell = state.maze.cells[state.maze.goalId];
  renderer.spawnConfetti(goalCell.cx, goalCell.cy);
  sound.playWin();

  const elapsedSec = state.startedPlayingAt
    ? Math.max(1, Math.round((performance.now() - state.startedPlayingAt) / 1000))
    : 1;

  const { sticker, isNew, progress } = awardSticker();
  updateStickerBadge();

  winModalTimeout = setTimeout(() => {
    winStickerPreview.innerHTML = `
      <div class="big-sticker" style="background:${sticker.bg};border-color:${sticker.border}">
        <span class="big-sticker-emoji">${sticker.emoji}</span>
        <span class="big-sticker-name">${sticker.name}</span>
      </div>
    `;
    winSub.textContent = isNew
      ? `새로운 '${sticker.name}' 스티커를 얻었어요!`
      : `멋져요! 지금까지 미로를 ${progress.solvedCount}번이나 풀었어요!`;

    const shape = getShapeById(state.shapeId);
    const diff = DIFFICULTIES.find((d) => d.id === state.difficultyId);
    winStats.innerHTML = `
      <span>${shape.icon} ${shape.name} 미로</span>
      <span>•</span>
      <span>${diff.stars} ${diff.label}</span>
      <span>•</span>
      <span>⏱️ ${elapsedSec}초</span>
    `;
    showModal(winModal);
  }, 750);
}

/* ---------- Pointer (Touch / Apple Pencil / Mouse) Input ---------- */

function getCanvasPoint(evt) {
  const rect = canvas.getBoundingClientRect();
  return [evt.clientX - rect.left, evt.clientY - rect.top];
}

function clampTipToCell(wx, wy, cell) {
  const dx = wx - cell.cx;
  const dy = wy - cell.cy;
  const maxR = state.maze.cellSize * 0.42;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxR) return [wx, wy];
  const scale = maxR / dist;
  return [cell.cx + dx * scale, cell.cy + dy * scale];
}

canvas.addEventListener('pointerdown', (evt) => {
  if (!state.maze || state.solved) return;
  evt.preventDefault();

  // Immediately complete sketching animation if eager child taps early
  if (state.drawProgress < 1) {
    state.drawProgress = 1;
  }

  const [sx, sy] = getCanvasPoint(evt);
  const [wx, wy] = renderer.screenToWorld(sx, sy);
  const hitCell = state.maze.cellByPoint(wx, wy);
  const curId = state.visitedPath[state.visitedPath.length - 1];
  const curCell = state.maze.cells[curId];
  const distToCurrent = Math.hypot(wx - curCell.cx, wy - curCell.cy);

  // Case 1: Touching near the current character -> begin dragging
  if (hitCell === curId || distToCurrent <= state.maze.cellSize * 1.25) {
    state.isDragging = true;
    state.activePointerId = evt.pointerId;
    canvas.setPointerCapture(evt.pointerId);
    state.dragTipWorld = clampTipToCell(wx, wy, curCell);
    return;
  }

  // Case 2: Touching an earlier intersection on the drawn crayon path -> rewind there and drag!
  if (hitCell !== -1) {
    const idx = state.visitedPath.indexOf(hitCell);
    if (idx !== -1) {
      state.visitedPath.length = idx + 1;
      state.isDragging = true;
      state.activePointerId = evt.pointerId;
      canvas.setPointerCapture(evt.pointerId);
      state.dragTipWorld = clampTipToCell(wx, wy, state.maze.cells[hitCell]);
      sound.playRewind();
      return;
    }

    // Case 3: Tap-to-walk along a nearby open corridor (up to 6 cells away)
    const route = findShortOpenRoute(state.maze.cells, curId, hitCell, 6);
    if (route && route.length > 0) {
      advanceAlongRoute(route);
      if (!state.solved) {
        state.isDragging = true;
        state.activePointerId = evt.pointerId;
        canvas.setPointerCapture(evt.pointerId);
      }
    }
  }
});

canvas.addEventListener('pointermove', (evt) => {
  if (!state.isDragging || evt.pointerId !== state.activePointerId) return;
  if (!state.maze || state.solved) return;
  evt.preventDefault();

  const [sx, sy] = getCanvasPoint(evt);
  const [wx, wy] = renderer.screenToWorld(sx, sy);
  const curId = state.visitedPath[state.visitedPath.length - 1];
  const curCell = state.maze.cells[curId];
  const hitCell = state.maze.cellByPoint(wx, wy);

  if (hitCell === -1 || hitCell === curId) {
    state.dragTipWorld = clampTipToCell(wx, wy, curCell);
    return;
  }

  // Check if dragging backwards onto a recent cell in visitedPath (smooth eraser backtrack!)
  const prevIdx = state.visitedPath.indexOf(hitCell);
  if (prevIdx !== -1 && state.visitedPath.length - 1 - prevIdx <= 4) {
    // Only allow rewind if directly connected via open path
    const backRoute = findShortOpenRoute(state.maze.cells, curId, hitCell, 4);
    if (backRoute) {
      state.visitedPath.length = prevIdx + 1;
      state.dragTipWorld = clampTipToCell(wx, wy, state.maze.cells[hitCell]);
      sound.playRewind();
      return;
    }
  }

  // Check direct open neighbor first (fast path)
  if (curCell.open.has(hitCell)) {
    advanceAlongRoute([hitCell]);
    const newCur = state.maze.cells[state.visitedPath[state.visitedPath.length - 1]];
    state.dragTipWorld = clampTipToCell(wx, wy, newCur);
    return;
  }

  // Fast drag / corner assist: up to 5 open steps ahead
  const route = findShortOpenRoute(state.maze.cells, curId, hitCell, 5);
  if (route && route.length > 0) {
    advanceAlongRoute(route);
    const newCur = state.maze.cells[state.visitedPath[state.visitedPath.length - 1]];
    state.dragTipWorld = clampTipToCell(wx, wy, newCur);
    return;
  }

  // Otherwise, child pushed into a closed wall! Gentle bounce feedback (debounced)
  state.dragTipWorld = clampTipToCell(wx, wy, curCell);
  const now = performance.now();
  if (curCell.neighbors.includes(hitCell) && now - state.lastBumpAt > 340) {
    state.lastBumpAt = now;
    const hitObj = state.maze.cells[hitCell];
    renderer.triggerBump((curCell.cx + hitObj.cx) * 0.5, (curCell.cy + hitObj.cy) * 0.5, now);
    sound.playBump();
  }
});

function endDrag(evt) {
  if (state.activePointerId !== null && evt.pointerId === state.activePointerId) {
    state.isDragging = false;
    state.activePointerId = null;
    state.dragTipWorld = null;
  }
}

canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

/* ---------- Keyboard Arrow / WASD Support ---------- */

window.addEventListener('keydown', (evt) => {
  if (!state.maze || state.solved) return;
  if (!winModal.classList.contains('hidden') || !stickerModal.classList.contains('hidden')) return;

  const dirMap = {
    ArrowUp: [0, -1],
    KeyW: [0, -1],
    ArrowDown: [0, 1],
    KeyS: [0, 1],
    ArrowLeft: [-1, 0],
    KeyA: [-1, 0],
    ArrowRight: [1, 0],
    KeyD: [1, 0],
  };

  const vec = dirMap[evt.code];
  if (!vec) return;
  evt.preventDefault();
  if (state.drawProgress < 1) state.drawProgress = 1;

  const curId = state.visitedPath[state.visitedPath.length - 1];
  const curCell = state.maze.cells[curId];

  // Pick the open neighbor most aligned with the pressed direction
  let bestOpen = -1;
  let bestDot = 0.45;
  for (const nbId of curCell.open) {
    const nb = state.maze.cells[nbId];
    const dx = nb.cx - curCell.cx;
    const dy = nb.cy - curCell.cy;
    const len = Math.hypot(dx, dy) || 1;
    const dot = (dx * vec[0] + dy * vec[1]) / len;
    if (dot > bestDot) {
      bestDot = dot;
      bestOpen = nbId;
    }
  }

  if (bestOpen !== -1) {
    advanceAlongRoute([bestOpen]);
  } else {
    const now = performance.now();
    if (now - state.lastBumpAt > 260) {
      state.lastBumpAt = now;
      renderer.triggerBump(
        curCell.cx + vec[0] * state.maze.cellSize * 0.45,
        curCell.cy + vec[1] * state.maze.cellSize * 0.45,
        now
      );
      sound.playBump();
    }
  }
});

/* ---------- Modals & Sticker Book ---------- */

function showModal(el) {
  el.classList.remove('hidden');
}

function hideModal(el) {
  el.classList.add('hidden');
}

function openStickerBook() {
  const progress = loadProgress();
  stickerDesc.textContent = `지금까지 ${progress.solvedCount}개의 미로를 풀고, 스티커 ${progress.unlocked.length} / ${STICKER_CATALOG.length}개를 모았어요!`;
  stickerGrid.innerHTML = '';

  for (const item of STICKER_CATALOG) {
    const unlocked = progress.unlocked.includes(item.id);
    const tile = document.createElement('div');
    tile.className = `sticker-tile ${unlocked ? 'unlocked' : 'locked'}`;
    if (unlocked) {
      tile.style.background = item.bg;
      tile.style.borderColor = item.border;
      tile.innerHTML = `<span class="sticker-emoji">${item.emoji}</span><span class="sticker-name">${item.name}</span>`;
    } else {
      tile.innerHTML = `<span class="sticker-emoji">❓</span><span class="sticker-name">미로 풀기!</span>`;
    }
    stickerGrid.appendChild(tile);
  }

  showModal(stickerModal);
}

/* ---------- Button Bindings ---------- */

newMazeBtn.addEventListener('click', () => startNewMaze(true));
undoBtn.addEventListener('click', undoSteps);
resetBtn.addEventListener('click', resetCurrentMaze);
hintBtn.addEventListener('click', showHint);

soundBtn.addEventListener('click', () => {
  const next = !sound.enabled;
  sound.setEnabled(next);
  soundBtn.textContent = next ? '🔊' : '🔇';
  soundBtn.setAttribute('aria-pressed', String(next));
  if (next) sound.playStep();
});

let isFocusMode = false;
function setFocusMode(enabled) {
  isFocusMode = enabled;
  sketchbookEl.classList.toggle('focus-mode', enabled);
  focusBtn.setAttribute('aria-pressed', String(enabled));
  focusIcon.textContent = enabled ? '⚙️' : '⛶';
  focusLabel.textContent = enabled ? '모양 고르기' : '크게 보기';
  requestAnimationFrame(() => handleResize());
}

focusBtn.addEventListener('click', () => {
  setFocusMode(!isFocusMode);
});

// Auto-enter compact focus mode on short landscape phone viewports so the maze fills the screen!
function syncLandscapePhoneDefault() {
  const isShortLandscape = window.innerHeight <= 520 && window.innerWidth > window.innerHeight;
  if (isShortLandscape && !isFocusMode) {
    setFocusMode(true);
  }
}
window.addEventListener('orientationchange', () => {
  setTimeout(() => {
    syncLandscapePhoneDefault();
    handleResize();
  }, 120);
});

printBtn.addEventListener('click', () => {
  state.drawProgress = 1;
  renderer.render(state, performance.now());
  window.print();
});

stickerBookBtn.addEventListener('click', openStickerBook);
closeStickerBtn.addEventListener('click', () => hideModal(stickerModal));
stickerModal.addEventListener('click', (e) => {
  if (e.target === stickerModal) hideModal(stickerModal);
});

sameShapeAgainBtn.addEventListener('click', () => startNewMaze(true));

randomNextBtn.addEventListener('click', () => {
  const others = SHAPES.filter((s) => s.id !== state.shapeId);
  const pick = others[Math.floor(Math.random() * others.length)];
  state.shapeId = pick.id;
  updateShapeSelection();
  startNewMaze(true);
});

/* ---------- Responsive Canvas Resize ---------- */

function handleResize() {
  buildSpiralRings();
  const rect = canvasHolder.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    renderer.resize(rect.width, rect.height);
  }
}

const resizeObserver = new ResizeObserver(() => handleResize());
resizeObserver.observe(canvasHolder);
window.addEventListener('resize', handleResize);

/* ---------- Animation Loop ---------- */

function loop(now) {
  if (state.maze) {
    if (state.drawProgress < 1) {
      const elapsed = now - state.drawStartTime;
      // Smooth ease-out sketching progress
      const t = Math.min(1, elapsed / state.drawDuration);
      state.drawProgress = 1 - Math.pow(1 - t, 2.2);
      if (t >= 1) state.drawProgress = 1;
    }

    if (state.hintPath) {
      const hintAge = now - state.hintStartedAt;
      if (hintAge > 4200) {
        state.hintPath = null;
        state.hintAlpha = 0;
      } else if (hintAge > 3000) {
        state.hintAlpha = Math.max(0, 1 - (hintAge - 3000) / 1200);
      } else {
        state.hintAlpha = 1;
      }
    }

    renderer.render(state, now);
  }

  requestAnimationFrame(loop);
}

/* ---------- Init ---------- */

buildSpiralRings();
buildShapePicker();
buildDifficultyPicker();
buildCrayonTray();
updateStickerBadge();
syncLandscapePhoneDefault();
handleResize();
startNewMaze(true);
requestAnimationFrame(loop);
