import { useRef, useState } from 'react';
import { hadGoldenQuestion, rankFinalPlayers } from '../../lib/finalRanking';
import type { RankedPlayer } from '../../lib/gameEngine';
import type { RoomState } from '../../types/game';
import { formatSignedNumber } from '../profile/matchPresentation';
import { Avatar } from '../ui/Avatar';
import {
  BackButton,
  MainButton,
  SaveFailedNotice,
  Screen,
  WaitingForPlayer,
} from '../ui/Controls';

export interface ResultScreenProps {
  room: RoomState;
  myUid: string;
  isLeaving: boolean;
  hasSaveFailed: boolean;
  onRetrySave: () => void;
  onLeave: () => void;
  /** Yalnızca kurucuda kullanılır: odayı aynı oyuncularla lobiye döndürür */
  onPlayAgain: () => Promise<void>;
}

/** Oyunun ışığı kazanana geçer: kazananda ekran kehribar, diğerlerinde bekleme grisi. */
function WinnerPanel({
  winner,
  me,
  isGolden,
}: {
  winner: RankedPlayer | undefined;
  me: RankedPlayer | undefined;
  isGolden: boolean;
}) {
  const isWinner = winner !== undefined && winner.uid === me?.uid;

  let mySummary = '';
  if (me) {
    const points = `${formatSignedNumber(me.player.score)} puan`;
    mySummary = isWinner ? points : `${me.rank}. oldun, ${points}`;
  }

  return (
    <div
      className="ui-enter mt-1 flex min-h-[150px] flex-1 flex-col justify-between overflow-hidden rounded-[28px] p-5"
      style={{ backgroundColor: 'var(--ui-panel)' }}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="pt-[2px] text-[17px] leading-[1.2] font-extrabold">
          {isGolden ? 'Altın Soru ile' : 'Oyun bitti'}
        </p>
        {winner && (
          <Avatar
            avatarId={winner.player.avatarId}
            size="var(--ui-result-avatar)"
            onDark={!isWinner}
          />
        )}
      </div>
      <div>
        <h1
          className="pt-[0.1em] leading-[1.02] font-black tracking-[-0.03em]"
          style={{ fontSize: 'min(var(--ui-result-title), 15.5vw)' }}
        >
          {!winner && 'Berabere'}
          {winner && isWinner && 'Kazandın'}
          {winner && !isWinner && (
            <>
              {/* Alt taşma payı: "ğ, y" gibi harflerin kuyruğu kesilmesin */}
              <span className="-mb-[0.14em] block truncate pb-[0.14em]">
                {winner.player.name}
              </span>
              kazandı
            </>
          )}
        </h1>
        {mySummary && (
          <p className="mt-1 text-[18px] leading-[1.2] font-extrabold">{mySummary}</p>
        )}
      </div>
    </div>
  );
}

function RankingRow({
  item,
  isSelf,
  isDark,
  isNumeric,
}: {
  item: RankedPlayer;
  isSelf: boolean;
  isDark: boolean;
  isNumeric: boolean;
}) {
  const { player, rank } = item;
  const hasLeft = !isSelf && !player.connected;

  let rowStyle: { backgroundColor?: string; color?: string } = {};
  if (isSelf) {
    rowStyle = isDark
      ? { backgroundColor: 'rgb(var(--ui-ink-rgb) / 0.2)' }
      : { backgroundColor: '#1D1405', color: '#FCC858' };
  }

  return (
    <li
      className={`flex shrink-0 items-center gap-3 rounded-[18px] pr-4 pl-3 ${
        isSelf ? '' : 'ui-tint-soft'
      }`}
      style={{ height: 'var(--ui-seat-h)', ...rowStyle }}
    >
      <span className="ui-optical tabular-nums w-[22px] shrink-0 text-center text-[19px] font-black">
        {rank}.
      </span>
      <Avatar
        avatarId={player.avatarId}
        size="var(--ui-seat-avatar)"
        onDark={isDark || isSelf}
        className={hasLeft ? 'opacity-50' : ''}
      />
      <span
        className={`min-w-0 flex-1 truncate pt-[2px] text-[20px] leading-[1.25] font-extrabold ${
          hasLeft ? 'opacity-70' : ''
        }`}
      >
        {player.name}
      </span>
      <span
        className={`ui-optical shrink-0 text-[15px] font-bold opacity-90 ${
          hasLeft ? '' : 'max-[349px]:hidden'
        }`}
      >
        {hasLeft
          ? 'Ayrıldı'
          : isNumeric
            ? `${player.correctCount} puanlı`
            : `${player.correctCount} doğru`}
      </span>
      <span className="ui-optical tabular-nums min-w-[46px] shrink-0 text-right text-[22px] font-black">
        {formatSignedNumber(player.score)}
      </span>
    </li>
  );
}

export function ResultScreen({
  room,
  myUid,
  isLeaving,
  hasSaveFailed,
  onRetrySave,
  onLeave,
  onPlayAgain,
}: ResultScreenProps) {
  const ranking = rankFinalPlayers(room);
  const winner = ranking.find((item) => item.uid === room.winnerId);
  const me = ranking.find((item) => item.uid === myUid);
  const isDark = !winner || winner.uid !== myUid;
  const isHost = room.hostId === myUid;

  const [isReopening, setIsReopening] = useState(false);
  const [hasReopenFailed, setHasReopenFailed] = useState(false);
  const reopenLockRef = useRef(false);

  const handlePlayAgain = () => {
    if (reopenLockRef.current) return;
    reopenLockRef.current = true;
    setIsReopening(true);
    setHasReopenFailed(false);
    // Başarıda oda 'lobby' olur ve bu ekran kalkar; kilit yalnızca hatada açılır
    onPlayAgain().catch(() => {
      reopenLockRef.current = false;
      setIsReopening(false);
      setHasReopenFailed(true);
    });
  };

  let playAgainLabel = 'Tekrar oyna';
  if (isReopening) {
    playAgainLabel = 'Lobi açılıyor';
  } else if (hasReopenFailed) {
    playAgainLabel = 'Açılamadı, tekrar dene';
  }

  return (
    <Screen waiting={isDark}>
      <BackButton label="Ana sayfa" onClick={onLeave} disabled={isLeaving} />

      <WinnerPanel winner={winner} me={me} isGolden={hadGoldenQuestion(room)} />

      <ol
        aria-label="Son sıralama"
        className="m-0 flex shrink-0 list-none flex-col p-0"
        style={{ gap: 'var(--ui-seat-gap)', marginTop: 'var(--ui-seat-mt)' }}
      >
        {ranking.map((item) => (
          <RankingRow
            key={item.uid}
            item={item}
            isSelf={item.uid === myUid}
            isDark={isDark}
            isNumeric={room.settings.gameMode === 'numeric'}
          />
        ))}
      </ol>

      {hasSaveFailed && <SaveFailedNotice onRetry={onRetrySave} />}

      {isHost ? (
        <MainButton
          onClick={handlePlayAgain}
          disabled={isLeaving}
          busy={isReopening}
          smallText={hasReopenFailed}
          onDark={isDark}
        >
          <span className="ui-optical" aria-live="polite">
            {playAgainLabel}
          </span>
        </MainButton>
      ) : (
        <WaitingForPlayer
          name={room.players?.[room.hostId]?.name ?? 'Kurucu'}
          verb="bekleniyor"
        />
      )}
    </Screen>
  );
}
