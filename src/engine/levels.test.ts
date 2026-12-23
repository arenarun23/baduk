import { describe, expect, it } from 'vitest';
import { emptyPosition, play, passMove } from './go';
import { chooseMove, type Level } from './ai';
import { OMOK_SIZE, chooseOmokMove, winningLine } from './omok';
import { minTurns, turnLimit } from '../screens/Play';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** a 가 b 를 이긴 비율 (절반씩 먼저 두기) */
function goRate(a: Level, b: Level, games: number, seed: number) {
  const rng = seeded(seed);
  let wins = 0;
  for (let g = 0; g < games; g++) {
    let pos = emptyPosition(7);
    const aColor = g % 2 ? 2 : 1;
    for (let t = 0; t < 400; t++) {
      const c = pos.toPlay;
      const m = chooseMove(pos, c, c === aColor ? a : b, rng);
      if (m === null) { pos = passMove(pos); continue; }
      const r = play(pos, m);
      if (!r.ok) throw new Error();
      pos = r.pos;
      if (pos.captures[c] >= 3) { if (c === aColor) wins++; break; }
    }
  }
  return wins / games;
}
function omokRate(a: Level, b: Level, games: number, seed: number) {
  const rng = seeded(seed);
  const D = { w: OMOK_SIZE, h: OMOK_SIZE };
  let wins = 0;
  for (let g = 0; g < games; g++) {
    const cells = new Array(144).fill(0);
    const aColor = g % 2 ? 2 : 1;
    let c: 1 | 2 = 1;
    for (let t = 0; t < 144; t++) {
      const m = chooseOmokMove(cells, D, c, c === aColor ? a : b, rng);
      if (m === null) break;
      cells[m] = c;
      if (winningLine(cells, D, m)) { if (c === aColor) wins++; break; }
      c = c === 1 ? 2 : 1;
    }
  }
  return wins / games;
}

describe('난이도 순서', () => {
  const pairs: [Level, Level][] = [['squirrel', 'turtle'], ['rabbit', 'squirrel'], ['tiger', 'rabbit']];
  it.each(pairs)('바둑: %s 가 %s 보다 세다', (a, b) => {
    const r = goRate(a, b, 80, 1);
    expect(r).toBeGreaterThan(0.6);
  });
  it.each(pairs)('오목: %s 가 %s 보다 세다', (a, b) => {
    const r = omokRate(a, b, 80, 2);
    expect(r).toBeGreaterThan(0.6);
  });
});

it('목표 0개 대국의 수 제한', () => {
  expect(turnLimit(5, 5)).toBe(19);
  expect(turnLimit(9, 9)).toBe(61);
  expect(minTurns(5, 5)).toBe(10);
  expect(minTurns(9, 9)).toBe(31);
});
