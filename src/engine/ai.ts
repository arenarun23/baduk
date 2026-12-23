// 인공지능 상대: 🐢 거북이(쉬움) · 🐿️ 다람쥐(조금 쉬움) · 🐰 토끼(보통) · 🐯 호랑이(어려움)
import {
  allGroups,
  getGroup,
  legalMoves,
  neighbors,
  other,
  play,
  type Color,
  type Dims,
  type Position,
} from './go';

export type Level = 'turtle' | 'squirrel' | 'rabbit' | 'tiger';
/** 쉬운 순서 */
export const LEVELS: Level[] = ['turtle', 'squirrel', 'rabbit', 'tiger'];
type Rng = () => number;

const pick = <T,>(arr: T[], rng: Rng): T => arr[Math.floor(rng() * arr.length)];

// ---------- 수읽기 (축 포함) ----------

interface Budget {
  left: number;
}

/**
 * attacker 차례일 때, stone 이 속한 무리를 잡을 수 있을까?
 * 숨구멍이 3개 이상이면 잡을 수 없다고 본다 (초급용 수읽기).
 */
export function canCapture(
  pos: Position,
  stone: number,
  attacker: Color,
  depth = 20,
  budget: Budget = { left: 600 },
): boolean {
  const defender = other(attacker);
  if (pos.cells[stone] !== defender) return true;
  const g = getGroup(pos.cells, pos, stone);
  if (g.liberties.length === 1) return play(pos, g.liberties[0], attacker).ok;
  if (g.liberties.length > 2 || depth <= 0 || --budget.left <= 0) return false;
  for (const lib of g.liberties) {
    const r = play(pos, lib, attacker);
    if (!r.ok) continue;
    if (!canEscape(r.pos, stone, attacker, depth - 1, budget)) return true;
  }
  return false;
}

/** defender 차례일 때, 잡히지 않게 살아날 수가 있을까? */
export function canEscape(
  pos: Position,
  stone: number,
  attacker: Color,
  depth = 20,
  budget: Budget = { left: 600 },
): boolean {
  const defender = other(attacker);
  if (pos.cells[stone] !== defender) return false;
  const g = getGroup(pos.cells, pos, stone);
  if (g.liberties.length >= 3) return true;
  const candidates = new Set<number>(g.liberties);
  // 둘러싼 상대 돌이 단수면 따내서 탈출
  for (const s of g.stones) {
    for (const n of neighbors(pos, s)) {
      if (pos.cells[n] !== attacker) continue;
      const ag = getGroup(pos.cells, pos, n);
      if (ag.liberties.length === 1) candidates.add(ag.liberties[0]);
    }
  }
  for (const c of candidates) {
    if (--budget.left <= 0) return true;
    const r = play(pos, c, defender);
    if (!r.ok || r.pos.cells[stone] !== defender) continue;
    if (!canCapture(r.pos, stone, attacker, depth - 1, budget)) return true;
  }
  // 아무것도 안 해도 안전한 경우 (숨구멍 2개 + 상대가 못 잡음)
  if (g.liberties.length === 2 && !canCapture(pos, stone, attacker, depth - 1, budget)) return true;
  return false;
}

// ---------- 공통 도우미 ----------

function captureMoves(pos: Position, color: Color): { move: number; count: number }[] {
  const out: { move: number; count: number }[] = [];
  for (const m of legalMoves(pos, color)) {
    const r = play(pos, m, color);
    if (r.ok && r.captured.length > 0) out.push({ move: m, count: r.captured.length });
  }
  return out;
}

function libertiesAfter(pos: Position, m: number, color: Color): number {
  const r = play(pos, m, color);
  if (!r.ok) return -1;
  return getGroup(r.pos.cells, r.pos, m).liberties.length;
}

function isSelfAtari(pos: Position, m: number, color: Color): boolean {
  const r = play(pos, m, color);
  if (!r.ok) return true;
  return r.captured.length === 0 && getGroup(r.pos.cells, r.pos, m).liberties.length === 1;
}

