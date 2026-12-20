import { createRng } from './prng.js';

/**
 * Rich Mazeverse-inspired hand-drawn sketchbook character & scene library.
 * Uses loose pastel watercolor tint + crisp dark-ink sketchy outlines so every drawing
 * blends naturally into the hand-drawn maze walls rather than looking like a pasted sticker!
 */

export const ISLAND_THEMES = {
  car: ['trafficLight', 'gasStation', 'excavator', 'fireTruck', 'tree', 'cloud', 'tent', 'sun'],
  train: ['tunnel', 'tree', 'tent', 'bridge', 'cloud', 'owl', 'whale', 'sun', 'sailboat'],
  rocket: ['ufo', 'alien', 'robot', 'moon', 'volcano', 'ghost', 'monster', 'sun'],
  star: ['ufo', 'alien', 'moon', 'robot', 'balloon', 'cloud', 'ghost', 'owl'],
  plane: ['cloud', 'balloon', 'helicopter', 'sun', 'owl', 'moon', 'bridge', 'sailboat'],
  dino: ['volcano', 'trex', 'stegosaurus', 'tree', 'tent', 'cloud', 'monster', 'sun'],
  castle: ['dragon', 'treasure', 'ghost', 'owl', 'tree', 'tent', 'cat', 'castleMini'],
  rect: [
    'volcano', 'monster', 'robot', 'dragon', 'whale', 'octopus', 'excavator',
    'fireTruck', 'ufo', 'trex', 'submarine', 'balloon', 'cat', 'tent', 'icecream',
  ],
  heart: ['cat', 'balloon', 'icecream', 'whale', 'cloud', 'owl', 'sun', 'tree', 'castleMini'],
  butterfly: ['tree', 'sun', 'cloud', 'owl', 'balloon', 'cat', 'tent', 'icecream'],
  circle: ['octopus', 'whale', 'submarine', 'shark', 'sun', 'dragon', 'monster', 'ufo'],
  hex: ['sun', 'tree', 'owl', 'balloon', 'cat', 'dragon', 'monster', 'icecream'],
};

export const ISLAND_TINT = {
  volcano: 'rgba(255, 138, 101, 0.10)',
  trex: 'rgba(129, 199, 132, 0.11)',
  stegosaurus: 'rgba(100, 181, 246, 0.10)',
  dragon: 'rgba(128, 203, 196, 0.11)',
  monster: 'rgba(206, 147, 216, 0.11)',
  ghost: 'rgba(179, 157, 219, 0.10)',
  robot: 'rgba(144, 164, 174, 0.11)',
  ufo: 'rgba(129, 212, 250, 0.11)',
  alien: 'rgba(174, 213, 129, 0.11)',
  excavator: 'rgba(255, 213, 79, 0.12)',
  fireTruck: 'rgba(239, 83, 80, 0.09)',
  trafficLight: 'rgba(255, 202, 40, 0.10)',
  gasStation: 'rgba(239, 83, 80, 0.09)',
  helicopter: 'rgba(100, 181, 246, 0.10)',
  submarine: 'rgba(79, 195, 247, 0.11)',
  sailboat: 'rgba(79, 195, 247, 0.11)',
  whale: 'rgba(79, 195, 247, 0.12)',
  octopus: 'rgba(244, 143, 177, 0.11)',
  shark: 'rgba(129, 212, 250, 0.12)',
  tunnel: 'rgba(129, 199, 132, 0.11)',
  bridge: 'rgba(255, 213, 79, 0.11)',
  tent: 'rgba(255, 183, 77, 0.11)',
  tree: 'rgba(129, 199, 132, 0.11)',
  cloud: 'rgba(144, 202, 249, 0.11)',
  sun: 'rgba(255, 213, 79, 0.13)',
  moon: 'rgba(255, 224, 130, 0.12)',
  balloon: 'rgba(255, 138, 101, 0.10)',
  cat: 'rgba(255, 204, 128, 0.11)',
  owl: 'rgba(188, 170, 164, 0.11)',
  treasure: 'rgba(255, 213, 79, 0.12)',
  icecream: 'rgba(244, 143, 177, 0.11)',
  castleMini: 'rgba(255, 204, 128, 0.12)',
};

export const ISLAND_SPEECH = {
  volcano: '부글부글!',
  trex: '크앙! 화이팅!',
  stegosaurus: '쿵쿵! 이쪽이야!',
  dragon: '쿨쿨... 앗!',
  monster: '히히 간지러워!',
  ghost: '우우~ 놀랐지?',
  robot: '삐빅! 정답 근처!',
  ufo: '위잉~ 우주 여행!',
  alien: '안녕 지구 친구!',
  excavator: '영차영차 굴삭기!',
  fireTruck: '삐뽀삐뽀 출동!',
  trafficLight: '초록불 씽씽!',
  gasStation: '기름 꽉꽉!',
  helicopter: '두두두 날아가요!',
  submarine: '보글보글 잠수함!',
  sailboat: '바람 타고 슝~',
  whale: '푸우~ 물줄기!',
  octopus: '팔랑팔랑 문어!',
  shark: '뚜루루 아기상어!',
  tunnel: '칙칙폭폭 터널!',
  bridge: '무지개 다리!',
  tent: '캠핑 재밌다!',
  tree: '시원한 사과숲!',
  cloud: '둥실둥실~',
  sun: '반짝반짝 힘내!',
  moon: '잘 가~ 안녕!',
  balloon: '하늘 높이 둥실!',
  cat: '야옹~ 파이팅!',
  owl: '부엉부엉 멋져!',
  treasure: '반짝반짝 보물!',
  icecream: '달콤한 아이스크림!',
  castleMini: '모래성 완성!',
};

