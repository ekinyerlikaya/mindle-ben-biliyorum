import { LEADERBOARD_SCOPES } from '../../data/leaderboardScopes';
import type { LeaderboardScope } from '../../types/stats';
import { BackButton, MainButton, Screen } from '../ui/Controls';

export type SoloBests = Partial<Record<LeaderboardScope, number>>;

export interface SoloSetupScreenProps {
  scope: LeaderboardScope;
  bests: SoloBests;
  onScopeChange: (scope: LeaderboardScope) => void;
  onStart: () => void;
  onBack: () => void;
}

/** Her kapsamın ayrı rekoru olduğu için tek seçim yapılır ve rekor satırın içinde durur. */
export function SoloSetupScreen({
  scope,
  bests,
  onScopeChange,
  onStart,
  onBack,
}: SoloSetupScreenProps) {
  return (
    <Screen>
      <BackButton label="Ana sayfa" onClick={onBack} />

      <div
        className="mt-1 flex min-h-[96px] flex-1 flex-col justify-end overflow-hidden rounded-[28px] p-5 pt-3"
        style={{ background: 'linear-gradient(90deg, #FCC858 73%, #DB9613 73%)' }}
      >
        <h1
          className="pt-[0.1em] leading-[1.02] font-black tracking-[-0.03em]"
          style={{ fontSize: 'min(var(--ui-result-title), 13.5vw)' }}
        >
          Tek başına
        </h1>
        <p className="mt-1 text-[17px] leading-[1.2] font-extrabold max-[374px]:text-[15px]">
          3 can, soru başına 15 saniye
        </p>
      </div>

      <fieldset
        className="m-0 flex min-w-0 shrink-0 flex-col border-0 p-0"
        style={{ gap: 'var(--ui-seat-gap)', marginTop: 'var(--ui-seat-mt)' }}
      >
        <legend className="sr-only">Kategori</legend>
        {LEADERBOARD_SCOPES.map((item) => {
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
