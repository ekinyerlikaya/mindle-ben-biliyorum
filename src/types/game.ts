import type { AvatarId } from './avatar';
import type { NumericCategoryId } from './numericQuestion';
import type { CategoryId } from './question';

export const ROOM_SLOTS = ['s1', 's2', 's3', 's4'] as const;
export type RoomSlotKey = (typeof ROOM_SLOTS)[number];
export const MAX_ROOM_PLAYERS = ROOM_SLOTS.length;

export const QUESTION_COUNT_OPTIONS = [10, 15, 20] as const;
export type QuestionCountOption = (typeof QUESTION_COUNT_OPTIONS)[number];

export const BUZZ_DURATION_MS = 10_000;
export const ANSWER_DURATION_MS = 5_000;
export const REVEAL_DURATION_MS = 3_000;
export const SOLO_QUESTION_DURATION_MS = 15_000;

/** Yakın Tahmin (Sayısal) modu sabitleri */
export const NUMERIC_QUESTION_COUNT = 10;
export const NUMERIC_QUESTION_DURATION_MS = 15_000;
export const NUMERIC_HOST_TIMEOUT_MS = 15_800;
export const NUMERIC_REVEAL_DURATION_MS = 5_500;
export const NUMERIC_MAX_DIGITS = 9;
export const NUMERIC_FIRST_POINTS = 100;
export const NUMERIC_SECOND_POINTS = 50;
export const NUMERIC_EXACT_BONUS_POINTS = 50;
export const SOLO_NUMERIC_EXACT_POINTS = 150;
export const SOLO_NUMERIC_CLOSE_POINTS = 100;
export const SOLO_NUMERIC_NEAR_POINTS = 50;

/** Yalnızca ağ gecikmesi toleransı için kurucu zaman aşımı sınırları (ekran 10 ve 5 sn kalır) */
export const BUZZ_HOST_TIMEOUT_MS = 11_500;
export const ANSWER_HOST_TIMEOUT_MS = 6_500;

export const SOLO_INITIAL_LIVES = 3;
export const CORRECT_BASE_POINTS = 100;
export const MAX_SPEED_BONUS_POINTS = 50;
export const WRONG_ANSWER_PENALTY = -50;
export const SOLO_CORRECT_POINTS = 100;

export type GameMode = 'classic' | 'numeric';
export type OptionIndex = 0 | 1 | 2 | 3;
export type RoomStatus = 'lobby' | 'playing' | 'golden' | 'finished';
export type QuestionPhase = 'buzzing' | 'answering' | 'guessing' | 'reveal';

export interface RoomSettings {
  gameMode?: GameMode;
  categories?: CategoryId[];
  numericCategories?: NumericCategoryId[];
  karmaMode: boolean;
  questionCount: QuestionCountOption;
}

export interface NumericRoundPlayerResult {
  uid: string;
  guess: number | null;
  signedDiff: number | null;
  absDiff: number | null;
  isExact: boolean;
  rank: number | null;
  pointsDelta: number;
}

export interface RoomPlayer {
  name: string;
  avatarId?: AvatarId;
  score: number;
  correctCount: number;
  wrongCount: number;
  connected: boolean;
  joinedAt: number;
}

export interface ActiveBuzz {
  playerId: string;
  buzzedAt: number;
  selectedOption?: OptionIndex;
}

export interface QuestionLastResult {
  playerId?: string;
  selectedOption?: OptionIndex;
  isCorrect: boolean;
  pointsDelta: number;
  reason: 'correct' | 'wrong' | 'answer_timeout' | 'buzz_timeout' | 'all_eliminated';
}

export interface CurrentQuestionState {
  index: number;
  questionId: string;
  phase: QuestionPhase;
  roundNumber: number;
  /** Sunucu zaman damgası (ms). Basma bitişi: (reopenedAt ?? openedAt) + BUZZ_DURATION_MS */
  openedAt: number;
  /** Yanlış cevap sonrası sorunun tekrar açıldığı sunucu zaman damgası (ms). Varsa 10 sn basma süresi ve hız bonusu buradan hesaplanır. Yeni soruya geçerken currentQuestion bütünüyle yeniden yazılır, eski reopenedAt yeni soruya taşınmaz. */
  reopenedAt?: number;
  /** Sunucu zaman damgası (ms). Tur geçişi: revealedAt + REVEAL_DURATION_MS */
  revealedAt?: number;
  activeBuzz?: ActiveBuzz;
  eliminatedPlayers?: Record<string, true>;
  absentPlayers?: Record<string, true>;
  eligiblePlayers?: Record<string, true>;
  playerAnswers?: Record<string, OptionIndex>;
  lastResult?: QuestionLastResult;
  numericResults?: NumericRoundPlayerResult[];
}

export interface RoomState {
  status: RoomStatus;
  hostId: string;
  matchId?: string;
  createdAt: number;
  settings: RoomSettings;
  slots?: Partial<Record<RoomSlotKey, string>>;
  winnerId?: string;
  questionIds?: string[];
  usedQuestionIds?: Record<string, true>;
  players?: Record<string, RoomPlayer>;
  currentQuestion?: CurrentQuestionState;
}
