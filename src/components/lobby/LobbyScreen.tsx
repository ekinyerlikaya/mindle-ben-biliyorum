import { useCallback, useEffect, useRef, useState } from 'react';
import { describeNumericCategories } from '../../data/numericQuestions';
import { shareRoomInvite } from '../../lib/platform';
import {
  MAX_ROOM_PLAYERS,
  NUMERIC_QUESTION_COUNT,
  QUESTION_COUNT_OPTIONS,
  ROOM_SLOTS,
  type GameMode,
  type RoomPlayer,
  type RoomSettings,
  type RoomState,
} from '../../types/game';
import { describeCategories } from '../profile/matchPresentation';
import { ForwardIcon, ShareIcon, TickIcon } from '../ui/AppIcons';
import { Avatar } from '../ui/Avatar';
import { BackButton, MainButton, Screen, WaitingForPlayer } from '../ui/Controls';
import { CategorySheet, type CategorySelection } from './CategorySheet';

const MIN_CONNECTED_PLAYERS = 2;
const COPIED_NOTICE_MS = 2_000;
const ERROR_NOTICE_MS = 4_000;

export interface LobbyScreenProps {
  room: RoomState;
  roomCode: string;
  myUid: string;
  isLeaving: boolean;
  onLeave: () => Promise<void>;
  onStart: () => Promise<void>;
  onUpdateSettings: (settings: RoomSettings) => Promise<void>;
  onKick: (targetUid: string) => Promise<void>;
  /** Yalnızca geliştirme önizlemesi için */
  initialSheetOpen?: boolean;
}

interface Seat {
  uid: string;
  player: RoomPlayer;
}

function listSeats(room: RoomState): Seat[] {
  return ROOM_SLOTS.flatMap((slot) => {
    const uid = room.slots?.[slot];
    const player = uid ? room.players?.[uid] : undefined;
    return uid && player ? [{ uid, player }] : [];
  });
}

function RoomCodePanel({ roomCode, isDark }: { roomCode: string; isDark: boolean }) {
  const [isCopied, setIsCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const handleShare = async () => {
    const result = await shareRoomInvite({ roomCode });
    if (result !== 'copied') return;
    setIsCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setIsCopied(false), COPIED_NOTICE_MS);
  };

  return (
    <div
      className="mt-1 flex shrink-0 items-center gap-2 rounded-[28px] pr-4 pl-5"
      style={{ height: 'var(--ui-room-panel-h)', backgroundColor: 'var(--ui-panel)' }}
    >
      <div className="min-w-0 flex-1">
        <p
          aria-live="polite"
          className="text-[15px] leading-[1.2] font-bold whitespace-nowrap opacity-90"
        >
          {isCopied ? 'Bağlantı kopyalandı' : 'Oda kodu'}
        </p>
        <p
          aria-label={roomCode.split('').join(' ')}
          className="mt-0.5 flex gap-[0.2em] pt-[0.14em] leading-none font-black whitespace-nowrap select-text"
          style={{ fontSize: 'min(var(--ui-room-code), 11.6vw)' }}
        >
          <span aria-hidden="true">{roomCode.slice(0, 3)}</span>
          <span aria-hidden="true">{roomCode.slice(3)}</span>
        </p>
      </div>
      <button
        type="button"
        aria-label="Oda kodunu paylaş"
        onClick={() => void handleShare()}
        className="game-pressable flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[20px] pr-[18px] pl-3.5 text-[18px] font-black max-[349px]:w-[50px] max-[349px]:px-0"
        style={{
          height: 'var(--ui-share-h)',
          backgroundColor: isDark ? '#F4F2ED' : '#1D1405',
          color: isDark ? '#1D1E20' : '#FCC858',
        }}
      >
        {isCopied ? <TickIcon /> : <ShareIcon />}
        <span className="ui-optical max-[349px]:hidden">Paylaş</span>
      </button>
    </div>
  );
}

