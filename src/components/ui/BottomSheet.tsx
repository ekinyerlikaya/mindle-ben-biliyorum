import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useNativeBackHandler } from '../../native/nativeBack';

const EXIT_DURATION_MS = 200;

/**
 * Alttan açılan pencere. Dışına dokunmak veya Escape kapatır.
 * İçerik close ile kapanışı başlatır; isClosing sürerken yeni seçim alınmamalıdır.
 */
export function BottomSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: (sheet: { close: () => void; isClosing: boolean }) => ReactNode;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      dialog?.close();
    };
  }, []);

  const closeAnimated = useCallback(() => {
    if (closeTimerRef.current !== null) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(onClose, EXIT_DURATION_MS);
  }, [onClose]);

  useNativeBackHandler(closeAnimated);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-closing={isClosing ? 'true' : undefined}
      className="ui-sheet-dialog"
      onCancel={(event) => {
        event.preventDefault();
        closeAnimated();
      }}
      onClose={() => {
        // Tarayıcı pencereyi kendisi kapattıysa durum ekranda asılı kalmasın
        if (!dialogRef.current?.open) onClose();
      }}
    >
      <div className="flex h-full flex-col justify-end">
        <div
          aria-hidden="true"
          className="ui-sheet-backdrop absolute inset-0"
          onClick={closeAnimated}
        />
        <div
          className="ui-sheet ui-scroll relative mx-auto w-full max-w-[462px] rounded-t-[34px] px-4 pt-[22px]"
          style={{
            maxHeight: 'calc(100dvh - 24px)',
            backgroundColor: '#FFFBF1',
            paddingBottom:
              'max(var(--game-viewport-pb), env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px))',
          }}
        >
          <h2 id={titleId} className="px-1 pb-3 text-[26px] leading-[1.1] font-black">
            {title}
          </h2>
          {children({ close: closeAnimated, isClosing })}
        </div>
      </div>
    </dialog>
  );
}
