import { useRef, type FormEvent } from 'react';
import type { ProfileStatus } from '../../hooks/useProfile';
import { normalizeRoomCode } from '../../lib/roomService';
import type { GameMode } from '../../types/game';
import type { UserRecord } from '../../types/stats';
import { WaitingDotsIcon } from '../game/GameIcons';
import {
  AlertIcon,
  ForwardIcon,
  PersonIcon,
  PlusIcon,
  TrophyIcon,
} from '../ui/AppIcons';
import { Avatar } from '../ui/Avatar';
import { MainButton, Screen } from '../ui/Controls';
import { SoundToggleButton } from '../ui/SoundToggleButton';

const ROOM_CODE_LENGTH = 6;

export interface HomeScreenProps {
  profileStatus: ProfileStatus;
  record: UserRecord | null;
  code: string;
  codeError: string | null;
  createFailed: boolean;
  busy: 'create' | 'join' | null;
  gameMode?: GameMode;
  onGameModeChange?: (mode: GameMode) => void;
  onCodeChange: (code: string) => void;
  onJoin: () => void;
  onCreate: () => void;
  onPlaySolo: () => void;
  onOpenRanking: () => void;
  onOpenProfile: () => void;
  onRetryConnection: () => void;
}

/** Oyundaki süre panelinin büyütülmüş hali; kalan boşluğu doldurur. */
function Poster() {
  return (
    <div
      className="mb-3 flex min-h-[168px] flex-1 flex-col justify-between overflow-hidden rounded-[28px] px-5 pt-[18px] pb-5"
      style={{ background: 'linear-gradient(90deg, #FCC858 73%, #DB9613 73%)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[17px] leading-[1.2] font-extrabold">
          İlk basan
          <br />
          cevaplar
        </p>
        <SoundToggleButton
          className="h-[44px] w-[44px] rounded-[14px]"
          style={{
            backgroundColor: 'rgba(29, 20, 5, 0.12)',
            color: '#1D1405',
          }}
        />
      </div>
      <h1
        className="-ml-[3px] leading-[0.86] font-black tracking-[-0.045em]"
        style={{ fontSize: 'var(--ui-wordmark)', paddingTop: '0.1em' }}
      >
        Bilen
        <br />
        Kazanır
      </h1>
    </div>
  );
}

function describeProfile(
  status: ProfileStatus,
  record: UserRecord | null,
): { title: string; subtitle: string } {
  if (status === 'ready' && record) {
    const played = record.stats.multiplayerPlayed + record.stats.soloPlayed;
    return {
      title: record.profile.displayName,
      subtitle:
        played > 0
          ? `${record.stats.multiplayerWins} galibiyet, ${played} oyun`
          : 'Henüz oyun yok',
    };
  }
  if (status === 'missing') {
    return { title: 'Profil oluştur', subtitle: 'Ad ve avatar seç' };
  }
  if (status === 'error') {
    return { title: 'Bağlantı yok', subtitle: 'Tekrar denemek için dokun' };
  }
  return { title: 'Yükleniyor', subtitle: 'Profilin getiriliyor' };
}

function ProfilePanel({
  status,
  record,
  disabled,
  onOpenProfile,
  onRetryConnection,
}: {
  status: ProfileStatus;
  record: UserRecord | null;
  disabled: boolean;
  onOpenProfile: () => void;
  onRetryConnection: () => void;
}) {
  const { title, subtitle } = describeProfile(status, record);

  return (
    <button
      type="button"
      disabled={disabled || status === 'loading'}
      onClick={status === 'error' ? onRetryConnection : onOpenProfile}
      className="game-pressable flex w-full shrink-0 cursor-pointer items-center gap-4 rounded-[26px] pr-3.5 pl-4 text-left max-[349px]:gap-3 disabled:cursor-default"
      style={{ height: 'var(--ui-profile-h)', backgroundColor: 'var(--ui-panel)' }}
    >
      {status === 'ready' && record ? (
        <Avatar avatarId={record.profile.avatarId} size="var(--ui-profile-avatar)" />
      ) : (
        <span
          className="flex shrink-0 items-center justify-center rounded-[16px]"
          style={{
            width: 'var(--ui-profile-avatar)',
            height: 'var(--ui-profile-avatar)',
            boxShadow: 'inset 0 0 0 1.5px rgb(var(--ui-ink-rgb) / 0.45)',
          }}
        >
          {status === 'missing' && <PlusIcon className="h-7 w-7" />}
          {status === 'error' && <AlertIcon className="h-7 w-7" />}
          {status === 'loading' && <WaitingDotsIcon className="h-[6px] w-[26px]" />}
        </span>
      )}

      <span className="min-w-0 flex-1" aria-live="polite">
        <span
          className="block truncate leading-[1.15] font-black"
          style={{ fontSize: 'min(var(--ui-profile-name), 7.2vw)' }}
        >
          {title}
        </span>
        <span className="mt-0.5 block truncate text-[15px] leading-[1.2] font-bold opacity-85">
          {subtitle}
        </span>
      </span>
      {(status === 'ready' || status === 'missing') && (
        <ForwardIcon className="h-5 w-5" />
      )}
    </button>
  );
}

function HomeTile({
  icon,
  title,
  subtitle,
  disabled,
  onClick,
}: {
  icon: 'solo' | 'ranking';
  title: string;
  subtitle: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="game-pressable flex min-w-0 cursor-pointer items-center gap-2.5 rounded-[20px] px-3.5 text-left disabled:cursor-default max-[349px]:gap-2 max-[349px]:px-2.5"
      style={{ height: 'var(--ui-tile-h)', backgroundColor: 'var(--ui-panel)' }}
    >
      {icon === 'solo' ? <PersonIcon /> : <TrophyIcon />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] leading-[1.2] font-black max-[349px]:text-[15px]">
          {title}
        </span>
        <span className="block truncate text-[14px] leading-[1.2] font-bold opacity-85">
          {subtitle}
        </span>
      </span>
    </button>
  );
}

export function HomeScreen({
  profileStatus,
  record,
  code,
  codeError,
  createFailed,
  busy,
  gameMode = 'classic',
  onGameModeChange,
  onCodeChange,
  onJoin,
  onCreate,
  onPlaySolo,
  onOpenRanking,
  onOpenProfile,
  onRetryConnection,
}: HomeScreenProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isBusy = busy !== null;
  const canAct =
    (profileStatus === 'ready' || profileStatus === 'missing') && !isBusy;
  const canJoin = canAct && code.length === ROOM_CODE_LENGTH;

  let codeLabelClass = 'sr-only';
  if (codeError) {
    codeLabelClass =
      'flex items-center gap-[5px] text-[14px] leading-[1.2] font-extrabold whitespace-nowrap text-[#A82E1C]';
  } else if (code) {
    codeLabelClass = 'text-[14px] leading-[1.2] font-bold opacity-85';
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canJoin) return;
    inputRef.current?.blur();
    onJoin();
  };

  return (
    <Screen>
      <Poster />

      <div className="flex shrink-0 flex-col gap-2">
        <ProfilePanel
          status={profileStatus}
          record={record}
          disabled={isBusy}
          onOpenProfile={onOpenProfile}
          onRetryConnection={onRetryConnection}
        />

        <form
          onSubmit={handleSubmit}
          className="ui-field flex shrink-0 items-center gap-2 rounded-[24px] pr-2 pl-[18px]"
          style={{
            height: 'var(--ui-code-h)',
            backgroundColor: '#FFFBF1',
            color: '#1D1405',
            boxShadow: '0 1px 2px rgba(74, 44, 0, 0.22)',
          }}
        >
          <label className="flex h-full min-w-0 flex-1 cursor-text flex-col justify-center">
            <span className={codeLabelClass} role={codeError ? 'alert' : undefined}>
              {codeError && <AlertIcon className="h-4 w-4" strokeWidth={2.8} />}
              {codeError ?? 'Oda kodu'}
            </span>
            {/* maxLength yok: "KTR 4M7" yapıştırılınca boşluk kodun son harfini kesmesin */}
            <input
              ref={inputRef}
              value={code}
              onChange={(event) =>
                onCodeChange(
                  normalizeRoomCode(event.target.value).slice(0, ROOM_CODE_LENGTH),
                )
              }
              disabled={isBusy}
              placeholder="Oda kodunu yaz"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              className={`w-full min-w-0 bg-transparent p-0 pt-[3px] placeholder:text-[#1D1405] placeholder:opacity-80 ${
                code
                  ? 'h-[34px] text-[28px] leading-none font-black tracking-[0.08em]'
                  : 'h-[44px] text-[20px] font-extrabold'
              }`}
            />
          </label>
          <button
            type="submit"
            disabled={!canJoin}
            aria-busy={busy === 'join' || undefined}
            className="game-pressable flex shrink-0 cursor-pointer items-center justify-center rounded-[18px] px-[22px] text-[20px] font-black disabled:cursor-default"
            style={{
              height: 'calc(var(--ui-code-h) - 16px)',
              backgroundColor: canJoin ? '#1D1405' : 'rgba(29, 20, 5, 0.1)',
              color: canJoin ? '#FCC858' : 'rgba(29, 20, 5, 0.72)',
            }}
          >
            {busy === 'join' ? (
              <>
                <WaitingDotsIcon className="h-[8px] w-[35px]" />
                <span className="sr-only">Katılınıyor</span>
              </>
            ) : (
              <span className="ui-optical">Katıl</span>
            )}
          </button>
        </form>

        <div className="grid grid-cols-2 gap-2">
          <HomeTile
            icon="solo"
            title="Tek başına"
            subtitle={gameMode === 'numeric' ? 'Yakın Tahmin' : 'Rekor kır'}
            disabled={!canAct}
            onClick={onPlaySolo}
          />
          <HomeTile
            icon="ranking"
            title="Sıralama"
            subtitle="Kim önde"
            disabled={!canAct}
            onClick={onOpenRanking}
          />
        </div>

        {onGameModeChange && (
          <div
            role="group"
            aria-label="Oyun modu seçimi"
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
                  disabled={isBusy}
                  onClick={() => onGameModeChange(option.id)}
                  className="game-pressable flex h-full cursor-pointer items-center justify-center rounded-[14px] px-2 text-[16px] font-black disabled:cursor-default max-[349px]:text-[14px]"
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
      </div>

      <MainButton
        onClick={onCreate}
        disabled={!canAct}
        busy={busy === 'create'}
        smallText={createFailed}
      >
        <span className="ui-optical">
          {busy === 'create'
            ? 'Oda kuruluyor'
            : createFailed
              ? 'Oda kurulamadı, tekrar dene'
              : gameMode === 'numeric'
                ? 'Yakın Tahmin kur'
                : 'Oda kur'}
        </span>
      </MainButton>
    </Screen>
  );
}
