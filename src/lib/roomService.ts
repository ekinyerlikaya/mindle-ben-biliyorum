import {
  get,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  runTransaction,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import {
  ANSWER_HOST_TIMEOUT_MS,
  BUZZ_HOST_TIMEOUT_MS,
  NUMERIC_HOST_TIMEOUT_MS,
  NUMERIC_QUESTION_COUNT,
  NUMERIC_REVEAL_DURATION_MS,
  REVEAL_DURATION_MS,
  ROOM_SLOTS,
  type CurrentQuestionState,
  type OptionIndex,
  type QuestionCountOption,
  type QuestionLastResult,
  type RoomSettings,
  type RoomSlotKey,
  type RoomState,
} from '../types/game';
import type { AvatarId } from '../types/avatar';
import type { NumericQuestion } from '../types/numericQuestion';
import type { CategoryId, Question } from '../types/question';
import { requireDatabase } from './firebase';
import {
  canPlayerBuzz,
  evaluateMultiplayerAnswer,
  getRemainingBuzzCandidates,
  getRoundStartTimestamp,
  getTopScorerIds,
  pickNextHostCandidate,
  scoreNumericMultiplayerRound,
  selectGoldenQuestionId,
  selectMultiplayerQuestionIds,
  selectNumericQuestionIds,
} from './gameEngine';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;

export class RoomError extends Error {
  readonly code:
    | 'INVALID_NAME'
    | 'INVALID_CODE'
    | 'ROOM_NOT_FOUND'
    | 'ROOM_FULL'
    | 'GAME_ALREADY_STARTED'
    | 'GAME_FINISHED'
    | 'NOT_ENOUGH_PLAYERS'
    | 'NOT_HOST'
    | 'INVALID_SETTINGS'
    | 'PERMISSION_DENIED';

  constructor(code: RoomError['code'], message: string) {
    super(message);
    this.name = 'RoomError';
    this.code = code;
  }
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function normalizePlayerName(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 1 || trimmed.length > 24) {
    throw new RoomError('INVALID_NAME', 'Takma ad 1 ile 24 karakter arasında olmalıdır.');
  }
  return trimmed;
}

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

function isPermissionDenied(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const maybeCode = (error as { code?: string }).code;
  const maybeMessage = (error as { message?: string }).message;
  return (
    maybeCode === 'PERMISSION_DENIED' ||
    maybeCode === 'permission_denied' ||
    (typeof maybeMessage === 'string' &&
      maybeMessage.toUpperCase().includes('PERMISSION_DENIED'))
  );
}

function buildSettingsPayload(settings: RoomSettings): Record<string, unknown> {
  const gameMode = settings.gameMode ?? 'classic';

  if (gameMode === 'numeric') {
    if (
      !settings.karmaMode &&
      (!settings.numericCategories || settings.numericCategories.length === 0)
    ) {
      throw new RoomError(
        'INVALID_SETTINGS',
        'Karma Mod kapalıyken en az 1 kategori seçmelisiniz.',
      );
    }

    const payload: Record<string, unknown> = {
      gameMode: 'numeric',
      karmaMode: settings.karmaMode,
      questionCount: NUMERIC_QUESTION_COUNT,
    };

    if (
      !settings.karmaMode &&
      settings.numericCategories &&
      settings.numericCategories.length > 0
    ) {
      payload.numericCategories = settings.numericCategories;
    }

    return payload;
  }

  if (!settings.karmaMode && (!settings.categories || settings.categories.length === 0)) {
    throw new RoomError(
      'INVALID_SETTINGS',
      'Karma Mod kapalıyken en az 1 kategori seçmelisiniz.',
    );
  }

  const payload: Record<string, unknown> = {
    gameMode: 'classic',
    karmaMode: settings.karmaMode,
    questionCount: settings.questionCount,
  };

  if (!settings.karmaMode && settings.categories && settings.categories.length > 0) {
    payload.categories = settings.categories;
  }

  return payload;
}

function findPlayerSlot(
  slots: RoomState['slots'],
  uid: string,
): RoomSlotKey | null {
  if (!slots) {
    return null;
  }
  for (const slot of ROOM_SLOTS) {
    if (slots[slot] === uid) {
      return slot;
    }
  }
  return null;
}

function findAvailableSlots(slots: RoomState['slots']): RoomSlotKey[] {
  return ROOM_SLOTS.filter((slot) => !slots?.[slot]);
}

function buildAbsentPlayersMap(
  room: RoomState,
): Record<string, true> | undefined {
  if (!room.players) {
    return undefined;
  }
  const absent: Record<string, true> = {};
  let hasAny = false;
  for (const [uid, player] of Object.entries(room.players)) {
    if (!player.connected) {
      absent[uid] = true;
      hasAny = true;
    }
  }
  return hasAny ? absent : undefined;
}

function buildQuestionPayload(params: {
  index: number;
  questionId: string;
  absentPlayers?: Record<string, true>;
  eligiblePlayers?: Record<string, true>;
}): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    index: params.index,
    questionId: params.questionId,
    phase: 'buzzing',
    roundNumber: 1,
    openedAt: serverTimestamp(),
  };

  if (params.absentPlayers && Object.keys(params.absentPlayers).length > 0) {
    payload.absentPlayers = params.absentPlayers;
  }

  if (params.eligiblePlayers && Object.keys(params.eligiblePlayers).length > 0) {
    payload.eligiblePlayers = params.eligiblePlayers;
  }

  return payload;
}

