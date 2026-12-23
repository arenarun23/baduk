// 두던 판 자동 저장 (이 기기의 브라우저에만). 실수로 나가거나 새로고침해도 이어서 할 수 있게.
import { LEVELS, type Level } from '../engine/ai';
import type { Cell, Color, Position } from '../engine/go';

const GO_KEY = 'baduk-save-go';
const OMOK_KEY = 'baduk-save-omok';
/** 무르기용으로 함께 저장할 앞 판 수 (너무 많으면 큰 판에서 저장이 무거워짐) */
const KEEP = 20;

export type GoMode = 'capture' | 'house';

export interface GoSave {
  /** 따먹기 / 집 바둑 */
  mode: GoMode;
  level: Level;
  target: number;
  helper: boolean;
  /** 봐주기 */
  easy: boolean;
  /** 내가 둔 수 */
  turns: number;
  /** 바로 앞에서 이어진 '쉬기' 수 */
  passes: number;
  pos: Position;
  history: Position[];
}

export interface OmokSave {
  level: Level;
  helper: boolean;
  toPlay: Color;
  cells: Cell[];
  history: Cell[][];
}

const pack = (cells: Cell[]) => cells.join('');
const unpack = (s: unknown, len: number): Cell[] | null =>
  typeof s === 'string' && s.length === len && /^[012]+$/.test(s) ? ([...s].map(Number) as Cell[]) : null;

type PackedPos = Omit<Position, 'cells'> & { cells: string };
const packPos = (p: Position): PackedPos => ({ ...p, cells: pack(p.cells) });
function unpackPos(p: PackedPos): Position | null {
  if (!p || !(p.w >= 5 && p.w <= 30 && p.h >= 5 && p.h <= 30)) return null;
  if (p.toPlay !== 1 && p.toPlay !== 2) return null;
  if (!Array.isArray(p.captures) || p.captures.length !== 3) return null;
  const cells = unpack(p.cells, p.w * p.h);
  return cells && { w: p.w, h: p.h, cells, toPlay: p.toPlay, ko: p.ko ?? null, captures: p.captures };
}

function read(key: string): any {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function write(key: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 저장소를 못 써도 게임은 그대로 */
  }
}

export function saveGo(s: GoSave | null) {
  write(GO_KEY, s && { ...s, pos: packPos(s.pos), history: s.history.slice(-KEEP).map(packPos) });
}
/** 저장된 판. 없거나 깨졌으면 null */
export function loadGo(): GoSave | null {
  const s = read(GO_KEY);
  if (!s || !LEVELS.includes(s.level) || !Number.isInteger(s.target) || !Array.isArray(s.history)) return null;
  const pos = unpackPos(s.pos);
  const history = s.history.map(unpackPos);
  if (!pos || history.some((h: Position | null) => !h || h.w !== pos.w || h.h !== pos.h)) return null;
  return { mode: s.mode === 'house' ? 'house' : 'capture', level: s.level, target: s.target, helper: s.helper !== false, easy: s.easy === true, turns: Number(s.turns) || 0, passes: s.passes === 1 ? 1 : 0, pos, history };
}

export function saveOmok(s: OmokSave | null) {
  write(OMOK_KEY, s && { ...s, cells: pack(s.cells), history: s.history.slice(-KEEP).map(pack) });
}
export function loadOmok(size: number): OmokSave | null {
  const s = read(OMOK_KEY);
  if (!s || !LEVELS.includes(s.level) || (s.toPlay !== 1 && s.toPlay !== 2) || !Array.isArray(s.history)) return null;
  const cells = unpack(s.cells, size);
  const history = s.history.map((h: unknown) => unpack(h, size));
  if (!cells || history.some((h: Cell[] | null) => !h)) return null;
  return { level: s.level, helper: s.helper !== false, toPlay: s.toPlay, cells, history };
}
