import { useEffect, useRef } from 'react';
import {
  BoltIcon,
  CheckIcon,
  ClockIcon,
  CrossIcon,
  LockIcon,
  PencilIcon,
  WaitingDotsIcon,
} from './GameIcons';
import type {
  GamePalette,
  PlayerStatusTitle,
  ResultLeftIcon,
  StatusPanelModel,
  TimedRightIcon,
} from './gameViewState';

function renderRightTimedIcon(icon: TimedRightIcon) {
  switch (icon) {
    case 'bolt':
      return <BoltIcon className="h-[22px] w-[22px]" />;
    case 'dots':
      return <WaitingDotsIcon className="h-[6px] w-[26px]" />;
    case 'pencil':
      return <PencilIcon className="h-[20px] w-[20px]" />;
    case 'lock':
      return <LockIcon className="h-[20px] w-[20px]" />;
  }
}

function ResultCircleIcon({ icon }: { icon: ResultLeftIcon }) {
  switch (icon) {
    case 'check-emerald':
      return (
        <div
          className="flex shrink-0 items-center justify-center rounded-[27%]"
          style={{
            width: 'var(--game-result-icon-size)',
            height: 'var(--game-result-icon-size)',
            backgroundColor: '#FFFFFF',
            color: '#0E6A48',
          }}
        >
          <CheckIcon className="h-[58%] w-[58%]" strokeWidth={2.7} />
        </div>
      );
    case 'check-charcoal':
      return (
        <div
          className="flex shrink-0 items-center justify-center rounded-[27%]"
          style={{
            width: 'var(--game-result-icon-size)',
            height: 'var(--game-result-icon-size)',
            backgroundColor: '#F4F2ED',
            color: '#1D1E20',
          }}
        >
          <CheckIcon className="h-[58%] w-[58%]" strokeWidth={2.7} />
        </div>
      );
    case 'cross-crimson':
      return (
        <div
          className="flex shrink-0 items-center justify-center rounded-[27%]"
          style={{
            width: 'var(--game-result-icon-size)',
            height: 'var(--game-result-icon-size)',
            backgroundColor: '#FFFFFF',
            color: '#B53927',
          }}
        >
          <CrossIcon className="h-[48%] w-[48%]" strokeWidth={2.8} />
        </div>
      );
    case 'clock-stone':
      return (
        <div
          className="flex shrink-0 items-center justify-center rounded-[27%]"
          style={{
            width: 'var(--game-result-icon-size)',
            height: 'var(--game-result-icon-size)',
            backgroundColor: '#1F1B14',
            color: '#FFFBF1',
          }}
        >
          <ClockIcon className="h-[52%] w-[52%]" strokeWidth={2.5} />
        </div>
      );
  }
}

function PlayerTitleHeading({
  playerTitle,
  mode,
}: {
  playerTitle: PlayerStatusTitle;
  mode: 'timed' | 'result';
}) {
  if (mode === 'result') {
    // "{ad} bildi": tek satırda yalnızca uzun ad kısalır, "bildi" her zaman görünür
    return (
      <p
        className="flex min-w-0 items-baseline gap-x-[0.24em] leading-[1.08] font-black"
        style={{ fontSize: 'var(--game-result-title-size)' }}
      >
        <span className="min-w-0 truncate">{playerTitle.name}</span>
        <span className="shrink-0">{playerTitle.suffix}</span>
      </p>
    );
  }

  // "{ad} cevaplıyor": sığıyorsa tek satır, sığmıyorsa en fazla 2 satır (uzun adda yalnızca ad kısalır, "cevaplıyor" hep görünür)
  return (
    <p
      className="flex min-w-0 flex-wrap items-baseline gap-x-[0.26em] leading-[1.06] font-black"
      style={{ fontSize: 'var(--game-timed-title-size)' }}
    >
      <span className="max-w-full min-w-0 truncate">{playerTitle.name}</span>
      <span className="shrink-0">{playerTitle.suffix}</span>
    </p>
  );
}

