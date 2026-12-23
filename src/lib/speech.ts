// 글을 소리 내어 읽어 주기 (한글을 아직 잘 못 읽는 친구를 위해)
import { duckMusic } from './bgm';
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

// ---------- 자동으로 읽어 주기 (설정은 이 기기에 저장, 처음엔 꺼짐) ----------
const AUTO_KEY = 'baduk-autoread';
let auto = false;
try {
  auto = localStorage.getItem(AUTO_KEY) === '1';
} catch {
  /* ignore */
}
export const isAutoRead = () => auto;
export function setAutoRead(v: boolean) {
  auto = v;
  try {
    localStorage.setItem(AUTO_KEY, v ? '1' : '0');
  } catch {
    /* ignore */
  }
  if (v) speak('이제부터 자동으로 읽어 줄게요!');
  else stopSpeaking();
}

/** 지금 읽고 있는 말. 새 말로 바뀐 뒤 옛 말의 끝 신호가 음악을 다시 키우지 않게 구분 */
let current: SpeechSynthesisUtterance | null = null;

export function speak(text: string) {
  if (!canSpeak()) return;
  const clean = text.replace(/[\p{Extended_Pictographic}️]/gu, '').replace(/[①②③]/g, '');
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = 'ko-KR';
  u.rate = 0.9;
  u.pitch = 1.1;
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith('ko'));
  if (voice) u.voice = voice;
  // 읽어 주는 동안 배경 음악을 줄여서 잘 들리게
  current = u;
  duckMusic(true);
  u.onend = u.onerror = () => {
    if (current !== u) return;
    current = null;
    duckMusic(false);
  };
  window.speechSynthesis.speak(u);
}

export function stopSpeaking() {
  current = null;
  if (canSpeak()) window.speechSynthesis.cancel();
  duckMusic(false);
}
