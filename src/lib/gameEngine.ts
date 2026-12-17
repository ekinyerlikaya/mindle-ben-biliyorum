import {
  ANSWER_DURATION_MS,
  BUZZ_DURATION_MS,
  CORRECT_BASE_POINTS,
  MAX_SPEED_BONUS_POINTS,
  REVEAL_DURATION_MS,
  SOLO_CORRECT_POINTS,
  SOLO_INITIAL_LIVES,
  WRONG_ANSWER_PENALTY,
  type CurrentQuestionState,
  type OptionIndex,
  type QuestionCountOption,
  type RoomPlayer,
  type RoomState,
} from '../types/game';
import type { CategoryId, Question } from '../types/question';

export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Seçili kategoriler (veya Karma Mod) için soruları filtreler.
 */
export function filterQuestionsBySelection(
  allQuestions: readonly Question[],
  karmaMode: boolean,
  categories?: readonly CategoryId[],
): Question[] {
  if (karmaMode || !categories || categories.length === 0) {
    return [...allQuestions];
  }
  const allowed = new Set<CategoryId>(categories);
  return allQuestions.filter((q) => allowed.has(q.category));
}

/**
 * Çok oyunculu oyun başlangıcı için karıştırılmış soru ID listesi seçer.
 */
export function selectMultiplayerQuestionIds(
  allQuestions: readonly Question[],
  karmaMode: boolean,
  categories: readonly CategoryId[] | undefined,
  count: QuestionCountOption,
): string[] {
  const primaryPool = filterQuestionsBySelection(allQuestions, karmaMode, categories);
  if (primaryPool.length < count) {
    throw new Error(
      `Seçili kategorilerde yeterli soru yok (gereken: ${count}, mevcut: ${primaryPool.length}).`,
    );
  }
  return shuffleArray(primaryPool)
    .slice(0, count)
    .map((q) => q.id);
}

/**
 * Altın Soru için soru seçer:
 * 1) Seçili kategorilerdeki kullanılmamış sorular
 * 2) Kalmazsa diğer kategorilerdeki kullanılmamış sorular
 * 3) Tüm soru bankası tükendiyse tüm sorulardan rastgele yedek
 */
export function selectGoldenQuestionId(
  allQuestions: readonly Question[],
  karmaMode: boolean,
  categories: readonly CategoryId[] | undefined,
  usedQuestionIds: Record<string, true> | undefined,
): string {
  if (allQuestions.length === 0) {
    throw new Error('Soru bankası boş.');
  }

  const used = usedQuestionIds ?? {};
  const primaryPool = filterQuestionsBySelection(allQuestions, karmaMode, categories);
  const unusedPrimary = primaryPool.filter((q) => !used[q.id]);

  if (unusedPrimary.length > 0) {
    return shuffleArray(unusedPrimary)[0].id;
  }

  const unusedFallback = allQuestions.filter((q) => !used[q.id]);
  if (unusedFallback.length > 0) {
    return shuffleArray(unusedFallback)[0].id;
  }

  return shuffleArray(allQuestions)[0].id;
}

/**
 * Son basma turunun başlangıç sunucu zaman damgasını döndürür.
 * Yanlış cevap sonrası yeniden açıldıysa reopenedAt, aksi hâlde openedAt kullanılır.
 */
export function getRoundStartTimestamp(question: CurrentQuestionState): number {
  return question.reopenedAt ?? question.openedAt;
}

/**
 * Sunucu zamanına göre kalan basma süresini (ms) döndürür.
 */
export function getRemainingBuzzMs(
  question: CurrentQuestionState,
  serverNow: number,
): number {
  const deadline = getRoundStartTimestamp(question) + BUZZ_DURATION_MS;
  return Math.max(0, deadline - serverNow);
}

/**
 * Sunucu zamanına göre kalan şık seçme süresini (ms) döndürür.
 */
export function getRemainingAnswerMs(
  question: CurrentQuestionState,
  serverNow: number,
): number {
  if (!question.activeBuzz) {
    return 0;
  }
  const deadline = question.activeBuzz.buzzedAt + ANSWER_DURATION_MS;
  return Math.max(0, deadline - serverNow);
}

/**
 * Sunucu zamanına göre doğru cevap gösteriminin bitmesine kalan süreyi (ms) döndürür.
 */
export function getRemainingRevealMs(
  question: CurrentQuestionState,
  serverNow: number,
): number {
  if (question.revealedAt === undefined) {
    return 0;
  }
  const deadline = question.revealedAt + REVEAL_DURATION_MS;
  return Math.max(0, deadline - serverNow);
}

/**
 * Hız bonusu: sorunun (tekrar) açılmasından butona basılana kadar geçen süreye göre 0–50 puan.
 */