function SeatRow({
  seat,
  isSelf,
  isHost,
  isDark,
  isKicking,
  onKick,
}: {
  seat: Seat;
  isSelf: boolean;
  isHost: boolean;
  isDark: boolean;
  isKicking: boolean;
  /** Yalnızca kurucuya, bağlantısı kopan oyuncu satırında verilir */
  onKick?: () => void;
}) {
  const isDisconnected = !isSelf && !seat.player.connected;
  const isDarkRow = isDark || isSelf;

  let note = '';
  if (isDisconnected) {
    note = 'Koptu';
  } else if (isHost) {
    note = isSelf ? 'Kurucu, sen' : 'Kurucu';
  } else if (isSelf) {
    note = 'Sen';
  }

  let rowStyle: { backgroundColor?: string; color?: string } = {};
  if (isSelf) {
    rowStyle = isDark
      ? { backgroundColor: 'rgb(var(--ui-ink-rgb) / 0.2)' }
      : { backgroundColor: '#1D1405', color: '#FCC858' };
  }

  return (
    <li
      className={`game-surface-transition flex shrink-0 items-center gap-3 rounded-[18px] pl-[9px] ${
        onKick ? 'pr-1.5' : 'pr-3.5'
      } ${isSelf ? '' : 'ui-tint-soft'}`}
      style={{ height: 'var(--ui-seat-h)', ...rowStyle }}
    >
      <Avatar
        avatarId={seat.player.avatarId}
        size="var(--ui-seat-avatar)"
        onDark={isDarkRow}
        className={isDisconnected ? 'opacity-50' : ''}
      />
      <span
        className={`min-w-0 flex-1 truncate pt-[2px] text-[20px] leading-[1.25] font-extrabold ${
          isDisconnected ? 'opacity-70' : ''
        }`}
      >
        {seat.player.name}
      </span>
      {note && (
        <span className="ui-optical shrink-0 text-[15px] font-bold opacity-90">
          {note}
        </span>
      )}
      {onKick && (
        <button
          type="button"
          onClick={onKick}
          disabled={isKicking}
          aria-label={`${seat.player.name} adlı oyuncuyu çıkar`}
          className="game-pressable flex cursor-pointer items-center rounded-[14px] px-4 text-[16px] font-black disabled:opacity-60"
          style={{
            height: 'min(44px, var(--ui-seat-h))',
            backgroundColor: '#FFFBF1',
            color: '#1D1405',
          }}
        >
          <span className="ui-optical">Çıkar</span>
        </button>
      )}
    </li>
  );
}

function EmptySeatRow() {
  return (
    <li
      className="ui-outline flex shrink-0 items-center gap-3 rounded-[18px] pl-[9px]"
      style={{ height: 'var(--ui-seat-h)' }}
    >
      <span
        aria-hidden="true"
        className="ui-outline block shrink-0 rounded-[27%]"
        style={{ width: 'var(--ui-seat-avatar)', height: 'var(--ui-seat-avatar)' }}
      />
      <span className="pt-[2px] text-[20px] leading-[1.25] font-bold opacity-80">
        Boş yer
      </span>
    </li>
  );
}

function ReadOnlySetting({ label, value }: { label: string; value: string }) {
  return (
    <div
      className="ui-tint flex shrink-0 items-center justify-between gap-3 rounded-[18px] px-4"
      style={{ height: 'var(--ui-setting-h)' }}
    >
      <span className="ui-optical shrink-0 text-[17px] font-extrabold">{label}</span>
      <span className="min-w-0 truncate pt-[2px] text-[18px] leading-[1.25] font-black">
        {value}
      </span>
    </div>
  );
}

