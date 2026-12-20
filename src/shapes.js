/**
 * Shape catalog, difficulty presets, crayon palette, and normalized mask functions.
 * Coordinates (nx, ny) are in [-1, 1] x [-1, 1] with ny = -1 at top and ny = +1 at bottom.
 */

export const DIFFICULTIES = [
  {
    id: 'easy',
    label: '쉬움',
    stars: '★',
    gridBase: 9,
    maskMinGrid: 11,
    polarRings: 4,
    hexRadius: 4,
    newestWeight: 0.86,
  },
  {
    id: 'normal',
    label: '보통',
    stars: '★★',
    gridBase: 13,
    maskMinGrid: 14,
    polarRings: 6,
    hexRadius: 6,
    newestWeight: 0.78,
  },
  {
    id: 'hard',
    label: '어려움',
    stars: '★★★',
    gridBase: 17,
    maskMinGrid: 18,
    polarRings: 8,
    hexRadius: 8,
    newestWeight: 0.70,
  },
  {
    id: 'master',
    label: '고수',
    stars: '★★★★',
    gridBase: 21,
    maskMinGrid: 22,
    polarRings: 10,
    hexRadius: 10,
    newestWeight: 0.64,
  },
];

export const CRAYONS = [
  { id: 'red', name: '빨강', color: '#e94f4f', tip: '#ff7a7a' },
  { id: 'orange', name: '주황', color: '#f38b2a', tip: '#ffb259' },
  { id: 'green', name: '초록', color: '#39a96b', tip: '#66d195' },
  { id: 'blue', name: '파랑', color: '#3b82e6', tip: '#6ea8ff' },
  { id: 'purple', name: '보라', color: '#8b5cf6', tip: '#b394ff' },
  { id: 'rainbow', name: '무지개', color: 'rainbow', tip: '#ff7eb3' },
];

export const SHAPES = [
  {
    id: 'rect',
    name: '네모',
    icon: '📒',
    topology: 'grid',
    startChar: 'bunny',
    goalChar: 'carrot',
    story: '토끼가 맛있는 당근을 찾아요!',
    accent: '#ef6c4d',
    aspect: 1.18,
    doodleTheme: 'garden',
  },
  {
    id: 'heart',
    name: '하트',
    icon: '❤️',
    topology: 'grid',
    startChar: 'bear',
    goalChar: 'honey',
    story: '곰돌이가 달콤한 꿀단지를 찾아요!',
    accent: '#ec4879',
    aspect: 1.0,
    doodleTheme: 'hearts',
  },
  {
    id: 'star',
    name: '별',
    icon: '⭐',
    topology: 'grid',
    startChar: 'rocket',
    goalChar: 'star',
    story: '로켓이 반짝이는 별을 찾아요!',
    accent: '#e89b1e',
    aspect: 1.0,
    gridScale: 1.22,
    doodleTheme: 'space',
  },
  {
    id: 'car',
    name: '자동차',
    icon: '🚗',
    topology: 'grid',
    startChar: 'car',
    goalChar: 'flag',
    story: '부릉부릉! 자동차가 결승선 깃발까지 달려요!',
    accent: '#e64949',
    aspect: 1.32,
    gridScale: 1.12,
    doodleTheme: 'race',
  },
  {
    id: 'train',
    name: '기차',
    icon: '🚂',
    topology: 'grid',
    startChar: 'train',
    goalChar: 'station',
    story: '칙칙폭폭! 기차가 신나는 기차역으로 달려가요!',
    accent: '#2e8b57',
    aspect: 1.36,
    gridScale: 1.15,
    doodleTheme: 'race',
  },
  {
    id: 'rocket',
    name: '로켓',
    icon: '🚀',
    topology: 'grid',
    startChar: 'astronaut',
    goalChar: 'planet',
    story: '우주인이 로켓을 타고 토성을 찾아가요!',
    accent: '#4a7de0',
    aspect: 0.92,
    gridScale: 1.22,
    doodleTheme: 'space',
  },
  {
    id: 'plane',
    name: '비행기',
    icon: '✈️',
    topology: 'grid',
    startChar: 'plane',
    goalChar: 'rainbow',
    story: '슝슝! 비행기가 무지개 구름을 찾아가요!',
    accent: '#2ea5d9',
    aspect: 1.06,
    gridScale: 1.24,
    doodleTheme: 'sky',
  },
  {
    id: 'dino',
    name: '공룡',
    icon: '🦕',
    topology: 'grid',
    startChar: 'dino',
    goalChar: 'egg',
    story: '아기공룡이 알을 찾아가요!',
    accent: '#419e52',
    aspect: 1.08,
    gridScale: 1.22,
    doodleTheme: 'dino',
  },
  {
    id: 'butterfly',
    name: '나비',
    icon: '🦋',
    topology: 'grid',
    startChar: 'caterpillar',
    goalChar: 'flower',
    story: '애벌레가 예쁜 꽃을 찾아요!',
    accent: '#8a5fd6',
    aspect: 1.08,
    doodleTheme: 'meadow',
  },
  {
    id: 'castle',
    name: '성',
    icon: '🏰',
    topology: 'grid',
    startChar: 'puppy',
    goalChar: 'bone',
    story: '강아지가 뼈다귀를 찾아가요!',
    accent: '#3e80d6',
    aspect: 1.0,
    doodleTheme: 'castle',
  },
  {
    id: 'circle',
    name: '달팽이',
    icon: '🐌',
    topology: 'polar',
    startChar: 'snail',
    goalChar: 'leaf',
    story: '달팽이가 빙글빙글 나뭇잎을 찾아요!',
    accent: '#23998e',
    aspect: 1.0,
    doodleTheme: 'rain',
  },
  {
    id: 'hex',
    name: '벌집',
    icon: '🐝',
    topology: 'hex',
    startChar: 'bee',
    goalChar: 'sunflower',
    story: '꿀벌이 해바라기 꿀을 찾아요!',
    accent: '#e59f17',
    aspect: 1.0,
    doodleTheme: 'bees',
  },
];

