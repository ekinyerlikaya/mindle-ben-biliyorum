import { useEffect } from 'react';
import { syncNativeStatusBar } from '../native/statusBar';

const DEFAULT_THEME_COLOR = '#020617';

/**
 * Durum rengini hem <meta name="theme-color"> etiketine hem de html/body zeminine uygular;
 * çentik (notch) ve alt çubuk çevresinde farklı renkte şerit kalmasını önler.
 */
export function useThemeColor(color: string): void {
  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', color);
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
    syncNativeStatusBar(color);
  }, [color]);

  useEffect(() => {
    return () => {
      const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', DEFAULT_THEME_COLOR);
      }
      document.documentElement.style.backgroundColor = DEFAULT_THEME_COLOR;
      document.body.style.backgroundColor = DEFAULT_THEME_COLOR;
      syncNativeStatusBar(DEFAULT_THEME_COLOR);
    };
  }, []);
}