export function calculateSpeedBonus(buzzedAt: number, roundStartAt: number): number {
  const elapsed = Math.max(0, buzzedAt - roundStartAt);
  if (elapsed >= BUZZ_DURATION_MS) {
    return 0;
  }
  const ratio = 1 - elapsed / BUZZ_DURATION_MS;
  return Math.max(
    0,
    Math.min(MAX_SPEED_BONUS_POINTS, Math.round(MAX_SPEED_BONUS_POINTS * ratio)),
  );
}

/**
 * Doğru cevap puanı: 100 taban + 0..50 hız bonusu.
 */
export function calculateCorrectPoints(buzzedAt: number, roundStartAt: number): number {
  return CORRECT_BASE_POINTS + calculateSpeedBonus(buzzedAt, roundStartAt);
}

/**
 * Mevcut soruda hâlâ "Cevapla" butonuna basabilecek aktif oyuncuları döndürür.
 */
export function getRemainingBuzzCandidates(
  players: Record<string, RoomPlayer> | undefined,
  question: Pick<
    CurrentQuestionState,
    'eliminatedPlayers' | 'absentPlayers' | 'eligiblePlayers'
  >,
  extraEliminatedUid?: string,
): string[] {
  if (!players) {
    return [];
  }

  return Object.entries(players)
    .filter(([uid, player]) => {
      if (!player.connected) return false;
      if (question.absentPlayers?.[uid]) return false;
      if (question.eliminatedPlayers?.[uid]) return false;
      if (extraEliminatedUid && uid === extraEliminatedUid) return false;
      if (question.eligiblePlayers && !question.eligiblePlayers[uid]) return false;
      return true;
    })
    .map(([uid]) => uid);
}

/**
 * Belirli bir oyuncunun şu an "Cevapla" butonuna basıp basamayacağını kontrol eder.
 */
export function canPlayerBuzz(
  room: RoomState,
  uid: string,
  serverNow: number,
): boolean {
  if (room.status !== 'playing' && room.status !== 'golden') {
    return false;
  }
  const q = room.currentQuestion;
  if (!q || q.phase !== 'buzzing' || q.activeBuzz) {
    return false;
  }
  const player = room.players?.[uid];
  if (!player || !player.connected) {
    return false;
  }
  if (q.eliminatedPlayers?.[uid] || q.absentPlayers?.[uid]) {
    return false;
  }
  if (q.eligiblePlayers && !q.eligiblePlayers[uid]) {
    return false;
  }
  return getRemainingBuzzMs(q, serverNow) > 0;
}

/**
 * Oyuncuları puana göre (azalan) sıralar; eşit puanlarda aynı rank verilir.
 */
export interface RankedPlayer {
  uid: string;
  player: RoomPlayer;
  rank: number;
}

export function rankRoomPlayers(
  players: Record<string, RoomPlayer> | undefined,
): RankedPlayer[] {
  if (!players) {
    return [];
  }

  const sorted = Object.entries(players).sort((a, b) => {
    if (b[1].score !== a[1].score) {
      return b[1].score - a[1].score;
    }
    if (b[1].correctCount !== a[1].correctCount) {
      return b[1].correctCount - a[1].correctCount;
    }
    return a[1].joinedAt - b[1].joinedAt;
  });

  const ranked: RankedPlayer[] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const [uid, player] = sorted[i];
    const prev = ranked[i - 1];
    const rank = prev && prev.player.score === player.score ? prev.rank : i + 1;
    ranked.push({ uid, player, rank });
  }

  return ranked;
}

/**
 * Birincilikteki en yüksek puana sahip oyuncu ID'lerini döndürür (1'den fazlaysa Altın Soru gerekir).
 */
export function getTopScorerIds(
  players: Record<string, RoomPlayer> | undefined,
): string[] {
  if (!players) {
    return [];
  }
  const entries = Object.entries(players);
  if (entries.length === 0) {
    return [];
  }

  let maxScore = -Infinity;
  for (const [, player] of entries) {
    if (player.score > maxScore) {
      maxScore = player.score;
    }
  }

  return entries
    .filter(([, player]) => player.score === maxScore)
    .map(([uid]) => uid);
}

/**
 * Çok oyunculu modda bir cevap (veya 5 sn zaman aşımı) sonucunu hesaplar.
 * Altın Soru'da yanlış cevap puanı değiştirmez, oyuncuyu o altın sorudan eler.
 */
export interface AnswerEvaluation {
  isCorrect: boolean;
  pointsDelta: number;
  reason: 'correct' | 'wrong' | 'answer_timeout';
}