function buildNumericQuestionPayload(params: {
  index: number;
  questionId: string;
  absentPlayers?: Record<string, true>;
}): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    index: params.index,
    questionId: params.questionId,
    phase: 'guessing',
    roundNumber: 1,
    openedAt: serverTimestamp(),
  };

  if (params.absentPlayers && Object.keys(params.absentPlayers).length > 0) {
    payload.absentPlayers = params.absentPlayers;
  }

  return payload;
}

function cleanLastResult(result: QuestionLastResult): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    isCorrect: result.isCorrect,
    pointsDelta: result.pointsDelta,
    reason: result.reason,
  };
  if (result.playerId !== undefined) {
    payload.playerId = result.playerId;
  }
  if (result.selectedOption !== undefined) {
    payload.selectedOption = result.selectedOption;
  }
  return payload;
}

/* ===========================
 * Sunucu Zaman Farkı (.info/serverTimeOffset)
 * =========================== */

export function subscribeServerTimeOffset(
  listener: (offsetMs: number) => void,
): () => void {
  const db = requireDatabase();
  const offsetRef = ref(db, '.info/serverTimeOffset');
  return onValue(offsetRef, (snapshot) => {
    const val = snapshot.val();
    listener(typeof val === 'number' ? val : 0);
  });
}

/* ===========================
 * Oda Kurma, Katılma, Lobiden Çıkış ve Dinleme
 * =========================== */

export async function createRoom(params: {
  hostUid: string;
  hostName: string;
  avatarId: AvatarId;
  settings?: Partial<RoomSettings>;
}): Promise<string> {
  const db = requireDatabase();
  const cleanName = normalizePlayerName(params.hostName);

  const settings: RoomSettings = {
    gameMode: params.settings?.gameMode ?? 'classic',
    karmaMode: params.settings?.karmaMode ?? true,
    questionCount: (params.settings?.questionCount ?? 10) as QuestionCountOption,
    categories: params.settings?.categories,
    numericCategories: params.settings?.numericCategories,
  };
  const settingsPayload = buildSettingsPayload(settings);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const roomCode = generateRoomCode();
    const roomRef = ref(db, `rooms/${roomCode}`);
    const existing = await get(roomRef);
    if (existing.exists()) {
      continue;
    }

    const roomPayload = {
      status: 'lobby',
      hostId: params.hostUid,
      createdAt: serverTimestamp(),
      settings: settingsPayload,
      slots: {
        s1: params.hostUid,
      },
      players: {
        [params.hostUid]: {
          name: cleanName,
          avatarId: params.avatarId,
          score: 0,
          correctCount: 0,
          wrongCount: 0,
          connected: true,
          joinedAt: serverTimestamp(),
        },
      },
    };

    try {
      await set(roomRef, roomPayload);
      return roomCode;
    } catch (error) {
      if (isPermissionDenied(error)) {
        // Kod aynı anda başka biri tarafından açılmış olabilir; yeni kod dene.
        continue;
      }
      throw error;
    }
  }

  throw new RoomError('PERMISSION_DENIED', 'Yeni oda oluşturulamadı, lütfen tekrar deneyin.');
}

/**
 * Odaya katılır veya bağlantısı kopmuş mevcut oyuncuyu puanını koruyarak geri bağlar.
 * Yeni katılımda koltuk + oyuncu kaydı tek update() ile birlikte yazılır.
 * Seçilen koltuk o anda dolduysa sıradaki boş koltuk denenir; 4 koltuk da doluysa "Oda dolu" fırlatır.
 */
