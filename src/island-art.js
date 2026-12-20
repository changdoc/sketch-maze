/**
 * Mazeverse-inspired hand-drawn picture-book character & scene illustrations
 * placed inside carved-out pockets ("islands") right inside the maze!
 */

export const ISLAND_THEMES = {
  car: ['trafficLight', 'gasStation', 'cloud', 'sun', 'monster'],
  train: ['tunnel', 'tree', 'cloud', 'duck', 'sun'],
  rocket: ['alien', 'robot', 'volcano', 'moon', 'monster'],
  star: ['alien', 'moon', 'robot', 'cloud', 'balloon'],
  plane: ['cloud', 'sun', 'balloon', 'bird', 'rainbowMini'],
  dino: ['volcano', 'trex', 'tree', 'cloud', 'monster'],
  castle: ['dragon', 'treasure', 'tree', 'cloud', 'monster'],
  rect: ['volcano', 'monster', 'robot', 'dragon', 'cloud', 'balloon'],
  heart: ['cloud', 'balloon', 'duck', 'sun', 'tree'],
  butterfly: ['tree', 'sun', 'cloud', 'bird', 'balloon'],
  circle: ['sun', 'cloud', 'dragon', 'monster'],
  hex: ['sun', 'tree', 'cloud', 'monster', 'balloon'],
};

export const ISLAND_SPEECH = {
  volcano: '부글부글!',
  monster: '히히 힘내!',
  robot: '삐빅! 이쪽?',
  dragon: '쿨쿨... 앗!',
  trex: '크앙! 화이팅!',
  alien: '안녕 지구인!',
  cloud: '둥실둥실~',
  trafficLight: '초록불 씽씽!',
  gasStation: '기름 가득!',
  tunnel: '칙칙폭폭!',
  tree: '시원한 숲!',
  sun: '반짝반짝!',
  moon: '잘 가~',
  balloon: '두둥실~',
  bird: '짹짹 힘내!',
  duck: '꽐꽐 안녕!',
  treasure: '반짝 보물!',
  rainbowMini: '예쁜 무지개!',
};

