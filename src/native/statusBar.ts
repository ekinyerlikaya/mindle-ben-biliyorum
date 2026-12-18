import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { isNativePlatform } from '../lib/platform';

/**
 * Android 15 ve sonrasında durum çubuğu zemini şeffaftır; rengi sayfanın
 * kendi zemini verir. Burada yalnızca ikonların açık/koyu oluşu ayarlanır.
 * Eski sürümlerde @capacitor/status-bar zemini de boyar.
 */

let locked = false;

function isDarkBackground(color: string): boolean {
  const raw = color.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(raw)) return true;
  const red = Number.parseInt(raw.slice(0, 2), 16);
  const green = Number.parseInt(raw.slice(2, 4), 16);
  const blue = Number.parseInt(raw.slice(4, 6), 16);
  const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  return luminance < 0.5;
}

async function applyStatusBar(color: string): Promise<void> {
  const darkBackground = isDarkBackground(color);
  const systemStyle = darkBackground ? SystemBarsStyle.Dark : SystemBarsStyle.Light;
  try {
    await SystemBars.setStyle({ style: systemStyle });
  } catch {
    // Eklenti hazır değilse oyun açılmaya devam eder
  }

  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: darkBackground ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: normalizeHex(color) });
  } catch {
    // Android 15+ zemin rengini yok sayar
  }
}

function normalizeHex(color: string): string {
  const raw = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  return '#F3AE24';
}

export function syncNativeStatusBar(color: string): void {
  if (!isNativePlatform() || locked) return;
  void applyStatusBar(color);
}

export function lockNativeStatusBar(color: string): void {
  locked = true;
  if (!isNativePlatform()) return;
  void applyStatusBar(color);
}

export function unlockNativeStatusBar(): void {
  locked = false;
  if (!isNativePlatform()) return;
  const meta = document.querySelector('meta[name="theme-color"]')?.getAttribute('content');
  if (meta) void applyStatusBar(meta);
}
