import { useCallback, useEffect } from 'react';
import { formatNumericValue } from '../../data/numericQuestions';
import { NUMERIC_MAX_DIGITS } from '../../types/game';
import { CheckIcon } from './GameIcons';
import type { GamePalette } from './gameViewState';

export interface NumericKeypadProps {
  value: string;
  unit: string;
  disabled: boolean;
  isLocked: boolean;
  isSubmitting?: boolean;
  keyboardEnabled?: boolean;
  palette: GamePalette;
  onChange: (next: string) => void;
  onSubmit: () => void;
}

function BackspaceIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M21 6H9l-6 6 6 6h12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1Z" />
      <path d="M17 10l-4 4M13 10l4 4" />
    </svg>
  );
}

const DIGIT_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

/**
 * Mobil klavyeyi hiç açmayan, başparmak dostu özel oyun içi sayısal tuş takımı.
 * Masaüstünde fiziksel klavye (0-9, Backspace, Escape, Enter) ile de hızlı yazılır.
 */
export function NumericKeypad({
  value,
  unit,
  disabled,
  isLocked,
  isSubmitting = false,
  keyboardEnabled = true,
  palette,
  onChange,
  onSubmit,
}: NumericKeypadProps) {
  const appendDigit = useCallback(
    (digit: string) => {
      if (disabled) return;
      if (value === '0') {
        onChange(digit);
        return;
      }
      if (value.length >= NUMERIC_MAX_DIGITS) return;
      onChange(value + digit);
    },
    [disabled, value, onChange],
  );

  const handleBackspace = useCallback(() => {
    if (disabled || value.length === 0) return;
    onChange(value.slice(0, -1));
  }, [disabled, value, onChange]);

  const handleClear = useCallback(() => {
    if (disabled || value.length === 0) return;
    onChange('');
  }, [disabled, value, onChange]);

  const canSubmit = !disabled && value.length > 0 && !isSubmitting;

  const handleSubmit = useCallback(() => {
    if (!canSubmit) return;
    onSubmit();
  }, [canSubmit, onSubmit]);

  useEffect(() => {
    if (!keyboardEnabled || disabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key >= '0' && event.key <= '9') {
        event.preventDefault();
        appendDigit(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        handleBackspace();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        handleClear();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        handleSubmit();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [keyboardEnabled, disabled, appendDigit, handleBackspace, handleClear, handleSubmit]);

  const isDarkPalette =
    palette.key === 'cobalt' ||
    palette.key === 'charcoal' ||
    palette.key === 'emerald' ||
    palette.key === 'crimson';

  const formattedDisplay =
    value.length > 0 ? formatNumericValue(Number(value), unit) : '';

  const keyBg = isDarkPalette
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(255, 251, 241, 0.92)';
  const keyInk = isDarkPalette ? '#FFFFFF' : '#1D1405';
  const auxBg = isDarkPalette
    ? 'rgba(255, 255, 255, 0.08)'
    : 'rgba(29, 20, 5, 0.11)';

  return (
    <div className="flex w-full shrink-0 flex-col gap-2">
      {/* Salt okunur tahmin ekranı (native input kullanılmaz) */}
      <div
        role="status"
        aria-live="polite"
        aria-label={
          value.length > 0 ? `Girilen tahmin: ${formattedDisplay} ${unit}` : 'Tahmin girilmedi'
        }
        className="game-surface-transition flex min-h-[58px] items-center justify-between gap-2.5 rounded-[20px] px-4 py-2 max-[374px]:min-h-[52px]"
        style={
          isLocked
            ? {
                backgroundColor: 'rgba(255, 255, 255, 0.16)',
                color: '#FFFFFF',
                border: '1.5px solid rgba(255, 255, 255, 0.28)',
              }
            : {
                backgroundColor: '#FFFBF1',
                color: '#1D1405',
                boxShadow: '0 2px 8px rgba(29, 20, 5, 0.12)',
              }
        }
      >
        <div className="min-w-0 flex-1">
          {value.length > 0 ? (
            <span className="tabular-nums block truncate pt-[2px] text-[30px] leading-none font-black tracking-[-0.02em] max-[374px]:text-[26px]">
              {formattedDisplay}
            </span>
          ) : (
            <span className="block truncate pt-[2px] text-[19px] leading-none font-extrabold opacity-45">
              Tahminini gir
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isLocked && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] leading-none font-black"
              style={{
                backgroundColor: '#FFFBF1',
                color: '#1644AD',
              }}
            >
              <CheckIcon className="h-3.5 w-3.5" strokeWidth={3} />
              <span>Kilitli</span>
            </span>
          )}
          <span
            className="rounded-[12px] px-2.5 py-1 text-[14px] leading-none font-extrabold"
            style={
              isLocked
                ? {
                    backgroundColor: 'rgba(255, 255, 255, 0.16)',
                    color: '#FFFFFF',
                  }
                : {
                    backgroundColor: 'rgba(29, 20, 5, 0.09)',
                    color: '#1D1405',
                  }
            }
          >
            {unit}
          </span>
        </div>
      </div>

      {/* Özel sayısal tuş takımı */}
      <div
        role="group"
        aria-label="Sayısal tuş takımı"
        className={`grid grid-cols-3 gap-1.5 transition-opacity duration-150 ${
          disabled ? 'opacity-45' : 'opacity-100'
        }`}
      >
        {DIGIT_ROWS.map((row) =>
          row.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={disabled}
              onClick={() => appendDigit(digit)}
              className="game-pressable tabular-nums flex h-[48px] cursor-pointer items-center justify-center rounded-[16px] text-[24px] leading-none font-black disabled:cursor-default max-[374px]:h-[44px]"
              style={{
                backgroundColor: keyBg,
                color: keyInk,
                boxShadow: isDarkPalette
                  ? undefined
                  : '0 1px 3px rgba(29, 20, 5, 0.12)',
              }}
            >
              <span className="ui-optical">{digit}</span>
            </button>
          )),
        )}

        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={handleClear}
          aria-label="Temizle"
          className="game-pressable flex h-[48px] cursor-pointer items-center justify-center rounded-[16px] text-[15px] leading-none font-black disabled:cursor-default disabled:opacity-55 max-[374px]:h-[44px]"
          style={{
            backgroundColor: auxBg,
            color: keyInk,
          }}
        >
          <span className="ui-optical">Temizle</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => appendDigit('0')}
          className="game-pressable tabular-nums flex h-[48px] cursor-pointer items-center justify-center rounded-[16px] text-[24px] leading-none font-black disabled:cursor-default max-[374px]:h-[44px]"
          style={{
            backgroundColor: keyBg,
            color: keyInk,
            boxShadow: isDarkPalette ? undefined : '0 1px 3px rgba(29, 20, 5, 0.12)',
          }}
        >
          <span className="ui-optical">0</span>
        </button>

        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={handleBackspace}
          aria-label="Sil"
          className="game-pressable flex h-[48px] cursor-pointer items-center justify-center gap-1 rounded-[16px] text-[15px] leading-none font-black disabled:cursor-default disabled:opacity-55 max-[374px]:h-[44px]"
          style={{
            backgroundColor: auxBg,
            color: keyInk,
          }}
        >
          <BackspaceIcon className="h-[19px] w-[19px]" />
          <span className="ui-optical">Sil</span>
        </button>
      </div>

      {/* Gönder düğmesi */}
      <button
        type="button"
        disabled={!canSubmit}
        aria-busy={isSubmitting || undefined}
        onClick={handleSubmit}
        className="game-pressable flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[22px] text-[22px] leading-none font-black disabled:cursor-default max-[374px]:h-[50px]"
        style={
          isLocked
            ? {
                backgroundColor: 'rgba(255, 255, 255, 0.14)',
                color: '#FFFFFF',
                border: '1.5px solid rgba(255, 255, 255, 0.22)',
              }
            : canSubmit
              ? {
                  backgroundColor: '#1D1405',
                  backgroundImage: 'linear-gradient(180deg, #33260F 0%, #1A1204 100%)',
                  color: '#FCC858',
                  boxShadow: '0 6px 14px -6px rgba(74, 44, 0, 0.5)',
                }
              : {
                  backgroundColor: isDarkPalette
                    ? 'rgba(255, 255, 255, 0.10)'
                    : 'rgba(29, 20, 5, 0.12)',
                  color: isDarkPalette
                    ? 'rgba(255, 255, 255, 0.55)'
                    : 'rgba(29, 20, 5, 0.45)',
                }
        }
      >
        <span className="ui-optical">
          {isLocked
            ? 'Tahminin kilitlendi'
            : isSubmitting
              ? 'Gönderiliyor...'
              : 'Gönder'}
        </span>
      </button>
    </div>
  );
}
