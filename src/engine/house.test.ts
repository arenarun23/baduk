import { describe, expect, it } from 'vitest';
import { BLACK, WHITE, emptyPosition, parseRows, passMove, play, type Color, type Position } from './go';
import { HOUSE_LEVELS, HouseThinker, chooseHouseMove, scoreHouse, settledPoints, thinkOf, type Think } from './house';

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('계가 (집 + 잡은 돌)', () => {
  it('벽으로 나뉜 판: 흑 14집, 백 21집', () => {
    const s = scoreHouse(parseRows(Array(7).fill('..XO...')).pos, seeded(1));
    expect([s.total[BLACK], s.total[WHITE], s.winner]).toEqual([14, 21, WHITE]);
    expect(s.dead).toEqual([]);
  });

  it('상대 집 안에 혼자 남은 돌은 죽은 돌: 집 한 칸 + 잡은 돌 하나', () => {
    for (let k = 0; k < 10; k++) {
      const s = scoreHouse(parseRows(['..XO...', '..XO...', '..XO.X.', '..XO...', '..XO...', '..XO...', '..XO...']).pos, seeded(k));
      expect(s.dead).toEqual([19]);
      expect([s.total[BLACK], s.total[WHITE]]).toEqual([14, 22]);
    }
  });

  it('눈이 두 개면 작아도 산다', () => {
    const s = scoreHouse(parseRows(['.X.XO..', 'XXXXO..', 'OOOOO..', '.......', '.......', '.......', '.......']).pos, seeded(3));
    expect(s.dead).toEqual([]);
    expect(s.territory[BLACK]).toHaveLength(2);
  });

  it('대국 중 잡은 돌도 더한다', () => {
    const { pos } = parseRows(Array(7).fill('...XO..'));
    const s = scoreHouse({ ...pos, captures: [0, 5, 1] }, seeded(4));
    expect([s.total[BLACK], s.total[WHITE], s.winner]).toEqual([21 + 5, 14 + 1, BLACK]);
  });
});

describe('집 바둑 AI', () => {
  it('정해진 집은 메우지 않고, 더 둘 곳이 없으면 쉰다', () => {
    // 양쪽 집이 모두 정해진 판 (7줄의 1/5 = 9칸 이하 집)
    const { pos } = parseRows(['.XXOO.O', 'X.XO.OO', 'XXXOOOO', 'XXXXOO.', 'X.XXXOO', 'XXXXXO.', '.X.X.XO'].map((r) => r));
    expect(settledPoints(pos).size).toBeGreaterThan(0);
    for (const c of [BLACK, WHITE] as Color[]) {
      const m = chooseHouseMove({ ...pos, toPlay: c }, c, { playouts: 200, slip: 1 }, seeded(5));
      if (m !== null) expect(settledPoints(pos).has(m)).toBe(false);
    }
  });

  it('단수인 돌을 잡는다', () => {
    const { pos } = parseRows(['.......', '...X...', '..XOO..', '..XOOX.', '...XX..', '.......', '.......'], BLACK);
    const target = chooseHouseMove(pos, BLACK, HOUSE_LEVELS.tiger, seeded(6))!;
    const r = play(pos, target);
    expect(r.ok).toBe(true);
  });

  function game(b: Think, w: Think, rng: () => number, n = 7) {
    let p: Position = emptyPosition(n);
    let pass = 0;
    for (let t = 0; t < n * n * 3; t++) {
      const c = p.toPlay;
      const m = chooseHouseMove(p, c, c === BLACK ? b : w, rng);
      if (m === null) {
        p = passMove(p);
        if (++pass === 2) return { ended: true, diff: scoreHouse(p, rng).total };
        continue;
      }
      pass = 0;
      const r = play(p, m);
      expect(r.ok).toBe(true);
      if (r.ok) p = r.pos;
    }
    return { ended: false, diff: scoreHouse(p, rng).total };
  }

  it('모든 판이 스스로 끝나고, 토끼가 거북이를 대부분 이긴다', () => {
    const rng = seeded(7);
    let wins = 0;
    for (let g = 0; g < 10; g++) {
      const first = g % 2 === 0;
      const { ended, diff } = first ? game(HOUSE_LEVELS.rabbit, HOUSE_LEVELS.turtle, rng) : game(HOUSE_LEVELS.turtle, HOUSE_LEVELS.rabbit, rng);
      expect(ended).toBe(true);
      if (first ? diff[BLACK] > diff[WHITE] : diff[WHITE] > diff[BLACK]) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(8);
  }, 20000);

  it('봐주기는 깜빡하는 비율만 늘린다', () => {
    expect(thinkOf('tiger', false)).toEqual(HOUSE_LEVELS.tiger);
    expect(thinkOf('tiger', true)).toEqual({ ...HOUSE_LEVELS.tiger, slip: 0.3 });
  });

  it('조금씩 나눠 생각하다 중간에 멈춰도 둘 수가 있다', () => {
    const t = new HouseThinker(emptyPosition(9), BLACK, HOUSE_LEVELS.tiger, seeded(8));
    t.step(1);
    expect(t.best()).not.toBeNull();
  });
});