export function LobbyScreen({
  room,
  roomCode,
  myUid,
  isLeaving,
  onLeave,
  onStart,
  onUpdateSettings,
  onKick,
  initialSheetOpen = false,
}: LobbyScreenProps) {
  const isHost = room.hostId === myUid;
  const seats = listSeats(room);
  const emptySeatCount = Math.max(0, MAX_ROOM_PLAYERS - seats.length);
  const connectedCount = seats.filter((seat) => seat.player.connected).length;
  const canStart = connectedCount >= MIN_CONNECTED_PLAYERS;
  const hostName = room.players?.[room.hostId]?.name ?? 'Kurucu';

  const { settings } = room;
  const gameMode: GameMode = settings.gameMode ?? 'classic';
  const isNumericMode = gameMode === 'numeric';
  const categoryText = isNumericMode
    ? settings.karmaMode || !settings.numericCategories?.length
      ? 'Karma, hepsi'
      : describeNumericCategories(false, settings.numericCategories)
    : settings.karmaMode || !settings.categories?.length
      ? 'Karma, hepsi'
      : describeCategories(false, settings.categories);

  const [isSheetOpen, setIsSheetOpen] = useState(initialSheetOpen);
  const [isStarting, setIsStarting] = useState(false);
  const [kickingUid, setKickingUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startLockRef = useRef(false);
  const errorTimerRef = useRef<number | null>(null);

  const showError = useCallback((message: string) => {
    setError(message);
    if (errorTimerRef.current !== null) window.clearTimeout(errorTimerRef.current);
    errorTimerRef.current = window.setTimeout(() => setError(null), ERROR_NOTICE_MS);
  }, []);

  useEffect(
    () => () => {
      if (errorTimerRef.current !== null) window.clearTimeout(errorTimerRef.current);
    },
    [],
  );

  // Kuruculuk başkasına geçtiyse açık pencere kapanır; geri gelirse kendiliğinden açılmaz
  useEffect(() => {
    if (!isHost) setIsSheetOpen(false);
  }, [isHost]);

  const handleStart = () => {
    if (startLockRef.current || !canStart) return;
    startLockRef.current = true;
    setIsStarting(true);
    // Başarıda oda 'playing' olur ve bu ekran kalkar; kilit yalnızca hatada açılır
    onStart().catch(() => {
      startLockRef.current = false;
      setIsStarting(false);
      showError('Başlatılamadı, tekrar dene');
    });
  };

  const saveSettings = (next: RoomSettings) => {
    onUpdateSettings(next).catch(() => showError('Ayar kaydedilemedi, tekrar dene'));
  };

  const handleCategories = (selection: CategorySelection) => {
    saveSettings({
      gameMode,
      questionCount: isNumericMode ? NUMERIC_QUESTION_COUNT : settings.questionCount,
      ...selection,
    });
  };

  const handleModeChange = (nextMode: GameMode) => {
    if (nextMode === gameMode) return;
    if (nextMode === 'numeric') {
      saveSettings({
        gameMode: 'numeric',
        karmaMode: true,
        questionCount: NUMERIC_QUESTION_COUNT,
      });
    } else {
      saveSettings({
        gameMode: 'classic',
        karmaMode: true,
        questionCount: settings.questionCount,
      });
    }
  };

  const handleKick = (targetUid: string) => {
    if (kickingUid) return;
    setKickingUid(targetUid);
    onKick(targetUid)
      .catch(() => showError('Çıkarılamadı, tekrar dene'))
      .finally(() => setKickingUid(null));
  };

  const handleLeave = () => {
    onLeave().catch(() => showError('Çıkılamadı, tekrar dene'));
  };

  return (
    <Screen waiting={!isHost}>
      <BackButton label="Çık" onClick={handleLeave} disabled={isLeaving} />

      <RoomCodePanel roomCode={roomCode} isDark={!isHost} />

      <ul
        aria-label="Odadaki oyuncular"
        className="m-0 flex shrink-0 list-none flex-col p-0"
        style={{ gap: 'var(--ui-seat-gap)', marginTop: 'var(--ui-seat-mt)' }}
      >
        {seats.map((seat) => (
          <SeatRow
            key={seat.uid}
            seat={seat}
            isSelf={seat.uid === myUid}
            isHost={seat.uid === room.hostId}
            isDark={!isHost}
            isKicking={kickingUid !== null}
            onKick={
              isHost && seat.uid !== myUid && !seat.player.connected
                ? () => handleKick(seat.uid)
                : undefined
            }
          />
        ))}
        {Array.from({ length: emptySeatCount }, (_, index) => (
          <EmptySeatRow key={`bos-${index}`} />
        ))}
      </ul>

      <div className="flex min-h-[20px] flex-1 items-center justify-center overflow-hidden">
        {error && (
          <p
            role="alert"
            className="truncate text-[15px] leading-[1.2] font-extrabold"
            style={{ color: isHost ? '#7A1A0C' : '#FFB4A6' }}
          >
            {error}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-2">
        {isHost ? (
          <>
            <div
              role="group"
              aria-label="Oyun modu"
              className="ui-tint grid shrink-0 grid-cols-2 items-center gap-1 rounded-[18px] p-1"
              style={{ height: 'var(--ui-setting-h)' }}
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
                    onClick={() => handleModeChange(option.id)}
                    className="game-pressable relative flex h-full cursor-pointer items-center justify-center rounded-[14px] px-2 text-[16px] font-black max-[349px]:text-[14px]"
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

            {isNumericMode ? (
              <ReadOnlySetting label="Tur" value="10 soru • 15 sn" />
            ) : (
              <div
                role="group"
                aria-label="Soru sayısı"
                className="ui-tint grid shrink-0 grid-cols-[auto_1fr_1fr_1fr] items-center gap-1 rounded-[18px] py-1 pr-1 pl-4"
                style={{ height: 'var(--ui-setting-h)' }}
              >
                <span className="ui-optical pr-2.5 text-[17px] font-extrabold">Soru</span>
                {QUESTION_COUNT_OPTIONS.map((count) => {
                  const isSelected = settings.questionCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${count} soru`}
                      onClick={() => {
                        if (!isSelected) saveSettings({ ...settings, questionCount: count });
                      }}
                      className="game-pressable tabular-nums relative flex h-full cursor-pointer items-center justify-center rounded-[14px] text-[20px] font-black after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']"
                      style={
                        isSelected
                          ? { backgroundColor: '#1D1405', color: '#FCC858' }
                          : undefined
                      }
                    >
                      <span className="ui-optical">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setIsSheetOpen(true)}
              className="game-pressable ui-tint flex w-full shrink-0 cursor-pointer items-center gap-3 rounded-[18px] pr-3 pl-4"
              style={{ height: 'var(--ui-setting-h)' }}
            >
              <span className="ui-optical shrink-0 text-[17px] font-extrabold">
                Kategoriler
              </span>
              <span className="min-w-0 flex-1 truncate pt-[2px] text-right text-[18px] leading-[1.25] font-black">
                {categoryText}
              </span>
              <ForwardIcon className="h-5 w-5" />
            </button>
          </>
        ) : (
          <>
            <ReadOnlySetting
              label="Oyun modu"
              value={isNumericMode ? 'Yakın Tahmin' : 'Klasik (4 Şıklı)'}
            />
            <ReadOnlySetting
              label="Soru sayısı"
              value={String(isNumericMode ? NUMERIC_QUESTION_COUNT : settings.questionCount)}
            />
            <ReadOnlySetting label="Kategoriler" value={categoryText} />
          </>
        )}
      </div>

      {isHost ? (
        <MainButton
          onClick={handleStart}
          disabled={!canStart || isLeaving}
          busy={isStarting}
        >
          <span className="ui-optical">
            {isStarting
              ? 'Başlıyor'
              : canStart
                ? 'Başlat'
                : 'En az 2 oyuncu gerekli'}
          </span>
        </MainButton>
      ) : (
        <WaitingForPlayer name={hostName} verb="başlatacak" />
      )}

      {isHost && isSheetOpen && (
        <CategorySheet
          settings={settings}
          gameMode={gameMode}
          onConfirm={handleCategories}
          onClose={() => setIsSheetOpen(false)}
        />
      )}
    </Screen>
  );
}
