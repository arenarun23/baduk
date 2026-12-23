// 배우기·문제 풀기에서 쓰는 한 단계(한 화면)의 종류와 정답 판정
import {
  BLACK,
  WHITE,
  allGroups,
  getGroup,
  houses,
  legalMoves,
  parseRows,
  play,
  stonesInAtari,
  type Color,
  type Position,
} from '../engine/go';
import { canEscape } from '../engine/ai';

export type Goal =
  | 'any' //       아무 곳에나 두기
  | 'capture' //   백돌 잡기
  | 'atari' //     백돌을 단수로 만들기
  | 'escape' //    단수인 흑돌 살리기
  | 'connect' //   떨어진 흑돌을 한 팀으로 잇기
  | 'double' //    백 두 팀을 한꺼번에 단수로 (양단수)
  | 'chase' //     단수로 몰아서 백이 도망갈 수 없게 (축)
  | 'house'; //    벽을 막아 흑 집 완성하기

export type Step =
  | { kind: 'info'; text: string; rows?: string[] }
  | { kind: 'move'; text: string; rows: string[]; goal: Goal; success: string; hint?: string }
  | { kind: 'count'; text: string; rows: string[]; choices?: number[]; explain: string }
  | { kind: 'ox'; text: string; rows: string[]; explain: string }
  /** 물음표가 있는 집이 몇 집인지 */
  | { kind: 'area'; text: string; rows: string[]; choices: number[]; explain: string }
  /** 흑·백 중 집이 더 많은 쪽 */
  | { kind: 'who'; text: string; rows: string[]; explain: string };

/** 흑이 m 에 뒀을 때 목표를 이뤘는지 */
export function meetsGoal(pos: Position, m: number, goal: Goal): boolean {
  const r = play(pos, m, BLACK);
  if (!r.ok) return false;
  const after = r.pos;
  switch (goal) {
    case 'any':
      return true;
    case 'capture':
      return r.captured.length > 0;
    case 'atari': {
      const myLibs = getGroup(after.cells, after, m).liberties.length;
      return myLibs >= 2 && allGroups(after, WHITE).some((g) => g.liberties.length === 1);
    }
    case 'escape': {
      const endangered = stonesInAtari(pos, BLACK);
      if (!endangered.length) return false;
      return endangered.every(
        (s) => after.cells[s] === BLACK && getGroup(after.cells, after, s).liberties.length >= 2,
      );
    }
    case 'connect':
      return allGroups(pos, BLACK).length > 1 && allGroups(after, BLACK).length === 1;
    case 'double': {
      const myLibs = getGroup(after.cells, after, m).liberties.length;
      return myLibs >= 2 && allGroups(after, WHITE).filter((g) => g.liberties.length === 1).length >= 2;
    }
    case 'chase':
      return allGroups(after, WHITE).some((g) => g.liberties.length === 1 && !canEscape(after, g.stones[0], BLACK));
    case 'house':
      return houses(after, BLACK).length > houses(pos, BLACK).length;
  }
}

export function solutions(rows: string[], goal: Goal): number[] {
  const { pos } = parseRows(rows);
  return legalMoves(pos, BLACK).filter((m) => meetsGoal(pos, m, goal));
}

/** count 문제의 정답: 눈여겨볼 돌의 숨구멍 수 */
export function countAnswer(rows: string[]): number {
  const { pos, focus } = parseRows(rows);
  if (focus === null) throw new Error('count step needs a focus stone (x or o)');
  return getGroup(pos.cells, pos, focus).liberties.length;
}

/** ox 문제의 정답: 눈여겨볼 빈칸에 흑돌을 둘 수 있는지 */
export function oxAnswer(rows: string[]): boolean {
  const { pos, focus } = parseRows(rows);
  if (focus === null) throw new Error('ox step needs a focus point (?)');
  return play(pos, focus, BLACK).ok;
}

/** area 문제: 물음표가 들어 있는 집의 칸들 */
export function areaPoints(rows: string[]): number[] {
  const { pos, focus } = parseRows(rows);
  if (focus === null) throw new Error('area step needs a focus point (?)');
  const region = [BLACK, WHITE].flatMap((c) => houses(pos, c)).find((r) => r.includes(focus));
  if (!region) throw new Error('area step: ? is not inside a house');
  return region;
}

/** 집 수 합계 */
export function houseCount(rows: string[], color: Color): number {
  return houses(parseRows(rows).pos, color).reduce((n, r) => n + r.length, 0);
}
/** who 문제의 정답 */
export function whoAnswer(rows: string[]): Color {
  const b = houseCount(rows, BLACK);
  const w = houseCount(rows, WHITE);
  if (b === w) throw new Error('who step must not be a tie');
  return b > w ? BLACK : WHITE;
}

export const defaultChoices = [1, 2, 3, 4];
