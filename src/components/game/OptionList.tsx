import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { OptionIndex } from '../../types/game';
import { CheckIcon, CrossIcon } from './GameIcons';
import type { OptionVisualItem } from './gameViewState';

function getOptionStyles(item: OptionVisualItem): {
  rowStyle: CSSProperties;
  circleStyle: CSSProperties;
  badgeColor?: string;
} {
  switch (item.variant) {
    case 'interactive-white':
    case 'selected-mine':
      return {
        rowStyle: {
          backgroundColor: '#FFFBF1',
          color: '#1D1405',
          border: '1.5px solid transparent',
          boxShadow: '0 2px 6px rgba(15, 23, 42, 0.12)',
        },
        circleStyle: {
          backgroundColor: '#1D1405',
          color: '#FFFBF1',
        },
        badgeColor: 'rgba(29, 20, 5, 0.65)',
      };

    case 'correct':
      return {
        rowStyle: {
          backgroundColor: '#FFFBF1',
          color: '#1D1405',
          border: '1.5px solid transparent',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
        },
        circleStyle: {
          backgroundColor: '#0E6A48',
          color: '#FFFFFF',
        },
        badgeColor: '#0E6A48',
      };

    case 'wrong-mine':
      return {
        rowStyle: {
          backgroundColor: '#FFFBF1',
          color: '#1D1405',
          border: '1.5px solid transparent',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
        },
        circleStyle: {
          backgroundColor: '#B53927',
          color: '#FFFFFF',
        },
        badgeColor: 'rgba(29, 20, 5, 0.72)',
      };

    case 'recessed-amber':
      return {
        rowStyle: {
          backgroundColor: 'rgba(219, 150, 19, 0.55)',
          color: '#1D1405',
          border: '1.5px solid transparent',
        },
        circleStyle: {
          backgroundColor: 'rgba(29, 20, 5, 0.12)',
          color: '#1D1405',
        },
      };

    case 'recessed-cobalt':
      return {
        rowStyle: {
          backgroundColor: 'rgba(22, 68, 173, 0.55)',
          color: 'rgba(255, 255, 255, 0.78)',
          border: '1.5px solid rgba(255, 255, 255, 0.22)',
        },
        circleStyle: {
          backgroundColor: 'rgba(255, 255, 255, 0.14)',
          color: 'rgba(255, 255, 255, 0.88)',
        },
      };

    case 'recessed-outline-light':
      return {
        rowStyle: {
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
          color: 'rgba(244, 242, 237, 0.82)',
          border: '1.5px solid rgba(255, 255, 255, 0.19)',
        },
        circleStyle: {
          backgroundColor: 'rgba(255, 255, 255, 0.12)',
          color: 'rgba(244, 242, 237, 0.88)',
        },
      };

    case 'recessed-outline-dark':
      return {
        rowStyle: {
          backgroundColor: 'rgba(31, 27, 20, 0.02)',
          color: 'rgba(31, 27, 20, 0.84)',
          border: '1.5px solid rgba(31, 27, 20, 0.18)',
        },
        circleStyle: {
          backgroundColor: 'rgba(31, 27, 20, 0.10)',
          color: 'rgba(31, 27, 20, 0.88)',
        },
      };
  }
}

function OptionRow({
  item,
  onSelectOption,
}: {
  item: OptionVisualItem;
  onSelectOption: (optionIndex: OptionIndex) => void;
}) {
  const { rowStyle, circleStyle, badgeColor } = getOptionStyles(item);
  const contentSlotRef = useRef<HTMLSpanElement | null>(null);
  const textProbeRef = useRef<HTMLSpanElement | null>(null);
  const badgeProbeRef = useRef<HTMLSpanElement | null>(null);
  const [showVisualBadge, setShowVisualBadge] = useState(Boolean(item.rightBadge));

  useLayoutEffect(() => {
    if (!item.rightBadge) {
      setShowVisualBadge(false);
      return;
    }

    const measure = () => {
      const slot = contentSlotRef.current;
      const textProbe = textProbeRef.current;
      const badgeProbe = badgeProbeRef.current;
      if (!slot || !textProbe || !badgeProbe) {
        return;
      }
      // Şık metni etiketle tek satıra sığmıyorsa etiketi gizle ki şık metni hiç kesilmesin
      const neededWidth = textProbe.offsetWidth + 12 + badgeProbe.offsetWidth;
      setShowVisualBadge(neededWidth <= slot.clientWidth);
    };

    measure();

    let active = true;
    document.fonts?.ready.then(() => {
      if (active) {
        measure();
      }
    });

    const observer = new ResizeObserver(measure);
    if (contentSlotRef.current) {
      observer.observe(contentSlotRef.current);
    }

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [item.text, item.rightBadge]);

  return (
    <div className="relative w-full">
      <button
        type="button"
        disabled={!item.interactive}
        onClick={() => {
          if (item.interactive) {
            onSelectOption(item.index);
          }
        }}
        className="game-pressable flex w-full items-center gap-[12px] rounded-[18px] px-[12px] text-left disabled:cursor-default"
        style={{
          height: 'var(--game-option-h)',
          minHeight: 'var(--game-option-min-h)',
          ...rowStyle,
        }}
      >
        <span
          aria-hidden="true"
          className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[10px] pt-[1px] text-[15px] leading-none font-extrabold"
          style={circleStyle}
        >
          {item.variant === 'correct' ? (
            <CheckIcon className="h-[19px] w-[19px]" strokeWidth={2.9} />
          ) : item.variant === 'wrong-mine' ? (
            <CrossIcon className="h-[17px] w-[17px]" strokeWidth={2.9} />
          ) : (
            item.letter
          )}
        </span>

        <span
          ref={contentSlotRef}
          className="relative flex min-w-0 flex-1 items-center gap-[12px]"
        >
          <span
            className="line-clamp-2 min-w-0 flex-1 pt-[2px] leading-[1.15] font-bold"
            style={{ fontSize: 'var(--game-option-font)' }}
          >
            {item.text}
          </span>

          {item.rightBadge && (
            <>
              <span className="sr-only"> ({item.rightBadge})</span>
              {showVisualBadge && (
                <span
                  aria-hidden="true"
                  className="shrink-0 pr-1 pt-[2px] text-[14px] leading-none font-bold"
                  style={{ color: badgeColor }}
                >
                  {item.rightBadge}
                </span>
              )}
            </>
          )}
        </span>
      </button>

      {item.rightBadge && (
        <>
          <span
            ref={textProbeRef}
            aria-hidden="true"
            className="pointer-events-none invisible fixed -top-[9999px] left-0 font-bold whitespace-nowrap"
            style={{ fontSize: 'var(--game-option-font)' }}
          >
            {item.text}
          </span>
          <span
            ref={badgeProbeRef}
            aria-hidden="true"
            className="pointer-events-none invisible fixed -top-[9999px] left-0 pr-1 text-[14px] font-bold whitespace-nowrap"
          >
            {item.rightBadge}
          </span>
        </>
      )}
    </div>
  );
}

export function OptionList({
  options,
  onSelectOption,
}: {
  options: readonly [
    OptionVisualItem,
    OptionVisualItem,
    OptionVisualItem,
    OptionVisualItem,
  ];
  onSelectOption: (optionIndex: OptionIndex) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Cevap şıkları"
      className="flex w-full shrink-0 flex-col"
      style={{ gap: 'var(--game-option-gap)' }}
    >
      {options.map((item) => (
        <OptionRow
          key={item.index}
          item={item}
          onSelectOption={onSelectOption}
        />
      ))}
    </div>
  );
}