export function pickIslandTypes(shapeId, count, rng) {
  const pool = [...(ISLAND_THEMES[shapeId] || ISLAND_THEMES.rect)];
  const chosen = [];
  for (let i = 0; i < count; i++) {
    if (pool.length === 0) break;
    const idx = Math.floor(rng() * pool.length);
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
}

/**
 * Draws a charming hand-drawn storybook character inside an island pocket
 * centered at (cx, cy) fitting within (boxW, boxH) CSS pixels.
 */
export function drawIslandArt(ctx, type, cx, cy, boxW, boxH, wiggleAngle = 0) {
  const s = Math.min(boxW, boxH) * 0.37;
  if (s < 8) return;

  ctx.save();
  ctx.translate(cx, cy);
  if (wiggleAngle) ctx.rotate(wiggleAngle);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const ink = '#2d2824';
  const lw = Math.max(1.5, Math.min(3.0, s * 0.095));
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;

  switch (type) {
    case 'volcano': {
      // Erupting cute volcano (inspired by Mazeverse ref #1!)
      // Lava splash crown
      ctx.fillStyle = '#ff7043';
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, -s * 0.36);
      ctx.lineTo(-s * 0.42, -s * 0.82);
      ctx.lineTo(-s * 0.12, -s * 0.56);
      ctx.lineTo(0, -s * 0.92);
      ctx.lineTo(s * 0.14, -s * 0.56);
      ctx.lineTo(s * 0.42, -s * 0.80);
      ctx.lineTo(s * 0.28, -s * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Little flying sparks
      ctx.fillStyle = '#ffd54f';
      for (const [dx, dy] of [[-0.55, -0.58], [0.56, -0.52], [0.05, -0.96]]) {
        ctx.beginPath();
        ctx.arc(dx * s, dy * s, s * 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Mountain cone
      ctx.fillStyle = '#a1887f';
      ctx.beginPath();
      ctx.moveTo(-s * 0.92, s * 0.72);
      ctx.quadraticCurveTo(-s * 0.45, s * 0.15, -s * 0.30, -s * 0.36);
      ctx.lineTo(s * 0.30, -s * 0.36);
      ctx.quadraticCurveTo(s * 0.45, s * 0.15, s * 0.92, s * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cute sleepy eyes on mountain
      drawGoofyEyes(ctx, 0, s * 0.22, s * 0.22, s * 0.13);
      break;
    }

    case 'monster': {
      // Fluffy goofy doodle monster (inspired by Mazeverse ref #1 & #2!)
      ctx.fillStyle = '#ce93d8';
      ctx.beginPath();
      const bumps = 12;
      for (let i = 0; i < bumps; i++) {
        const a0 = (i / bumps) * Math.PI * 2;
        const a1 = ((i + 0.5) / bumps) * Math.PI * 2;
        const a2 = ((i + 1) / bumps) * Math.PI * 2;
        const rIn = s * 0.72;
        const rOut = s * 0.94;
        if (i === 0) ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
        ctx.quadraticCurveTo(
          Math.cos(a1) * rOut,
          Math.sin(a1) * rOut,
          Math.cos(a2) * rIn,
          Math.sin(a2) * rIn
        );
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawGoofyEyes(ctx, 0, -s * 0.12, s * 0.22, s * 0.16);
      // Silly wavy grin
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, s * 0.24);
      ctx.quadraticCurveTo(-s * 0.16, s * 0.44, 0, s * 0.26);
      ctx.quadraticCurveTo(s * 0.16, s * 0.44, s * 0.34, s * 0.24);
      ctx.stroke();
      break;
    }

    case 'robot': {
      // Square friendly robot face (inspired by Mazeverse ref #4!)
      // Antenna
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.62);
      ctx.lineTo(0, -s * 0.88);
      ctx.stroke();
      ctx.fillStyle = '#ff7043';
      ctx.beginPath();
      ctx.arc(0, -s * 0.90, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Ears
      ctx.fillStyle = '#90caf9';
      ctx.fillRect(-s * 0.86, -s * 0.18, s * 0.18, s * 0.38);
      ctx.strokeRect(-s * 0.86, -s * 0.18, s * 0.18, s * 0.38);
      ctx.fillRect(s * 0.68, -s * 0.18, s * 0.18, s * 0.38);
      ctx.strokeRect(s * 0.68, -s * 0.18, s * 0.18, s * 0.38);
      // Head box
      ctx.fillStyle = '#cfd8dc';
      ctx.beginPath();
      ctx.roundRect(-s * 0.68, -s * 0.62, s * 1.36, s * 1.28, s * 0.18);
      ctx.fill();
      ctx.stroke();
      // Glowing eyes
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(-s * 0.26, -s * 0.14, s * 0.17, 0, Math.PI * 2);
      ctx.arc(s * 0.26, -s * 0.14, s * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(-s * 0.24, -s * 0.14, s * 0.06, 0, Math.PI * 2);
      ctx.arc(s * 0.28, -s * 0.14, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      // Grill mouth
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-s * 0.38, s * 0.22, s * 0.76, s * 0.24);
      ctx.strokeRect(-s * 0.38, s * 0.22, s * 0.76, s * 0.24);
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, s * 0.22);
      ctx.lineTo(-s * 0.12, s * 0.46);
      ctx.moveTo(s * 0.14, s * 0.22);
      ctx.lineTo(s * 0.14, s * 0.46);
      ctx.stroke();
      break;
    }

    case 'dragon':
    case 'trex': {
      // Friendly spiky dinosaur / dragon head (inspired by Mazeverse ref #1 & #3!)
      const isDragon = type === 'dragon';
      // Spikes along top
      ctx.fillStyle = isDragon ? '#ffb74d' : '#ff8a65';
      for (let i = 0; i < 3; i++) {
        const bx = -s * 0.56 + i * s * 0.28;
        ctx.beginPath();
        ctx.moveTo(bx - s * 0.14, -s * 0.42);
        ctx.lineTo(bx, -s * 0.78);
        ctx.lineTo(bx + s * 0.14, -s * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Head
      ctx.fillStyle = isDragon ? '#80cbc4' : '#81c784';
      ctx.beginPath();
      ctx.roundRect(-s * 0.74, -s * 0.48, s * 1.48, s * 1.06, s * 0.34);
      ctx.fill();
      ctx.stroke();
      // Zigzag goofy teeth smile
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-s * 0.46, s * 0.20);
      ctx.lineTo(-s * 0.28, s * 0.42);
      ctx.lineTo(-s * 0.10, s * 0.22);
      ctx.lineTo(s * 0.08, s * 0.42);
      ctx.lineTo(s * 0.26, s * 0.22);
      ctx.lineTo(s * 0.44, s * 0.38);
      ctx.lineTo(s * 0.52, s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawGoofyEyes(ctx, -s * 0.04, -s * 0.12, s * 0.24, s * 0.15);
      break;
    }

    case 'alien': {
      // Cute 3-eyed space alien!
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, -s * 0.52);
      ctx.lineTo(-s * 0.48, -s * 0.86);
      ctx.moveTo(s * 0.28, -s * 0.52);
      ctx.lineTo(s * 0.48, -s * 0.86);
      ctx.stroke();
      ctx.fillStyle = '#ffeb3b';
      ctx.beginPath();
      ctx.arc(-s * 0.48, -s * 0.86, s * 0.11, 0, Math.PI * 2);
      ctx.arc(s * 0.48, -s * 0.86, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#aed581';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.08, s * 0.78, s * 0.64, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 3 eyes!
      for (const ex of [-s * 0.34, 0, s * 0.34]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex, -s * 0.08, s * 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(ex, -s * 0.08, s * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, s * 0.24, s * 0.20, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'cloud': {
      // Fluffy smiling cloud (inspired by Mazeverse ref #2!)
      ctx.fillStyle = '#e3f2fd';
      ctx.beginPath();
      ctx.arc(-s * 0.44, s * 0.14, s * 0.38, 0, Math.PI * 2);
      ctx.arc(0, -s * 0.12, s * 0.48, 0, Math.PI * 2);
      ctx.arc(s * 0.46, s * 0.12, s * 0.38, 0, Math.PI * 2);
      ctx.arc(0, s * 0.22, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
      // Clean outer cloud contour
      ctx.beginPath();
      ctx.arc(-s * 0.44, s * 0.14, s * 0.38, Math.PI * 0.5, Math.PI * 1.6);
      ctx.arc(0, -s * 0.12, s * 0.48, Math.PI * 1.15, Math.PI * 1.9);
      ctx.arc(s * 0.46, s * 0.12, s * 0.38, Math.PI * 1.45, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawGoofyEyes(ctx, 0, s * 0.02, s * 0.20, s * 0.12);
      ctx.beginPath();
      ctx.arc(0, s * 0.22, s * 0.14, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'trafficLight': {
      ctx.fillStyle = '#546e7a';
      ctx.beginPath();
      ctx.roundRect(-s * 0.38, -s * 0.86, s * 0.76, s * 1.54, s * 0.18);
      ctx.fill();
      ctx.stroke();
      const lights = [
        [-s * 0.48, '#ef5350'],
        [-s * 0.08, '#ffca28'],
        [s * 0.32, '#66bb6a'],
      ];
      for (const [ly, col] of lights) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, ly, s * 0.17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'gasStation': {
      ctx.fillStyle = '#ef5350';
      ctx.beginPath();
      ctx.roundRect(-s * 0.54, -s * 0.72, s * 0.92, s * 1.42, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff9c4';
      ctx.fillRect(-s * 0.38, -s * 0.54, s * 0.60, s * 0.40);
      ctx.strokeRect(-s * 0.38, -s * 0.54, s * 0.60, s * 0.40);
      // Hose
      ctx.beginPath();
      ctx.moveTo(s * 0.38, -s * 0.24);
      ctx.quadraticCurveTo(s * 0.82, 0, s * 0.66, s * 0.52);
      ctx.stroke();
      // Smile on pump
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(-s * 0.20, s * 0.18, s * 0.06, 0, Math.PI * 2);
      ctx.arc(s * 0.04, s * 0.18, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-s * 0.08, s * 0.28, s * 0.12, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'tunnel': {
      // Mountain with dark train tunnel arch
      ctx.fillStyle = '#81c784';
      ctx.beginPath();
      ctx.moveTo(-s * 0.92, s * 0.66);
      ctx.quadraticCurveTo(0, -s * 1.12, s * 0.92, s * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4e342e';
      ctx.beginPath();
      ctx.arc(0, s * 0.66, s * 0.44, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Little tracks
      ctx.strokeStyle = '#ffca28';
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, s * 0.66);
      ctx.lineTo(-s * 0.08, s * 0.32);
      ctx.moveTo(s * 0.16, s * 0.66);
      ctx.lineTo(s * 0.08, s * 0.32);
      ctx.stroke();
      break;
    }

    case 'tree': {
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(-s * 0.18, s * 0.16, s * 0.36, s * 0.64);
      ctx.strokeRect(-s * 0.18, s * 0.16, s * 0.36, s * 0.64);
      ctx.fillStyle = '#66bb6a';
      ctx.beginPath();
      ctx.arc(0, -s * 0.22, s * 0.56, 0, Math.PI * 2);
      ctx.arc(-s * 0.36, s * 0.02, s * 0.36, 0, Math.PI * 2);
      ctx.arc(s * 0.36, s * 0.02, s * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Little red apples
      ctx.fillStyle = '#ef5350';
      for (const [ax, ay] of [[-0.24, -0.26], [0.22, -0.10], [-0.04, 0.06]]) {
        ctx.beginPath();
        ctx.arc(ax * s, ay * s, s * 0.10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'sun': {
      ctx.fillStyle = '#ffd54f';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
        ctx.lineTo(Math.cos(a) * s * 0.94, Math.sin(a) * s * 0.94);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawGoofyEyes(ctx, 0, -s * 0.06, s * 0.18, s * 0.11);
      ctx.beginPath();
      ctx.arc(0, s * 0.14, s * 0.16, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'moon': {
      ctx.fillStyle = '#ffe082';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.72, 0.35 * Math.PI, 1.65 * Math.PI);
      ctx.quadraticCurveTo(-s * 0.25, 0, Math.cos(0.35 * Math.PI) * s * 0.72, Math.sin(0.35 * Math.PI) * s * 0.72);
      ctx.fill();
      ctx.stroke();
      // Sleepy eye
      ctx.beginPath();
      ctx.arc(-s * 0.26, -s * 0.08, s * 0.10, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'balloon': {
      // Hot air balloon
      ctx.fillStyle = '#ff8a65';
      ctx.beginPath();
      ctx.arc(0, -s * 0.24, s * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.24, s * 0.24, s * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Strings + basket
      ctx.beginPath();
      ctx.moveTo(-s * 0.22, s * 0.26);
      ctx.lineTo(-s * 0.16, s * 0.52);
      ctx.moveTo(s * 0.22, s * 0.26);
      ctx.lineTo(s * 0.16, s * 0.52);
      ctx.stroke();
      ctx.fillStyle = '#a1887f';
      ctx.fillRect(-s * 0.22, s * 0.52, s * 0.44, s * 0.30);
      ctx.strokeRect(-s * 0.22, s * 0.52, s * 0.44, s * 0.30);
      break;
    }

    case 'duck':
    case 'bird': {
      ctx.fillStyle = type === 'duck' ? '#ffd54f' : '#64b5f6';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.22, s * 0.62, s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-s * 0.30, -s * 0.26, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Beak
      ctx.fillStyle = '#ff7043';
      ctx.beginPath();
      ctx.moveTo(-s * 0.62, -s * 0.30);
      ctx.lineTo(-s * 0.90, -s * 0.18);
      ctx.lineTo(-s * 0.58, -s * 0.10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(-s * 0.36, -s * 0.32, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'treasure': {
      ctx.fillStyle = '#a1887f';
      ctx.beginPath();
      ctx.roundRect(-s * 0.68, -s * 0.36, s * 1.36, s * 0.98, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-s * 0.68, -s * 0.02, s * 1.36, s * 0.18);
      ctx.strokeRect(-s * 0.68, -s * 0.02, s * 1.36, s * 0.18);
      ctx.fillRect(-s * 0.14, -s * 0.12, s * 0.28, s * 0.36);
      ctx.strokeRect(-s * 0.14, -s * 0.12, s * 0.28, s * 0.36);
      break;
    }

    default: {
      // Rainbow mini
      const cols = ['#ef5350', '#ffca28', '#66bb6a', '#42a5f5'];
      cols.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(2, s * 0.16);
        ctx.beginPath();
        ctx.arc(0, s * 0.36, s * (0.78 - i * 0.16), Math.PI, 0);
        ctx.stroke();
      });
      break;
    }
  }

  ctx.restore();
}

function drawGoofyEyes(ctx, cx, cy, sep, r) {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - sep, cy, r, 0, Math.PI * 2);
  ctx.arc(cx + sep, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2d2824';
  ctx.beginPath();
  ctx.arc(cx - sep + r * 0.2, cy, r * 0.42, 0, Math.PI * 2);
  ctx.arc(cx + sep - r * 0.2, cy, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
}
