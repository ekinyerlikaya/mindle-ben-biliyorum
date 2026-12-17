import { useEffect, useState, type CSSProperties } from 'react';
import {
  isSoundMuted,
  subscribeSoundMuted,
  toggleSoundMuted,
} from '../../lib/soundService';

export function SoundToggleButton({
  className = '',
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  const [muted, setMuted] = useState<boolean>(isSoundMuted);

  useEffect(() => subscribeSoundMuted(setMuted), []);

  return (
    <button
      type="button"
      onClick={() => toggleSoundMuted()}
      aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
      aria-pressed={muted}
      className={`game-pressable flex shrink-0 cursor-pointer items-center justify-center ${className}`}
      style={style}
    >
      {muted ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-[20px] w-[20px]"
        >
          <path d="M11 5L6 9H3v6h3l5 4V5z" />
          <path d="M22 9l-6 6" />
          <path d="M16 9l6 6" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-[20px] w-[20px]"
        >
          <path d="M11 5L6 9H3v6h3l5 4V5z" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
      )}
    </button>
  );
}