export function getShapeById(id) {
  return SHAPES.find((s) => s.id === id) || SHAPES[0];
}

export function getDifficultyById(id) {
  return DIFFICULTIES.find((d) => d.id === id) || DIFFICULTIES[1];
}

/* ---------- Geometric helper primitives ---------- */

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-9) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * vx + (py - ay) * vy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function insideCapsule(x, y, ax, ay, bx, by, r) {
  return distToSegment(x, y, ax, ay, bx, by) <= r;
}

function insideEllipse(x, y, cx, cy, rx, ry, angle = 0) {
  const dx = x - cx;
  const dy = y - cy;
  const c = Math.cos(-angle);
  const s = Math.sin(-angle);
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1;
}

function insidePolygon(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const yi = pts[i][1];
    const xj = pts[j][0];
    const yj = pts[j][1];
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Precompute 5-pointed star polygon (plump inner radius so passages stay wide & connected)
const STAR_POLY = (() => {
  const pts = [];
  const outerR = 0.99;
  const innerR = 0.50;
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push([Math.cos(angle) * r, Math.sin(angle) * r + 0.05]);
  }
  return pts;
})();

function insideTriangle(x, y, ax, ay, bx, by, cx, cy) {
  return insidePolygon(x, y, [
    [ax, ay],
    [bx, by],
    [cx, cy],
  ]);
}

/**
 * Evaluates whether normalized point (nx, ny) in [-1, 1]^2 lies inside a grid-masked shape.
 */
