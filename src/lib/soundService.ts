import { isNativePlatform } from './platform';

const STORAGE_KEY = 'bilen-kazanir:sound-muted';

type MuteListener = (muted: boolean) => void;

interface WebkitWindow extends Window {
  webkitAudioContext?: typeof AudioContext;
}

let audioCtx: AudioContext | null = null;
let unlockBound = false;
const listeners = new Set<MuteListener>();

function readInitialMuted(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

let mutedState: boolean = typeof window !== 'undefined' ? readInitialMuted() : false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  if (!audioCtx) {
    const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

/**
 * iPhone Safari'de ses kilidini açmak için kullanıcının ilk dokunuşunda çağrılır.
 */
export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  try {
    const buffer = ctx.createBuffer(1, 1, 22_050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Sessizce geç
  }
}

/**
 * Global ilk dokunuş / tuş basışı dinleyicisini tek seferlik bağlar.
 */
export function initSoundUnlock(): void {
  if (unlockBound || typeof window === 'undefined') {
    return;
  }
  unlockBound = true;

  const handleFirstGesture = () => {
    unlockAudio();
    if (audioCtx && audioCtx.state === 'running') {
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('touchstart', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
    }
  };

  window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
  window.addEventListener('touchstart', handleFirstGesture, { capture: true, passive: true });
  window.addEventListener('keydown', handleFirstGesture, { capture: true, passive: true });

  if (isNativePlatform()) {
    preloadAnswerHaptics();
    const resume = () => unlockAudio();
    window.addEventListener('mindle-native-resume', resume);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') unlockAudio();
    });
  }
}

function preloadAnswerHaptics(): void {
  void import('@capacitor/haptics').catch(() => {});
}

/** Sessize alınsa bile cevap titreşimi çalışır. Web'de hiç çağrılmaz. */
function hapticAnswer(kind: 'success' | 'error'): void {
  if (!isNativePlatform()) return;
  void import('@capacitor/haptics')
    .then(({ Haptics, NotificationType }) =>
      Haptics.notification({
        type: kind === 'success' ? NotificationType.Success : NotificationType.Error,
      }),
    )
    .catch(() => {});
}

export function isSoundMuted(): boolean {
  return mutedState;
}

export function setSoundMuted(muted: boolean): void {
  if (mutedState === muted) {
    return;
  }
  mutedState = muted;
  try {
    window.localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // Depolama erişimi kısıtlı ortamlarda sessizce geç
  }
  for (const listener of listeners) {
    listener(mutedState);
  }
}

export function toggleSoundMuted(): boolean {
  const next = !mutedState;
  setSoundMuted(next);
  if (!next) {
    unlockAudio();
  }
  return next;
}

export function subscribeSoundMuted(listener: MuteListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function playTone(params: {
  freq: number;
  endFreq?: number;
  startOffsetSec?: number;
  durationSec: number;
  gain: number;
  type?: OscillatorType;
}): void {
  if (mutedState) {
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime + (params.startOffsetSec ?? 0);
  const end = now + params.durationSec;

  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = params.type ?? 'sine';
    osc.frequency.setValueAtTime(params.freq, now);
    if (params.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(params.endFreq, end);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(params.gain, now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(amp);
    amp.connect(ctx.destination);

    osc.start(now);
    osc.stop(end + 0.015);
  } catch {
    // Ses cihazı meşgulse veya hazır değilse oyunu engelleme
  }
}

/** Buzzer'a ("Cevapla") basınca: net, kısa zil sesi */
export function playBuzz(): void {
  unlockAudio();
  playTone({ freq: 523.25, endFreq: 783.99, durationSec: 0.11, gain: 0.18, type: 'triangle' });
  playTone({ freq: 1046.5, startOffsetSec: 0.03, durationSec: 0.09, gain: 0.08, type: 'sine' });
}

/** Doğru cevapta: pozitif kısa yükselen melodi */
export function playCorrect(): void {
  hapticAnswer('success');
  playTone({ freq: 523.25, startOffsetSec: 0, durationSec: 0.12, gain: 0.15, type: 'triangle' });
  playTone({ freq: 659.25, startOffsetSec: 0.075, durationSec: 0.13, gain: 0.15, type: 'triangle' });
  playTone({ freq: 783.99, startOffsetSec: 0.15, durationSec: 0.22, gain: 0.17, type: 'sine' });
}

/** Yanlış cevapta veya süre bitince: kısa tok hata sesi */
export function playWrong(): void {
  hapticAnswer('error');
  playTone({ freq: 215, endFreq: 145, durationSec: 0.22, gain: 0.18, type: 'triangle' });
  playTone({ freq: 165, endFreq: 118, startOffsetSec: 0.04, durationSec: 0.2, gain: 0.1, type: 'sine' });
}

/** Son 3 saniyede: hafif tik-tak */
export function playTick(): void {
  playTone({ freq: 980, endFreq: 820, durationSec: 0.032, gain: 0.065, type: 'sine' });
}

/** Altın Soru başlangıcında: kısa parlak vurgu */
export function playGoldenStart(): void {
  playTone({ freq: 587.33, startOffsetSec: 0, durationSec: 0.11, gain: 0.14, type: 'triangle' });
  playTone({ freq: 739.99, startOffsetSec: 0.085, durationSec: 0.11, gain: 0.14, type: 'triangle' });
  playTone({ freq: 880, startOffsetSec: 0.17, durationSec: 0.12, gain: 0.15, type: 'triangle' });
  playTone({ freq: 1174.66, startOffsetSec: 0.255, durationSec: 0.26, gain: 0.17, type: 'sine' });
}

/** Maç bitişinde: kısa kapanış vurgusu */
export function playMatchEnd(): void {
  playTone({ freq: 523.25, startOffsetSec: 0, durationSec: 0.14, gain: 0.14, type: 'triangle' });
  playTone({ freq: 659.25, startOffsetSec: 0.09, durationSec: 0.14, gain: 0.14, type: 'triangle' });
  playTone({ freq: 783.99, startOffsetSec: 0.18, durationSec: 0.16, gain: 0.14, type: 'triangle' });
  playTone({ freq: 1046.5, startOffsetSec: 0.27, durationSec: 0.3, gain: 0.16, type: 'sine' });
}
