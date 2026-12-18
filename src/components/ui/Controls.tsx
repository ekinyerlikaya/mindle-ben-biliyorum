import type { CSSProperties, ReactNode } from 'react';
import { useThemeColor } from '../../hooks/useThemeColor';
import { useNativeBackHandler } from '../../native/nativeBack';
import { WaitingDotsIcon } from '../game/GameIcons';
import { BackIcon } from './AppIcons';

const AMBER_BG = '#F3AE24';
const AMBER_INK = '#1D1405';
const WAITING_BG = '#2B2C2F';
const WAITING_INK = '#F4F2ED';

/** Oyun ekranıyla aynı kapsayıcı: tüm ekran tek renk, içerik en fazla 430 px. */
export function Screen({
  waiting = false,
  children,
}: {
  waiting?: boolean;
  children: ReactNode;
}) {
  const background = waiting ? WAITING_BG : AMBER_BG;
  useThemeColor(background);

  return (
    <main
      className={`game-viewport ui-screen ${waiting ? 'ui-waiting' : ''}`}
      style={{
        backgroundColor: background,
        color: waiting ? WAITING_INK : AMBER_INK,
      }}
    >
      <div className="mx-auto flex h-full w-full max-w-[430px] flex-col">{children}</div>
    </main>
  );
}

export function BackButton({
  label,
  onClick,
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  useNativeBackHandler(() => {
    if (!disabled) onClick();
  });

  return (
    <div className="flex h-[48px] shrink-0 items-center">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="game-pressable ui-tint flex h-[44px] cursor-pointer items-center gap-2 rounded-[22px] pr-3.5 pl-2.5 text-[16px] font-extrabold disabled:cursor-default"
      >
        <BackIcon className="h-5 w-5" />
        <span className="ui-optical">{label}</span>
      </button>
    </div>
  );
}

/**
 * Ekranın altındaki ana düğme; oyundaki "Cevapla" ile aynı yerde ve aynı boyutta durur.
 * smallText: hata ve bilgi cümleleri için küçük yazı.
 */
export function MainButton({
  children,
  onClick,
  disabled = false,
  busy = false,
  smallText = false,
  onDark = false,
  style,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  busy?: boolean;
  smallText?: boolean;
  /** Gri ekranlarda açık renkli düğme */
  onDark?: boolean;
  style?: CSSProperties;
}) {
  const passive = disabled || busy;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={passive}
      aria-busy={busy || undefined}
      className="game-pressable flex w-full shrink-0 cursor-pointer items-center justify-center gap-3.5 rounded-[28px] px-4 font-black disabled:cursor-default"
      style={{
        height: 'var(--game-buzzer-h)',
        marginTop: 'var(--game-buzzer-mt)',
        fontSize: passive || smallText ? 'min(22px, 5.6vw)' : 'var(--game-buzzer-font)',
        ...(passive
          ? {
              backgroundColor: 'var(--ui-panel-deep)',
              color: 'rgb(var(--ui-ink-rgb) / 0.82)',
              boxShadow: 'inset 0 0 0 1.5px rgb(var(--ui-ink-rgb) / 0.16)',
            }
          : onDark
            ? { backgroundColor: WAITING_INK, color: '#1D1E20' }
            : {
              backgroundColor: '#1D1405',
              backgroundImage: 'linear-gradient(180deg, #33260F 0%, #1A1204 100%)',
              color: '#FCC858',
              boxShadow: '0 6px 14px -6px rgba(74, 44, 0, 0.5)',
            }),
        ...style,
      }}
    >
      {busy && <WaitingDotsIcon className="h-[8px] w-[35px] shrink-0" />}
      {children}
    </button>
  );
}