export function isInsideShape(shapeId, nx, ny) {
  switch (shapeId) {
    case 'rect':
      return true;

    case 'heart': {
      // Crisp classic heart with clear top cleft
      const x = nx * 1.18;
      const y = -(ny - 0.10) * 1.18;
      const a = x * x + y * y - 1;
      const cleftCut = Math.abs(nx) < 0.13 && ny < -0.42;
      return !cleftCut && a * a * a - x * x * y * y * y <= -0.01;
    }

    case 'star': {
      return insidePolygon(nx, ny, STAR_POLY);
    }

    case 'car': {
      // Chunky side-profile car facing right with roof cabin + two round wheels
      const body = nx >= -0.92 && nx <= 0.92 && ny >= 0.04 && ny <= 0.54;
      const cabin = insidePolygon(nx, ny, [
        [-0.60, 0.08],
        [-0.36, -0.58],
        [0.24, -0.58],
        [0.48, 0.08],
      ]);
      const backWheel = Math.hypot((nx + 0.48) * 1.15, ny - 0.54) <= 0.30;
      const frontWheel = Math.hypot((nx - 0.48) * 1.15, ny - 0.54) <= 0.30;
      return body || cabin || backWheel || frontWheel;
    }

    case 'train': {
      // Classic steam locomotive facing right: tall cab, long boiler, chimney, dome & 3 wheels
      const cab = nx >= -0.90 && nx <= -0.26 && ny >= -0.60 && ny <= 0.44;
      const cabRoof = nx >= -0.95 && nx <= -0.22 && ny >= -0.66 && ny <= -0.44;
      const boiler = nx >= -0.30 && nx <= 0.80 && ny >= -0.20 && ny <= 0.44;
      const cowcatcher = insidePolygon(nx, ny, [
        [0.74, 0.04],
        [0.95, 0.44],
        [0.74, 0.44],
      ]);
      const chimney = nx >= 0.34 && nx <= 0.62 && ny >= -0.78 && ny <= -0.16;
      const chimneyRim = nx >= 0.28 && nx <= 0.68 && ny >= -0.82 && ny <= -0.62;
      const dome = Math.hypot((nx - 0.04) * 1.1, ny + 0.22) <= 0.20;
      const wheel1 = Math.hypot((nx + 0.56) * 1.15, ny - 0.50) <= 0.27;
      const wheel2 = Math.hypot((nx - 0.04) * 1.15, ny - 0.52) <= 0.25;
      const wheel3 = Math.hypot((nx - 0.56) * 1.15, ny - 0.52) <= 0.25;
      return (
        cab ||
        cabRoof ||
        boiler ||
        cowcatcher ||
        chimney ||
        chimneyRim ||
        dome ||
        wheel1 ||
        wheel2 ||
        wheel3
      );
    }

    case 'rocket': {
      // Sleek upright spaceship with nose cone, fuselage, twin flared fins & booster
      const nose = insideTriangle(nx, ny, -0.44, -0.30, 0.44, -0.30, 0, -0.94);
      const fuselage = Math.abs(nx) <= 0.44 && ny >= -0.32 && ny <= 0.64;
      const leftFin = insidePolygon(nx, ny, [
        [-0.38, 0.04],
        [-0.92, 0.58],
        [-0.92, 0.84],
        [-0.38, 0.66],
      ]);
      const rightFin = insidePolygon(nx, ny, [
        [0.38, 0.04],
        [0.92, 0.58],
        [0.92, 0.84],
        [0.38, 0.66],
      ]);
      const nozzle = Math.abs(nx) <= 0.26 && ny >= 0.58 && ny <= 0.86;
      return nose || fuselage || leftFin || rightFin || nozzle;
    }

    case 'plane': {
      // Top-down jet airplane pointing up with fuselage, swept main wings & tail wings
      const ax = Math.abs(nx);
      const fuselage = insideCapsule(nx, ny, 0, -0.78, 0, 0.78, 0.19);
      const mainWing = insidePolygon(ax, ny, [
        [0.12, -0.28],
        [0.94, 0.04],
        [0.94, 0.30],
        [0.12, 0.20],
      ]);
      const tailWing = insidePolygon(ax, ny, [
        [0.10, 0.50],
        [0.58, 0.70],
        [0.58, 0.90],
        [0.10, 0.84],
      ]);
      return fuselage || mainWing || tailWing;
    }

    case 'dino': {
      // Cute long-neck brontosaurus silhouette facing right
      const body = insideEllipse(nx, ny, -0.02, 0.20, 0.47, 0.30, -0.06);
      const neck = insideCapsule(nx, ny, 0.27, 0.06, 0.54, -0.56, 0.17);
      const head = insideEllipse(nx, ny, 0.68, -0.60, 0.26, 0.18, 0.08);
      const tail = insideCapsule(nx, ny, -0.32, 0.28, -0.88, 0.48, 0.16);
      const backLeg = insideCapsule(nx, ny, -0.27, 0.36, -0.29, 0.80, 0.16);
      const frontLeg = insideCapsule(nx, ny, 0.22, 0.36, 0.24, 0.80, 0.16);
      return body || neck || head || tail || backLeg || frontLeg;
    }

    case 'butterfly': {
      const ax = Math.abs(nx);
      const body = insideCapsule(nx, ny, 0, -0.42, 0, 0.52, 0.15);
      const upperWing = insideEllipse(ax, ny, 0.54, -0.36, 0.44, 0.38, -0.28);
      const lowerWing = insideEllipse(ax, ny, 0.44, 0.38, 0.36, 0.32, 0.26);
      const wingBridge = ax <= 0.24 && ny >= -0.22 && ny <= 0.28;
      return body || upperWing || lowerWing || wingBridge;
    }

    case 'castle': {
      const keep = Math.abs(nx) <= 0.84 && ny >= -0.02 && ny <= 0.88;
      const leftTower = nx >= -0.90 && nx <= -0.42 && ny >= -0.50 && ny <= 0.88;
      const rightTower = nx >= 0.42 && nx <= 0.90 && ny >= -0.50 && ny <= 0.88;
      const centerTower = Math.abs(nx) <= 0.29 && ny >= -0.60 && ny <= 0.88;
      const leftRoof = insideTriangle(nx, ny, -0.92, -0.46, -0.40, -0.46, -0.66, -0.86);
      const rightRoof = insideTriangle(nx, ny, 0.40, -0.46, 0.92, -0.46, 0.66, -0.86);
      const centerRoof = insideTriangle(nx, ny, -0.32, -0.56, 0.32, -0.56, 0, -0.95);
      return keep || leftTower || rightTower || centerTower || leftRoof || rightRoof || centerRoof;
    }

    default:
      return true;
  }
}
