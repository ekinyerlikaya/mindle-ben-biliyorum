import { useEffect, useRef, useState } from 'react';

/**
 * Skor değişimlerini 400 ms içinde yumuşak biçimde (ease-out) hedef değere taşır.
 */
export function useAnimatedNumber(target: number, durationMs = 400): number {
  const [displayed, setDisplayed] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const startValue = currentRef.current;
    if (startValue === target) {
      return;
    }

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      currentRef.current = target;
      setDisplayed(target);
      return;
    }

    let rafId = 0;
    const startedAt = performance.now();
    const delta = target - startValue;

    const step = (now: number) => {
      const elapsed = now - startedAt;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startValue + delta * eased);

      currentRef.current = next;
      setDisplayed(next);

      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = target;
        setDisplayed(target);
      }
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [target, durationMs]);

  return displayed;
}