export function evaluateMultiplayerAnswer(params: {
  question: Question;
  currentQuestion: CurrentQuestionState;
  selectedOption: OptionIndex | undefined;
  isGolden: boolean;
}): AnswerEvaluation {
  const { question, currentQuestion, selectedOption, isGolden } = params;

  if (selectedOption === undefined) {
    return {
      isCorrect: false,
      pointsDelta: isGolden ? 0 : WRONG_ANSWER_PENALTY,
      reason: 'answer_timeout',
    };
  }

  if (selectedOption === question.correctIndex) {
    const roundStartAt = getRoundStartTimestamp(currentQuestion);
    const buzzedAt = currentQuestion.activeBuzz?.buzzedAt ?? roundStartAt;
    return {
      isCorrect: true,
      pointsDelta: isGolden ? 0 : calculateCorrectPoints(buzzedAt, roundStartAt),
      reason: 'correct',
    };
  }

  return {
    isCorrect: false,
    pointsDelta: isGolden ? 0 : WRONG_ANSWER_PENALTY,
    reason: 'wrong',
  };
}

/**
 * Bağlantısı kopuk olmayan oyunculardan bir sonraki kurucu adayını seçer (en erken joinedAt).
 */
export function pickNextHostCandidate(
  players: Record<string, RoomPlayer> | undefined,
  excludeUid?: string,
): string | null {
  if (!players) {
    return null;
  }

  const connectedCandidates = Object.entries(players)
    .filter(([uid, player]) => uid !== excludeUid && player.connected)
    .sort((a, b) => {
      if (a[1].joinedAt !== b[1].joinedAt) {
        return a[1].joinedAt - b[1].joinedAt;
      }
      return a[0].localeCompare(b[0]);
    });

  return connectedCandidates[0]?.[0] ?? null;
}

/* ===========================
 * Tek Kişilik Mod (3 Can, 15 sn, Sabit 100 Puan)
 * =========================== */

export interface SoloGameState {
  karmaMode: boolean;
  categories?: CategoryId[];
  questionIds: string[];
  currentIndex: number;
  lives: number;
  score: number;
  correctCount: number;
  wrongCount: number;
  status: 'playing' | 'finished';
  finishReason?: 'out_of_lives' | 'bank_exhausted';
}

export function createSoloSession(
  allQuestions: readonly Question[],
  karmaMode: boolean,
  categories?: CategoryId[],
): SoloGameState {
  const pool = filterQuestionsBySelection(allQuestions, karmaMode, categories);
  if (pool.length === 0) {
    throw new Error('Seçilen kategorilerde soru bulunamadı.');
  }

  const questionIds = shuffleArray(pool).map((q) => q.id);

  return {
    karmaMode,
    categories: karmaMode ? undefined : categories,
    questionIds,
    currentIndex: 0,
    lives: SOLO_INITIAL_LIVES,
    score: 0,
    correctCount: 0,
    wrongCount: 0,
    status: 'playing',
  };
}

export interface SoloStepResult {
  nextState: SoloGameState;
  isCorrect: boolean;
  pointsDelta: number;
}

export function resolveSoloAnswer(
  state: SoloGameState,
  question: Question,
  selectedOption: OptionIndex | undefined,
): SoloStepResult {
  if (state.status !== 'playing') {
    return { nextState: state, isCorrect: false, pointsDelta: 0 };
  }

  const isCorrect =
    selectedOption !== undefined && selectedOption === question.correctIndex;
  const pointsDelta = isCorrect ? SOLO_CORRECT_POINTS : 0;
  const nextLives = isCorrect ? state.lives : Math.max(0, state.lives - 1);
  const nextScore = state.score + pointsDelta;
  const nextCorrect = state.correctCount + (isCorrect ? 1 : 0);
  const nextWrong = state.wrongCount + (isCorrect ? 0 : 1);
  const nextIndex = state.currentIndex + 1;

  if (nextLives <= 0) {
    return {
      isCorrect,
      pointsDelta,
      nextState: {
        ...state,
        lives: 0,
        score: nextScore,
        correctCount: nextCorrect,
        wrongCount: nextWrong,
        status: 'finished',
        finishReason: 'out_of_lives',
      },
    };
  }

  if (nextIndex >= state.questionIds.length) {
    return {
      isCorrect,
      pointsDelta,
      nextState: {
        ...state,
        lives: nextLives,
        score: nextScore,
        correctCount: nextCorrect,
        wrongCount: nextWrong,
        status: 'finished',
        finishReason: 'bank_exhausted',
      },
    };
  }

  return {
    isCorrect,
    pointsDelta,
    nextState: {
      ...state,
      currentIndex: nextIndex,
      lives: nextLives,
      score: nextScore,
      correctCount: nextCorrect,
      wrongCount: nextWrong,
      status: 'playing',
    },
  };
}
