import type { Step } from './steps';

// 배운 것을 확인하는 문제들. 단계마다 10문제씩, 풀 때마다 순서가 섞인다.
// 정답은 엔진이 계산하고, npm test 가 모든 문제를 풀 수 있는지 검사한다.

export type QuizLevel = 'easy' | 'normal' | 'hard';
export const QUIZ_LEVELS: QuizLevel[] = ['easy', 'normal', 'hard'];
export const QUIZ_INFO: Record<QuizLevel, { emoji: string; name: string; desc: string }> = {
  easy: { emoji: '🌱', name: '쉬움', desc: '숨구멍 세기, 돌 잡기' },
  normal: { emoji: '🌿', name: '보통', desc: '잇기, 둘 수 없는 곳, 집 세기' },
  hard: { emoji: '🌳', name: '어려움', desc: '양단수, 몰아가기, 집 짓기' },
};

const easy: Step[] = [
  {
    kind: 'count',
    text: '파란 동그라미 흑돌의 숨구멍은 몇 개일까요?',
    rows: ['.....', '.....', '..x..', '.....', '.....'],
    explain: '위·아래·왼쪽·오른쪽 모두 비어 있어서 4개예요.',
  },
  {
    kind: 'count',
    text: '파란 동그라미 백돌의 숨구멍은 몇 개일까요?',
    rows: ['.Xo..', '.....', '.....', '.....', '.....'],
    explain: '가장자리라 3개인데, 왼쪽을 흑돌이 막아서 2개예요.',
  },
  {
    kind: 'count',
    text: '파란 동그라미 흑돌 팀의 숨구멍은 모두 몇 개일까요?',
    rows: ['xX...', '.....', '.....', '.....', '.....'],
    explain: '이어진 두 돌이 숨구멍을 같이 써서 3개예요.',
  },
  {
    kind: 'move',
    text: '백돌을 잡아 보세요!',
    rows: ['.....', '.OX..', '.XO..', '..X..', '.....'],
    goal: 'capture',
    success: '정답! 마지막 숨구멍을 막았어요.',
  },
  {
    kind: 'move',
    text: '백돌 두 개를 한꺼번에 잡아 보세요!',
    rows: ['XOO..', '.XX..', '.....', '.....', '.....'],
    goal: 'capture',
    success: '정답! 이어진 돌은 같이 잡혀요.',
  },
  {
    kind: 'move',
    text: '백돌을 단수로 만들어 보세요!',
    rows: ['.....', '..X..', '.XO..', '.....', '.....'],
    goal: 'atari',
    success: '정답! 백돌의 숨구멍이 1개만 남았어요.',
  },
  {
    kind: 'move',
    text: '귀퉁이 흑돌이 단수예요! 도망가 보세요.',
    rows: ['XO...', '.....', '.....', '.....', '.....'],
    goal: 'escape',
    success: '정답! 이어서 도망갔어요.',
  },
  {
    kind: 'count',
    text: '귀퉁이 백돌의 숨구멍은 몇 개일까요?',
    rows: ['....o', '....X', '.....', '.....', '.....'],
    explain: '귀퉁이라 2개인데, 아래를 흑돌이 막아서 1개예요. 단수예요!',
  },
  {
    kind: 'move',
    text: '귀퉁이 백돌을 잡아 보세요!',
    rows: ['.....', '.....', '..O..', '....X', '....O'],
    goal: 'capture',
    success: '정답! 귀퉁이 돌은 숨구멍이 적어요.',
  },
  {
    kind: 'move',
    text: '흑돌이 단수예요! 도망가 보세요.',
    rows: ['.....', '...O.', '..OX.', '...O.', '.....'],
    goal: 'escape',
    success: '정답! 숨구멍이 늘어났어요.',
  },
];