function edgeDistance({ w, h }: Dims, i: number): number {
  const x = i % w;
  const y = Math.floor(i / w);
  return Math.min(x, y, w - 1 - x, h - 1 - y);
}

// ---------- 🐢 거북이 ----------

function turtleMove(pos: Position, color: Color, rng: Rng): number | null {
  const moves = legalMoves(pos, color);
  if (!moves.length) return null;
  const caps = captureMoves(pos, color);
  if (caps.length && rng() < 0.35) return pick(caps, rng).move;
  return pick(moves, rng);
}

// ---------- 🐿️ 다람쥐 ----------

/** 절반은 토끼처럼(잡기·도망·단수), 절반은 아무 데나: 거북이를 이긴 아이가 토끼 전에 만나는 상대 */
function squirrelMove(pos: Position, color: Color, rng: Rng): number | null {
  if (rng() < 0.5) return rabbitMove(pos, color, rng);
  const moves = legalMoves(pos, color);
  return moves.length ? pick(moves, rng) : null;
}

// ---------- 🐰 토끼 ----------

function rabbitMove(pos: Position, color: Color, rng: Rng): number | null {
  const moves = legalMoves(pos, color);
  if (!moves.length) return null;
  if (rng() < 0.15) return pick(moves, rng); // 가끔 실수

  // 1. 잡을 수 있으면 잡기 (가장 많이)
  const caps = captureMoves(pos, color);
  if (caps.length) {
    const best = Math.max(...caps.map((c) => c.count));
    return pick(caps.filter((c) => c.count === best), rng).move;
  }

  // 2. 내 돌이 단수면 도망가기
  for (const g of allGroups(pos, color)) {
    if (g.liberties.length !== 1) continue;
    const m = g.liberties[0];
    if (libertiesAfter(pos, m, color) >= 2) return m;
  }

  // 3. 상대를 단수로 만들기
  const opp = other(color);
  const ataris = moves.filter((m) => {
    const r = play(pos, m, color);
    if (!r.ok || getGroup(r.pos.cells, r.pos, m).liberties.length < 2) return false;
    return neighbors(pos, m).some(
      (n) => r.pos.cells[n] === opp && getGroup(r.pos.cells, r.pos, n).liberties.length === 1,
    );
  });
  if (ataris.length) return pick(ataris, rng);

  // 4. 돌 근처에, 스스로 단수 안 되게
  const safe = moves.filter((m) => !isSelfAtari(pos, m, color));
  const near = safe.filter((m) =>
    neighbors(pos, m).some((n) => pos.cells[n] !== 0) ||
    neighbors(pos, m).some((n) => neighbors(pos, n).some((k) => pos.cells[k] !== 0)),
  );
  if (near.length) return pick(near, rng);
  if (safe.length) {
    const center = safe.filter((m) => edgeDistance(pos, m) >= 1);
    return pick(center.length ? center : safe, rng);
  }
  return pick(moves, rng);
}

// ---------- 🐯 호랑이 ----------

/**
 * 큰 판(13줄 이상)에서 호랑이가 너무 오래 생각하지 않도록, 둔 자리에서 멀리 떨어진 무리의
 * 수읽기 결과는 한 번만 계산해 다시 쓴다. (먼 곳의 무리는 이번 수로 바뀌지 않으므로)
 */
type ReadCache = Map<string, boolean>;
const BIG_BOARD = 12 * 12;

/** 무리의 돌·숨구멍이 모두 m 에서 3칸 이상 떨어져 있나 */
function farFrom({ w }: Dims, m: number, cells: number[]): boolean {
  const mx = m % w;
  const my = Math.floor(m / w);
  return cells.every((c) => Math.max(Math.abs((c % w) - mx), Math.abs(Math.floor(c / w) - my)) > 2);
}

