/**
 * Platform soyutlaması: tarayıcı ile Capacitor (Android, ileride iOS)
 * arasında tek geçiş noktası. Web dalları yerli eklenti çağırmaz.
 */
import { Capacitor } from '@capacitor/core';

export type RuntimePlatform = 'web' | 'ios' | 'android';

const PUBLIC_JOIN_ORIGIN = 'https://mindle-ben-biliyorum.vercel.app/';

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function getRuntimePlatform(): RuntimePlatform {
  const platform = Capacitor.getPlatform();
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
  if (isNativePlatform()) {
    return shareNativeRoomInvite(params);
  }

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

async function shareNativeRoomInvite(params: {
  roomCode: string;
  url?: string;
}): Promise<'shared' | 'copied' | 'failed'> {
  const text = `Bilen Kazanır odama katıl! Oda kodu: ${params.roomCode}`;
  const shareUrl =
    params.url ?? `${PUBLIC_JOIN_ORIGIN}?room=${encodeURIComponent(params.roomCode)}`;

  try {
    const { Share } = await import('@capacitor/share');
    const canShare = await Share.canShare();
    if (canShare.value) {
      await Share.share({
        title: 'Mindle: Ben Biliyorum!',
        text,
        url: shareUrl,
        dialogTitle: 'Oda kodunu paylaş',
      });
      return 'shared';
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (/cancel/i.test(message)) return 'failed';
  }

  const copied = await copyText(`${text}\n${shareUrl}`);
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