export async function joinRoom(params: {
  roomCode: string;
  uid: string;
  playerName: string;
  avatarId: AvatarId;
}): Promise<{ roomCode: string; reconnected: boolean }> {
  const db = requireDatabase();
  const roomCode = normalizeRoomCode(params.roomCode);
  if (roomCode.length !== ROOM_CODE_LENGTH) {
    throw new RoomError('INVALID_CODE', 'Geçerli bir 6 haneli oda kodu girin.');
  }

  const cleanName = normalizePlayerName(params.playerName);
  const roomRef = ref(db, `rooms/${roomCode}`);

  for (let attempt = 0; attempt < ROOM_SLOTS.length; attempt += 1) {
    const snapshot = await get(roomRef);
    if (!snapshot.exists()) {
      throw new RoomError('ROOM_NOT_FOUND', 'Oda bulunamadı.');
    }

    const room = snapshot.val() as RoomState;

    // Geri dönen mevcut oyuncu: puanını koruyarak tekrar bağlan. Oyun bittiyse sonuç ekranına döner.
    // avatarId burada yazılmaz: kurallar mevcut kayıtta buna izin vermez ve tüm update() reddedilirdi.
    if (room.players?.[params.uid]) {
      const reconnectUpdates: Record<string, unknown> = {
        [`players/${params.uid}/connected`]: true,
      };
      if (room.status === 'lobby' && room.players[params.uid].name !== cleanName) {
        reconnectUpdates[`players/${params.uid}/name`] = cleanName;
      }
      await update(roomRef, reconnectUpdates);
      return { roomCode, reconnected: true };
    }

    if (room.status === 'finished') {
      throw new RoomError('GAME_FINISHED', 'Bu odadaki oyun sona erdi.');
    }
    if (room.status !== 'lobby') {
      throw new RoomError('GAME_ALREADY_STARTED', 'Bu odada oyun zaten başladı.');
    }

    const availableSlots = findAvailableSlots(room.slots);
    if (availableSlots.length === 0) {
      throw new RoomError('ROOM_FULL', 'Oda dolu');
    }

    const targetSlot = availableSlots[0];
    const joinUpdates: Record<string, unknown> = {
      [`slots/${targetSlot}`]: params.uid,
      [`players/${params.uid}`]: {
        name: cleanName,
        avatarId: params.avatarId,
        score: 0,
        correctCount: 0,
        wrongCount: 0,
        connected: true,
        joinedAt: serverTimestamp(),
      },
    };

    try {
      await update(roomRef, joinUpdates);
      return { roomCode, reconnected: false };
    } catch (error) {
      if (isPermissionDenied(error)) {
        // Koltuk o anda dolmuş veya oda başlamış olabilir; sıradaki boş koltuğu dene.
        continue;
      }
      throw error;
    }
  }

  // Son kez kontrol et: durum değiştiyse doğru hata mesajını ver.
  const finalSnap = await get(roomRef);
  if (!finalSnap.exists()) {
    throw new RoomError('ROOM_NOT_FOUND', 'Oda bulunamadı.');
  }
  const finalRoom = finalSnap.val() as RoomState;
  if (finalRoom.status !== 'lobby') {
    throw new RoomError('GAME_ALREADY_STARTED', 'Bu odada oyun zaten başladı.');
  }
  if (findAvailableSlots(finalRoom.slots).length === 0) {
    throw new RoomError('ROOM_FULL', 'Oda dolu');
  }

  throw new RoomError('PERMISSION_DENIED', 'Odaya katılım reddedildi.');
}

/**
 * Lobiden çıkarken koltuk ve oyuncu kaydını tek update() ile birlikte siler.
 * Kurucu çıkıyorsa başka oyuncu varsa kuruculuğu devreder, kimse yoksa odayı siler.
 */
export async function leaveLobby(roomCode: string, uid: string): Promise<void> {
  const db = requireDatabase();
  const normalizedCode = normalizeRoomCode(roomCode);
  const roomRef = ref(db, `rooms/${normalizedCode}`);
  const snapshot = await get(roomRef);

  if (!snapshot.exists()) {
    return;
  }

  const room = snapshot.val() as RoomState;
  const slot = findPlayerSlot(room.slots, uid);

  if (room.status !== 'lobby') {
    // Oyun başlamışsa kayıt silinmez, yalnızca connected false yapılır.
    if (room.players?.[uid]) {
      await set(ref(db, `rooms/${normalizedCode}/players/${uid}/connected`), false);
    }
    return;
  }

  if (room.hostId === uid) {
    const otherPlayerIds = Object.keys(room.players ?? {}).filter((id) => id !== uid);
    if (otherPlayerIds.length === 0) {
      await remove(roomRef);
      return;
    }

    const nextHost =
      pickNextHostCandidate(room.players, uid) ?? otherPlayerIds[0];

    const hostLeaveUpdates: Record<string, unknown> = {
      hostId: nextHost,
      [`players/${uid}`]: null,
    };
    if (slot) {
      hostLeaveUpdates[`slots/${slot}`] = null;
    }
    await update(roomRef, hostLeaveUpdates);
    return;
  }

  if (!slot && !room.players?.[uid]) {
    return;
  }

  const leaveUpdates: Record<string, unknown> = {
    [`players/${uid}`]: null,
  };
  if (slot) {
    leaveUpdates[`slots/${slot}`] = null;
  }
  await update(roomRef, leaveUpdates);
}

export function subscribeRoom(
  roomCode: string,
  listener: (room: RoomState | null) => void,
): () => void {
  const db = requireDatabase();
  const normalizedCode = normalizeRoomCode(roomCode);
  const roomRef = ref(db, `rooms/${normalizedCode}`);

  return onValue(roomRef, (snapshot) => {
    listener(snapshot.exists() ? (snapshot.val() as RoomState) : null);
  });
}

/**
 * Oyuncunun bağlantı durumunu yönetir:
 * - Bağlanınca onDisconnect ile yalnızca connected=false kaydeder
 * - Ardından connected=true yazar
 * - Cleanup sırasında onDisconnect iptal edilir
 */
