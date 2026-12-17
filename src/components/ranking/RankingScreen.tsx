import { useState } from 'react';
import { getScopeLabel, LEADERBOARD_SCOPES } from '../../data/leaderboardScopes';
import {
  LEADERBOARD_LIMIT,
  type LeaderboardId,
  type LeaderboardRow,
  type LeaderboardState,
} from '../../hooks/useLeaderboard';
import type { LeaderboardScope, UserRecord } from '../../types/stats';
import { formatSignedNumber } from '../profile/matchPresentation';
import { ForwardIcon, TickIcon } from '../ui/AppIcons';
import { BottomSheet } from '../ui/BottomSheet';
import { BackButton, CenteredNote, Screen, Tabs } from '../ui/Controls';

export interface RankingScreenProps {
  uid: string;
  /** Profil henüz açılmadıysa null */
  record: UserRecord | null;
  boardId: LeaderboardId;
  leaderboard: LeaderboardState;
  initialSheetOpen?: boolean;
  onBoardChange: (id: LeaderboardId) => void;
  onRetry: () => void;
  onBack: () => void;
}

type RankingTab = 'multiplayer' | 'solo';

const TABS: readonly { id: RankingTab; label: string }[] = [
  { id: 'multiplayer', label: 'Çok oyunculu' },
  { id: 'solo', label: 'Tek başına' },
];

interface Standing {
  rank: number | null;
  title: string;
  subtitle: string;
}

function describeStanding(
  rows: readonly LeaderboardRow[],
  uid: string,
  boardId: LeaderboardId,
  record: UserRecord | null,
): Standing {
  const isSolo = boardId !== 'multiplayer';
  const index = rows.findIndex((row) => row.uid === uid);

  if (index >= 0) {
    const { value } = rows[index];
    return {
      rank: index + 1,
      title: 'sıradasın',
      subtitle: isSolo ? `Rekorun ${value}` : `${value} galibiyet`,
    };
  }

  const ownValue = isSolo
    ? record?.soloBestByScope?.[boardId]?.score
    : record?.stats.multiplayerPlayed
      ? record.stats.multiplayerWins
      : undefined;
  if (ownValue !== undefined && rows.length >= LEADERBOARD_LIMIT) {
    return {
      rank: null,
      title: `İlk ${LEADERBOARD_LIMIT} dışındasın`,
      subtitle: isSolo ? `Rekorun ${ownValue}` : `${ownValue} galibiyet`,
    };
  }

  return {
    rank: null,
    title: 'Henüz sıran yok',
    subtitle: isSolo ? 'Bir doğru cevap yeter' : 'Bir maç bitirmen yeter',
  };
}

function StandingPanel({ standing }: { standing: Standing }) {
  return (
    <div
      role="status"
      className="mt-1 flex shrink-0 items-center gap-3.5 rounded-[28px] px-5"
      style={{ height: 'var(--game-panel-h)', backgroundColor: 'var(--ui-panel)' }}
    >
      {standing.rank !== null && (
        <span
          className="tabular-nums shrink-0 pt-[0.14em] leading-none font-black tracking-[-0.04em]"
          style={{ fontSize: 'calc(var(--game-digit-size) * 0.82)' }}
        >
          {standing.rank}.
        </span>
      )}
      <p className="min-w-0">
        <span
          className="block truncate pt-[0.08em] leading-[1.15] font-black"
          style={{ fontSize: 'calc(var(--game-timed-title-size) * 1.15)' }}
        >
          {standing.title}
        </span>
        <span className="tabular-nums block truncate text-[16px] leading-[1.25] font-bold opacity-85">
          {standing.subtitle}
        </span>
      </p>
    </div>
  );
}

function RankingRow({
  row,
  rank,
  isOwn,
  ownName,
}: {
  row: LeaderboardRow;
  rank: number;
  isOwn: boolean;
  ownName?: string;
}) {
  const isMultiplayer = row.gamesPlayed !== undefined;

  return (
    <li
      className={`flex shrink-0 items-center gap-2 rounded-[18px] pr-[18px] pl-2 ${
        isOwn ? '' : 'ui-tint-soft'
      }`}
      style={{
        height: isMultiplayer ? 'var(--ui-match-h)' : 'var(--ui-record-h)',
        ...(isOwn ? { backgroundColor: '#1D1405', color: '#FCC858' } : {}),
      }}
    >
      <span className="ui-optical tabular-nums w-[38px] shrink-0 text-center text-[20px] font-black">
        {rank}.
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate pt-[2px] text-[19px] leading-[1.2] font-extrabold">
          {isOwn ? (ownName ?? row.name) : row.name}
          {isOwn && <span className="sr-only"> (sen)</span>}
        </span>
        {isMultiplayer && (
          <span className="tabular-nums block truncate text-[14px] leading-[1.25] font-bold opacity-85">
            {row.gamesPlayed} oyun, {formatSignedNumber(row.totalPoints ?? 0)} puan
          </span>
        )}
      </span>
      <span className="shrink-0 text-right">
        <span className="tabular-nums block pt-[2px] text-[23px] leading-[1.15] font-black">
          {row.value}
        </span>
        {isMultiplayer && (
          <span className="block text-[14px] leading-[1.25] font-bold opacity-85">
            galibiyet
          </span>
        )}
      </span>
    </li>
  );
}

