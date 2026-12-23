import { useEffect, useRef, useState } from 'react';
import {
  BLACK,
  WHITE,
  emptyPosition,
  legalMoves,
  passMove,
  play,
  stonesInAtari,
  type Color,
  type MarkKind,
  type Position,
} from '../engine/go';
import { HOUSE_LEVELS, HouseThinker, chooseHouseMove, scoreHouse, settledPoints, thinkOf, type HouseScore } from '../engine/house';
import { AI_INFO, LEVELS, chooseEasyMove, chooseMove, type Level } from '../engine/ai';
import { Board, StoneIcon, type CapturedStone } from '../components/Board';
import { Teacher } from '../components/Teacher';
import { saveProgress, type Progress } from '../lib/progress';
import { sounds } from '../lib/sound';
import { logEvent } from '../lib/log';
import { loadGo, saveGo, type GoMode, type GoSave } from '../lib/save';
import { go } from '../router';

interface Settings {
  mode: GoMode;
  level: Level;
  board: BoardSize;
  target: number;
  /** 봐주기: AI 가 가끔(30%) 깜빡하고 아무 데나 둠 */
  easy: boolean;
}

/**
 * 먼저 몇 개 잡으면 이길까.
 * 0 = 잡기 목표 없음: 정해진 수만큼 두거나 🏁 끝내기를 누르면 끝, 더 많이 잡은 쪽이 승리
 */
const TARGETS = [0, 1, 3, 5, 7, 9, 10, 15, 20];

/** 목표 0개 대국에서 내가 둘 수 있는 수. (돌을 잡으면 빈칸이 다시 생겨 저절로는 끝나지 않는다) */
export const turnLimit = (w: number, h: number) => Math.ceil(w * h * 0.75);
/** 🏁 끝내기는 정해진 수의 절반을 둔 뒤부터 (한 개 앞섰을 때 바로 끝내고 이기지 않게) */
export const minTurns = (w: number, h: number) => Math.ceil(turnLimit(w, h) / 2);

interface BoardSize {
  w: number;
  h: number;
  label: string;
}

/** 고를 수 있는 바둑판: 작은 판부터 큰 판까지 */
const BOARDS: BoardSize[] = [
  { w: 5, h: 5, label: '5줄' },
  { w: 7, h: 7, label: '7줄' },
  { w: 9, h: 9, label: '9줄' },
  { w: 12, h: 12, label: '12줄' },
  { w: 15, h: 15, label: '15줄' },
  { w: 17, h: 17, label: '17줄' },
  { w: 19, h: 19, label: '19줄' },
  { w: 24, h: 24, label: '24줄' },
];

/** 집 바둑은 7줄·9줄 (처음 배우는 친구에게 알맞고, 한 판이 길지 않게) */
const HOUSE_BOARDS = BOARDS.filter((b) => b.w === 7 || b.w === 9);
const HOUSE_DESC: Record<Level, string> = {
  turtle: '집 짓기가 처음인 친구에게 딱!',
  squirrel: '집을 짓다가 자주 깜빡해요.',
  rabbit: '집을 넓게 짓고, 약한 돌을 노려요.',
  tiger: '끝까지 미리 둬 보고 정해요!',
};
const MODE_NAME: Record<GoMode, string> = { capture: '따먹기', house: '집 바둑' };

const AI_LINES: Record<Level, { capture: string; lose: string; win: string }> = {
  turtle: { capture: '앗, 내가 잡았네? 엉금엉금~', lose: '우와, 너 정말 잘한다!', win: '헤헤, 내가 이겼다! 한 판 더 할래?' },
  squirrel: { capture: '쪼르르! 도토리처럼 쏙!', lose: '어? 깜빡했다! 너 정말 잘하는걸!', win: '쪼르르~ 내가 이겼다! 또 하자!' },
  rabbit: { capture: '깡충! 잡았다!', lose: '으앙, 졌다! 너 진짜 대단해!', win: '깡충깡충! 다음엔 더 조심해 봐!' },
  tiger: { capture: '어흥! 잡았다!', lose: '어흥… 나를 이기다니! 바둑 왕이구나!', win: '어흥! 수를 미리 읽어 봐. 다시 도전!' },
};

