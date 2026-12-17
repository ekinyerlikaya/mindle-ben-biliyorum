import { useState } from 'react';
import { CATEGORIES } from '../../data/categories';
import { NUMERIC_CATEGORIES } from '../../data/numericQuestions';
import type { GameMode, RoomSettings } from '../../types/game';
import type { NumericCategoryId } from '../../types/numericQuestion';
import type { CategoryId } from '../../types/question';
import { TickIcon } from '../ui/AppIcons';
import { BottomSheet } from '../ui/BottomSheet';
import { MainButton } from '../ui/Controls';

export type CategorySelection = Pick<
  RoomSettings,
  'karmaMode' | 'categories' | 'numericCategories'
>;

function CheckRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onToggle}
      className="game-pressable flex w-full shrink-0 cursor-pointer items-center gap-3 rounded-[18px] pr-3.5 pl-[11px] text-left"
      style={{
        height: description ? 'var(--ui-sheet-karma-h)' : 'var(--ui-sheet-row-h)',
        marginBottom: description ? '10px' : 'var(--ui-sheet-gap)',
        backgroundColor: checked ? '#F3AE24' : 'rgba(29, 20, 5, 0.06)',
      }}
    >
      <span
        className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px]"
        style={
          checked
            ? { backgroundColor: '#1D1405', color: '#FCC858' }
            : { boxShadow: 'inset 0 0 0 2px rgba(29, 20, 5, 0.4)' }
        }
      >
        {checked && <TickIcon className="h-[18px] w-[18px]" strokeWidth={3.4} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate pt-[2px] text-[18px] leading-[1.25] font-extrabold max-[374px]:text-[17px] max-[349px]:text-[14px]">
          {label}
        </span>
        {description && (
          <span className="block truncate text-[14px] leading-[1.2] font-bold opacity-85">
            {description}
          </span>
        )}
      </span>
    </button>
  );
}

/** Seçim yalnızca alttaki düğmeyle kaydedilir; dışına dokunmak veya Escape kaydetmeden kapatır. */
export function CategorySheet({
  settings,
  gameMode = 'classic',
  onConfirm,
  onClose,
}: {
  settings: CategorySelection;
  gameMode?: GameMode;
  onConfirm: (selection: CategorySelection) => void;
  onClose: () => void;
}) {
  const isNumeric = gameMode === 'numeric';
  const [karmaMode, setKarmaMode] = useState(settings.karmaMode);
  const [selectedClassic, setSelectedClassic] = useState<readonly CategoryId[]>(
    settings.karmaMode ? [] : (settings.categories ?? []),
  );
  const [selectedNumeric, setSelectedNumeric] = useState<readonly NumericCategoryId[]>(
    settings.karmaMode ? [] : (settings.numericCategories ?? []),
  );

  const selectedCount = isNumeric ? selectedNumeric.length : selectedClassic.length;

  const toggleKarma = () => {
    setSelectedClassic([]);
    setSelectedNumeric([]);
    setKarmaMode((previous) => !previous);
  };

  const toggleClassicCategory = (id: CategoryId) => {
    setKarmaMode(false);
    setSelectedClassic((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const toggleNumericCategory = (id: NumericCategoryId) => {
    setKarmaMode(false);
    setSelectedNumeric((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id],
    );
  };

  const isEmpty = !karmaMode && selectedCount === 0;
  let buttonLabel = `${selectedCount} kategoriyle devam et`;
  if (karmaMode) {
    buttonLabel = 'Karma ile devam et';
  } else if (isEmpty) {
    buttonLabel = 'En az 1 kategori seç';
  }

  const confirm = () => {
    if (karmaMode) {
      onConfirm({ karmaMode: true });
      return;
    }
    if (isNumeric) {
      onConfirm({
        karmaMode: false,
        numericCategories: NUMERIC_CATEGORIES.map((category) => category.id).filter(
          (id) => selectedNumeric.includes(id),
        ),
      });
      return;
    }
    onConfirm({
      karmaMode: false,
      // Dokunma sırası değil, ekrandaki sıra kaydedilir
      categories: CATEGORIES.map((category) => category.id).filter((id) =>
        selectedClassic.includes(id),
      ),
    });
  };

  return (
    <BottomSheet title="Kategoriler" onClose={onClose}>
      {({ close, isClosing }) => (
        <>
          <CheckRow
            label="Karma"
            description={
              isNumeric
                ? 'Altı kategoriden karışık sorar'
                : 'Beş kategoriden karışık sorar'
            }
            checked={karmaMode}
            onToggle={toggleKarma}
          />
          {isNumeric
            ? NUMERIC_CATEGORIES.map((category) => (
                <CheckRow
                  key={category.id}
                  label={category.name}
                  checked={selectedNumeric.includes(category.id)}
                  onToggle={() => toggleNumericCategory(category.id)}
                />
              ))
            : CATEGORIES.map((category) => (
                <CheckRow
                  key={category.id}
                  label={category.name}
                  checked={selectedClassic.includes(category.id)}
                  onToggle={() => toggleClassicCategory(category.id)}
                />
              ))}

          <MainButton
            onClick={() => {
              if (isClosing) return;
              confirm();
              close();
            }}
            disabled={isEmpty}
            style={{
              height: 'var(--ui-sheet-button-h)',
              marginTop: '10px',
              borderRadius: '24px',
              fontSize: 'min(var(--ui-sheet-button-font), 6.4vw)',
            }}
          >
            <span className="ui-optical">{buttonLabel}</span>
          </MainButton>
        </>
      )}
    </BottomSheet>
  );
}
