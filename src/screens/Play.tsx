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
import { AI_INFO, LEVELS, chooseEasyMove, chooseMove, type Level } from '../engine/ai';
import { Board, StoneIcon, type CapturedStone } from '../components/Board';
import { Teacher } from '../components/Teacher';
import { saveProgress, type Progress } from '../lib/progress';
import { sounds } from '../lib/sound';
import { logEvent } from '../lib/log';
import { loadGo, saveGo, type GoSave } from '../lib/save';

interface Settings {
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

const AI_LINES: Record<Level, { capture: string; lose: string; win: string }> = {
  turtle: { capture: '앗, 내가 잡았네? 엉금엉금~', lose: '우와, 너 정말 잘한다!', win: '헤헤, 내가 이겼다! 한 판 더 할래?' },
  squirrel: { capture: '쪼르르! 도토리처럼 쏙!', lose: '어? 깜빡했다! 너 정말 잘하는걸!', win: '쪼르르~ 내가 이겼다! 또 하자!' },
  rabbit: { capture: '깡충! 잡았다!', lose: '으앙, 졌다! 너 진짜 대단해!', win: '깡충깡충! 다음엔 더 조심해 봐!' },
  tiger: { capture: '어흥! 잡았다!', lose: '어흥… 나를 이기다니! 바둑 왕이구나!', win: '어흥! 수를 미리 읽어 봐. 다시 도전!' },
};

export function PlayScreen({ progress, onProgress }: { progress: Progress; onProgress: (p: Progress) => void }) {
  const [game, setGame] = useState<{ settings: Settings; resume?: GoSave } | null>(null);
  if (!game) return <Setup progress={progress} onStart={(settings, resume) => setGame({ settings, resume })} />;
  return <Game settings={game.settings} resume={game.resume} onProgress={onProgress} onExit={() => setGame(null)} />;
}

function Setup({ progress, onStart }: { progress: Progress; onStart: (s: Settings, resume?: GoSave) => void }) {
  const [level, setLevel] = useState<Level>('turtle');
  const [board, setBoard] = useState<BoardSize>(BOARDS[0]);
  const [target, setTarget] = useState<Settings['target']>(1);
  const [easy, setEasy] = useState(false);
  const [saved] = useState(loadGo);
  return (
    <div className="screen">
      <Teacher text="누구랑 대국할까요? 나는 흑돌, AI 친구는 백돌! 흑이 먼저 둬요." />
      <div className="ai-cards">
        {LEVELS.map((l) => (
          <button key={l} className={`ai-card ${level === l ? 'selected' : ''}`} onClick={() => setLevel(l)}>
            <span className="ai-emoji">{AI_INFO[l].emoji}</span>
            <span className="ai-name">{AI_INFO[l].name}</span>
            <span className="ai-desc">{AI_INFO[l].desc}</span>
            {progress.wins[l] > 0 && <span className="ai-wins">🏅 {progress.wins[l]}번 이김</span>}
          </button>
        ))}
      </div>
      <div className="options">
      <div className="option-row">
        <span className="option-label">바둑판</span>
        <div className="pills eight">
          {BOARDS.map((b) => (
            <button key={b.label} className={`pill ${board === b ? 'on' : ''}`} onClick={() => setBoard(b)}>
              {b.w}
              <span className="unit">줄</span>
            </button>
          ))}
        </div>
      </div>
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
        {saved && (
          <button
            className="btn big resume"
            onClick={() =>
              onStart(
                { level: saved.level, target: saved.target, easy: saved.easy, board: { w: saved.pos.w, h: saved.pos.h, label: `${saved.pos.w}줄` } },
                saved,
              )
            }
          >
            ⏯️ 이어서 하기{' '}
            <small>
              {AI_INFO[saved.level].emoji} {saved.pos.w}줄
            </small>
          </button>
        )}
        <button className="btn primary big" onClick={() => onStart({ level, board, target, easy })}>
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
  const { level, board, target, easy } = settings;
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
  const [passes, setPasses] = useState(0);
  const [over, setOver] = useState<Over | null>(null);
  const [message, setMessage] = useState<string | null>(
    resume ? '이어서 해 봐요! 내 돌은 흑돌이에요.' : target === 0 ? '돌을 더 많이 잡으면 이겨요!' : null,
  );
  const [hint, setHint] = useState<number | null>(null);
  const [helper, setHelper] = useState(resume?.helper ?? true);
  const recorded = useRef(false);
  const limit = target === 0 ? turnLimit(w, h) : Infinity;

  const finish = (result: Over) => {
    setOver(result);
    logEvent('finish', result.winner === BLACK ? 'kidwin' : result.winner === WHITE ? 'botwin' : 'draw');
    // 마지막 돌 소리가 끝난 뒤에 결과 음악
    const fanfare = result.winner === BLACK ? sounds.win : result.winner === WHITE ? sounds.lose : sounds.draw;
    setTimeout(fanfare, 550);
    if (result.winner === BLACK) {
      if (!recorded.current) {
        recorded.current = true;
        onProgress(saveProgress((p) => ({ ...p, wins: { ...p.wins, [level]: p.wins[level] + 1 } })));
      }
    }
  };

  /** 지금까지 잡은 돌 수로 승부 가리기 */
  const finishByCount = (p: Position) => {
    const b = p.captures[BLACK];
    const wh = p.captures[WHITE];
    finish({ winner: b === wh ? null : b > wh ? BLACK : WHITE });
  };

  // 자동 저장: 실수로 나가거나 새로고침해도 이어서 할 수 있게. 끝난 판은 지운다
  useEffect(() => {
    if (over) saveGo(null);
    else if (turns > 0) saveGo({ level, target, helper, easy, turns, pos, history });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, over, helper]);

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
    if (!resume) logEvent('start', level);
  }, [level, resume]);