export function scoreMove(
  pos: Position,
  m: number,
  color: Color,
  rng: Rng = Math.random,
  cache?: ReadCache,
): number {
  const r = play(pos, m, color);
  if (!r.ok) return -Infinity;
  const opp = other(color);
  const after = r.pos;
  let score = r.captured.length * 1000;
  const read = (kind: 'cap' | 'esc', g: { stones: number[]; liberties: number[] }, fn: () => boolean) => {
    if (!cache || r.captured.length || !farFrom(pos, m, [...g.stones, ...g.liberties])) return fn();
    const key = `${kind}${Math.min(...g.stones)}`;
    let v = cache.get(key);
    if (v === undefined) cache.set(key, (v = fn()));
    return v;
  };

  // 내 돌 무리가 잡힐 위험 (상대 차례)
  for (const g of allGroups(after, color)) {
    if (g.liberties.length > 2) continue;
    if (read('cap', g, () => canCapture(after, g.stones[0], opp))) score -= 700 * g.stones.length + 200;
  }

  // 상대 돌 무리를 몰아붙이기
  for (const g of allGroups(after, opp)) {
    if (g.liberties.length > 2) continue;
    const doomed = !read('esc', g, () => canEscape(after, g.stones[0], color));
    if (doomed) score += 400 * g.stones.length + 100;
    else if (g.liberties.length === 1) score += 30;
  }

  // 모양: 숨구멍 많고, 가장자리 피하기, 상대 숨구멍 줄이기
  const mine = getGroup(after.cells, after, m);
  score += Math.min(mine.liberties.length, 4) * 6;
  if (edgeDistance(pos, m) === 0) score -= 12;
  for (const n of neighbors(pos, m)) {
    if (after.cells[n] === opp) {
      score += 12 / getGroup(after.cells, after, n).liberties.length;
    }
  }
  return score + rng() * 4;
}

function tigerMove(pos: Position, color: Color, rng: Rng): number | null {
  const moves = legalMoves(pos, color);
  if (!moves.length) return null;
  let best = moves[0];
  let bestScore = -Infinity;
  const cache: ReadCache | undefined = pos.w * pos.h > BIG_BOARD ? new Map() : undefined;
  for (const m of moves) {
    const s = scoreMove(pos, m, color, rng, cache);
    if (s > bestScore) {
      bestScore = s;
      best = m;
    }
  }
  return best;
}

export function chooseMove(
  pos: Position,
  color: Color,
  level: Level,
  rng: Rng = Math.random,
): number | null {
  switch (level) {
    case 'turtle': return turtleMove(pos, color, rng);
    case 'squirrel': return squirrelMove(pos, color, rng);
    case 'rabbit': return rabbitMove(pos, color, rng);
    case 'tiger': return tigerMove(pos, color, rng);
  }
}

/** 봐주기를 켰을 때 AI 가 깜빡하고 아무 데나 두는 비율 */
export const EASY_RATE = 0.3;

/** 봐주기: 가끔 깜빡하는 AI. (호랑이도 이길 수 있게) */
export function chooseEasyMove(pos: Position, color: Color, level: Level, rng: Rng = Math.random): number | null {
  if (rng() >= EASY_RATE) return chooseMove(pos, color, level, rng);
  const moves = legalMoves(pos, color);
  return moves.length ? pick(moves, rng) : null;
}

export const AI_INFO: Record<Level, { name: string; emoji: string; desc: string }> = {
  turtle: { name: '아기 거북이', emoji: '🐢', desc: '느릿느릿, 처음 하는 친구에게 딱!' },
  squirrel: { name: '날쌘 다람쥐', emoji: '🐿️', desc: '잘 두다가도 자주 깜빡해요.' },
  rabbit: { name: '깡충 토끼', emoji: '🐰', desc: '잡을 수 있으면 잡고, 위험하면 도망가요.' },
  tiger: { name: '용감한 호랑이', emoji: '🐯', desc: '수를 미리 읽어요. 진짜 실력자 도전!' },
};