export function PlayScreen({
  mode,
  progress,
  onProgress,
}: {
  /** 주소의 놀이 이름 (없으면 고르기 화면) */
  mode?: string;
  progress: Progress;
  onProgress: (p: Progress) => void;
}) {
  const [game, setGame] = useState<{ settings: Settings; resume?: GoSave } | null>(null);
  const start = (settings: Settings, resume?: GoSave) => setGame({ settings, resume });
  if (game) return <Game settings={game.settings} resume={game.resume} onProgress={onProgress} onExit={() => setGame(null)} />;
  if (mode === 'capture' || mode === 'house') return <Setup mode={mode} progress={progress} onStart={start} />;
  return <ModePick progress={progress} onStart={start} />;
}

/** 따먹기 / 집 바둑 고르기, 두던 판 이어서 하기 */
function ModePick({ progress, onStart }: { progress: Progress; onStart: (s: Settings, resume: GoSave) => void }) {
  const [saved] = useState(loadGo);
  const sum = (w: Record<Level, number>) => Object.values(w).reduce((a, b) => a + b, 0);
  const cards = [
    { mode: 'capture', emoji: '✊', name: '따먹기 바둑', desc: '돌을 먼저 잡으면 이겨요. 처음이면 여기부터!', wins: sum(progress.wins) },
    { mode: 'house', emoji: '🏠', name: '집 바둑', desc: '집을 더 많이 지으면 이겨요. 진짜 바둑이에요!', wins: sum(progress.houseWins) },
  ];
  return (
    <div className="screen">
      <Teacher text="어떤 바둑을 둘까요?" />
      <div className="mode-cards">
        {cards.map((c) => (
          <button key={c.mode} className={`menu-card mode-${c.mode}`} onClick={() => go(`/play/${c.mode}`)}>
            <span className="menu-emoji">{c.emoji}</span>
            <span className="menu-title">{c.name}</span>
            <span className="menu-sub">{c.desc}</span>
            <span className="menu-badge">{c.wins > 0 ? `🏅 ${c.wins}번 이겼어요` : '첫 승리에 도전!'}</span>
          </button>
        ))}
      </div>
      {saved && (
        <div className="row start-row">
          <button
            className="btn big resume"
            onClick={() =>
              onStart(
                {
                  mode: saved.mode,
                  level: saved.level,
                  target: saved.target,
                  easy: saved.easy,
                  board: { w: saved.pos.w, h: saved.pos.h, label: `${saved.pos.w}줄` },
                },
                saved,
              )
            }
          >
            ⏯️ 이어서 하기{' '}
            <small>
              {AI_INFO[saved.level].emoji} {saved.pos.w}줄 {MODE_NAME[saved.mode]}
            </small>
          </button>
        </div>
      )}
    </div>
  );
}

function Setup({ mode, progress, onStart }: { mode: GoMode; progress: Progress; onStart: (s: Settings) => void }) {
  const house = mode === 'house';
  const boards = house ? HOUSE_BOARDS : BOARDS;
  const wins = house ? progress.houseWins : progress.wins;
  const [level, setLevel] = useState<Level>('turtle');
  const [board, setBoard] = useState<BoardSize>(boards[0]);
  const [target, setTarget] = useState<Settings['target']>(1);
  const [easy, setEasy] = useState(false);
  return (
    <div className="screen">
      <Teacher
        text={
          house
            ? '누구랑 집 바둑을 둘까요? 나는 흑돌! 집과 잡은 돌을 더해서 많은 쪽이 이겨요.'
            : '누구랑 대국할까요? 나는 흑돌, AI 친구는 백돌! 흑이 먼저 둬요.'
        }
      />
      <div className="ai-cards">
        {LEVELS.map((l) => (
          <button key={l} className={`ai-card ${level === l ? 'selected' : ''}`} onClick={() => setLevel(l)}>
            <span className="ai-emoji">{AI_INFO[l].emoji}</span>
            <span className="ai-name">{AI_INFO[l].name}</span>
            <span className="ai-desc">{house ? HOUSE_DESC[l] : AI_INFO[l].desc}</span>
            {wins[l] > 0 && <span className="ai-wins">🏅 {wins[l]}번 이김</span>}
          </button>
        ))}
      </div>
      <div className="options">
      <div className="option-row">
        <span className="option-label">바둑판</span>
        <div className={`pills ${house ? 'two' : 'eight'}`}>
          {boards.map((b) => (
            <button key={b.label} className={`pill ${board === b ? 'on' : ''}`} onClick={() => setBoard(b)}>
              {b.w}
              <span className="unit">줄</span>
            </button>
          ))}
        </div>
      </div>
      {!house && (
      <div className="option-row">
        <span className="option-label">먼저 잡기</span>
        <div className="pills nine">
          {TARGETS.map((t) => (
            <button key={t} className={`pill ${target === t ? 'on' : ''}`} onClick={() => setTarget(t)}>
              {t}
              <span className="unit">개</span>
            </button>
          ))}
        </div>
      </div>
      )}
      <div className="option-row">
        <span className="option-label">봐주기</span>
        <div className="pills two">
          {[false, true].map((v) => (
            <button key={String(v)} className={`pill ${easy === v ? 'on' : ''}`} onClick={() => setEasy(v)}>
              {v ? '🤲 해 주세요' : '안 해도 돼요'}
            </button>
          ))}
        </div>
      </div>
      </div>
      <div className="row start-row">
        <button className="btn primary big" onClick={() => onStart({ mode, level, board, target: house ? 0 : target, easy })}>
          대국 시작! ▶
        </button>
      </div>
    </div>
  );
}