export function attachRoomPresence(roomCode: string, uid: string): () => void {
  const db = requireDatabase();
  const normalizedCode = normalizeRoomCode(roomCode);
  const infoConnectedRef = ref(db, '.info/connected');
  const playerConnectedRef = ref(
    db,
    `rooms/${normalizedCode}/players/${uid}/connected`,
  );

  let disposed = false;

  const unsubscribe = onValue(infoConnectedRef, (snapshot) => {
    if (disposed || snapshot.val() !== true) {
      return;
    }

    onDisconnect(playerConnectedRef)
      .set(false)
      .then(() => {
        if (disposed) {
          return;
        }
        return set(playerConnectedRef, true);
      })
      .catch(() => {
        // Oyuncu lobiden ayrıldıysa veya kayıt silindiyse sessizce geç
      });
  });

  return () => {
    disposed = true;
    unsubscribe();
    onDisconnect(playerConnectedRef).cancel().catch(() => {});
  };
}

/**
 * Mevcut kurucunun bağlantısı kopuksa (connected !== true) sıradaki bağlı oyuncunun
 * kuruculuğu atomik olarak devralmasını sağlar (oyun sonu kayıt için finished durumunda da çalışır).
 */
export async function claimHostIfDisconnected(
  roomCode: string,
  room: RoomState,
  uid: string,
): Promise<boolean> {
  if (room.hostId === uid) {
    return false;
  }

  const hostConnected = room.players?.[room.hostId]?.connected === true;
  if (hostConnected) {
    return false;
  }

  const candidate = pickNextHostCandidate(room.players, room.hostId);
  if (candidate !== uid) {
    return false;
  }

  const db = requireDatabase();
  const hostIdRef = ref(db, `rooms/${normalizeRoomCode(roomCode)}/hostId`);
  const result = await runTransaction(hostIdRef, (currentHostId) => {
    if (currentHostId !== room.hostId) {
      return;
    }
    return uid;
  });

  return result.committed && result.snapshot.val() === uid;
}

/* ===========================
 * Kurucu Ayarları ve Oyun Akışı
 * =========================== */

export async function updateRoomSettings(
  roomCode: string,
  settings: RoomSettings,
): Promise<void> {
  const db = requireDatabase();
  const payload = buildSettingsPayload(settings);
  await set(ref(db, `rooms/${normalizeRoomCode(roomCode)}/settings`), payload);
}

/**
 * Kurucu, lobi aşamasında bağlantısı kopmuş bir oyuncuyu odadan çıkarır.
 * Koltuk ve oyuncu kaydı tek update() ile birlikte silinir.
 */
export async function kickDisconnectedPlayerFromLobby(params: {
  roomCode: string;
  hostUid: string;
  targetUid: string;
  room: RoomState;
}): Promise<void> {
  const { room, hostUid, targetUid } = params;
  if (room.hostId !== hostUid) {
    throw new RoomError('NOT_HOST', 'Oyuncuyu yalnızca oda kurucusu çıkarabilir.');
  }
  if (room.status !== 'lobby') {
    throw new RoomError(
      'GAME_ALREADY_STARTED',
      'Bağlantısı kopmuş oyuncular yalnızca lobi aşamasında çıkarılabilir.',
    );
  }
  if (targetUid === hostUid) {
    return;
  }

  const targetPlayer = room.players?.[targetUid];
  if (!targetPlayer || targetPlayer.connected === true) {
    return;
  }

  const db = requireDatabase();
  const roomRef = ref(db, `rooms/${normalizeRoomCode(params.roomCode)}`);
  const slot = findPlayerSlot(room.slots, targetUid);

  const kickUpdates: Record<string, unknown> = {
    [`players/${targetUid}`]: null,
  };
  if (slot) {
    kickUpdates[`slots/${slot}`] = null;
  }

  await update(roomRef, kickUpdates);
}

