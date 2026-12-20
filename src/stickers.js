/**
 * Sticker Book collection persisted in localStorage.
 * Every solved maze awards a cute sketchbook sticker!
 */

const STORAGE_KEY = 'sketch-maze-stickers-v1';

export const STICKER_CATALOG = [
  { id: 'car', emoji: '🚗', name: '부릉 자동차', bg: '#ffe8e8', border: '#ef4444' },
  { id: 'train', emoji: '🚂', name: '칙칙폭폭 기차', bg: '#e3f7e8', border: '#2e8b57' },
  { id: 'rocket', emoji: '🚀', name: '우주 로켓', bg: '#e6f0ff', border: '#4e8ef7' },
  { id: 'plane', emoji: '✈️', name: '슝슝 비행기', bg: '#e0f4ff', border: '#0ea5e9' },
  { id: 'dino', emoji: '🦕', name: '아기공룡', bg: '#e3f7e8', border: '#54b86a' },
  { id: 'planet', emoji: '🪐', name: '토성 행성', bg: '#fff1e0', border: '#f97316' },
  { id: 'flag', emoji: '🏁', name: '우승 깃발', bg: '#f1f5f9', border: '#475569' },
  { id: 'rainbow', emoji: '🌈', name: '무지개', bg: '#fff3e0', border: '#f59e0b' },
  { id: 'unicorn', emoji: '🦄', name: '유니콘', bg: '#f6e8ff', border: '#a855f7' },
  { id: 'crown', emoji: '👑', name: '미로 왕관', bg: '#fff9d6', border: '#eab308' },
  { id: 'bunny', emoji: '🐰', name: '깡충 토끼', bg: '#ffe8ee', border: '#f472b6' },
  { id: 'butterfly', emoji: '🦋', name: '팔랑 나비', bg: '#ebe8ff', border: '#7c6cf0' },
  { id: 'icecream', emoji: '🍦', name: '아이스크림', bg: '#ffedf2', border: '#fb7185' },
  { id: 'whale', emoji: '🐳', name: '파란 고래', bg: '#e0f5ff', border: '#38bdf8' },
  { id: 'sunflower', emoji: '🌻', name: '해바라기', bg: '#fff8d6', border: '#f59e0b' },
  { id: 'puppy', emoji: '🐶', name: '멍멍 강아지', bg: '#f5ebe0', border: '#c08457' },
  { id: 'star', emoji: '🌟', name: '반짝 별님', bg: '#fff7cc', border: '#eab308' },
  { id: 'strawberry', emoji: '🍓', name: '달콤 딸기', bg: '#ffe5e8', border: '#ef4444' },
  { id: 'snail', emoji: '🐌', name: '느릿 달팽이', bg: '#e2f7f3', border: '#14b8a6' },
  { id: 'trophy', emoji: '🏆', name: '최고 트로피', bg: '#fef0c7', border: '#d97706' },
];

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unlocked: [], solvedCount: 0 };
    const parsed = JSON.parse(raw);
    return {
      unlocked: Array.isArray(parsed.unlocked) ? parsed.unlocked : [],
      solvedCount: typeof parsed.solvedCount === 'number' ? parsed.solvedCount : 0,
    };
  } catch {
    return { unlocked: [], solvedCount: 0 };
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function awardSticker() {
  const progress = loadProgress();
  progress.solvedCount += 1;

  const remaining = STICKER_CATALOG.filter((s) => !progress.unlocked.includes(s.id));
  let chosen;
  let isNew = false;

  if (remaining.length > 0) {
    chosen = remaining[Math.floor(Math.random() * remaining.length)];
    progress.unlocked.push(chosen.id);
    isNew = true;
  } else {
    chosen = STICKER_CATALOG[Math.floor(Math.random() * STICKER_CATALOG.length)];
  }

  saveProgress(progress);
  return { sticker: chosen, isNew, progress };
}
