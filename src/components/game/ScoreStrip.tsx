import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { LeaveIcon } from './GameIcons';
import type { GamePalette, OrderedScorePlayer } from './gameViewState';

function formatScore(value: number): string {
  if (value < 0) {
    return `−${Math.abs(value)}`;
  }
  return String(value);
}

function ScoreBox({
  item,
  palette,
}: {
  item: OrderedScorePlayer;
  palette: GamePalette;
}) {
  const animatedScore = useAnimatedNumber(item.score, 400);

  let boxBg = 'transparent';
  let boxInk = palette.ink;

  if (item.isBright) {
    boxBg = palette.brightScoreBg;
    boxInk = palette.brightScoreInk;
  } else if (item.isSelf) {
    boxBg = palette.selfScoreBg;
    boxInk = palette.selfScoreInk;
  }

  return (
    <div
      className="game-surface-transition flex min-w-0 flex-1 flex-col items-center justify-center rounded-[16px] px-1.5 py-1.5"
      style={{
        backgroundColor: boxBg,
        color: boxInk,
        opacity: item.connected ? 1 : 0.52,
      }}
    >
      {!item.connected && (
        <span
          className="mb-0.5 inline-flex max-w-full items-center gap-0.5 rounded-full px-1.5 py-[2px] text-[9px] leading-none font-extrabold"
          style={{
            backgroundColor: palette.panelIconCircleBg,
            color: boxInk,
          }}
        >
          <LeaveIcon className="h-[9px] w-[9px] shrink-0" strokeWidth={2.5} />
          <span className="truncate">Ayrıldı</span>
        </span>
      )}
      <span className="w-full truncate text-center text-[14px] leading-[1.15] font-bold">
        {item.displayName}
      </span>
      <span className="tabular-nums mt-0.5 text-[22px] leading-[1.08] font-black">
        {formatScore(animatedScore)}
      </span>
    </div>
  );
}

export function ScoreStrip({
  players,
  palette,
}: {
  players: OrderedScorePlayer[];
  palette: GamePalette;
}) {
  return (
    <section
      aria-label="Skor tablosu"
      className="game-surface-transition flex w-full shrink-0 items-stretch gap-1 rounded-[20px] p-[4px]"
      style={{ backgroundColor: palette.scoreStripBg }}
    >
      {players.map((item) => (
        <ScoreBox key={item.uid} item={item} palette={palette} />
      ))}
    </section>
  );
}