export async function startGame(params: {
  roomCode: string;
  hostUid: string;
  room: RoomState;
  allQuestions: readonly Question[];
  allNumericQuestions?: readonly NumericQuestion[];
}): Promise<void> {
  const { room, hostUid, allQuestions, allNumericQuestions } = params;
  if (room.hostId !== hostUid) {
    throw new RoomError('NOT_HOST', 'Oyunu yalnızca oda kurucusu başlatabilir.');
  }
  if (room.status !== 'lobby') {
    throw new RoomError('GAME_ALREADY_STARTED', 'Oyun yalnızca lobi aşamasında başlatılabilir.');
  }

  const playerEntries = Object.entries(room.players ?? {});
  const connectedCount = playerEntries.filter(
    ([, player]) => player.connected === true,
  ).length;
  if (connectedCount < 2) {
    throw new RoomError(
      'NOT_ENOUGH_PLAYERS',
      'Oyunu başlatmak için en az 2 bağlı oyuncu gereklidir.',
    );
  }

  const isNumeric = room.settings.gameMode === 'numeric';
  const questionIds = isNumeric
    ? selectNumericQuestionIds(
        allNumericQuestions ?? [],
        room.settings.karmaMode,
        room.settings.numericCategories,
        NUMERIC_QUESTION_COUNT,
      )
    : selectMultiplayerQuestionIds(
        allQuestions,
        room.settings.karmaMode,
        room.settings.categories,
        room.settings.questionCount,
      );
  const firstQuestionId = questionIds[0];

  const db = requireDatabase();
  const matchId = push(ref(db, 'matches')).key;
  if (!matchId) {
    throw new Error('Maç kimliği üretilemedi.');
  }

  const roomRef = ref(db, `rooms/${normalizeRoomCode(params.roomCode)}`);
  const absentPlayers = buildAbsentPlayersMap(room);

  const firstQuestionPayload = isNumeric
    ? buildNumericQuestionPayload({
        index: 0,
        questionId: firstQuestionId,
        absentPlayers,
      })
    : buildQuestionPayload({
        index: 0,
        questionId: firstQuestionId,
        absentPlayers,
      });

  const updates: Record<string, unknown> = {
    status: 'playing',
    matchId,
    winnerId: null,
    questionIds,
    usedQuestionIds: { [firstQuestionId]: true },
    currentQuestion: firstQuestionPayload,
  };

  for (const [uid] of playerEntries) {
    updates[`players/${uid}/score`] = 0;
    updates[`players/${uid}/correctCount`] = 0;
    updates[`players/${uid}/wrongCount`] = 0;
  }

  await update(roomRef, updates);
}

/**
 * Oyuncu "Cevapla" butonuna bastığında activeBuzz düğümünde atomik transaction çalıştırır.
 * buzzedAt yalnızca serverTimestamp() ile yazılır.
 */
export async function buzzIn(params: {
  roomCode: string;
  room: RoomState;
  uid: string;
  serverNow: number;
}): Promise<boolean> {
  if (!canPlayerBuzz(params.room, params.uid, params.serverNow)) {
    return false;
  }

  const db = requireDatabase();
  const activeBuzzRef = ref(
    db,
    `rooms/${normalizeRoomCode(params.roomCode)}/currentQuestion/activeBuzz`,
  );

  try {
    const result = await runTransaction(
      activeBuzzRef,
      (current) => {
        if (current !== null) {
          return;
        }
        return {
          playerId: params.uid,
          buzzedAt: serverTimestamp(),
        };
      },
      { applyLocally: false },
    );

    return (
      result.committed &&
      result.snapshot.exists() &&
      result.snapshot.val()?.playerId === params.uid
    );
  } catch (error) {
    if (isPermissionDenied(error)) {
      return false;
    }
    throw error;
  }
}

/**
 * İlk basan oyuncunun seçtiği şıkkı yazar.
 */
export async function submitAnswerOption(params: {
  roomCode: string;
  optionIndex: OptionIndex;
}): Promise<void> {
  const db = requireDatabase();
  const optionRef = ref(
    db,
    `rooms/${normalizeRoomCode(params.roomCode)}/currentQuestion/activeBuzz/selectedOption`,
  );
  await set(optionRef, params.optionIndex);
}

/**
 * Kurucu, activeBuzz oluştuğunda fazı 'answering' olarak kilitler.
 */
export async function markBuzzAsAnswering(
  roomCode: string,
  room: RoomState,
  hostUid: string,
): Promise<void> {
  if (room.hostId !== hostUid) {
    return;
  }
  const q = room.currentQuestion;
  if (!q || q.phase !== 'buzzing' || !q.activeBuzz) {
    return;
  }

  const db = requireDatabase();
  await set(
    ref(db, `rooms/${normalizeRoomCode(roomCode)}/currentQuestion/phase`),
    'answering',
  );
}

/**
 * Kurucu, aktif basan oyuncunun seçtiği şıkkı (veya zaman aşımını) değerlendirir.
 * Şık seçilmişse hemen sonuçlandırır; seçilmemişse buzzedAt + 6500 ms dolmadan yazmaz.
 */