export const DEAD_END_DOODLES = [
  'flower',
  'mushroom',
  'star',
  'spiral',
  'paw',
  'note',
  'heart',
  'grass',
  'tinyCloud',
  'smiley',
];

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
 * Draws a sketchy, storybook-style hand-drawn illustration inside an organic pocket,
 * plus contextual little accent doodles (stars, ripples, puffs, grass) into any extra lobes!
 */
export function drawIslandArt(ctx, island, cx, cy, boxW, boxH, wiggleAngle, lobePointsScreen) {
  const type = island.type;
  // Generous natural sizing so the drawing fills its organic pocket instead of floating tiny inside a box!
  const s = Math.min(boxW, boxH) * 0.42;
  if (s < 8) return;

  const ink = '#342f2a';
  const lw = Math.max(1.5, Math.min(2.9, s * 0.088));

  // 1. Contextual accent doodles in extra irregular lobes of the organic blob!
  if (lobePointsScreen && lobePointsScreen.length > 0) {
    drawLobeAccents(ctx, type, lobePointsScreen, s * 0.34, ink, island.id);
  }

  ctx.save();
  ctx.translate(cx, cy);
  if (wiggleAngle) ctx.rotate(wiggleAngle);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.lineWidth = lw;

  switch (type) {
    case 'volcano': {
      // Rising smoke puffs
      ctx.fillStyle = 'rgba(220, 214, 205, 0.7)';
      ctx.beginPath();
      ctx.arc(-s * 0.28, -s * 0.78, s * 0.14, 0, Math.PI * 2);
      ctx.arc(s * 0.22, -s * 0.86, s * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Lava burst
      ctx.fillStyle = '#ff8a65';
      ctx.beginPath();
      ctx.moveTo(-s * 0.30, -s * 0.30);
      ctx.lineTo(-s * 0.42, -s * 0.70);
      ctx.lineTo(-s * 0.12, -s * 0.46);
      ctx.lineTo(0, -s * 0.82);
      ctx.lineTo(s * 0.14, -s * 0.46);
      ctx.lineTo(s * 0.44, -s * 0.68);
      ctx.lineTo(s * 0.30, -s * 0.30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Mountain cone
      ctx.fillStyle = '#bcaaa4';
      ctx.beginPath();
      ctx.moveTo(-s * 0.90, s * 0.72);
      ctx.quadraticCurveTo(-s * 0.46, s * 0.16, -s * 0.30, -s * 0.30);
      ctx.lineTo(s * 0.30, -s * 0.30);
      ctx.quadraticCurveTo(s * 0.46, s * 0.16, s * 0.90, s * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sketch hatching lines on slope
      ctx.beginPath();
      ctx.moveTo(-s * 0.56, s * 0.46);
      ctx.lineTo(-s * 0.36, s * 0.14);
      ctx.moveTo(s * 0.52, s * 0.48);
      ctx.lineTo(s * 0.36, s * 0.20);
      ctx.stroke();
      drawGoofyEyes(ctx, 0, s * 0.24, s * 0.22, s * 0.13);
      break;
    }

    case 'excavator': {
      // Cute yellow excavator / digger!
      // Arm + bucket
      ctx.strokeStyle = ink;
      ctx.fillStyle = '#ffca28';
      ctx.beginPath();
      ctx.moveTo(s * 0.18, -s * 0.12);
      ctx.lineTo(s * 0.54, -s * 0.62);
      ctx.lineTo(s * 0.84, -s * 0.20);
      ctx.lineTo(s * 0.70, -s * 0.12);
      ctx.lineTo(s * 0.48, -s * 0.42);
      ctx.lineTo(s * 0.24, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Bucket scoop
      ctx.fillStyle = '#90a4ae';
      ctx.beginPath();
      ctx.moveTo(s * 0.72, -s * 0.20);
      ctx.lineTo(s * 0.96, s * 0.04);
      ctx.quadraticCurveTo(s * 0.84, s * 0.32, s * 0.58, s * 0.20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cab
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.roundRect(-s * 0.74, -s * 0.48, s * 0.78, s * 0.68, s * 0.14);
      ctx.fill();
      ctx.stroke();
      // Window
      ctx.fillStyle = '#b3e5fc';
      ctx.beginPath();
      ctx.roundRect(-s * 0.58, -s * 0.36, s * 0.46, s * 0.32, s * 0.08);
      ctx.fill();
      ctx.stroke();
      // Track base
      ctx.fillStyle = '#546e7a';
      ctx.beginPath();
      ctx.roundRect(-s * 0.82, s * 0.20, s * 1.18, s * 0.36, s * 0.18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff8e1';
      for (const wx of [-s * 0.58, -s * 0.22, s * 0.12]) {
        ctx.beginPath();
        ctx.arc(wx, s * 0.38, s * 0.10, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'fireTruck': {
      // Cute red fire truck with ladder & siren!
      ctx.fillStyle = '#4fc3f7';
      ctx.beginPath();
      ctx.arc(s * 0.34, -s * 0.56, s * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Ladder on roof
      ctx.fillStyle = '#eceff1';
      ctx.fillRect(-s * 0.76, -s * 0.56, s * 0.90, s * 0.16);
      ctx.strokeRect(-s * 0.76, -s * 0.56, s * 0.90, s * 0.16);
      // Body
      ctx.fillStyle = '#ef5350';
      ctx.beginPath();
      ctx.roundRect(-s * 0.84, -s * 0.38, s * 1.68, s * 0.74, s * 0.16);
      ctx.fill();
      ctx.stroke();
      // Windshield
      ctx.fillStyle = '#b3e5fc';
      ctx.fillRect(s * 0.26, -s * 0.26, s * 0.44, s * 0.30);
      ctx.strokeRect(s * 0.26, -s * 0.26, s * 0.44, s * 0.30);
      // White stripe
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-s * 0.76, s * 0.06, s * 0.92, s * 0.14);
      // Wheels
      ctx.fillStyle = '#3d3731';
      for (const wx of [-s * 0.46, s * 0.46]) {
        ctx.beginPath();
        ctx.arc(wx, s * 0.40, s * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'helicopter': {
      // Top rotor blades
      ctx.beginPath();
      ctx.moveTo(-s * 0.74, -s * 0.68);
      ctx.lineTo(s * 0.74, -s * 0.68);
      ctx.moveTo(0, -s * 0.68);
      ctx.lineTo(0, -s * 0.42);
      ctx.stroke();
      // Tail boom
      ctx.fillStyle = '#64b5f6';
      ctx.beginPath();
      ctx.moveTo(-s * 0.36, -s * 0.10);
      ctx.lineTo(-s * 0.88, -s * 0.20);
      ctx.lineTo(-s * 0.88, s * 0.04);
      ctx.lineTo(-s * 0.36, s * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tail rotor
      ctx.beginPath();
      ctx.moveTo(-s * 0.88, -s * 0.36);
      ctx.lineTo(-s * 0.88, s * 0.18);
      ctx.stroke();
      // Cabin
      ctx.beginPath();
      ctx.ellipse(s * 0.14, 0, s * 0.56, s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glass dome
      ctx.fillStyle = '#e1f5fe';
      ctx.beginPath();
      ctx.arc(s * 0.32, -s * 0.04, s * 0.26, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Skids
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, s * 0.58);
      ctx.lineTo(s * 0.66, s * 0.58);
      ctx.moveTo(-s * 0.04, s * 0.40);
      ctx.lineTo(-s * 0.04, s * 0.58);
      ctx.moveTo(s * 0.36, s * 0.40);
      ctx.lineTo(s * 0.36, s * 0.58);
      ctx.stroke();
      break;
    }

    case 'submarine': {
      // Periscope
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.38);
      ctx.lineTo(0, -s * 0.78);
      ctx.lineTo(s * 0.24, -s * 0.78);
      ctx.stroke();
      // Tower
      ctx.fillStyle = '#ffb74d';
      ctx.beginPath();
      ctx.roundRect(-s * 0.24, -s * 0.48, s * 0.48, s * 0.30, s * 0.10);
      ctx.fill();
      ctx.stroke();
      // Propeller
      ctx.fillStyle = '#ef5350';
      ctx.beginPath();
      ctx.ellipse(-s * 0.82, s * 0.06, s * 0.12, s * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hull
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.06, s * 0.78, s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Portholes
      ctx.fillStyle = '#b3e5fc';
      for (const px of [-s * 0.32, s * 0.02, s * 0.36]) {
        ctx.beginPath();
        ctx.arc(px, s * 0.06, s * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'sailboat': {
      // Sails
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.84);
      ctx.lineTo(0, s * 0.18);
      ctx.lineTo(-s * 0.66, s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffab91';
      ctx.beginPath();
      ctx.moveTo(s * 0.08, -s * 0.66);
      ctx.lineTo(s * 0.62, s * 0.18);
      ctx.lineTo(s * 0.08, s * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hull
      ctx.fillStyle = '#8d6e63';
      ctx.beginPath();
      ctx.moveTo(-s * 0.82, s * 0.26);
      ctx.lineTo(s * 0.82, s * 0.26);
      ctx.lineTo(s * 0.56, s * 0.66);
      ctx.lineTo(-s * 0.56, s * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Waves
      ctx.strokeStyle = '#4fc3f7';
      ctx.beginPath();
      ctx.moveTo(-s * 0.84, s * 0.78);
      ctx.quadraticCurveTo(-s * 0.42, s * 0.64, 0, s * 0.78);
      ctx.quadraticCurveTo(s * 0.42, s * 0.92, s * 0.84, s * 0.78);
      ctx.stroke();
      break;
    }

    case 'whale': {
      // Water spout!
      ctx.strokeStyle = '#4fc3f7';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.46);
      ctx.quadraticCurveTo(-s * 0.10, -s * 0.88, -s * 0.34, -s * 0.76);
      ctx.moveTo(0, -s * 0.46);
      ctx.quadraticCurveTo(s * 0.10, -s * 0.88, s * 0.34, -s * 0.76);
      ctx.stroke();
      ctx.strokeStyle = ink;
      // Whale body + tail
      ctx.fillStyle = '#64b5f6';
      ctx.beginPath();
      ctx.moveTo(s * 0.56, s * 0.10);
      ctx.quadraticCurveTo(s * 0.84, -s * 0.12, s * 0.92, -s * 0.38);
      ctx.quadraticCurveTo(s * 0.72, -s * 0.22, s * 0.64, -s * 0.12);
      ctx.quadraticCurveTo(s * 0.96, s * 0.04, s * 0.88, s * 0.26);
      ctx.quadraticCurveTo(s * 0.66, s * 0.20, s * 0.50, s * 0.36);
      ctx.quadraticCurveTo(-s * 0.10, s * 0.62, -s * 0.68, s * 0.42);
      ctx.quadraticCurveTo(-s * 0.94, s * 0.16, -s * 0.74, -s * 0.26);
      ctx.quadraticCurveTo(-s * 0.32, -s * 0.62, s * 0.34, -s * 0.34);
      ctx.quadraticCurveTo(s * 0.54, -s * 0.18, s * 0.56, s * 0.10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Belly + happy eye
      ctx.fillStyle = '#e3f2fd';
      ctx.beginPath();
      ctx.arc(-s * 0.36, s * 0.32, s * 0.26, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(-s * 0.44, -s * 0.04, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-s * 0.48, s * 0.12, s * 0.16, 0.1 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'octopus': {
      // Wiggly tentacles
      ctx.fillStyle = '#f48fb1';
      for (const tx of [-0.58, -0.22, 0.22, 0.58]) {
        ctx.beginPath();
        ctx.moveTo(tx * s * 0.65, s * 0.10);
        ctx.quadraticCurveTo(tx * s * 1.15, s * 0.46, tx * s * 0.95, s * 0.76);
        ctx.stroke();
      }
      // Round octopus head
      ctx.beginPath();
      ctx.arc(0, -s * 0.14, s * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawGoofyEyes(ctx, 0, -s * 0.18, s * 0.20, s * 0.14);
      ctx.beginPath();
      ctx.arc(0, s * 0.08, s * 0.14, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'shark': {
      // Cute baby shark with dorsal fin!
      ctx.fillStyle = '#81d4fa';
      // Dorsal fin
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, -s * 0.36);
      ctx.lineTo(s * 0.08, -s * 0.80);
      ctx.lineTo(s * 0.26, -s * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Body
      ctx.beginPath();
      ctx.ellipse(-s * 0.08, s * 0.04, s * 0.74, s * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tail
      ctx.beginPath();
      ctx.moveTo(s * 0.60, s * 0.02);
      ctx.lineTo(s * 0.92, -s * 0.32);
      ctx.lineTo(s * 0.82, s * 0.04);
      ctx.lineTo(s * 0.92, s * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Friendly toothy grin
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-s * 0.74, s * 0.14);
      ctx.lineTo(-s * 0.30, s * 0.16);
      ctx.lineTo(-s * 0.50, s * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(-s * 0.44, -s * 0.10, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'ufo': {
      // Tractor beam
      ctx.fillStyle = 'rgba(255, 238, 88, 0.30)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, s * 0.24);
      ctx.lineTo(-s * 0.54, s * 0.82);
      ctx.lineTo(s * 0.54, s * 0.82);
      ctx.lineTo(s * 0.28, s * 0.24);
      ctx.closePath();
      ctx.fill();
      // Glass dome
      ctx.fillStyle = '#b3e5fc';
      ctx.beginPath();
      ctx.arc(0, -s * 0.12, s * 0.44, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      // Saucer ring
      ctx.fillStyle = '#b0bec5';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.06, s * 0.88, s * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Lights
      ctx.fillStyle = '#ffeb3b';
      for (const lx of [-s * 0.48, 0, s * 0.48]) {
        ctx.beginPath();
        ctx.arc(lx, s * 0.08, s * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'stegosaurus': {
      // Cute spiky back plates
      ctx.fillStyle = '#ffca28';
      for (let i = 0; i < 4; i++) {
        const bx = -s * 0.42 + i * s * 0.24;
        ctx.beginPath();
        ctx.moveTo(bx - s * 0.12, -s * 0.24);
        ctx.lineTo(bx, -s * 0.62);
        ctx.lineTo(bx + s * 0.12, -s * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Body + head + tail
      ctx.fillStyle = '#64b5f6';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.08, s * 0.64, s * 0.40, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-s * 0.66, s * 0.12, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Legs
      ctx.fillRect(-s * 0.40, s * 0.36, s * 0.22, s * 0.36);
      ctx.strokeRect(-s * 0.40, s * 0.36, s * 0.22, s * 0.36);
      ctx.fillRect(s * 0.20, s * 0.36, s * 0.22, s * 0.36);
      ctx.strokeRect(s * 0.20, s * 0.36, s * 0.22, s * 0.36);
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(-s * 0.72, s * 0.08, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'ghost': {
      // Friendly playful ghost!
      ctx.fillStyle = '#f3e5f5';
      ctx.beginPath();
      ctx.moveTo(-s * 0.62, s * 0.66);
      ctx.lineTo(-s * 0.62, -s * 0.14);
      ctx.arc(0, -s * 0.14, s * 0.62, Math.PI, 0);
      ctx.lineTo(s * 0.62, s * 0.66);
      ctx.quadraticCurveTo(s * 0.42, s * 0.44, s * 0.20, s * 0.66);
      ctx.quadraticCurveTo(0, s * 0.44, -s * 0.20, s * 0.66);
      ctx.quadraticCurveTo(-s * 0.42, s * 0.44, -s * 0.62, s * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawGoofyEyes(ctx, 0, -s * 0.14, s * 0.20, s * 0.14);
      ctx.fillStyle = '#f48fb1';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.18, s * 0.14, s * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'cat': {
      // Cute kitty face!
      ctx.fillStyle = '#ffcc80';
      ctx.beginPath();
      ctx.moveTo(-s * 0.56, -s * 0.20);
      ctx.lineTo(-s * 0.64, -s * 0.78);
      ctx.lineTo(-s * 0.14, -s * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.56, -s * 0.20);
      ctx.lineTo(s * 0.64, -s * 0.78);
      ctx.lineTo(s * 0.14, -s * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, s * 0.08, s * 0.68, s * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Whiskers
      ctx.beginPath();
      ctx.moveTo(-s * 0.88, s * 0.04);
      ctx.lineTo(-s * 0.52, s * 0.08);
      ctx.moveTo(-s * 0.86, s * 0.22);
      ctx.lineTo(-s * 0.52, s * 0.18);
      ctx.moveTo(s * 0.88, s * 0.04);
      ctx.lineTo(s * 0.52, s * 0.08);
      ctx.moveTo(s * 0.86, s * 0.22);
      ctx.lineTo(s * 0.52, s * 0.18);
      ctx.stroke();
      drawGoofyEyes(ctx, 0, -s * 0.04, s * 0.22, s * 0.12);
      ctx.beginPath();
      ctx.moveTo(-s * 0.14, s * 0.22);
      ctx.quadraticCurveTo(0, s * 0.34, s * 0.14, s * 0.22);
      ctx.stroke();
      break;
    }

    case 'owl': {
      ctx.fillStyle = '#bcaaa4';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.06, s * 0.62, s * 0.70, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Ear tufts
      ctx.beginPath();
      ctx.moveTo(-s * 0.44, -s * 0.48);
      ctx.lineTo(-s * 0.56, -s * 0.78);
      ctx.lineTo(-s * 0.18, -s * 0.60);
      ctx.moveTo(s * 0.44, -s * 0.48);
      ctx.lineTo(s * 0.56, -s * 0.78);
      ctx.lineTo(s * 0.18, -s * 0.60);
      ctx.stroke();
      // Big owl eyes
      drawGoofyEyes(ctx, 0, -s * 0.14, s * 0.24, s * 0.20);
      // Beak
      ctx.fillStyle = '#ffb74d';
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, s * 0.08);
      ctx.lineTo(s * 0.12, s * 0.08);
      ctx.lineTo(0, s * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'tent': {
      // Camping tent + little campfire!
      ctx.fillStyle = '#ffb74d';
      ctx.beginPath();
      ctx.moveTo(-s * 0.84, s * 0.62);
      ctx.lineTo(0, -s * 0.68);
      ctx.lineTo(s * 0.84, s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tent opening
      ctx.fillStyle = '#5d4037';
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, s * 0.62);
      ctx.lineTo(0, -s * 0.04);
      ctx.lineTo(s * 0.28, s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Little flag on top
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.68);
      ctx.lineTo(0, -s * 0.90);
      ctx.stroke();
      ctx.fillStyle = '#ef5350';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.90);
      ctx.lineTo(s * 0.28, -s * 0.80);
      ctx.lineTo(0, -s * 0.70);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bridge': {
      // Rainbow arch bridge!
      const cols = ['#ef5350', '#ffca28', '#66bb6a', '#42a5f5'];
      cols.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = Math.max(2, s * 0.14);
        ctx.beginPath();
        ctx.arc(0, s * 0.44, s * (0.86 - i * 0.13), Math.PI, 0);
        ctx.stroke();
      });
      ctx.strokeStyle = ink;
      ctx.lineWidth = lw;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-s * 0.62, s * 0.46, s * 0.24, 0, Math.PI * 2);
      ctx.arc(s * 0.62, s * 0.46, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'icecream': {
      // Cone
      ctx.fillStyle = '#ffcc80';
      ctx.beginPath();
      ctx.moveTo(-s * 0.40, s * 0.04);
      ctx.lineTo(s * 0.40, s * 0.04);
      ctx.lineTo(0, s * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 2 scoops
      ctx.fillStyle = '#f48fb1';
      ctx.beginPath();
      ctx.arc(0, -s * 0.10, s * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff59d';
      ctx.beginPath();
      ctx.arc(0, -s * 0.50, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cherry
      ctx.fillStyle = '#ef5350';
      ctx.beginPath();
      ctx.arc(0, -s * 0.84, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'castleMini': {
      ctx.fillStyle = '#ffe0b2';
      ctx.fillRect(-s * 0.72, -s * 0.12, s * 1.44, s * 0.78);
      ctx.strokeRect(-s * 0.72, -s * 0.12, s * 1.44, s * 0.78);
      // 3 battlements
      for (const tx of [-s * 0.72, -s * 0.18, s * 0.36]) {
        ctx.fillRect(tx, -s * 0.46, s * 0.36, s * 0.34);
        ctx.strokeRect(tx, -s * 0.46, s * 0.36, s * 0.34);
      }
      // Door arch
      ctx.fillStyle = '#8d6e63';
      ctx.beginPath();
      ctx.arc(0, s * 0.66, s * 0.28, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Little flag
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.46);
      ctx.lineTo(0, -s * 0.84);
      ctx.stroke();
      ctx.fillStyle = '#ef5350';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.84);
      ctx.lineTo(s * 0.32, -s * 0.72);
      ctx.lineTo(0, -s * 0.60);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'monster': {
      ctx.fillStyle = '#ce93d8';
      ctx.beginPath();
      const bumps = 12;
      for (let i = 0; i < bumps; i++) {
        const a0 = (i / bumps) * Math.PI * 2;
        const a1 = ((i + 0.5) / bumps) * Math.PI * 2;
        const a2 = ((i + 1) / bumps) * Math.PI * 2;
        const rIn = s * 0.70;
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
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, s * 0.24);
      ctx.quadraticCurveTo(-s * 0.16, s * 0.44, 0, s * 0.26);
      ctx.quadraticCurveTo(s * 0.16, s * 0.44, s * 0.34, s * 0.24);
      ctx.stroke();
      break;
    }

    case 'robot': {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.60);
      ctx.lineTo(0, -s * 0.86);
      ctx.stroke();
      ctx.fillStyle = '#ff7043';
      ctx.beginPath();
      ctx.arc(0, -s * 0.88, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#90caf9';
      ctx.fillRect(-s * 0.84, -s * 0.18, s * 0.18, s * 0.36);
      ctx.strokeRect(-s * 0.84, -s * 0.18, s * 0.18, s * 0.36);
      ctx.fillRect(s * 0.66, -s * 0.18, s * 0.18, s * 0.36);
      ctx.strokeRect(s * 0.66, -s * 0.18, s * 0.18, s * 0.36);
      ctx.fillStyle = '#cfd8dc';
      ctx.beginPath();
      ctx.roundRect(-s * 0.66, -s * 0.60, s * 1.32, s * 1.24, s * 0.18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(-s * 0.24, -s * 0.12, s * 0.16, 0, Math.PI * 2);
      ctx.arc(s * 0.24, -s * 0.12, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(-s * 0.22, -s * 0.12, s * 0.06, 0, Math.PI * 2);
      ctx.arc(s * 0.26, -s * 0.12, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-s * 0.36, s * 0.22, s * 0.72, s * 0.22);
      ctx.strokeRect(-s * 0.36, s * 0.22, s * 0.72, s * 0.22);
      break;
    }

    case 'dragon':
    case 'trex': {
      const isDragon = type === 'dragon';
      ctx.fillStyle = isDragon ? '#ffb74d' : '#ff8a65';
      for (let i = 0; i < 3; i++) {
        const bx = -s * 0.52 + i * s * 0.28;
        ctx.beginPath();
        ctx.moveTo(bx - s * 0.14, -s * 0.42);
        ctx.lineTo(bx, -s * 0.78);
        ctx.lineTo(bx + s * 0.14, -s * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = isDragon ? '#80cbc4' : '#81c784';
      ctx.beginPath();
      ctx.roundRect(-s * 0.74, -s * 0.48, s * 1.48, s * 1.04, s * 0.34);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-s * 0.46, s * 0.20);
      ctx.lineTo(-s * 0.28, s * 0.40);
      ctx.lineTo(-s * 0.10, s * 0.22);
      ctx.lineTo(s * 0.08, s * 0.40);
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
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, -s * 0.50);
      ctx.lineTo(-s * 0.48, -s * 0.84);
      ctx.moveTo(s * 0.28, -s * 0.50);
      ctx.lineTo(s * 0.48, -s * 0.84);
      ctx.stroke();
      ctx.fillStyle = '#ffeb3b';
      ctx.beginPath();
      ctx.arc(-s * 0.48, -s * 0.84, s * 0.11, 0, Math.PI * 2);
      ctx.arc(s * 0.48, -s * 0.84, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#aed581';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.08, s * 0.78, s * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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
      ctx.fillStyle = '#e3f2fd';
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
      ctx.roundRect(-s * 0.36, -s * 0.84, s * 0.72, s * 1.50, s * 0.18);
      ctx.fill();
      ctx.stroke();
      for (const [ly, col] of [[-s * 0.46, '#ef5350'], [-s * 0.08, '#ffca28'], [s * 0.30, '#66bb6a']]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, ly, s * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'gasStation': {
      ctx.fillStyle = '#ef5350';
      ctx.beginPath();
      ctx.roundRect(-s * 0.52, -s * 0.70, s * 0.88, s * 1.38, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff9c4';
      ctx.fillRect(-s * 0.36, -s * 0.52, s * 0.56, s * 0.38);
      ctx.strokeRect(-s * 0.36, -s * 0.52, s * 0.56, s * 0.38);
      ctx.beginPath();
      ctx.moveTo(s * 0.36, -s * 0.22);
      ctx.quadraticCurveTo(s * 0.80, 0, s * 0.64, s * 0.50);
      ctx.stroke();
      break;
    }

    case 'tunnel': {
      ctx.fillStyle = '#81c784';
      ctx.beginPath();
      ctx.moveTo(-s * 0.90, s * 0.64);
      ctx.quadraticCurveTo(0, -s * 1.08, s * 0.90, s * 0.64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4e342e';
      ctx.beginPath();
      ctx.arc(0, s * 0.64, s * 0.42, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffca28';
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, s * 0.64);
      ctx.lineTo(-s * 0.08, s * 0.32);
      ctx.moveTo(s * 0.16, s * 0.64);
      ctx.lineTo(s * 0.08, s * 0.32);
      ctx.stroke();
      break;
    }

    case 'tree': {
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(-s * 0.18, s * 0.16, s * 0.36, s * 0.62);
      ctx.strokeRect(-s * 0.18, s * 0.16, s * 0.36, s * 0.62);
      ctx.fillStyle = '#66bb6a';
      ctx.beginPath();
      ctx.arc(0, -s * 0.22, s * 0.54, 0, Math.PI * 2);
      ctx.arc(-s * 0.34, s * 0.02, s * 0.34, 0, Math.PI * 2);
      ctx.arc(s * 0.34, s * 0.02, s * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef5350';
      for (const [ax, ay] of [[-0.22, -0.24], [0.22, -0.10], [-0.04, 0.06]]) {
        ctx.beginPath();
        ctx.arc(ax * s, ay * s, s * 0.09, 0, Math.PI * 2);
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
        ctx.moveTo(Math.cos(a) * s * 0.60, Math.sin(a) * s * 0.60);
        ctx.lineTo(Math.cos(a) * s * 0.92, Math.sin(a) * s * 0.92);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.52, 0, Math.PI * 2);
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
      ctx.quadraticCurveTo(
        -s * 0.24,
        0,
        Math.cos(0.35 * Math.PI) * s * 0.72,
        Math.sin(0.35 * Math.PI) * s * 0.72
      );
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-s * 0.26, -s * 0.08, s * 0.10, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'balloon': {
      ctx.fillStyle = '#ff8a65';
      ctx.beginPath();
      ctx.arc(0, -s * 0.24, s * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.24, s * 0.22, s * 0.53, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.20, s * 0.24);
      ctx.lineTo(-s * 0.15, s * 0.50);
      ctx.moveTo(s * 0.20, s * 0.24);
      ctx.lineTo(s * 0.15, s * 0.50);
      ctx.stroke();
      ctx.fillStyle = '#a1887f';
      ctx.fillRect(-s * 0.22, s * 0.50, s * 0.44, s * 0.28);
      ctx.strokeRect(-s * 0.22, s * 0.50, s * 0.44, s * 0.28);
      break;
    }

    case 'treasure': {
      ctx.fillStyle = '#a1887f';
      ctx.beginPath();
      ctx.roundRect(-s * 0.66, -s * 0.34, s * 1.32, s * 0.94, s * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-s * 0.66, -s * 0.02, s * 1.32, s * 0.16);
      ctx.strokeRect(-s * 0.66, -s * 0.02, s * 1.32, s * 0.16);
      ctx.fillRect(-s * 0.14, -s * 0.12, s * 0.28, s * 0.34);
      ctx.strokeRect(-s * 0.14, -s * 0.12, s * 0.28, s * 0.34);
      break;
    }

    default: {
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

/**
 * Draws tiny contextual hand-sketched details (stars, ripples, puffs, grass tufts)
 * inside the extra irregular lobes of an organic pocket so zero empty "box corners" exist!
 */
function drawLobeAccents(ctx, type, lobePoints, sz, ink, seed) {
  const rng = createRng(seed * 97 + 13);
  const waterSet = new Set(['whale', 'octopus', 'shark', 'submarine', 'sailboat']);
  const spaceSet = new Set(['ufo', 'alien', 'robot', 'moon', 'ghost']);
  const natureSet = new Set(['tree', 'tent', 'trex', 'stegosaurus', 'tunnel', 'volcano', 'dragon']);

  ctx.save();
  ctx.strokeStyle = 'rgba(52, 47, 42, 0.48)';
  ctx.fillStyle = 'rgba(255, 213, 79, 0.35)';
  ctx.lineWidth = Math.max(1.2, sz * 0.12);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const [lx, ly] of lobePoints) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate((rng() - 0.5) * 0.4);
    if (waterSet.has(type)) {
      // Little wave ripple + bubble
      ctx.beginPath();
      ctx.moveTo(-sz * 0.6, sz * 0.2);
      ctx.quadraticCurveTo(-sz * 0.2, -sz * 0.1, 0, sz * 0.2);
      ctx.quadraticCurveTo(sz * 0.2, sz * 0.5, sz * 0.6, sz * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sz * 0.1, -sz * 0.35, sz * 0.22, 0, Math.PI * 2);
      ctx.stroke();
    } else if (spaceSet.has(type)) {
      // Little 4-point sparkle star + tiny dot
      ctx.beginPath();
      ctx.moveTo(0, -sz * 0.55);
      ctx.lineTo(0, sz * 0.55);
      ctx.moveTo(-sz * 0.55, 0);
      ctx.lineTo(sz * 0.55, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sz * 0.45, -sz * 0.4, sz * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (natureSet.has(type)) {
      // Little tuft of grass / flower bud
      ctx.beginPath();
      ctx.moveTo(-sz * 0.35, sz * 0.4);
      ctx.quadraticCurveTo(-sz * 0.45, -sz * 0.1, -sz * 0.15, -sz * 0.35);
      ctx.moveTo(0, sz * 0.4);
      ctx.lineTo(0, -sz * 0.45);
      ctx.moveTo(sz * 0.35, sz * 0.4);
      ctx.quadraticCurveTo(sz * 0.45, -sz * 0.1, sz * 0.15, -sz * 0.35);
      ctx.stroke();
    } else {
      // Playful little swirl / sparkle
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.32, 0, Math.PI * 1.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sz * 0.45, -sz * 0.35, sz * 0.14, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Tiny subtle sketchbook doodles tucked naturally inside dead-end alcoves!
 * Drawn lightly in pencil ink so they enrich the world without blocking sightlines.
 */
export function drawDeadEndDoodle(ctx, kind, x, y, r) {
  if (r < 5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(72, 63, 54, 0.42)';
  ctx.fillStyle = 'rgba(246, 195, 67, 0.22)';
  ctx.lineWidth = Math.max(1.1, r * 0.15);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (kind) {
    case 'flower':
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.28, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;

    case 'mushroom':
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.65, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeRect(-r * 0.24, 0, r * 0.48, r * 0.56);
      break;

    case 'star':
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 === 0 ? r * 0.72 : r * 0.34;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;

    case 'spiral':
      ctx.beginPath();
      for (let t = 0; t <= 14; t++) {
        const a = t * 0.62;
        const rr = (t / 14) * r * 0.72;
        if (t === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.stroke();
      break;

    case 'paw':
      ctx.beginPath();
      ctx.arc(0, r * 0.22, r * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      for (const [px, py] of [[-0.42, -0.20], [0, -0.38], [0.42, -0.20]]) {
        ctx.beginPath();
        ctx.arc(px * r, py * r, r * 0.16, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;

    case 'note':
      ctx.beginPath();
      ctx.arc(-r * 0.22, r * 0.36, r * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, r * 0.34);
      ctx.lineTo(0, -r * 0.56);
      ctx.lineTo(r * 0.48, -r * 0.36);
      ctx.stroke();
      break;

    case 'heart':
      ctx.beginPath();
      ctx.moveTo(0, r * 0.55);
      ctx.bezierCurveTo(-r * 0.9, -r * 0.1, -r * 0.55, -r * 0.8, 0, -r * 0.25);
      ctx.bezierCurveTo(r * 0.55, -r * 0.8, r * 0.9, -r * 0.1, 0, r * 0.55);
      ctx.stroke();
      break;

    case 'grass':
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, r * 0.45);
      ctx.quadraticCurveTo(-r * 0.55, -r * 0.15, -r * 0.20, -r * 0.45);
      ctx.moveTo(0, r * 0.45);
      ctx.lineTo(0, -r * 0.55);
      ctx.moveTo(r * 0.42, r * 0.45);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.15, r * 0.20, -r * 0.45);
      ctx.stroke();
      break;

    case 'tinyCloud':
      ctx.beginPath();
      ctx.arc(-r * 0.32, r * 0.12, r * 0.30, Math.PI * 0.5, Math.PI * 1.6);
      ctx.arc(0, -r * 0.10, r * 0.38, Math.PI * 1.15, Math.PI * 1.9);
      ctx.arc(r * 0.34, r * 0.10, r * 0.28, Math.PI * 1.45, Math.PI * 0.5);
      ctx.closePath();
      ctx.stroke();
      break;

    default: // smiley
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r * 0.20, -r * 0.12, r * 0.08, 0, Math.PI * 2);
      ctx.arc(r * 0.20, -r * 0.12, r * 0.08, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, r * 0.04, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      break;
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

  ctx.fillStyle = '#342f2a';
  ctx.beginPath();
  ctx.arc(cx - sep + r * 0.2, cy, r * 0.42, 0, Math.PI * 2);
  ctx.arc(cx + sep - r * 0.2, cy, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
}
