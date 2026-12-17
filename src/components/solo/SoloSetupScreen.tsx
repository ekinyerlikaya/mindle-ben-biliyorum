import { LEADERBOARD_SCOPES } from '../../data/leaderboardScopes';
import { NUMERIC_CATEGORIES } from '../../data/numericQuestions';
import type { GameMode } from '../../types/game';
import type { NumericSoloScope } from '../../types/numericQuestion';
import type { LeaderboardScope } from '../../types/stats';
import { BackButton, MainButton, Screen } from '../ui/Controls';

export type SoloBests = Partial<Record<LeaderboardScope, number>>;

export interface SoloSetupScreenProps {
  gameMode?: GameMode;
  onGameModeChange?: (mode: GameMode) => void;
  scope: LeaderboardScope;
  numericScope?: NumericSoloScope;
  bests: SoloBests;
  onScopeChange: (scope: LeaderboardScope) => void;
  onNumericScopeChange?: (scope: NumericSoloScope) => void;
  onStart: () => void;
  onBack: () => void;
}

const NUMERIC_SOLO_SCOPES: readonly { id: NumericSoloScope; label: string }[] = [
  { id: 'karma', label: 'Karma, hepsi' },
  ...NUMERIC_CATEGORIES.map((category) => ({
    id: category.id,
    label: category.name,
  })),
];

/** Her kapsamın ayrı rekoru olduğu için tek seçim yapılır ve rekor satırın içinde durur. */
export function SoloSetupScreen({
  gameMode = 'classic',
  onGameModeChange,
  scope,
  numericScope = 'karma',
  bests,
  onScopeChange,
  onNumericScopeChange,
  onStart,
  onBack,
}: SoloSetupScreenProps) {
  const isNumeric = gameMode === 'numeric';

  return (
    <Screen>
      <BackButton label="Ana sayfa" onClick={onBack} />

      <div
        className="mt-1 flex min-h-[88px] flex-1 flex-col justify-end overflow-hidden rounded-[28px] p-5 pt-3"
        style={{ background: 'linear-gradient(90deg, #FCC858 73%, #DB9613 73%)' }}
      >
        <h1
          className="pt-[0.1em] leading-[1.02] font-black tracking-[-0.03em]"
          style={{ fontSize: 'min(var(--ui-result-title), 13.5vw)' }}
        >
          {isNumeric ? 'Yakın Tahmin' : 'Tek başına'}
        </h1>
        <p className="mt-1 text-[17px] leading-[1.2] font-extrabold max-[374px]:text-[15px]">
          {isNumeric ? '10 soru, soru başına 15 saniye' : '3 can, soru başına 15 saniye'}
        </p>
      </div>

      {onGameModeChange && (
        <div
          role="group"
          aria-label="Oyun modu"
          className="ui-tint grid shrink-0 grid-cols-2 items-center gap-1 rounded-[18px] p-1"
          style={{ height: 'var(--ui-setting-h)', marginTop: 'var(--ui-seat-mt)' }}
        >
          {(
            [
              { id: 'classic', label: 'Klasik (4 Şıklı)' },
              { id: 'numeric', label: 'Yakın Tahmin' },
            ] as const
          ).map((option) => {
            const isSelected = gameMode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onGameModeChange(option.id)}
                className="game-pressable flex h-full cursor-pointer items-center justify-center rounded-[14px] px-2 text-[16px] font-black max-[349px]:text-[14px]"
                style={
                  isSelected
                    ? { backgroundColor: '#1D1405', color: '#FCC858' }
                    : undefined
                }
              >
                <span className="ui-optical truncate">{option.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <fieldset
        className="m-0 flex min-w-0 shrink-0 flex-col border-0 p-0"
        style={{ gap: 'var(--ui-seat-gap)', marginTop: 'var(--ui-seat-mt)' }}
      >
        <legend className="sr-only">Kategori</legend>
        {isNumeric
          ? NUMERIC_SOLO_SCOPES.map((item) => {
              const isSelected = item.id === numericScope;
              return (
                <label
                  key={item.id}
                  className={`game-pressable flex shrink-0 cursor-pointer items-center justify-between gap-3 rounded-[18px] px-[18px] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#1D1405] ${
                    isSelected ? '' : 'ui-tint-soft'
                  }`}
                  style={{
                    height: 'var(--ui-seat-h)',
                    ...(isSelected ? { backgroundColor: '#1D1405', color: '#FCC858' } : {}),
                  }}
                >
                  <input
                    type="radio"
                    name="sayisal-kapsam"
                    value={item.id}
                    checked={isSelected}
                    onChange={() => onNumericScopeChange?.(item.id)}
                    className="sr-only"
                  />
                  <span className="min-w-0 truncate pt-[2px] text-[19px] leading-[1.25] font-extrabold max-[349px]:text-[17px]">
                    {item.label}
                  </span>
                  <span className="ui-optical shrink-0 text-[14px] font-bold opacity-85">
                    10 soru
                  </span>
                </label>
              );
            })
          : LEADERBOARD_SCOPES.map((item) => {
              const isSelected = item.id === scope;
              const best = bests[item.id];
              return (
                <label
                  key={item.id}
                  className={`game-pressable flex shrink-0 cursor-pointer items-center justify-between gap-3 rounded-[18px] px-[18px] has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#1D1405] ${
                    isSelected ? '' : 'ui-tint-soft'
                  }`}
                  style={{
                    height: 'var(--ui-seat-h)',
                    ...(isSelected ? { backgroundColor: '#1D1405', color: '#FCC858' } : {}),
                  }}
                >
                  <input
                    type="radio"
                    name="kapsam"
                    value={item.id}
                    checked={isSelected}
                    onChange={() => onScopeChange(item.id)}
                    className="sr-only"
                  />
                  <span className="min-w-0 truncate pt-[2px] text-[19px] leading-[1.25] font-extrabold max-[349px]:text-[17px]">
                    {item.label}
                  </span>
                  <span className="ui-optical shrink-0 text-[15px] font-bold">
                    {best === undefined ? (
                      <span className="opacity-85">Rekor yok</span>
                    ) : (
                      <>
                        <span className="opacity-85">Rekor </span>
                        <span className="tabular-nums text-[20px] font-black">{best}</span>
                      </>
                    )}
                  </span>
                </label>
              );
            })}
      </fieldset>

      <MainButton onClick={onStart}>
        <span className="ui-optical">Başla</span>
      </MainButton>
    </Screen>
  );
}