export async function resolveActiveBuzz(params: {
  roomCode: string;
  room: RoomState;
  hostUid: string;
  question: Question;
  serverNow: number;
}): Promise<void> {
  const { room, hostUid, question, serverNow } = params;
  if (room.hostId !== hostUid) {
    return;
  }
  const q = room.currentQuestion;
  if (!q || q.phase === 'reveal' || !q.activeBuzz) {
    return;
  }

  if (
    q.activeBuzz.selectedOption === undefined &&
    serverNow < q.activeBuzz.buzzedAt + ANSWER_HOST_TIMEOUT_MS
  ) {
    return;
  }

  const buzzPlayerId = q.activeBuzz.playerId;
  const player = room.players?.[buzzPlayerId];
  if (!player) {
    return;
  }

  const isGolden = room.status === 'golden';
  const evaluation = evaluateMultiplayerAnswer({
    question,
    currentQuestion: q,
    selectedOption: q.activeBuzz.selectedOption,
    isGolden,
  });

  const db = requireDatabase();
  const roomRef = ref(db, `rooms/${normalizeRoomCode(params.roomCode)}`);

  if (evaluation.isCorrect) {
    const lastResult: QuestionLastResult = {
      playerId: buzzPlayerId,
      selectedOption: q.activeBuzz.selectedOption,
      isCorrect: true,
      pointsDelta: evaluation.pointsDelta,
      reason: 'correct',
    };

    const correctUpdates: Record<string, unknown> = {
      [`players/${buzzPlayerId}/score`]: player.score + evaluation.pointsDelta,
      [`players/${buzzPlayerId}/correctCount`]: player.correctCount + 1,
      'currentQuestion/phase': 'reveal',
      'currentQuestion/revealedAt': serverTimestamp(),
      'currentQuestion/lastResult': cleanLastResult(lastResult),
    };
    if (q.activeBuzz.selectedOption !== undefined) {
      correctUpdates[`currentQuestion/playerAnswers/${buzzPlayerId}`] =
        q.activeBuzz.selectedOption;
    }

    await update(roomRef, correctUpdates);
    return;
  }

  // Yanlış cevap veya 5 sn süre aşımı
  const nextEliminated: Record<string, true> = {
    ...(q.eliminatedPlayers ?? {}),
    [buzzPlayerId]: true,
  };

  const remainingCandidates = getRemainingBuzzCandidates(
    room.players,
    q,
    buzzPlayerId,
  );

  const updates: Record<string, unknown> = {
    [`players/${buzzPlayerId}/score`]: player.score + evaluation.pointsDelta,
    [`players/${buzzPlayerId}/wrongCount`]: player.wrongCount + 1,
    'currentQuestion/eliminatedPlayers': nextEliminated,
  };
  if (q.activeBuzz.selectedOption !== undefined) {
    updates[`currentQuestion/playerAnswers/${buzzPlayerId}`] =
      q.activeBuzz.selectedOption;
  }

  if (remainingCandidates.length > 0) {
    // Kalan oyunculara 4 şık açık kalacak şekilde yeni 10 sn ile tekrar aç
    const lastResult: QuestionLastResult = {
      playerId: buzzPlayerId,
      selectedOption: q.activeBuzz.selectedOption,
      isCorrect: false,
      pointsDelta: evaluation.pointsDelta,
      reason: evaluation.reason,
    };

    updates['currentQuestion/phase'] = 'buzzing';
    updates['currentQuestion/roundNumber'] = q.roundNumber + 1;
    updates['currentQuestion/reopenedAt'] = serverTimestamp();
    updates['currentQuestion/activeBuzz'] = null;
    updates['currentQuestion/lastResult'] = cleanLastResult(lastResult);
  } else {
    // Kalan aktif oyuncu yok; doğru cevabı gösterip turu kapat
    const lastResult: QuestionLastResult = {
      playerId: buzzPlayerId,
      selectedOption: q.activeBuzz.selectedOption,
      isCorrect: false,
      pointsDelta: evaluation.pointsDelta,
      reason: 'all_eliminated',
    };

    updates['currentQuestion/phase'] = 'reveal';
    updates['currentQuestion/revealedAt'] = serverTimestamp();
    updates['currentQuestion/lastResult'] = cleanLastResult(lastResult);
  }

  await update(roomRef, updates);
}

/**
 * Kimse basmadığında (reopenedAt ?? openedAt) + 11500 ms dolduysa kurucu soruyu kapatır.
 */
export async function handleBuzzTimeout(params: {
  roomCode: string;
  room: RoomState;
  hostUid: string;
  serverNow: number;
}): Promise<void> {
  const { room, hostUid, serverNow } = params;
  if (room.hostId !== hostUid) {
    return;
  }
  const q = room.currentQuestion;
  if (!q || q.phase !== 'buzzing' || q.activeBuzz) {
    return;
  }

  if (serverNow < getRoundStartTimestamp(q) + BUZZ_HOST_TIMEOUT_MS) {
    return;
  }

  const lastResult: QuestionLastResult = {
    isCorrect: false,
    pointsDelta: 0,
    reason: 'buzz_timeout',
  };

  const db = requireDatabase();
  await update(ref(db, `rooms/${normalizeRoomCode(params.roomCode)}/currentQuestion`), {
    phase: 'reveal',
    revealedAt: serverTimestamp(),
    lastResult: cleanLastResult(lastResult),
  });
}

/**
 * 3 saniyelik doğru cevap gösterimi (revealedAt + REVEAL_DURATION_MS) dolunca
 * sonraki soruya, Altın Soru'ya veya oyun sonuna geçer.
 * Yeni soruya geçerken currentQuestion bütünüyle yeniden yazılır (eski reopenedAt vb. taşınmaz).
 */
