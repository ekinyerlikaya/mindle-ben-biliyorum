import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { WaitingDotsIcon } from './GameIcons';
import type { BuzzerVisualState } from './gameViewState';

/**
 * Alt 96px (kısa ekranda 80px) Cevapla alanı.
 * Cevapla kaybolduğunda yeri sabit ve boş kalır; üstteki panel, soru ve şıklar hiç kaymaz.
 */
export function BuzzerSlot({
  state,
  onBuzz,
}: {
  state: BuzzerVisualState;
  onBuzz: () => void;
}) {
  const [isPressed, setIsPressed] = useState(false);
  const pointerTriggeredRef = useRef(false);

  // Düğme kaybolduğunda veya Bastın durumuna geçtiğinde basılı durumu ve pointer kilidini sıfırla
  useEffect(() => {
    if (state !== 'ready') {
      setIsPressed(false);
      pointerTriggeredRef.current = false;
    }
  }, [state]);

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (state !== 'ready') return;
    if (!event.isPrimary) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    setIsPressed(true);
    pointerTriggeredRef.current = true;
    onBuzz();
  };

  const handlePointerUp = () => {
    setIsPressed(false);
  };

  const handlePointerAbort = () => {
    setIsPressed(false);
    pointerTriggeredRef.current = false;
  };

  const handleClick = () => {
    if (state !== 'ready') return;
    if (pointerTriggeredRef.current) {
      pointerTriggeredRef.current = false;
      return;
    }
    // Klavye (Enter / Space) veya yardımcı teknoloji tetiklemesi
    onBuzz();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (state !== 'ready') return;
    if (event.key === ' ' || event.key === 'Enter') {
      setIsPressed(true);
    }
  };

  const handleKeyUp = () => {
    setIsPressed(false);
  };

  const handleBlur = () => {
    setIsPressed(false);
    pointerTriggeredRef.current = false;
  };

  return (
    <div
      className="w-full shrink-0"
      style={{
        height: 'var(--game-buzzer-h)',
        marginTop: 'var(--game-buzzer-mt)',
      }}
    >
      {state === 'hidden' && (
        <div aria-hidden="true" className="h-full w-full" />
      )}

      {state === 'ready' && (
        <button
          type="button"
          data-pressed={isPressed ? 'true' : undefined}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerAbort}
          onPointerLeave={handlePointerAbort}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          onBlur={handleBlur}
          className="game-pressable flex h-full w-full cursor-pointer items-center justify-center rounded-[28px]"
          style={{
            backgroundColor: '#1D1405',
            backgroundImage: 'linear-gradient(180deg, #33260F 0%, #1A1204 100%)',
            color: '#FCC858',
            boxShadow: '0 6px 14px -6px rgba(74, 44, 0, 0.5)',
          }}
        >
          <span
            className="pt-[3px] leading-none font-black"
            style={{ fontSize: 'var(--game-buzzer-font)' }}
          >
            Cevapla
          </span>
        </button>
      )}

      {state === 'pending' && (
        <button
          type="button"
          disabled
          className="game-surface-transition flex h-full w-full items-center justify-center gap-3.5 rounded-[28px]"
          style={{
            backgroundColor: '#DB9613',
            color: '#1D1405',
            border: '1.5px solid rgba(29, 20, 5, 0.14)',
          }}
        >
          <WaitingDotsIcon className="h-[9px] w-[39px] shrink-0" />
          <span
            className="pt-[3px] leading-none font-black"
            style={{ fontSize: 'var(--game-buzzer-font)' }}
          >
            Bastın
          </span>
        </button>
      )}
    </div>
  );
}
