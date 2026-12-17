import { useState } from 'react';
import { CATEGORIES } from '../../data/categories';
import { getScopeLabel } from '../../data/leaderboardScopes';
import type { MatchHistoryState } from '../../hooks/useMatchHistory';
import type { LeaderboardScope, UserRecord } from '../../types/stats';
import { PencilIcon } from '../game/GameIcons';
import { PersonIcon } from '../ui/AppIcons';
import { Avatar } from '../ui/Avatar';
import { BackButton, CenteredNote, Screen, Tabs } from '../ui/Controls';
import { buildMatchRow, type MatchRowModel } from './matchPresentation';

export type ProfileTab = 'history' | 'records';

export interface ProfileScreenProps {
  uid: string;
  record: UserRecord;
  history: MatchHistoryState;
  initialTab?: ProfileTab;
  onBack: () => void;
  onEdit: () => void;
  onRetryHistory: () => void;
}

const TABS: readonly { id: ProfileTab; label: string }[] = [
  { id: 'history', label: 'Geçmiş' },
  { id: 'records', label: 'Rekorlar' },
];

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0 flex-1 text-center [&+&]:shadow-[inset_1.5px_0_0_rgba(29,20,5,0.14)]">
      <p
        className="tabular-nums pt-[0.1em] leading-none font-black"
        style={{ fontSize: 'var(--ui-stat)' }}
      >
        {value}
      </p>
      <p className="mt-[3px] text-[15px] leading-[1.2] font-bold max-[340px]:text-[13px]">
        {label}
      </p>
    </div>
  );
}