export async function advanceToNextQuestion(params: {
  roomCode: string;
  room: RoomState;
  hostUid: string;
  allQuestions: readonly Question[];
  serverNow: number;
}): Promise<void> {
  const { room, hostUid, allQuestions, serverNow } = params;
  if (room.hostId !== hostUid) {
    return;
  }
  const q = room.currentQuestion;
  if (!q || q.phase !== 'reveal') {
    return;
  }

  if (q.revealedAt === undefined || serverNow < q.revealedAt + REVEAL_DURATION_MS) {
    return;
  }

  const db = requireDatabase();
  const roomRef = ref(db, `rooms/${normalizeRoomCode(params.roomCode)}`);

  // Altın Soru akışı
  if (room.status === 'golden') {
    if (q.lastResult?.isCorrect && q.lastResult.playerId) {
      await update(roomRef, {
        status: 'finished',
        winnerId: q.lastResult.playerId,
        currentQuestion: null,
      });
      return;
    }

    const nextGoldenId = selectGoldenQuestionId(
      allQuestions,
      room.settings.karmaMode,
      room.settings.categories,
      room.usedQuestionIds,
    );

    await update(roomRef, {
      [`usedQuestionIds/${nextGoldenId}`]: true,
      currentQuestion: buildQuestionPayload({
        index: q.index + 1,
        questionId: nextGoldenId,
        absentPlayers: buildAbsentPlayersMap(room),
        eligiblePlayers: q.eligiblePlayers,
      }),
    });
    return;
  }

  // Normal oyun akışı
  const questionIds = room.questionIds ?? [];
  const nextIndex = q.index + 1;

  if (nextIndex < questionIds.length) {
    const nextQuestionId = questionIds[nextIndex];
    await update(roomRef, {
      [`usedQuestionIds/${nextQuestionId}`]: true,
      currentQuestion: buildQuestionPayload({
        index: nextIndex,
        questionId: nextQuestionId,
        absentPlayers: buildAbsentPlayersMap(room),
      }),
    });
    return;
  }

  // Tüm normal sorular bitti: birincilik eşitliği kontrolü
  const topScorers = getTopScorerIds(room.players);
  if (topScorers.length <= 1) {
    const updates: Record<string, unknown> = {
      status: 'finished',
      currentQuestion: null,
    };
    if (topScorers[0]) {
      updates.winnerId = topScorers[0];
    }
    await update(roomRef, updates);
    return;
  }

  // Birincilikte beraberlik -> Altın Soru
  const eligiblePlayers: Record<string, true> = {};
  for (const uid of topScorers) {
    eligiblePlayers[uid] = true;
  }

  const goldenQuestionId = selectGoldenQuestionId(
    allQuestions,
    room.settings.karmaMode,
    room.settings.categories,
    room.usedQuestionIds,
  );

  await update(roomRef, {
    status: 'golden',
    [`usedQuestionIds/${goldenQuestionId}`]: true,
    currentQuestion: buildQuestionPayload({
      index: nextIndex,
      questionId: goldenQuestionId,
      absentPlayers: buildAbsentPlayersMap(room),
      eligiblePlayers,
    }),
  });
}

/**
 * Biten bir odayı aynı oyuncularla tekrar oynamak üzere lobiye döndürür.
 */
export async function returnRoomToLobby(
  roomCode: string,
  room: RoomState,
  hostUid: string,
): Promise<void> {
  if (room.hostId !== hostUid) {
    throw new RoomError('NOT_HOST', 'Odayı yalnızca kurucu sıfırlayabilir.');
  }

  const db = requireDatabase();
  const roomRef = ref(db, `rooms/${normalizeRoomCode(roomCode)}`);

  const updates: Record<string, unknown> = {
    status: 'lobby',
    matchId: null,
    winnerId: null,
    questionIds: null,
    usedQuestionIds: null,
    currentQuestion: null,
  };

  for (const uid of Object.keys(room.players ?? {})) {
    updates[`players/${uid}/score`] = 0;
    updates[`players/${uid}/correctCount`] = 0;
    updates[`players/${uid}/wrongCount`] = 0;
  }

  await update(roomRef, updates);
}

/* ===========================
 * Yakın Tahmin (Sayısal) Çok Oyunculu Akışı
 * ===========================
 * Mevcut database.rules.json ile %100 uyumluluk:
 * - Her oyuncu kendi tahminini leaderboards/solo/_ng_{roomCode}/{uid} altına yazar
 *   (mevcut kurallarda auth.uid === $uid yazma ve auth != null okuma iznine sahip;
 *   bestScore: 0 >= 0 şartı sonraki turlarda güncellemeye izin verir).
 * - Kurucu rooms/{roomCode} yazma yetkisiyle tur sonucunu currentQuestion/numericResults
 *   ve güncellenmiş puanları players/{uid}/score altına tek update() ile yazar.
 */

export interface NumericGuessNode {
  name: string;
  bestScore: number;
  achievedAt: number;
  matchId?: string;
  questionIndex?: number;
  guess?: number;
}

function numericGuessesPath(roomCode: string): string {
  return `leaderboards/solo/_ng_${normalizeRoomCode(roomCode)}`;
}