type Over = { winner: Color | null };

function Game({
  settings,
  resume,
  onProgress,
  onExit,
}: {
  settings: Settings;
  resume?: GoSave;
  onProgress: (p: Progress) => void;
  onExit: () => void;
}) {
  const { mode, level, board, target, easy } = settings;
  const house = mode === 'house';
  const { w, h } = board;
  const ai = AI_INFO[level];
  const [pos, setPos] = useState<Position>(() => resume?.pos ?? emptyPosition(w, h));
  const [history, setHistory] = useState<Position[]>(resume?.history ?? []);
  /** 내가 둔 수 */
  const [turns, setTurns] = useState(resume?.turns ?? 0);
  /** 놓기 전에 보여 주는 자리 (작은 칸을 손가락으로 누를 때) */
  const [pending, setPending] = useState<number | null>(null);
  const [lastMove, setLastMove] = useState<number | null>(null);
  const [captured, setCaptured] = useState<CapturedStone[]>([]);
  const [animKey, setAnimKey] = useState(0);
  const [passes, setPasses] = useState(resume?.passes ?? 0);
  /** 집 바둑 계가 결과 */
  const [score, setScore] = useState<HouseScore | null>(null);
  /** 이미 정해진 집에 두려 할 때 한 번 물어본 자리 */
  const warned = useRef<number | null>(null);
  const [over, setOver] = useState<Over | null>(null);
  const [message, setMessage] = useState<string | null>(
    resume ? '이어서 해 봐요! 내 돌은 흑돌이에요.' : house ? '집을 크게 지어 봐요! 귀퉁이부터 지으면 쉬워요.' : target === 0 ? '돌을 더 많이 잡으면 이겨요!' : null,
  );
  const [hint, setHint] = useState<number | null>(null);
  const [helper, setHelper] = useState(resume?.helper ?? true);
  const recorded = useRef(false);
  const limit = target === 0 ? turnLimit(w, h) : Infinity;

  const finish = (result: Over) => {
    setOver(result);
    logEvent('finish', (house ? 'house-' : '') + (result.winner === BLACK ? 'kidwin' : result.winner === WHITE ? 'botwin' : 'draw'));
    // 마지막 돌 소리가 끝난 뒤에 결과 음악
    const fanfare = result.winner === BLACK ? sounds.win : result.winner === WHITE ? sounds.lose : sounds.draw;
    setTimeout(fanfare, 550);
    if (result.winner === BLACK) {
      if (!recorded.current) {
        recorded.current = true;
        onProgress(
          saveProgress((p) => {
            const key = house ? 'houseWins' : 'wins';
            return { ...p, [key]: { ...p[key], [level]: p[key][level] + 1 } };
          }),
        );
      }
    }
  };

  /** 끝: 집 바둑은 계가, 따먹기는 지금까지 잡은 돌 수로 승부 가리기 */
  const finishByCount = (p: Position) => {
    setPending(null);
    setHint(null);
    if (house) {
      const sc = scoreHouse(p);
      setScore(sc);
      finish({ winner: sc.winner });
      return;
    }
    const b = p.captures[BLACK];
    const wh = p.captures[WHITE];
    finish({ winner: b === wh ? null : b > wh ? BLACK : WHITE });
  };

  // 자동 저장: 실수로 나가거나 새로고침해도 이어서 할 수 있게. 끝난 판은 지운다
  useEffect(() => {
    if (over) saveGo(null);
    else if (turns > 0) saveGo({ mode, passes, level, target, helper, easy, turns, pos, history });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, over, helper, passes]);

  /** 한 수를 둔 뒤 공통 처리 */
  const applyMove = (from: Position, move: number, color: Color) => {
    const r = play(from, move, color);
    if (!r.ok) return false;
    setPos(r.pos);
    setLastMove(move);
    setPasses(0);
    setHint(null);
    setPending(null);
    sounds.stone(color === WHITE);
    if (r.captured.length) {
      setCaptured(r.captured.map((i) => ({ i, color: color === BLACK ? WHITE : BLACK })));
      setAnimKey((k) => k + 1);
      if (color === BLACK) sounds.capture(r.captured.length);
      else sounds.lost(r.captured.length);
    } else {
      setCaptured([]);
    }
    if (target > 0 && r.pos.captures[color] >= target) {
      finish({ winner: color });
    } else if (helper) {
      // 새로 단수가 된 돌이 있으면 소리로 알려 주기
      const newlyInAtari = (c: Color) => {
        const before = new Set(stonesInAtari(from, c));
        return stonesInAtari(r.pos, c).some((s) => !before.has(s));
      };
      if (color === WHITE && newlyInAtari(BLACK)) setTimeout(sounds.atari, 300);
      else if (color === BLACK && newlyInAtari(WHITE)) setTimeout(sounds.chance, 300);
    }
    return r;
  };

  const doPass = (from: Position) => {
    const nextPasses = passes + 1;
    setPos(passMove(from));
    sounds.pass();
    setPasses(nextPasses);
    setLastMove(null);
    if (nextPasses >= 2) finishByCount(from);
  };

  // 대국 시작 소리
  useEffect(() => {
    sounds.start();
    if (!resume) logEvent('start', house ? `house-${level}` : level);
  }, [level, resume, house]);

  // AI 차례
  useEffect(() => {
    if (over || pos.toPlay !== WHITE) return;
    const reply = (m: number | null) => {
      if (m === null) {
        setMessage(
          house
            ? `${ai.emoji} 나는 더 둘 곳이 없어! 다 뒀으면 🏁 집 세기를 눌러 줘.`
            : `${ai.emoji} 둘 곳이 없어서 한 번 쉴게!`,
        );
        doPass(pos);
        return;
      }
      const r = applyMove(pos, m, WHITE);
      setMessage(
        r && r.captured.length
          ? `${ai.emoji} ${AI_LINES[level].capture}`
          : passes === 1
            ? `${ai.emoji} 나는 아직 둘 곳이 있어!`
            : null,
      );
    };
    if (!house) {
      const t = setTimeout(() => reply((easy ? chooseEasyMove : chooseMove)(pos, WHITE, level)), 650);
      return () => clearTimeout(t);
    }
    // 집 바둑: 화면이 멈추지 않게 조금씩 나눠 생각하고, 느린 기기에서도 2.5초 안에 둔다
    const thinker = new HouseThinker(pos, WHITE, thinkOf(level, easy));
    const began = performance.now();
    let t = 0;
    const tick = () => {
      const spent = performance.now() - began;
      if (thinker.step(12) || spent > 2500) t = window.setTimeout(() => reply(thinker.best()), Math.max(0, 650 - spent));
      else t = window.setTimeout(tick, 0);
    };
    t = window.setTimeout(tick, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, over]);

  // 내 차례인데 정해진 수를 다 뒀으면 끝, 둘 곳이 없으면 쉬기
  useEffect(() => {
    if (over || pos.toPlay !== BLACK) return;
    if (turns >= limit) {
      const t = setTimeout(() => finishByCount(pos), 700);
      return () => clearTimeout(t);
    }
    if (legalMoves(pos, BLACK).length === 0) {
      const t = setTimeout(() => {
        setMessage('둘 곳이 없어서 한 번 쉬어요.');
        doPass(pos);
      }, 800);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, over]);

  const myTurn = !over && pos.toPlay === BLACK && turns < limit;

  const onPlay = (i: number) => {
    if (!myTurn) return;
    const r = play(pos, i, BLACK);
    if (!r.ok) {
      sounds.wrong();
      setPending(null);
      setMessage(
        r.reason === 'occupied'
          ? '거기는 이미 돌이 있어요.'
          : r.reason === 'suicide'
            ? '거기는 숨구멍이 없어서 둘 수 없어요!'
            : '패! 바로 다시 따낼 수 없어요. 다른 곳에 먼저 두세요.',
      );
      return;
    }
    // 이미 정해진 집에 두려고 하면 한 번 알려 주기
    if (house && helper && warned.current !== i) {
      const owner = settledPoints(pos).get(i);
      if (owner) {
        warned.current = i;
        setPending(null);
        sounds.wrong();
        setMessage(
          owner === BLACK
            ? '거기는 이미 내 집이에요! 두면 집이 줄어요. 그래도 두려면 한 번 더 눌러요.'
            : '거기는 백 집 안이라 잡히기 쉬워요! 그래도 두려면 한 번 더 눌러요.',
        );
        return;
      }
    }
    warned.current = null;
    setHistory((h) => [...h, pos]);
    setTurns(turns + 1);
    applyMove(pos, i, BLACK);
    setMessage(r.captured.length ? '와! 잡았어요! 🎉' : null);
  };

  const undo = () => {
    if (!history.length) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    if (turns <= 1) saveGo(null);
    setTurns(Math.max(0, turns - 1));
    setPending(null);
    setPos(prev);
    setOver(null);
    setLastMove(null);
    setCaptured([]);
    setHint(null);
    setPasses(0);
    sounds.undo();
    setMessage('한 수 물렀어요. 다시 생각해 봐요!');
  };

  const showHint = () => {
    if (!myTurn) return;
    const m = house ? chooseHouseMove(pos, BLACK, { ...HOUSE_LEVELS.tiger, playouts: 600 }) : chooseMove(pos, BLACK, 'tiger');
    setHint(m);
    setPending(null);
    if (m !== null) sounds.hint();
    setMessage(m === null ? (house ? '더 둘 곳이 없어요. 🏁 집 세기를 눌러요!' : '둘 곳이 없어요.') : '노란 동그라미에 두면 좋아요!');
  };

  const pend = (i: number) => {
    setPending(i);
    sounds.tap();
  };

  const finishNow = () => {
    if (!myTurn) return;
    if (house) {
      // 나도 쉬기: AI 가 바로 앞에서 쉬었으면 끝, 아니면 AI 에게 더 둘지 물어봄
      if (turns < 5) {
        setMessage('아직 집이 없어요. 조금 더 둬 봐요!');
        return;
      }
      if (passes === 0) {
        setHistory((h) => [...h, pos]);
        setTurns(turns + 1);
      }
      setMessage(null);
      setPending(null);
      setHint(null);
      doPass(pos);
      return;
    }
    const min = minTurns(w, h);
    if (turns < min) {
      setMessage(`${min - turns}번 더 두면 끝낼 수 있어요!`);
      return;
    }
    finishByCount(pos);
  };

  // 도움말: 단수 알려 주기
  const myAtari = stonesInAtari(pos, BLACK);
  const aiAtari = stonesInAtari(pos, WHITE);
  let status: string;
  if (over && score) {
    const [b, wh] = [score.total[BLACK], score.total[WHITE]];
    status =
      over.winner === BLACK
        ? `🎉 흑 ${b}, 백 ${wh}! ${b - wh}집 차이로 이겼어요!`
        : over.winner === WHITE
          ? `흑 ${b}, 백 ${wh}! ${wh - b}집 차이로 졌어요. 한 판 더 해 볼까요?`
          : `흑 ${b}, 백 ${wh}! 똑같아요. 비겼어요!`;
    if (score.dead.length) status += ' 흐린 돌은 잡은 돌이에요.';
  } else if (over) {
    status =
      over.winner === BLACK
        ? `🎉 이겼어요! ${ai.emoji} "${AI_LINES[level].lose}"`
        : over.winner === WHITE
          ? `${ai.emoji} "${AI_LINES[level].win}"`
          : '비겼어요! 둘 다 잘했어요.';
  } else if (turns >= limit && pos.toPlay === BLACK) status = house ? '다 뒀어요! 집을 세어 볼까요?' : '다 뒀어요! 누가 많이 잡았을까요?';
  else if (message) status = message;
  else if (!myTurn) status = `${ai.emoji} ${ai.name}가 생각 중이에요…`;
  else if (helper && myAtari.length) status = '⚠️ 내 돌이 단수예요! 빨간 돌을 이어서 도망가요!';
  else if (helper && aiAtari.length) status = '👀 백돌이 단수예요! 잡을 수 있어요!';
  else if (house) status = '내 차례예요. 집을 넓혀 봐요!';
  else if (target === 0) status = `내 차례예요. ${limit - turns}번 더 둘 수 있어요.`;
  else status = '내 차례예요. 어디에 둘까요?';

  const marks: Record<number, MarkKind> = {};
  if (hint !== null) marks[hint] = 'hint';

  return (
    <div className="screen game">
      <div className="scoreboard">
        <div className={`player ${pos.toPlay === BLACK && !over ? 'turn' : ''}`}>
          <StoneIcon black /> 나
          <span className="caps">
            {target > 0 && target <= 5 && '●'.repeat(Math.min(pos.captures[BLACK], target))}
            <small>
              {score
                ? `집 ${score.territory[BLACK].length} + 잡은 돌 ${score.prisoners[BLACK]}`
                : house
                  ? `잡은 돌 ${pos.captures[BLACK]}`
                  : pos.captures[BLACK]}
              {target > 0 && `/${target}`}
            </small>
          </span>
        </div>
        <div className="vs">VS</div>
        <div className={`player ${pos.toPlay === WHITE && !over ? 'turn' : ''}`}>
          <StoneIcon black={false} /> {ai.emoji} {ai.name}
          <span className="caps">
            {target > 0 && target <= 5 && '○'.repeat(Math.min(pos.captures[WHITE], target))}
            <small>
              {score
                ? `집 ${score.territory[WHITE].length} + 잡은 돌 ${score.prisoners[WHITE]}`
                : house
                  ? `잡은 돌 ${pos.captures[WHITE]}`
                  : pos.captures[WHITE]}
              {target > 0 && `/${target}`}
            </small>
          </span>
        </div>
      </div>

      <Teacher
        text={status}
        face={over ? (over.winner === BLACK ? '🥳' : ai.emoji) : !myTurn ? ai.emoji : '🐼'}
        mood={over?.winner === BLACK ? 'happy' : 'talk'}
        auto={!!over || !!message || (myTurn && helper && myAtari.length + aiAtari.length > 0)}
      />

      <div className="board-wrap" style={{ '--ar': w / h } as React.CSSProperties}>
        <Board
          w={w}
          h={h}
          cells={pos.cells}
          onPlay={onPlay}
          disabled={!myTurn}
          lastMove={lastMove}
          danger={helper && !over ? [...myAtari, ...aiAtari] : []}
          captured={captured}
          animKey={animKey}
          marks={marks}
          territory={score?.territory}
          dead={score?.dead}
          pending={pending}
          onPend={pend}
        />
        {over?.winner === BLACK && <Confetti />}
      </div>

      <div className="game-actions">
        {over ? (
          <>
            <button
              className="btn primary big"
              onClick={() => {
                recorded.current = false;
                sounds.start();
                logEvent('start', house ? `house-${level}` : level);
                setScore(null);
                setPos(emptyPosition(w, h));
                setHistory([]);
                setTurns(0);
                setPending(null);
                setHint(null);
                setOver(null);
                setLastMove(null);
                setCaptured([]);
                setMessage(null);
                setPasses(0);
              }}
            >
              🔄 한 판 더
            </button>
            <button className="btn big" onClick={onExit}>
              ⚙️ 상대 바꾸기
            </button>
          </>
        ) : pending !== null && myTurn ? (
          <PlaceButtons onPlace={() => onPlay(pending)} onCancel={() => setPending(null)} />
        ) : (
          <>
            <button className="btn" onClick={showHint} disabled={!myTurn}>
              💡 힌트
            </button>
            <button className="btn" onClick={undo} disabled={!history.length || !myTurn}>
              ↩️ 무르기
            </button>
            <button className={`btn ${helper ? 'on' : ''}`} onClick={() => setHelper((h) => !h)}>
              {helper ? '🛟 도우미 ON' : '🛟 도우미 OFF'}
            </button>
            {target === 0 && (
              <button className={`btn ${house && passes === 1 && myTurn ? 'primary place' : ''}`} onClick={finishNow} disabled={!myTurn}>
                {house ? '🏁 집 세기' : '🏁 끝내기'}
              </button>
            )}
            <button className="btn" onClick={onExit}>
              ⚙️ 그만
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** 작은 칸에서 자리를 고른 뒤 보이는 버튼 (바둑·오목 공용) */
export function PlaceButtons({ onPlace, onCancel }: { onPlace: () => void; onCancel: () => void }) {
  return (
    <>
      <button className="btn primary big place" onClick={onPlace}>
        ✅ 여기에 놓기
      </button>
      <button className="btn big" onClick={onCancel}>
        취소
      </button>
    </>
  );
}

export function Confetti() {
  const bits = ['🎉', '⭐', '🌟', '🎊', '✨', '🏆'];
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 24 }, (_, k) => (
        <span
          key={k}
          style={{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 8) * 0.15}s` }}
        >
          {bits[k % bits.length]}
        </span>
      ))}
    </div>
  );
}