/** Düğmenin yerinde duran "Ece başlatacak" bilgisi; uzun adda yalnızca ad kısalır. */
export function WaitingForPlayer({ name, verb }: { name: string; verb: string }) {
  return (
    <div
      role="status"
      className="flex w-full shrink-0 items-center justify-center gap-3.5 rounded-[28px] px-5 text-[22px] font-black"
      style={{
        height: 'var(--game-buzzer-h)',
        marginTop: 'var(--game-buzzer-mt)',
        backgroundColor: 'var(--ui-panel-deep)',
        color: 'rgb(var(--ui-ink-rgb) / 0.85)',
        boxShadow: 'inset 0 0 0 1.5px rgb(var(--ui-ink-rgb) / 0.16)',
      }}
    >
      <WaitingDotsIcon className="h-[8px] w-[35px] shrink-0" />
      <span className="flex min-w-0 gap-[0.26em] pt-[2px] leading-[1.25]">
        <span className="min-w-0 truncate">{name}</span>
        <span className="shrink-0">{verb}</span>
      </span>
    </div>
  );
}

/** Sonuç ekranlarında ana düğmenin üstünde çıkan kayıt hatası satırı. */
export function SaveFailedNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="mt-2 flex h-[44px] shrink-0 items-center justify-between gap-3 pl-3 max-[349px]:gap-2 max-[349px]:pl-1"
    >
      <span className="ui-optical min-w-0 truncate text-[16px] font-extrabold max-[349px]:text-[14px]">
        Sonuç kaydedilemedi
      </span>
      <button
        type="button"
        onClick={onRetry}
        className="game-pressable ui-tint flex h-[44px] shrink-0 cursor-pointer items-center rounded-[16px] px-4 text-[16px] font-black"
      >
        <span className="ui-optical">Tekrar dene</span>
      </button>
    </div>
  );
}

/** Koyu dolgu seçili sekmeyi gösterir; liste panelId ile bağlanır. */
export function Tabs<Id extends string>({
  label,
  items,
  selected,
  panelId,
  onSelect,
}: {
  label: string;
  items: readonly { id: Id; label: string }[];
  selected: Id;
  panelId: string;
  onSelect: (id: Id) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="ui-tint mb-2.5 grid shrink-0 auto-cols-fr grid-flow-col gap-1 rounded-[20px] p-1"
      style={{ marginTop: 'var(--ui-tab-mt)' }}
    >
      {items.map((item) => {
        const isSelected = item.id === selected;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`sekme-${item.id}`}
            aria-selected={isSelected}
            aria-controls={panelId}
            onClick={() => onSelect(item.id)}
            className="game-pressable flex cursor-pointer items-center justify-center rounded-[16px] text-[18px] font-black"
            style={{
              height: 'var(--ui-tab-h)',
              ...(isSelected ? { backgroundColor: '#1D1405', color: '#FCC858' } : {}),
            }}
          >
            <span className="ui-optical">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Liste alanında boş veya hata durumu. */
export function CenteredNote({
  title,
  subtitle,
  onRetry,
}: {
  title: string;
  subtitle?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex min-h-[120px] flex-1 flex-col items-center justify-center gap-1.5 text-center">
      <p className="text-[22px] leading-[1.15] font-black">{title}</p>
      {subtitle && (
        <p className="text-[16px] leading-[1.25] font-bold opacity-85">{subtitle}</p>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="game-pressable mt-2 flex h-[48px] cursor-pointer items-center rounded-[16px] px-5 text-[17px] font-black"
          style={{ backgroundColor: '#1D1405', color: '#FCC858' }}
        >
          <span className="ui-optical">Tekrar dene</span>
        </button>
      )}
    </div>
  );
}

/** Ortada tek mesaj gösteren bekleme / hata ekranı. */
export function MessageScreen({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <Screen waiting>
      <div
        role="status"
        className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center"
      >
        <h1 className="text-[30px] leading-[1.1] font-black">{title}</h1>
        {subtitle && (
          <p className="text-[17px] leading-[1.3] font-bold opacity-85">{subtitle}</p>
        )}
      </div>
      {actionLabel && (
        <MainButton onClick={onAction} onDark>
          <span className="ui-optical">{actionLabel}</span>
        </MainButton>
      )}
    </Screen>
  );
}
