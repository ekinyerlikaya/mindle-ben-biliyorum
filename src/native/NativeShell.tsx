import { useEffect, useState } from 'react';
import { isNativePlatform } from '../lib/platform';
import {
  requestAppExit,
  runTopBackHandler,
  subscribeAppExitArmed,
  useNativeBackHandler,
} from './nativeBack';
import { lockNativeStatusBar, unlockNativeStatusBar } from './statusBar';

const offlineListeners = new Set<(offline: boolean) => void>();
let nativeBooted = false;

function emitOffline(offline: boolean): void {
  for (const listener of offlineListeners) listener(offline);
}

function subscribeOffline(listener: (offline: boolean) => void): () => void {
  offlineListeners.add(listener);
  return () => {
    offlineListeners.delete(listener);
  };
}

/** Köprü, yön kilidi, geri tuşu ve ağ dinleyicisi. İkinci kez kurulmaz. */
function bootNativeShell(): void {
  if (nativeBooted || !isNativePlatform()) return;
  nativeBooted = true;

  void (async () => {
    const { App } = await import('@capacitor/app');
    const { Network } = await import('@capacitor/network');
    const { SplashScreen } = await import('@capacitor/splash-screen');
    const { ScreenOrientation } = await import('@capacitor/screen-orientation');
    const { StatusBar } = await import('@capacitor/status-bar');

    try {
      await StatusBar.setOverlaysWebView({ overlay: true });
    } catch {
      // Android 15+ her zaman kenardan kenara çizer
    }

    try {
      await ScreenOrientation.lock({ orientation: 'portrait' });
    } catch {
      // Manifest kilidi telefonlarda durur
    }

    await App.addListener('backButton', () => {
      if (!runTopBackHandler()) requestAppExit();
    });

    await App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) window.dispatchEvent(new Event('mindle-native-resume'));
    });

    await Network.addListener('networkStatusChange', (status) => {
      emitOffline(!status.connected);
    });

    const current = await Network.getStatus();
    emitOffline(!current.connected);

    await SplashScreen.hide({ fadeOutDuration: 180 });
  })();
}

/**
 * Yalnızca Capacitor içinde görünür: internet yok ekranı ve
 * ana sayfadaki iki adımlı çıkış uyarısı. Web'de hiç çizilmez.
 */
export function NativeShell() {
  const native = isNativePlatform();
  const [offline, setOffline] = useState(false);
  const [exitArmed, setExitArmed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [stillOffline, setStillOffline] = useState(false);

  useEffect(() => {
    if (!native) return;
    bootNativeShell();
    const stopOffline = subscribeOffline((next) => {
      setOffline(next);
      if (!next) setStillOffline(false);
    });
    const stopExit = subscribeAppExitArmed(setExitArmed);
    return () => {
      stopOffline();
      stopExit();
    };
  }, [native]);

  useEffect(() => {
    if (!native || !offline) return;
    lockNativeStatusBar('#2B2C2F');
    return () => unlockNativeStatusBar();
  }, [native, offline]);

  useNativeBackHandler(() => {
    requestAppExit();
  }, native && offline);

  if (!native) return null;

  const retry = () => {
    if (checking) return;
    setChecking(true);
    void import('@capacitor/network')
      .then(({ Network }) => Network.getStatus())
      .then((status) => {
        const nextOffline = !status.connected;
        setOffline(nextOffline);
        setStillOffline(nextOffline);
      })
      .catch(() => {
        setStillOffline(true);
      })
      .finally(() => {
        setChecking(false);
      });
  };

  return (
    <>
      {offline && (
        <div
          role="alert"
          className="fixed inset-0 z-[80] flex items-center justify-center px-6"
          style={{
            backgroundColor: '#2B2C2F',
            color: '#F4F2ED',
            paddingTop: 'max(24px, env(safe-area-inset-top, 0px), var(--safe-area-inset-top, 0px))',
            paddingBottom:
              'max(24px, env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px))',
          }}
        >
          <div className="w-full max-w-[430px] text-center">
            <h1 className="text-[40px] leading-[0.95] font-black tracking-[-0.04em]">
              İnternet yok
            </h1>
            <p className="mt-3 text-[18px] leading-[1.3] font-extrabold opacity-90">
              {stillOffline
                ? 'Hâlâ bağlı değil. Bağlantı gelince oyun kaldığı yerden sürer.'
                : 'Bağlantı gelince oyun kaldığı yerden sürer.'}
            </p>
            <button
              type="button"
              onClick={retry}
              disabled={checking}
              className="game-pressable mt-8 flex h-[72px] w-full cursor-pointer items-center justify-center rounded-[28px] text-[22px] font-black disabled:cursor-default disabled:opacity-70"
              style={{ backgroundColor: '#F4F2ED', color: '#1D1E20' }}
            >
              {checking ? 'Bakılıyor' : 'Tekrar dene'}
            </button>
          </div>
        </div>
      )}
      {exitArmed && (
        <div
          role="status"
          className="pointer-events-none fixed inset-x-0 z-[90] flex justify-center px-5"
          style={{
            bottom:
              'max(20px, env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px))',
          }}
        >
          <p
            className="rounded-full px-5 py-2.5 text-[16px] font-black"
            style={{ backgroundColor: '#1D1405', color: '#FCC858' }}
          >
            Çıkmak için tekrar bas
          </p>
        </div>
      )}
    </>
  );
}