function MatchRow({ row }: { row: MatchRowModel }) {
  return (
    <li
      className="ui-tint-soft flex shrink-0 items-center gap-3 rounded-[20px] pr-4 pl-3"
      style={{ height: 'var(--ui-match-h)' }}
    >
      <span
        aria-hidden="true"
        className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[12px] text-[20px] font-black ${
          row.isWin ? '' : 'ui-tint'
        }`}
        style={row.isWin ? { backgroundColor: '#1D1405', color: '#FCC858' } : undefined}
      >
        {row.kind === 'solo' ? (
          <PersonIcon />
        ) : (
          <span className="ui-optical">{row.rank}.</span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[19px] leading-[1.2] font-black">
          {row.title}
        </span>
        <span className="block truncate text-[14px] leading-[1.25] font-bold opacity-85">
          {row.subtitle}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="tabular-nums block text-[22px] leading-[1.2] font-black">
          {row.score}
        </span>
        <span className="block text-[14px] leading-[1.25] font-bold opacity-85">
          {row.date}
        </span>
      </span>
    </li>
  );
}

function HistoryTab({
  uid,
  history,
  onRetry,
}: {
  uid: string;
  history: MatchHistoryState;
  onRetry: () => void;
}) {
  if (history.status === 'loading') {
    return <CenteredNote title="Yükleniyor" />;
  }
  if (history.status === 'error') {
    return <CenteredNote title="Geçmiş yüklenemedi" onRetry={onRetry} />;
  }

  const rows = history.matches
    .map((match) => buildMatchRow(match, uid))
    .filter((row): row is MatchRowModel => row !== null);

  if (rows.length === 0) {
    return (
      <CenteredNote
        title="Henüz oyun yok"
        subtitle="İlk oyunun bitince burada görünür"
      />
    );
  }

  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {rows.map((row) => (
        <MatchRow key={row.id} row={row} />
      ))}
    </ul>
  );
}

function RecordsTab({ record }: { record: UserRecord }) {
  const scoreOf = (scope: LeaderboardScope) => record.soloBestByScope?.[scope]?.score;
  const karmaScore = scoreOf('karma');

  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      <li
        className="flex shrink-0 items-center justify-between gap-3 rounded-[18px] px-[18px]"
        style={{
          height: 'var(--ui-record-top-h)',
          backgroundColor: '#1D1405',
          color: '#FCC858',
        }}
      >
        <span className="min-w-0">
          <span className="block text-[20px] leading-[1.2] font-black">Karma</span>
          <span className="block text-[14px] leading-[1.25] font-bold opacity-85">
            Tek başına rekorun
          </span>
        </span>
        {karmaScore === undefined ? (
          <span className="shrink-0 text-[15px] font-bold opacity-85">Henüz yok</span>
        ) : (
          <span className="ui-optical tabular-nums shrink-0 text-[34px] font-black">
            {karmaScore}
          </span>
        )}
      </li>
      {CATEGORIES.map((category) => {
        const score = scoreOf(category.id);
        return (
          <li
            key={category.id}
            className="ui-tint-soft flex shrink-0 items-center justify-between gap-2.5 rounded-[18px] px-[18px]"
            style={{ height: 'var(--ui-record-h)' }}
          >
            <span className="min-w-0 truncate pt-[2px] text-[18px] leading-[1.25] font-extrabold">
              {getScopeLabel(category.id)}
            </span>
            {score === undefined ? (
              <span className="shrink-0 text-[15px] font-bold opacity-85">
                Henüz yok
              </span>
            ) : (
              <span className="ui-optical tabular-nums shrink-0 text-[24px] font-black">
                {score}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ProfileScreen({
  uid,
  record,
  history,
  initialTab = 'history',
  onBack,
  onEdit,
  onRetryHistory,
}: ProfileScreenProps) {
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  const { stats, profile } = record;
  const answered = stats.totalCorrect + stats.totalWrong;
  const accuracy =
    answered > 0 ? `%${Math.round((stats.totalCorrect / answered) * 100)}` : '–';

  return (
    <Screen>
      <BackButton label="Ana sayfa" onClick={onBack} />

      <div
        className="mt-1 flex shrink-0 items-center gap-[18px] rounded-[28px] pr-4 pl-5"
        style={{
          backgroundColor: 'var(--ui-panel)',
          paddingTop: 'var(--ui-card-pad)',
          paddingBottom: 'var(--ui-card-pad)',
        }}
      >
        <Avatar avatarId={profile.avatarId} size="var(--ui-big-avatar)" />
        <div className="min-w-0 flex-1">
          <h1
            className="truncate pt-[0.08em] leading-[1.15] font-black tracking-[-0.01em]"
            style={{ fontSize: 'var(--ui-big-name)' }}
          >
            {profile.displayName}
          </h1>
          <button
            type="button"
            onClick={onEdit}
            className="game-pressable mt-1 inline-flex h-[44px] cursor-pointer items-center gap-[7px] rounded-[16px] pr-4 pl-3 text-[17px] font-black"
            style={{ backgroundColor: '#1D1405', color: '#FCC858' }}
          >
            <PencilIcon className="h-[18px] w-[18px]" />
            <span className="ui-optical">Düzenle</span>
          </button>
        </div>
      </div>

      <div className="ui-tint mt-2.5 flex shrink-0 rounded-[24px] px-1 pt-3 pb-2.5">
        <Stat
          value={String(stats.multiplayerPlayed + stats.soloPlayed)}
          label="Oyun"
        />
        <Stat value={String(stats.multiplayerWins)} label="Galibiyet" />
        <Stat value={accuracy} label="Doğru cevap" />
      </div>

      <Tabs
        label="Profil bölümleri"
        items={TABS}
        selected={tab}
        panelId="profil-listesi"
        onSelect={setTab}
      />

      <div
        key={tab}
        id="profil-listesi"
        role="tabpanel"
        tabIndex={0}
        aria-labelledby={`sekme-${tab}`}
        className="ui-scroll flex min-h-[150px] flex-1 flex-col rounded-[20px]"
      >
        {tab === 'history' ? (
          <HistoryTab uid={uid} history={history} onRetry={onRetryHistory} />
        ) : (
          <RecordsTab record={record} />
        )}
      </div>
    </Screen>
  );
}