const normal: Step[] = [
  {
    kind: 'count',
    text: '파란 동그라미 백돌 팀의 숨구멍은 모두 몇 개일까요?',
    rows: ['.....', '.....', '.....', '.....', '.oO..'],
    choices: [2, 3, 4, 5],
    explain: '아래 가장자리의 두 돌이라 숨구멍은 4개예요.',
  },
  {
    kind: 'move',
    text: '단수에 걸린 백돌을 찾아서 잡아 보세요!',
    rows: ['..X..', '.XOX.', '...O.', '..OX.', '.....'],
    goal: 'capture',
    success: '정답! 숨구멍이 1개뿐인 돌을 찾았어요.',
  },
  {
    kind: 'move',
    text: '흑돌 두 개가 단수예요! 살려 주세요.',
    rows: ['.OO..', 'OXXO.', '.O...', '.....', '.....'],
    goal: 'escape',
    success: '정답! 마지막 숨구멍으로 이어서 살았어요.',
  },
  {
    kind: 'ox',
    text: '물음표 자리에 흑돌을 놓을 수 있을까요?',
    rows: ['.....', '..O..', '.O?O.', '..O..', '.....'],
    explain: '놓으면 숨구멍이 없고 백돌을 잡지도 못해서 놓을 수 없어요.',
  },
  {
    kind: 'ox',
    text: '물음표 자리에 흑돌을 놓을 수 있을까요?',
    rows: ['..X..', '.XOX.', '.O?O.', '..O..', '.....'],
    explain: '놓으면 위쪽 백돌을 잡을 수 있어서 놓을 수 있어요!',
  },
  {
    kind: 'move',
    text: '백돌 세 개를 한꺼번에 잡아 보세요!',
    rows: ['XXX..', 'OOOX.', 'XX...', '.....', '.....'],
    goal: 'capture',
    success: '정답! 세 개를 한 번에 잡았어요.',
  },
  {
    kind: 'move',
    text: '떨어진 흑돌 두 개를 이어 주세요!',
    rows: ['.....', '.XO..', '..X..', '..O..', '.....'],
    goal: 'connect',
    success: '정답! 한 팀이 되어 더 튼튼해졌어요.',
  },
  {
    kind: 'move',
    text: '이어진 백돌 두 개를 단수로 만들어 보세요!',
    rows: ['.....', '.XX..', 'XOO..', '..X..', '.....'],
    goal: 'atari',
    success: '정답! 숨구멍이 1개만 남았어요.',
  },
  {
    kind: 'area',
    text: '물음표가 있는 흑 집은 모두 몇 집일까요?',
    rows: ['?.X..', '..X..', 'XXX..', '...O.', '.....'],
    choices: [3, 4, 5, 6],
    explain: '둘러싼 빈 곳이 4개라서 4집이에요.',
  },
  {
    kind: 'area',
    text: '물음표가 있는 백 집은 모두 몇 집일까요?',
    rows: ['.....', '.X...', '.....', 'OOOOO', '..?.O'],
    choices: [3, 4, 5, 6],
    explain: '빈 곳이 4개라서 4집이에요.',
  },
];

const hard: Step[] = [
  {
    kind: 'move',
    text: '돌 하나로 백돌 두 개를 동시에 단수로 만들어 보세요!',
    rows: ['.....', '.XOX.', '.O...', '.X...', '.....'],
    goal: 'double',
    success: '정답! 이걸 "양단수"라고 해요. 둘 중 하나는 꼭 잡아요!',
  },
  {
    kind: 'move',
    text: '백돌 두 개를 한꺼번에 단수로! 어디에 두면 될까요?',
    rows: ['.......', '.......', '..X.X..', '..O.O..', '..X.X..', '.......', '.......'],
    goal: 'double',
    success: '정답! 가운데에 두면 양단수예요.',
  },
  {
    kind: 'move',
    text: '백돌을 단수로 몰아요. 도망가도 끝까지 잡을 수 있는 쪽은 어디일까요?',
    rows: ['.......', '...X...', '..XO...', '..X....', '.......', '.......', '.......'],
    goal: 'chase',
    success: '정답! 계단처럼 몰아서 잡는 걸 "축"이라고 해요.',
  },
  {
    kind: 'move',
    text: '백돌이 도망갈 수 없게 바둑판 끝으로 몰아 보세요!',
    rows: ['.....', '.....', '.XX..', '.XO..', '.....'],
    goal: 'chase',
    success: '정답! 끝으로 몰면 도망갈 곳이 없어요.',
  },
  {
    kind: 'move',
    text: '맨 위 흑돌이 단수예요! 백돌을 잡으면서 살려 보세요.',
    rows: ['.XO..', 'OOX..', 'XX...', '.....', '.....'],
    goal: 'escape',
    success: '정답! 백돌을 잡으니 숨구멍이 생겼어요.',
  },
  {
    kind: 'move',
    text: '가운데 흑돌이 단수예요! 이어도 위험해요. 어떻게 살릴까요?',
    rows: ['.....', '.XOX.', '.OXO.', '.O.O.', '.....'],
    goal: 'escape',
    success: '정답! 둘러싼 백돌을 먼저 잡으면 살아요.',
  },
  {
    kind: 'move',
    text: '구멍을 막아서 흑 집을 완성해 보세요!',
    rows: ['.OX..', '.OX..', '..OX.', '...O.', '.....'],
    goal: 'house',
    success: '정답! 튼튼한 집이 생겼어요.',
  },
  {
    kind: 'area',
    text: '물음표가 있는 흑 집은 모두 몇 집일까요?',
    rows: ['.?.X.', '...X.', 'XXXX.', '...O.', '.....'],
    choices: [4, 5, 6, 7],
    explain: '3개씩 두 줄이라 6집이에요.',
  },
  {
    kind: 'who',
    text: '집이 더 많은 쪽은 누구일까요?',
    rows: ['..XO.', '.XXO.', '.XO..', '.XO..', '.XO..'],
    explain: '흑은 6집, 백은 8집이라 백이 더 많아요.',
  },
  {
    kind: 'ox',
    text: '물음표 자리에 흑돌을 놓을 수 있을까요?',
    rows: ['XO?OX', '.XOX.', '..X..', '.....', '.....'],
    explain: '놓으면 둘러싼 백돌을 잡을 수 있어서 놓을 수 있어요!',
  },
];

export const quizzes: Record<QuizLevel, Step[]> = { easy, normal, hard };
