import { useRef, useState } from 'react';
import { AVATARS, pickRandomAvatarId } from '../../data/avatars';
import type { AvatarId } from '../../types/avatar';
import { TickIcon } from '../ui/AppIcons';
import { Avatar } from '../ui/Avatar';
import { BackButton, MainButton, Screen } from '../ui/Controls';

const MAX_NAME_LENGTH = 24;

export interface ProfileEditScreenProps {
  /** Boşsa ilk açılıştır: avatar rastgele seçilir, geri düğmesi "Ana sayfa" olur. */
  initial: { displayName: string; avatarId: AvatarId } | null;
  onSave: (params: { displayName: string; avatarId: AvatarId }) => Promise<void>;
  onCancel: () => void;
}

export function ProfileEditScreen({
  initial,
  onSave,
  onCancel,
}: ProfileEditScreenProps) {
  const [displayName, setDisplayName] = useState(initial?.displayName ?? '');
  const [avatarId, setAvatarId] = useState<AvatarId>(
    () => initial?.avatarId ?? pickRandomAvatarId(),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const savingRef = useRef(false);

  const isNameEmpty = displayName.trim().length === 0;

  let buttonLabel = 'Kaydet';
  if (isSaving) {
    buttonLabel = 'Kaydediliyor';
  } else if (isNameEmpty) {
    buttonLabel = 'Önce adını yaz';
  } else if (hasFailed) {
    buttonLabel = 'Kaydedilemedi, tekrar dene';
  }

  const handleSave = () => {
    if (savingRef.current || isNameEmpty) return;
    savingRef.current = true;
    setIsSaving(true);
    setHasFailed(false);
    // Başarıda ekranı üst bileşen kapatır; hatada yazılanlar ekranda kalır
    onSave({ displayName, avatarId }).catch(() => {
      savingRef.current = false;
      setIsSaving(false);
      setHasFailed(true);
    });
  };

  return (
    <Screen>
      <BackButton
        label={initial ? 'Vazgeç' : 'Ana sayfa'}
        onClick={onCancel}
        disabled={isSaving}
      />

      <div
        className="mt-1 flex shrink-0 items-center gap-[18px] rounded-[28px] pr-4 pl-5"
        style={{
          backgroundColor: 'var(--ui-panel)',
          paddingTop: 'var(--ui-card-pad)',
          paddingBottom: 'var(--ui-card-pad)',
        }}
      >
        <Avatar avatarId={avatarId} size="var(--ui-big-avatar)" />
        <div className="min-w-0 flex-1">
          <div className="mb-[5px] flex justify-between text-[15px] leading-[1.2] font-bold">
            <label htmlFor="profil-adi">Adın</label>
            <span className="tabular-nums" aria-hidden="true">
              {displayName.length}/{MAX_NAME_LENGTH}
            </span>
          </div>
          <input
            id="profil-adi"
            value={displayName}
            maxLength={MAX_NAME_LENGTH}
            disabled={isSaving}
            placeholder="Adını yaz"
            autoComplete="nickname"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            onChange={(event) => setDisplayName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
            className="h-[58px] w-full min-w-0 rounded-[18px] px-4 pt-[3px] text-[26px] font-black shadow-[inset_0_0_0_2.5px_#1D1405] placeholder:text-[#1D1405] placeholder:opacity-55 focus:outline-3 focus:outline-offset-2 focus:outline-[#1D1405]"
            style={{ backgroundColor: '#FFFBF1', color: '#1D1405' }}
          />
        </div>
      </div>

      <fieldset className="m-0 min-w-0 shrink-0 border-0 p-0" disabled={isSaving}>
        <legend
          className="px-1 pb-3 text-[22px] leading-[1.1] font-black"
          style={{ paddingTop: 'var(--ui-pick-mt)' }}
        >
          Avatarını seç
        </legend>
        <div className="grid grid-cols-4 gap-2">
          {AVATARS.map((avatar) => {
            const isSelected = avatar.id === avatarId;
            return (
              <label
                key={avatar.id}
                className={`game-pressable relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[22px] px-0.5 text-center text-[14px] leading-[1.1] font-extrabold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#1D1405] ${
                  isSelected ? '' : 'ui-tint-soft'
                }`}
                style={{
                  height: 'var(--ui-pick-h)',
                  ...(isSelected
                    ? { backgroundColor: '#1D1405', color: '#FCC858' }
                    : {}),
                }}
              >
                <input
                  type="radio"
                  name="avatar"
                  value={avatar.id}
                  checked={isSelected}
                  onChange={() => setAvatarId(avatar.id)}
                  className="sr-only"
                />
                {isSelected && (
                  <span
                    className="absolute top-[6px] right-[6px] flex h-[22px] w-[22px] items-center justify-center rounded-[8px]"
                    style={{ backgroundColor: '#FCC858', color: '#1D1405' }}
                  >
                    <TickIcon className="h-[14px] w-[14px]" strokeWidth={3.6} />
                  </span>
                )}
                <Avatar
                  avatarId={avatar.id}
                  size="var(--ui-pick-avatar)"
                  onDark={isSelected}
                />
                {avatar.name}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="min-h-0 flex-1" />

      <MainButton
        onClick={handleSave}
        disabled={isNameEmpty}
        busy={isSaving}
        smallText={hasFailed}
      >
        <span className="ui-optical" aria-live="polite">
          {buttonLabel}
        </span>
      </MainButton>
    </Screen>
  );
}
