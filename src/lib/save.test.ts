import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyPosition, play, type Cell, type Position } from '../engine/go';
import { loadGo, loadOmok, saveGo, saveOmok } from './save';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});

function played(n: number, moves: number[]) {
  let pos: Position = emptyPosition(n);
  const history: Position[] = [];
  for (const m of moves) {
    history.push(pos);
    const r = play(pos, m);
    if (!r.ok) throw new Error();
    pos = r.pos;
  }
  return { pos, history };
}

describe('두던 판 저장', () => {
  it('바둑: 저장한 그대로 다시 읽는다', () => {
    const { pos, history } = played(9, [40, 41, 30, 31]);
    saveGo({ mode: 'house', level: 'squirrel', target: 3, helper: false, easy: true, turns: 2, passes: 1, pos, history });
    expect(loadGo()).toEqual({ mode: 'house', level: 'squirrel', target: 3, helper: false, easy: true, turns: 2, passes: 1, pos, history });
  });

  it('무르기 기록은 최근 20개만 (24줄 판도 가볍게)', () => {
    const { pos, history } = played(24, Array.from({ length: 60 }, (_, i) => i * 2 + (Math.floor(i / 12) % 2)));
    saveGo({ mode: 'capture', level: 'tiger', target: 0, helper: true, easy: false, turns: 30, passes: 0, pos, history });
    expect(loadGo()!.history).toHaveLength(20);
    expect(store.get('baduk-save-go')!.length).toBeLessThan(20000);
  });

  it('지우기, 깨진 값, 모르는 상대는 null', () => {
    expect(loadGo()).toBeNull();
    const { pos, history } = played(5, [12]);
    saveGo({ mode: 'capture', level: 'turtle', target: 1, helper: true, easy: false, turns: 1, passes: 0, pos, history });
    saveGo(null);
    expect(loadGo()).toBeNull();
    for (const bad of ['{', '{}', '{"level":"dragon","target":1,"history":[],"pos":{}}', '{"level":"tiger","target":1,"history":[],"pos":{"w":5,"h":5,"cells":"012"}}']) {
      store.set('baduk-save-go', bad);
      expect(loadGo()).toBeNull();
    }
  });

  it('오목: 저장·읽기, 크기가 다르면 null', () => {
    const cells = new Array<Cell>(144).fill(0);
    cells[5] = 1;
    saveOmok({ level: 'rabbit', helper: true, toPlay: 2, cells, history: [new Array<Cell>(144).fill(0)] });
    expect(loadOmok(144)!.cells[5]).toBe(1);
    expect(loadOmok(144)!.toPlay).toBe(2);
    expect(loadOmok(225)).toBeNull();
  });
});
