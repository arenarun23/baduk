// 공부한 기록 (이 기기의 브라우저에만 저장돼요)
import type { Level } from '../engine/ai';
import type { QuizLevel } from '../data/quiz';

export interface Progress {
  lessonsDone: string[];
  /** 문제 단계마다 받은 가장 많은 별 (안 풀었으면 null) */
  quizStars: Record<QuizLevel, number | null>;
  wins: Record<Level, number>;
  /** 집 바둑에서 이긴 횟수 */
  houseWins: Record<Level, number>;
  /** 오목에서 이긴 횟수 */
  omokWins: Record<Level, number>;
}

/** 맞은 비율 → 별 0~3개 */
export function starsFor(score: number, total: number): number {
  const r = score / total;
  return r >= 0.9 ? 3 : r >= 0.65 ? 2 : r >= 0.4 ? 1 : 0;
}

const KEY = 'baduk-progress-v1';
const fresh = (): Progress => ({
  lessonsDone: [],
  quizStars: { easy: null, normal: null, hard: null },
  wins: { turtle: 0, squirrel: 0, rabbit: 0, tiger: 0 },
  houseWins: { turtle: 0, squirrel: 0, rabbit: 0, tiger: 0 },
  omokWins: { turtle: 0, squirrel: 0, rabbit: 0, tiger: 0 },
});

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const { quizBest, quizTotal, ...p } = JSON.parse(raw) as Partial<Progress> & { quizBest?: number | null; quizTotal?: number };
    const f = fresh();
    // 기록이 망가졌으면 그 칸만 처음 값으로 (앱이 빈 화면이 되지 않게)
    const counts = (v: unknown) => {
      const src = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
      return Object.fromEntries(Object.keys(f.wins).map((k) => [k, Number.isFinite(src[k]) ? src[k] : 0])) as Progress['wins'];
    };
    // 예전 기록(단계 없던 12문제)은 '쉬움' 별로 옮김
    const old = typeof quizBest === 'number' ? { easy: starsFor(quizBest, quizTotal || 12) } : {};
    return {
      lessonsDone: Array.isArray(p.lessonsDone) ? p.lessonsDone.filter((x) => typeof x === 'string') : [],
      quizStars: { ...f.quizStars, ...old, ...p.quizStars },
      wins: counts(p.wins),
      houseWins: counts(p.houseWins),
      omokWins: counts(p.omokWins),
    };
  } catch {
    return fresh();
  }
}

export function saveProgress(update: (p: Progress) => Progress): Progress {
  const next = update(loadProgress());
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}