export function StatusPanel({
  panel,
  palette,
  getServerNow,
  freezeTimerRatio,
}: {
  panel: StatusPanelModel;
  palette: GamePalette;
  getServerNow: () => number;
  /** Yalnızca geliştirme önizlemesinde çubuğu sabit oranda tutmak için isteğe bağlı */
  freezeTimerRatio?: number;
}) {
  const fillRef = useRef<HTMLDivElement | null>(null);
  const getServerNowRef = useRef(getServerNow);
  getServerNowRef.current = getServerNow;

  useEffect(() => {
    if (panel.kind !== 'timed') {
      return;
    }

    const updateBar = () => {
      const el = fillRef.current;
      if (!el) return;

      if (freezeTimerRatio !== undefined) {
        const clamped = Math.max(0, Math.min(1, freezeTimerRatio));
        el.style.transform = `scaleX(${clamped})`;
        return;
      }

      const remaining = Math.max(0, panel.deadlineMs - getServerNowRef.current());
      const ratio = Math.max(0, Math.min(1, remaining / panel.durationMs));
      el.style.transform = `scaleX(${ratio})`;
    };

    updateBar();

    if (freezeTimerRatio !== undefined) {
      return;
    }

    let rafId = 0;
    const loop = () => {
      updateBar();
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    panel.kind,
    panel.kind === 'timed' ? panel.deadlineMs : 0,
    panel.kind === 'timed' ? panel.durationMs : 0,
    freezeTimerRatio,
  ]);

  return (
    <section
      aria-label="Oyun durumu"
      className="game-surface-transition relative w-full shrink-0 overflow-hidden rounded-[28px]"
      style={{
        height: 'var(--game-panel-h)',
        marginTop: 'var(--game-top-gap)',
        backgroundColor: palette.panelDark,
        color: palette.ink,
      }}
    >
      {panel.kind === 'timed' && palette.panelLight && (
        <div
          ref={fillRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 origin-left"
          style={{
            backgroundColor: palette.panelLight,
            willChange: 'transform',
          }}
        />
      )}

      {panel.kind === 'timed' ? (
        <div className="relative z-10 flex h-full items-center gap-3 px-4 max-[374px]:gap-2.5 max-[374px]:px-3.5">
          <div
            aria-hidden="true"
            className="tabular-nums flex shrink-0 translate-y-[3px] items-center justify-center leading-[0.85] font-black select-none"
            style={{
              width: 'var(--game-digit-col-w)',
              fontSize:
                panel.digit >= 10
                  ? 'calc(var(--game-digit-size) * 0.68)'
                  : 'var(--game-digit-size)',
              letterSpacing: panel.digit >= 10 ? '-0.06em' : undefined,
            }}
          >
            {panel.digit}
          </div>

          <div
            aria-live="polite"
            aria-atomic="true"
            className="min-w-0 flex-1"
          >
            {panel.playerTitle ? (
              <PlayerTitleHeading playerTitle={panel.playerTitle} mode="timed" />
            ) : (
              <p
                className="leading-[1.06] font-black"
                style={{ fontSize: 'var(--game-timed-title-size)' }}
              >
                {panel.title}
              </p>
            )}
            <p
              className="mt-0.5 truncate leading-[1.18] font-bold opacity-85"
              style={{ fontSize: 'var(--game-timed-subtitle-size)' }}
            >
              {panel.subtitle}
            </p>
          </div>

          <div
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[14px]"
            style={{ backgroundColor: palette.panelIconCircleBg }}
          >
            {renderRightTimedIcon(panel.icon)}
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex h-full items-center gap-4 px-5 max-[374px]:gap-3 max-[374px]:px-4">
          <ResultCircleIcon icon={panel.icon} />

          <div
            aria-live="polite"
            aria-atomic="true"
            className="min-w-0 flex-1"
          >
            {panel.playerTitle ? (
              <PlayerTitleHeading playerTitle={panel.playerTitle} mode="result" />
            ) : (
              <p
                className="leading-[1.06] font-black"
                style={{ fontSize: 'var(--game-result-title-size)' }}
              >
                {panel.title}
              </p>
            )}
            {panel.subtitle && (
              <p className="mt-0.5 truncate text-[15px] leading-[1.2] font-bold opacity-92">
                {panel.subtitle}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