  // AI 차례
  useEffect(() => {
    if (over || pos.toPlay !== WHITE) return;
    const t = setTimeout(() => {
      const m = (easy ? chooseEasyMove : chooseMove)(pos, WHITE, level);
      if (m === null) {
        setMessage(`${ai.emoji} 둘 곳이 없어서 한 번 쉴게!`);
        doPass(pos);
        return;
      }
      const r = applyMove(pos, m, WHITE);
      setMessage(r && r.captured.length ? `${ai.emoji} ${AI_LINES[level].capture}` : null);
    }, 650);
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
    const m = chooseMove(pos, BLACK, 'tiger');
    setHint(m);
    setPending(null);
    if (m !== null) sounds.hint();
    setMessage(m === null ? '둘 곳이 없어요.' : '노란 동그라미에 두면 좋아요!');
  };

  const pend = (i: number) => {
    setPending(i);
    sounds.tap();
  };

  const finishNow = () => {
    if (!myTurn) return;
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
  if (over) {
    status =
      over.winner === BLACK
        ? `🎉 이겼어요! ${ai.emoji} "${AI_LINES[level].lose}"`
        : over.winner === WHITE
          ? `${ai.emoji} "${AI_LINES[level].win}"`
          : '비겼어요! 둘 다 잘했어요.';
  } else if (turns >= limit && pos.toPlay === BLACK) status = '다 뒀어요! 누가 많이 잡았을까요?';
  else if (message) status = message;
  else if (!myTurn) status = `${ai.emoji} ${ai.name}가 생각 중이에요…`;
  else if (helper && myAtari.length) status = '⚠️ 내 돌이 단수예요! 빨간 돌을 이어서 도망가요!';
  else if (helper && aiAtari.length) status = '👀 백돌이 단수예요! 잡을 수 있어요!';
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
              {pos.captures[BLACK]}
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
              {pos.captures[WHITE]}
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
          danger={helper ? [...myAtari, ...aiAtari] : []}
          captured={captured}
          animKey={animKey}
          marks={marks}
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
                logEvent('start', level);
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
              <button className="btn" onClick={finishNow} disabled={!myTurn}>
                🏁 끝내기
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
