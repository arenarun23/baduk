import { useEffect } from 'react';
import { canSpeak, isAutoRead, speak, stopSpeaking } from '../lib/speech';

const FACES = { talk: '🐼', happy: '🥳', oops: '🤔' } as const;

interface Props {
  text: string;
  mood?: keyof typeof FACES;
  face?: string;
  /** '자동으로 읽어 주기'가 켜졌을 때 읽을 말인지 (대국 중 매번 나오는 말은 끔) */
  auto?: boolean;
}

export function Teacher({ text, mood = 'talk', face, auto = true }: Props) {
  useEffect(() => stopSpeaking, []);
  useEffect(() => {
    if (!auto || !isAutoRead()) return;
    // 정답 소리·돌 소리와 겹치지 않게 조금 있다가
    const t = setTimeout(() => speak(text), mood === 'talk' ? 250 : 900);
    return () => clearTimeout(t);
  }, [text, auto, mood]);
  return (
    <div className={`teacher mood-${mood}`}>
      <div className="teacher-face" aria-hidden>
        {face ?? FACES[mood]}
      </div>
      <div className="bubble">
        <p>{text}</p>
        {canSpeak() && (
          <button className="speak" onClick={() => speak(text)} aria-label="읽어 주기" title="읽어 주기">
            🔊
          </button>
        )}
      </div>
    </div>
  );
}
