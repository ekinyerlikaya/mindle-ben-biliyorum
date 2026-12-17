/**
 * Platform soyutlaması: Web tarayıcıları ile ilerideki Capacitor (iOS/Android)
 * eklentileri arasında tek geçiş noktası.
 */

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
}

export type RuntimePlatform = 'web' | 'ios' | 'android';

export function isNativePlatform(): boolean {
  const cap = (window as CapacitorWindow).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function getRuntimePlatform(): RuntimePlatform {
  const cap = (window as CapacitorWindow).Capacitor;
  const platform = cap?.getPlatform?.();
  if (platform === 'ios' || platform === 'android') {
    return platform;
  }
  return 'web';
}

export function buildRoomInviteUrl(roomCode: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomCode);
  return url.toString();
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback aşağıda çalışır
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function shareRoomInvite(params: {
  roomCode: string;
  url?: string;
}): Promise<'shared' | 'copied' | 'failed'> {
  const text = `Bilen Kazanır odama katıl! Oda kodu: ${params.roomCode}`;
  const shareUrl =
    params.url ?? (isNativePlatform() ? undefined : buildRoomInviteUrl(params.roomCode));

  if (typeof navigator.share === 'function') {
    try {
      const shareData: ShareData = {
        title: 'Bilen Kazanır',
        text,
      };
      if (shareUrl) {
        shareData.url = shareUrl;
      }
      await navigator.share(shareData);
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'failed';
      }
    }
  }

  const copied = await copyText(shareUrl ? `${text}\n${shareUrl}` : params.roomCode);
  return copied ? 'copied' : 'failed';
}

export function storageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function storageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Depolama erişimi kısıtlı ortamlarda sessizce geç
  }
}

export function storageRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Depolama erişimi kısıtlı ortamlarda sessizce geç
  }
}
