import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { isNativePlatform } from '../lib/platform';

/**
 * Donanım geri tuşu yığını. En son eklenen işleyici çalışır.
 * Aynı ekranda sonradan açılan pencere, kendi işleyicisini üste koyar.
 */

type BackHandler = () => void;

const stack: BackHandler[] = [];

export function pushBackHandler(handler: BackHandler): () => void {
  stack.push(handler);
  return () => {
    const index = stack.lastIndexOf(handler);
    if (index >= 0) stack.splice(index, 1);
  };
}

export function runTopBackHandler(): boolean {
  const handler = stack[stack.length - 1];
  if (!handler) return false;
  try {
    handler();
  } catch {
    // Geri tuşu oyun akışını bozmasın
  }
  return true;
}

/** Yalnızca yerli ortamda dinler. Web'de hiçbir şey kaydetmez. */
export function useNativeBackHandler(handler: BackHandler, enabled = true): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled || !isNativePlatform()) return;
    return pushBackHandler(() => {
      handlerRef.current();
    });
  }, [enabled]);
}

/** Görünür bir geri düğmesi olmayan bekleme ekranlarına takılır. */
export function NativeBackAction({
  onBack,
  disabled = false,
}: {
  onBack: () => void;
  disabled?: boolean;
}): ReactNode {
  useNativeBackHandler(() => {
    if (!disabled) onBack();
  });
  return null;
}

const EXIT_CONFIRM_MS = 3_000;

/**
 * Solo "Oyunu bitir" ile aynı iki adım: ilk basış kurar, 3 saniye içinde
 * ikinci basış onaylar.
 */
export function useTwoStepAction(
  onConfirm: () => void,
  enabled = true,
): {
  isArmed: boolean;
  trigger: () => void;
} {
  const [isArmed, setIsArmed] = useState(false);
  const armedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  useEffect(() => {
    if (enabled) return;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    armedRef.current = false;
    setIsArmed(false);
  }, [enabled]);

  const trigger = () => {
    if (armedRef.current) {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = null;
      armedRef.current = false;
      setIsArmed(false);
      onConfirmRef.current();
      return;
    }
    armedRef.current = true;
    setIsArmed(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      armedRef.current = false;
      timerRef.current = null;
      setIsArmed(false);
    }, EXIT_CONFIRM_MS);
  };

  return { isArmed, trigger };
}

export function useTwoStepBack(
  onConfirm: () => void,
  enabled = true,
): { isArmed: boolean; trigger: () => void } {
  const action = useTwoStepAction(onConfirm, enabled);
  useNativeBackHandler(action.trigger, enabled);
  return action;
}

/** Canlı oyundaki "Oyundan çıkmak istiyor musun?" penceresine bağlanır. */
export function useLeaveDialogBack(options: {
  enabled: boolean;
  isLeaving: boolean;
  isOpen: boolean;
  onOpen: () => void;
  onDismiss: () => void;
}): void {
  const { enabled, isLeaving, isOpen, onOpen, onDismiss } = options;
  useNativeBackHandler(() => {
    if (!isLeaving) onOpen();
  }, enabled && !isOpen);
  useNativeBackHandler(() => {
    if (!isLeaving) onDismiss();
  }, enabled && isOpen);
}

const exitListeners = new Set<(armed: boolean) => void>();
let exitArmed = false;
let exitTimer: number | null = null;

function emitExitArmed(armed: boolean): void {
  exitArmed = armed;
  for (const listener of exitListeners) listener(armed);
}

export function subscribeAppExitArmed(listener: (armed: boolean) => void): () => void {
  exitListeners.add(listener);
  listener(exitArmed);
  return () => {
    exitListeners.delete(listener);
  };
}

/** Ana sayfada geri: ilk basış uyarır, 3 saniye içinde ikinci basış uygulamayı kapatır. */
export function requestAppExit(): void {
  if (!isNativePlatform()) return;
  if (exitArmed) {
    if (exitTimer !== null) window.clearTimeout(exitTimer);
    exitTimer = null;
    emitExitArmed(false);
    void exitAndroidApp();
    return;
  }
  emitExitArmed(true);
  if (exitTimer !== null) window.clearTimeout(exitTimer);
  exitTimer = window.setTimeout(() => {
    exitTimer = null;
    emitExitArmed(false);
  }, EXIT_CONFIRM_MS);
}

async function exitAndroidApp(): Promise<void> {
  const { App } = await import('@capacitor/app');
  if (Capacitor.getPlatform() === 'android') {
    await App.exitApp();
  }
}