export function extractNumericRoundGuesses(
  rawGuesses: Record<string, NumericGuessNode> | null | undefined,
  matchId: string | undefined,
  questionIndex: number | undefined,
): Record<string, number> {
  const result: Record<string, number> = {};
  if (!rawGuesses || !matchId || questionIndex === undefined) {
    return result;
  }
  for (const [uid, node] of Object.entries(rawGuesses)) {
    if (
      node &&
      node.matchId === matchId &&
      node.questionIndex === questionIndex &&
      typeof node.guess === 'number' &&
      Number.isFinite(node.guess)
    ) {
      result[uid] = Math.trunc(node.guess);
    }
  }
  return result;
}

export async function submitNumericGuess(params: {
  roomCode: string;
  uid: string;
  playerName: string;
  matchId: string;
  questionIndex: number;
  guess: number;
}): Promise<void> {
  if (!Number.isFinite(params.guess)) {
    return;
  }
  const db = requireDatabase();
  const safeName = params.playerName.trim().slice(0, 24) || 'Oyuncu';
  const guessRef = ref(db, `${numericGuessesPath(params.roomCode)}/${params.uid}`);
  await set(guessRef, {
    name: safeName,
    bestScore: 0,
    achievedAt: serverTimestamp(),
    matchId: params.matchId,
    questionIndex: params.questionIndex,
    guess: Math.trunc(params.guess),
  });
}

export function subscribeNumericGuesses(
  roomCode: string,
  listener: (guesses: Record<string, NumericGuessNode>) => void,
): () => void {
  const db = requireDatabase();
  const guessesRef = ref(db, numericGuessesPath(roomCode));
  return onValue(guessesRef, (snapshot) => {
    listener(snapshot.exists() ? (snapshot.val() as Record<string, NumericGuessNode>) : {});
  });
}

export async function resolveNumericRound(params: {
  roomCode: string;
  room: RoomState;
  hostUid: string;
  question: NumericQuestion;
  guesses: Record<string, number>;
  serverNow: number;
}): Promise<void> {
  const { room, hostUid, question, guesses, serverNow } = params;
  if (room.hostId !== hostUid) {
    return;
  }
  if (room.settings.gameMode !== 'numeric') {
    return;
  }
  const q = room.currentQuestion;
  if (!q || q.phase !== 'guessing') {
    return;
  }

  const connectedUids = Object.entries(room.players ?? {})
    .filter(([, player]) => player.connected === true)
    .map(([uid]) => uid);

  const allSubmitted =
    connectedUids.length > 0 &&
    connectedUids.every((uid) => typeof guesses[uid] === 'number');
  const timedOut = serverNow >= q.openedAt + NUMERIC_HOST_TIMEOUT_MS;

  if (!allSubmitted && !timedOut) {
    return;
  }

  const results = scoreNumericMultiplayerRound({
    players: room.players,
    guesses,
    answer: question.answer,
  });

  const updates: Record<string, unknown> = {
    'currentQuestion/phase': 'reveal',
    'currentQuestion/revealedAt': serverTimestamp(),
    'currentQuestion/numericResults': results,
  };

  for (const item of results) {
    const player = room.players?.[item.uid];
    if (!player) continue;
    updates[`players/${item.uid}/score`] = player.score + item.pointsDelta;
    if (item.pointsDelta > 0) {
      updates[`players/${item.uid}/correctCount`] = player.correctCount + 1;
    } else {
      updates[`players/${item.uid}/wrongCount`] = player.wrongCount + 1;
    }
  }

  const db = requireDatabase();
  await update(ref(db, `rooms/${normalizeRoomCode(params.roomCode)}`), updates);
}

export async function advanceNumericQuestion(params: {
  roomCode: string;
  room: RoomState;
  hostUid: string;
  serverNow: number;
}): Promise<void> {
  const { room, hostUid, serverNow } = params;
  if (room.hostId !== hostUid) {
    return;
  }
  if (room.settings.gameMode !== 'numeric') {
    return;
  }
  const q = room.currentQuestion;
  if (!q || q.phase !== 'reveal') {
    return;
  }
  if (q.revealedAt === undefined || serverNow < q.revealedAt + NUMERIC_REVEAL_DURATION_MS) {
    return;
  }

  const db = requireDatabase();
  const roomRef = ref(db, `rooms/${normalizeRoomCode(params.roomCode)}`);
  const questionIds = room.questionIds ?? [];
  const nextIndex = q.index + 1;

  if (nextIndex < questionIds.length) {
    const nextQuestionId = questionIds[nextIndex];
    await update(roomRef, {
      [`usedQuestionIds/${nextQuestionId}`]: true,
      currentQuestion: buildNumericQuestionPayload({
        index: nextIndex,
        questionId: nextQuestionId,
        absentPlayers: buildAbsentPlayersMap(room),
      }),
    });
    return;
  }

  const topScorers = getTopScorerIds(room.players);
  const finishUpdates: Record<string, unknown> = {
    status: 'finished',
    currentQuestion: null,
  };
  if (topScorers.length === 1) {
    finishUpdates.winnerId = topScorers[0];
  }
  await update(roomRef, finishUpdates);
}

export type { CategoryId, CurrentQuestionState };
