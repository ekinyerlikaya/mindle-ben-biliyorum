import { getNumericCategoryById } from '../../data/numericQuestions';
import type { SoloNumericGameState } from '../../lib/gameEngine';
import type { AvatarId } from '../../types/avatar';
import type { NumericSoloScope } from '../../types/numericQuestion';
import { ForwardIcon } from '../ui/AppIcons';
import { Avatar } from '../ui/Avatar';
import { BackButton, MainButton, SaveFailedNotice, Screen } from '../ui/Controls';

export interface SoloNumericResultScreenProps {
  session: SoloNumericGameState;
  scope: NumericSoloScope;
  avatarId: AvatarId;
  hasSaveFailed: boolean;
  onRetrySave: () => void;
  onPlayAgain: () => void;
  onChangeCategory: () => void;
  onExit: () => void;
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="ui-tint-soft flex shrink-0 items-center justify-between gap-3 rounded-[18px] px-[18px]"
      style={{ height: 'var(--ui-setting-h)' }}
    >
      <dt className="ui-optical text-[17px] font-extrabold">{label}</dt>
      <dd className="ui-optical tabular-nums m-0 text-[22px] font-black">{value}</dd>
    </div>
  );
}

export function SoloNumericResultScreen({
  session,
  scope,
  avatarId,
  hasSaveFailed,
  onRetrySave,
  onPlayAgain,
  onChangeCategory,
  onExit,
}: SoloNumericResultScreenProps) {
  const categoryLabel =
    scope === 'karma' ? 'Karma, hepsi' : getNumericCategoryById(scope).shortName;

  return (
    <Screen>
      <BackButton label="Ana sayfa" onClick={onExit} />

      <div
        className="ui-enter mt-1 flex min-h-[150px] flex-1 flex-col justify-between overflow-hidden rounded-[28px] p-5"
        style={{ backgroundColor: 'var(--ui-panel)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="pt-[2px] text-[17px] leading-[1.2] font-extrabold">
            Yakın Tahmin bitti
          </p>
          <Avatar avatarId={avatarId} size="var(--ui-result-avatar)" />
        </div>
        <div>
          <h1 className="leading-[1.02] font-black tracking-[-0.03em]">
            <span
              className="tabular-nums block pt-[0.1em]"
              style={{ fontSize: 'min(calc(var(--ui-result-title) * 1.25), 20vw)' }}
            >
              {session.score}
              <span className="text-[0.4em] tracking-[-0.01em]"> puan</span>
            </span>
          </h1>
          <p className="mt-1 text-[18px] leading-[1.2] font-extrabold">
            {session.exactCount > 0
              ? `${session.exactCount} tam isabet!`
              : `${session.scoredCount} / ${session.questionIds.length} soruda puan aldın`}
          </p>
        </div>
      </div>

      <div
        className="flex shrink-0 flex-col gap-2"
        style={{ marginTop: 'var(--ui-seat-mt)' }}
      >
        <dl className="m-0 grid grid-cols-2 gap-2">
          <StatRow label="Tam isabet" value={String(session.exactCount)} />
          <StatRow label="Puanlı tur" value={String(session.scoredCount)} />
        </dl>
        <button
          type="button"
          onClick={onChangeCategory}
          className="game-pressable ui-tint flex w-full shrink-0 cursor-pointer items-center gap-3 rounded-[18px] pr-3 pl-[18px]"
          style={{ height: 'var(--ui-setting-h)' }}
        >
          <span className="ui-optical shrink-0 text-[17px] font-extrabold">Kategori</span>
          <span className="min-w-0 flex-1 truncate pt-[2px] text-right text-[18px] leading-[1.25] font-black">
            {categoryLabel}
          </span>
          <ForwardIcon className="h-5 w-5" />
        </button>
      </div>

      {hasSaveFailed && <SaveFailedNotice onRetry={onRetrySave} />}

      <MainButton onClick={onPlayAgain}>
        <span className="ui-optical">Tekrar oyna</span>
      </MainButton>
    </Screen>
  );
}
