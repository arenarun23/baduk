import { beforeEach, expect, it, vi } from 'vitest';
import { loadProgress } from './progress';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
});

it('예전 기록을 잃지 않는다: 문제 점수는 쉬움 별로, 승리 수는 그대로', () => {
  store.set('baduk-progress-v1', JSON.stringify({ lessonsDone: ['board', 'ko'], quizBest: 11, quizTotal: 12, wins: { turtle: 4, rabbit: 1, tiger: 0 } }));
  const p = loadProgress();
  expect(p.lessonsDone).toEqual(['board', 'ko']);
  expect(p.quizStars).toEqual({ easy: 3, normal: null, hard: null });
  expect(p.wins).toEqual({ turtle: 4, squirrel: 0, rabbit: 1, tiger: 0 });
});

it('새 기록은 예전 점수보다 우선', () => {
  store.set('baduk-progress-v1', JSON.stringify({ quizBest: 3, quizTotal: 12, quizStars: { easy: 3, normal: 1, hard: null } }));
  expect(loadProgress().quizStars).toEqual({ easy: 3, normal: 1, hard: null });
});

it.each(['{', 'null', '[]', '{"lessonsDone":null}', '{"lessonsDone":[1,"ko"],"wins":{"tiger":"x"},"quizStars":null,"omokWins":7}'])('망가진 기록 %s 도 읽을 수 있다', (raw) => {
  store.set('baduk-progress-v1', raw);
  const p = loadProgress();
  expect(Array.isArray(p.lessonsDone)).toBe(true);
  expect(p.lessonsDone.every((x) => typeof x === 'string')).toBe(true);
  expect(Object.values(p.wins)).toEqual([0, 0, 0, 0]);
  expect(Object.values(p.omokWins)).toEqual([0, 0, 0, 0]);
  expect(Object.keys(p.quizStars)).toEqual(['easy', 'normal', 'hard']);
});
