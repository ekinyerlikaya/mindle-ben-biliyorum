import type { ReactNode } from 'react';
import { resolveAvatarId } from '../../data/avatars';
import type { AvatarId } from '../../types/avatar';

const AMBER = '#F3AE24';
const COCOA = '#2A1D08';
const CREAM = '#FFF6E2';

const ARTWORK: Record<AvatarId, { ground: string; shapes: ReactNode }> = {
  ufuk: {
    ground: COCOA,
    shapes: (
      <>
        <path d="M7 31a17 17 0 0 1 34 0z" fill={AMBER} />
        <rect y="31" width="48" height="17" fill={CREAM} />
      </>
    ),
  },
  tutulma: {
    ground: CREAM,
    shapes: (
      <>
        <circle cx="29" cy="24" r="15" fill={AMBER} />
        <circle cx="20.5" cy="24" r="15" fill={COCOA} />
      </>
    ),
  },
  huzme: {
    ground: COCOA,
    shapes: (
      <>
        <path d="M0 24L48 0v48z" fill={AMBER} />
        <path d="M0 24l48-8.5v17z" fill={CREAM} />
      </>
    ),
  },
  dalga: {
    ground: CREAM,
    shapes: (
      <>
        <path d="M0 6a42 42 0 0 1 42 42H0z" fill={COCOA} />
        <path d="M0 18a30 30 0 0 1 30 30H0z" fill={CREAM} />
        <path d="M0 30a18 18 0 0 1 18 18H0z" fill={AMBER} />
      </>
    ),
  },
  prizma: {
    ground: COCOA,
    shapes: (
      <>
        <path d="M24 8v32H5.5z" fill={CREAM} />
        <path d="M24 8v32h18.5z" fill={AMBER} />
      </>
    ),
  },
  kadran: {
    ground: CREAM,
    shapes: (
      <>
        <circle cx="24" cy="24" r="17" fill={COCOA} />
        <path d="M24 24V7a17 17 0 0 1 17 17z" fill={AMBER} />
      </>
    ),
  },
  basamak: {
    ground: COCOA,
    shapes: (
      <>
        <path d="M0 48V35h12V25h12V15h12v33z" fill={CREAM} />
        <rect x="36" y="5" width="12" height="43" fill={AMBER} />
      </>
    ),
  },
  kesit: {
    ground: CREAM,
    shapes: (
      <>
        <path d="M24 5v28a14 14 0 0 1 0-28z" fill={COCOA} />
        <path d="M24 15v28a14 14 0 0 0 0-28z" fill={AMBER} />
      </>
    ),
  },
};

/**
 * Oyuncu amblemi. Ad her zaman yanında yazdığı için ekran okuyucuya ayrıca okunmaz.
 */
export function Avatar({
  avatarId,
  size,
  onDark = false,
  className = '',
}: {
  avatarId: unknown;
  /** CSS uzunluğu, ör. "var(--ui-seat-avatar)" */
  size: string;
  onDark?: boolean;
  className?: string;
}) {
  const art = ARTWORK[resolveAvatarId(avatarId)];

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className={`block shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: '27%',
        boxShadow: onDark
          ? '0 0 0 1px rgba(255, 246, 226, 0.24)'
          : '0 0 0 1px rgba(42, 29, 8, 0.1)',
      }}
    >
      <rect width="48" height="48" fill={art.ground} />
      {art.shapes}
    </svg>
  );
}