function ScopeSheet({
  selected,
  onSelect,
  onClose,
}: {
  selected: LeaderboardScope;
  onSelect: (scope: LeaderboardScope) => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet title="Kategori" onClose={onClose}>
      {({ close, isClosing }) => (
        <ul className="m-0 list-none p-0">
          {LEADERBOARD_SCOPES.map((item) => {
            const isSelected = item.id === selected;
            return (
              <li key={item.id} style={{ marginBottom: 'var(--ui-sheet-gap)' }}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (isClosing) return;
                    onSelect(item.id);
                    close();
                  }}
                  className="game-pressable flex w-full cursor-pointer items-center justify-between gap-3 rounded-[18px] px-[18px] text-left text-[18px] font-extrabold"
                  style={{
                    height: 'var(--ui-sheet-row-h)',
                    backgroundColor: isSelected ? '#F3AE24' : 'rgba(29, 20, 5, 0.06)',
                  }}
                >
                  <span className="ui-optical">{item.label}</span>
                  {isSelected && <TickIcon className="h-5 w-5" strokeWidth={3.4} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </BottomSheet>
  );
}

export function RankingScreen({
  uid,
  record,
  boardId,
  leaderboard,
  initialSheetOpen = false,
  onBoardChange,
  onRetry,
  onBack,
}: RankingScreenProps) {
  const isSolo = boardId !== 'multiplayer';
  const [soloScope, setSoloScope] = useState<LeaderboardScope>(isSolo ? boardId : 'karma');
  const [isSheetOpen, setIsSheetOpen] = useState(initialSheetOpen);

  let standing: Standing = {
    rank: null,
    title: 'Sıralama',
    subtitle: leaderboard.status === 'loading' ? 'Yükleniyor' : 'Bağlantı kurulamadı',
  };
  if (leaderboard.status === 'ready') {
    standing = describeStanding(leaderboard.rows, uid, boardId, record);
  }

  return (
    <Screen>
      <h1 className="sr-only">Sıralama</h1>
      <BackButton label="Ana sayfa" onClick={onBack} />

      <StandingPanel standing={standing} />

      <Tabs
        label="Sıralama türü"
        items={TABS}
        selected={isSolo ? 'solo' : 'multiplayer'}
        panelId="siralama-listesi"
        onSelect={(tab) => onBoardChange(tab === 'solo' ? soloScope : 'multiplayer')}
      />

      {isSolo && (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setIsSheetOpen(true)}
          className="game-pressable ui-tint mb-2.5 flex w-full shrink-0 cursor-pointer items-center gap-3 rounded-[18px] pr-3 pl-[18px]"
          style={{ height: 'var(--ui-tab-h)' }}
        >
          <span className="ui-optical shrink-0 text-[17px] font-extrabold">Kategori</span>
          <span className="min-w-0 flex-1 truncate pt-[2px] text-right text-[18px] leading-[1.25] font-black">
            {getScopeLabel(boardId)}
          </span>
          <ForwardIcon className="h-5 w-5" />
        </button>
      )}

      <div
        key={boardId}
        id="siralama-listesi"
        role="tabpanel"
        tabIndex={0}
        aria-label="Sıralama listesi"
        className="ui-scroll flex min-h-[150px] flex-1 flex-col rounded-[18px]"
      >
        {leaderboard.status === 'error' && (
          <CenteredNote title="Sıralama yüklenemedi" onRetry={onRetry} />
        )}
        {leaderboard.status === 'ready' && leaderboard.rows.length === 0 && (
          <CenteredNote title="Liste henüz boş" subtitle="İlk sıra seni bekliyor" />
        )}
        {leaderboard.status === 'ready' && leaderboard.rows.length > 0 && (
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {leaderboard.rows.map((row, index) => (
              <RankingRow
                key={row.uid}
                row={row}
                rank={index + 1}
                isOwn={row.uid === uid}
                ownName={record?.profile.displayName}
              />
            ))}
          </ol>
        )}
      </div>

      {isSheetOpen && isSolo && (
        <ScopeSheet
          selected={boardId}
          onSelect={(scope) => {
            setSoloScope(scope);
            onBoardChange(scope);
          }}
          onClose={() => setIsSheetOpen(false)}
        />
      )}
    </Screen>
  );
}
