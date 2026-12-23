import { useEffect, useState } from 'react';
import { QUIZ_INFO, QUIZ_LEVELS, quizzes, type QuizLevel } from '../data/quiz';
import type { Step } from '../data/steps';
import { StepRunner } from '../components/StepRunner';
import { Teacher } from '../components/Teacher';
import { saveProgress, starsFor, type Progress } from '../lib/progress';
import { sounds } from '../lib/sound';
import { go } from '../router';
import { logEvent } from '../lib/log';

const shuffle = <T,>(arr: T[]): T[] => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function QuizScreen({ progress, onProgress }: { progress: Progress; onProgress: (p: Progress) => void }) {
  const [level, setLevel] = useState<QuizLevel | null>(null);
  if (level) return <QuizRun key={level} level={level} onLevel={setLevel} onProgress={onProgress} />;
  return (
    <div className="screen">
      <Teacher text="어떤 문제를 풀까요? 한 번에 10문제예요. 쉬움부터 차례대로 해 봐요!" />
      <div className="quiz-levels">
        {QUIZ_LEVELS.map((l) => {
          const stars = progress.quizStars[l];
          return (
            <button key={l} className="ai-card" onClick={() => setLevel(l)}>
              <span className="ai-emoji">{QUIZ_INFO[l].emoji}</span>
              <span className="ai-name">{QUIZ_INFO[l].name}</span>
              <span className="ai-desc">{QUIZ_INFO[l].desc}</span>
              <span className="stars" aria-label={stars === null ? '아직 안 풀었어요' : `별 ${stars}개`}>
                {[0, 1, 2].map((k) => (
                  <span key={k} className={k < (stars ?? 0) ? 'on' : 'off'}>
                    ★
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function QuizRun({
  level,
  onLevel,
  onProgress,
}: {
  level: QuizLevel;
  onLevel: (l: QuizLevel | null) => void;
  onProgress: (p: Progress) => void;
}) {
  const nextLevel = QUIZ_LEVELS[QUIZ_LEVELS.indexOf(level) + 1];
  const [questions, setQuestions] = useState<Step[]>(() => shuffle(quizzes[level]));
  /** 틀린 문제만 다시 푸는 중 (별 기록에는 넣지 않음) */
  const [practice, setPractice] = useState(false);
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const done = results.length === questions.length;
  useEffect(() => {
    if (results.length === 0 && !practice) logEvent('start', `quiz-${level}`);
  }, [questions, results.length, level, practice]);
  const begin = (qs: Step[], isPractice: boolean) => {
    setQuestions(shuffle(qs));
    setPractice(isPractice);
    setIdx(0);
    setResults([]);
  };
  const score = results.filter(Boolean).length;

  const wrong = questions.filter((_, k) => results[k] === false);

  if (done && practice) {
    return (
      <div className="screen center">
        <div className="celebrate">{wrong.length ? '💪' : '🌟'}</div>
        <Teacher
          text={
            wrong.length
              ? `${score}개를 새로 맞혔어요! 남은 ${wrong.length}개도 다시 해 볼까요?`
              : '틀렸던 문제를 모두 맞혔어요! 이제 처음부터 다시 풀면 별을 더 받을 수 있어요.'
          }
          mood={wrong.length ? 'talk' : 'happy'}
        />
        <div className="row">
          {wrong.length > 0 && (
            <button className="btn primary big" onClick={() => begin(wrong, true)}>
              💪 남은 {wrong.length}개 다시 풀기
            </button>
          )}
          <button className={`btn big ${wrong.length ? '' : 'primary'}`} onClick={() => begin(quizzes[level], false)}>
            🔄 처음부터 10문제
          </button>
        </div>
      </div>
    );
  }

  if (done) {
    const stars = starsFor(score, questions.length);
    const msg =
      stars === 3
        ? nextLevel
          ? `최고예요! 이제 ${QUIZ_INFO[nextLevel].name} 문제에 도전해 봐요.`
          : '최고예요! 바둑 박사님이네요! 이제 AI 친구와 대국해 봐요.'
        : stars === 2
          ? '잘했어요! 조금만 더 연습하면 만점이에요.'
          : '괜찮아요! 배우기를 한 번 더 보고 다시 도전해 봐요.';
    return (
      <div className="screen center">
        <div className="stars-big" aria-label={`별 ${stars}개`}>
          {[0, 1, 2].map((k) => (
            <span key={k} className={k < stars ? 'on' : 'off'}>
              ★
            </span>
          ))}
        </div>
        <h2 className="score">
          {questions.length}문제 중 {score}개 맞았어요!
        </h2>
        <Teacher text={msg} mood={stars >= 2 ? 'happy' : 'talk'} />
        <div className="row">
          {wrong.length > 0 && (
            <button className={`btn big ${stars >= 2 && nextLevel ? '' : 'primary'}`} onClick={() => begin(wrong, true)}>
              💪 틀린 {wrong.length}개만 다시
            </button>
          )}
          <button className="btn big" onClick={() => begin(quizzes[level], false)}>
            🔄 다시 풀기
          </button>
          {stars >= 2 && nextLevel ? (
            <button className="btn primary big" onClick={() => onLevel(nextLevel)}>
              {QUIZ_INFO[nextLevel].emoji} {QUIZ_INFO[nextLevel].name} 풀기 ▶
            </button>
          ) : stars >= 2 ? (
            <button className="btn big" onClick={() => go('/play')}>
              🎮 대국하기
            </button>
          ) : (
            <button className="btn big" onClick={() => go('/learn')}>
              📚 배우기
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div className="quiz-head">
        <h2>
          {practice ? '💪 다시' : QUIZ_INFO[level].emoji} 문제 {idx + 1}
        </h2>
        <div className="quiz-progress">
          {questions.map((_, k) => (
            <span
              key={k}
              className={`qdot ${k < results.length ? (results[k] ? 'ok' : 'no') : k === idx ? 'now' : ''}`}
            >
              {k < results.length ? (results[k] ? '○' : '✕') : ''}
            </span>
          ))}
        </div>
      </div>
      <StepRunner
        key={`${practice}-${idx}-${questions[idx].text}`}
        step={questions[idx]}
        mode="quiz"
        nextLabel={idx === questions.length - 1 ? '결과 보기 🏁' : '다음 문제 ▶'}
        onNext={(correct) => {
          const next = [...results, correct];
          setResults(next);
          if (next.length === questions.length && practice) {
            if (next.every(Boolean)) sounds.win();
          } else if (next.length === questions.length) {
            const s = next.filter(Boolean).length;
            // 별이 하나씩 "딩, 딩, 딩" 나타나요
            const stars = starsFor(s, questions.length);
            logEvent('finish', `quiz-${level}-star${stars}`);
            for (let k = 0; k < stars; k++) setTimeout(() => sounds.star(k), 300 + k * 350);
            if (stars === 3) setTimeout(sounds.win, 300 + 3 * 350 + 200);
            else if (stars === 0) setTimeout(sounds.wrong, 300);
            onProgress(
              saveProgress((p) => ({
                ...p,
                quizStars: { ...p.quizStars, [level]: Math.max(p.quizStars[level] ?? 0, stars) },
              })),
            );
          } else {
            setIdx(idx + 1);
          }
        }}
      />
    </div>
  );
}
