import {
  formatNumericDiff,
  formatNumericValue,
} from '../../data/numericQuestions';
import type { NumericRoundPlayerResult, RoomPlayer } from '../../types/game';
import type { NumericQuestion } from '../../types/numericQuestion';
import { Avatar } from '../ui/Avatar';
import { formatSignedPoints, type GamePalette } from './gameViewState';

export interface NumericRevealCardProps {
  question: NumericQuestion;
  palette: GamePalette;
  /** Çok oyunculu tur sonuçları (en yakından uzağa sıralı) */
  multiplayerResults?: NumericRoundPlayerResult[];
  players?: Record<string, RoomPlayer>;
  myUid?: string;
  /** Tek kişilik sonuç özeti */
  soloSummary?: {
    guess: number | null;
    signedDiff: number | null;
    pointsDelta: number;
    tierLabel: string;
  };
}

export function NumericRevealCard({
  question,
  palette,
  multiplayerResults,
  players,
  myUid,
  soloSummary,
}: NumericRevealCardProps) {
  const formattedAnswer = formatNumericValue(question.answer, question.unit);
  const isDark =
    palette.key === 'charcoal' ||
    palette.key === 'emerald' ||
    palette.key === 'crimson' ||
    palette.key === 'cobalt';

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-2.5 overflow-y-auto ui-scroll">
      {/* Doğru cevap + birim + 1 cümlelik not */}
      <div
        className="shrink-0 rounded-[24px] p-4"
        style={{
          backgroundColor: '#FFFBF1',
          color: '#1D1405',
          boxShadow: '0 4px 14px rgba(0, 0, 0, 0.14)',
        }}
      >
        <p className="text-[13px] leading-none font-extrabold tracking-wide uppercase opacity-65">
          Doğru cevap
        </p>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
          <span className="tabular-nums text-[36px] leading-none font-black tracking-[-0.03em] text-[#0E6A48] max-[374px]:text-[30px]">
            {formattedAnswer}
          </span>
          <span className="rounded-[10px] bg-[#0E6A48]/12 px-2.5 py-1 text-[15px] leading-none font-extrabold text-[#0E6A48]">
            {question.unit}
          </span>
        </div>
        <p className="mt-2.5 text-[14px] leading-[1.35] font-bold opacity-85">
          {question.note}
        </p>
      </div>

      {/* Çok oyunculu sıralı tahmin listesi */}
      {multiplayerResults && multiplayerResults.length > 0 && (
        <ol
          aria-label="Oyuncu tahminleri"
          className="m-0 flex shrink-0 list-none flex-col gap-1.5 p-0"
        >
          {multiplayerResults.map((item) => {
            const player = players?.[item.uid];
            const isSelf = item.uid === myUid;
            const displayName = isSelf ? 'Sen' : (player?.name ?? 'Oyuncu');
            const hasGuess = item.guess !== null && item.signedDiff !== null;
            const diffText = hasGuess
              ? formatNumericDiff(item.signedDiff!, question.unit)
              : 'Süre doldu';
            const guessText = hasGuess
              ? formatNumericValue(item.guess!, question.unit)
              : 'Tahmin yok';

            return (
              <li
                key={item.uid}
                className="flex items-center gap-2.5 rounded-[18px] px-3 py-2"
                style={
                  isSelf
                    ? {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.18)'
                          : '#1D1405',
                        color: isDark ? '#FFFFFF' : '#FCC858',
                        border: isDark
                          ? '1.5px solid rgba(255, 255, 255, 0.28)'
                          : undefined,
                      }
                    : {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.08)'
                          : 'rgba(29, 20, 5, 0.08)',
                        color: palette.ink,
                      }
                }
              >
                <span className="tabular-nums w-[22px] shrink-0 text-center text-[16px] font-black opacity-90">
                  {item.rank !== null ? `${item.rank}.` : '–'}
                </span>

                <Avatar
                  avatarId={player?.avatarId}
                  size="32px"
                  onDark={isDark || isSelf}
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5">
                    <span className="truncate text-[16px] leading-[1.2] font-extrabold">
                      {displayName}
                    </span>
                    <span className="tabular-nums shrink-0 text-[15px] leading-none font-black opacity-90">
                      {guessText}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[12px] leading-none font-bold opacity-80">
                    {diffText}
                  </p>
                </div>

                <span
                  className="tabular-nums shrink-0 rounded-[12px] px-2.5 py-1 text-[15px] leading-none font-black"
                  style={
                    item.pointsDelta > 0
                      ? {
                          backgroundColor: '#FFFBF1',
                          color: '#0E6A48',
                        }
                      : {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.10)'
                            : 'rgba(29, 20, 5, 0.10)',
                          color: isDark ? 'rgba(255, 255, 255, 0.72)' : 'rgba(29, 20, 5, 0.65)',
                        }
                  }
                >
                  {formatSignedPoints(item.pointsDelta)}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {/* Tek kişilik tahmin özeti */}
      {soloSummary && (
        <div
          className="flex shrink-0 items-center justify-between gap-3 rounded-[20px] px-4 py-3"
          style={{
            backgroundColor: isDark
              ? 'rgba(255, 255, 255, 0.14)'
              : 'rgba(29, 20, 5, 0.09)',
            color: palette.ink,
          }}
        >
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-none font-bold opacity-80">
              Senin tahminin
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <span className="tabular-nums text-[22px] leading-none font-black">
                {soloSummary.guess !== null
                  ? `${formatNumericValue(soloSummary.guess, question.unit)} ${question.unit}`
                  : 'Tahmin yok'}
              </span>
              <span className="text-[14px] leading-none font-extrabold opacity-85">
                {soloSummary.signedDiff !== null
                  ? formatNumericDiff(soloSummary.signedDiff, question.unit)
                  : 'Süre doldu'}
              </span>
            </div>
          </div>
          <span
            className="tabular-nums shrink-0 rounded-[14px] px-3 py-1.5 text-[18px] leading-none font-black"
            style={
              soloSummary.pointsDelta > 0
                ? { backgroundColor: '#FFFBF1', color: '#0E6A48' }
                : { backgroundColor: 'rgba(255, 255, 255, 0.16)', color: '#FFFFFF' }
            }
          >
            {formatSignedPoints(soloSummary.pointsDelta)}
          </span>
        </div>
      )}
    </div>
  );
}
