import {
  get,
  limitToLast,
  orderByChild,
  push,
  query,
  ref,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import type { AvatarId } from '../types/avatar';
import type { RoomState } from '../types/game';
import type { CategoryId } from '../types/question';
import type {
  AuthProviderType,
  LeaderboardScope,
  MatchPlayerSummary,
  MatchRecord,
  MultiplayerLeaderboardEntry,
  SoloLeaderboardEntry,
  UserRecord,
  UserStats,
} from '../types/stats';
import { requireDatabase } from './firebase';
import { hadGoldenQuestion, rankFinalPlayers } from './finalRanking';
import type { SoloGameState, SoloNumericGameState } from './gameEngine';
import { normalizePlayerName, normalizeRoomCode } from './roomService';

const MAX_LEADERBOARD_SCORE = 100_000;
const MAX_LEADERBOARD_COUNT = 100_000;
const MIN_TOTAL_POINTS = -1_000_000;
const MAX_TOTAL_POINTS = 10_000_000;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function createEmptyStats(): UserStats {
  return {
    multiplayerPlayed: 0,
    multiplayerWins: 0,
    multiplayerTotalPoints: 0,
    soloPlayed: 0,
    soloBestScore: 0,
    totalCorrect: 0,
    totalWrong: 0,
  };
}

/**
 * Tek kişilik mod sıralama kapsamını belirler.
 * Karma Mod -> 'karma', tek kategori -> ilgili CategoryId.
 * Birden fazla kategori seçildiyse şimdilik liderlik tablosu kapsamı null döner
 * (maç geçmişi ve kişisel genel rekor yine kaydedilir).
 */
export function resolveSoloLeaderboardScope(
  karmaMode: boolean,
  categories?: readonly CategoryId[],
): LeaderboardScope | null {
  if (karmaMode) {
    return 'karma';
  }
  if (categories && categories.length === 1) {
    return categories[0];
  }
  return null;
}

/* ===========================
 * Kullanıcı Profili ve Okuma
 * =========================== */

export async function getUserRecord(uid: string): Promise<UserRecord | null> {
  const db = requireDatabase();
  const snapshot = await get(ref(db, `users/${uid}`));
  return snapshot.exists() ? (snapshot.val() as UserRecord) : null;
}

export async function ensureUserProfile(params: {
  uid: string;
  displayName: string;
  avatarId: AvatarId;
  authProvider: AuthProviderType;
}): Promise<void> {
  const db = requireDatabase();
  const cleanName = normalizePlayerName(params.displayName);
  const userRef = ref(db, `users/${params.uid}`);
  const existing = await get(userRef);

  if (!existing.exists()) {
    await set(userRef, {
      profile: {
        displayName: cleanName,
        avatarId: params.avatarId,
        authProvider: params.authProvider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      stats: createEmptyStats(),
    });
    return;
  }

  await update(userRef, {
    'profile/displayName': cleanName,
    'profile/avatarId': params.avatarId,
    'profile/authProvider': params.authProvider,
    'profile/updatedAt': serverTimestamp(),
  });
}

/**
 * Profil adı değişince oyuncunun sıralamadaki adını da yeniler.
 * Yazılamayan satır eski adla kalır; puan ve sıra etkilenmez, hata fırlatmaz.
 */
export async function renameLeaderboardEntries(
  uid: string,
  displayName: string,
  record: UserRecord,
): Promise<void> {
  const db = requireDatabase();
  const boards = Object.entries(record.soloBestByScope ?? {})
    .filter(([, best]) => best.score > 0)
    .map(([scope]) => `solo/${scope}`);
  if (record.stats.multiplayerPlayed > 0) {
    boards.push('multiplayer');
  }
  await Promise.allSettled(
    boards.map((board) =>
      set(ref(db, `leaderboards/${board}/${uid}/name`), displayName),
    ),
  );
}

/* ===========================
 * Çok Oyunculu Maç ve İstatistik Kaydı
 * =========================== */

/**
 * Biten çok oyunculu maçı matches/{room.matchId} altına kaydeder.
 * database.rules.json gereği yalnızca status === 'finished' olan odanın kurucusu çağırabilir.
 * Kayıt zaten varsa hata vermeden aynı matchId döndürülür.
 */
export async function recordMultiplayerMatch(params: {
  roomCode: string;
  room: RoomState;
  hostUid: string;
}): Promise<string> {
  const { room, hostUid } = params;
  if (room.status !== 'finished') {
    throw new Error('Maç kaydı yalnızca oyun bittiğinde oluşturulabilir.');
  }
  if (room.hostId !== hostUid) {
    throw new Error('Çok oyunculu maç kaydını yalnızca oda kurucusu yazabilir.');
  }
  if (!room.matchId) {
    throw new Error('Oda maç kimliği bulunamadı.');
  }

  const matchId = room.matchId;
  const db = requireDatabase();
  const matchRef = ref(db, `matches/${matchId}`);

  const existing = await get(matchRef);
  if (existing.exists()) {
    return matchId;
  }

  const ranked = rankFinalPlayers(room);
  if (ranked.length === 0) {
    throw new Error('Maç kaydı için oyuncu bulunamadı.');
  }

  const playersSummary: Record<string, MatchPlayerSummary> = {};
  for (const item of ranked) {
    playersSummary[item.uid] = {
      name: item.player.name,
      score: item.player.score,
      rank: item.rank,
      correctCount: item.player.correctCount,
      wrongCount: item.player.wrongCount,
    };
  }

  const plannedCount = room.questionIds?.length ?? room.settings.questionCount;

  const payload: Record<string, unknown> = {
    mode: 'multiplayer',
    gameMode: room.settings.gameMode ?? 'classic',
    roomCode: normalizeRoomCode(params.roomCode),
    karmaMode: room.settings.karmaMode,
    questionCount: plannedCount,
    hadGoldenQuestion: hadGoldenQuestion(room),
    finishedAt: serverTimestamp(),
    players: playersSummary,
  };

  if (
    room.settings.gameMode !== 'numeric' &&
    !room.settings.karmaMode &&
    room.settings.categories &&
    room.settings.categories.length > 0
  ) {
    payload.categories = room.settings.categories;
  }

  if (room.winnerId && playersSummary[room.winnerId]) {
    payload.winnerId = room.winnerId;
  }

  try {
    await set(matchRef, payload);
    return matchId;
  } catch (error) {
    const afterSnap = await get(matchRef);
    if (afterSnap.exists()) {
      return matchId;
    }
    throw error;
  }
}

/**
 * Oyuncunun kendi istatistiklerini ve çok oyunculu sıralama kaydını günceller.
 * database.rules.json gereği her oyuncu kendi istemcisinden yalnızca kendi uid'sini günceller.
 */
export async function recordOwnMultiplayerStats(params: {
  uid: string;
  displayName: string;
  authProvider: AuthProviderType;
  matchId: string;
  score: number;
  correctCount: number;
  wrongCount: number;
  isWinner: boolean;
}): Promise<void> {
  const db = requireDatabase();
  const cleanName = normalizePlayerName(params.displayName);
  const existing = await getUserRecord(params.uid);

  // Aynı maç için çift kayıt önleme
  if (existing?.matchIds?.[params.matchId]) {
    return;
  }

  const prevStats = existing?.stats ?? createEmptyStats();
  const nextPlayed = clamp(prevStats.multiplayerPlayed + 1, 0, MAX_LEADERBOARD_COUNT);
  const nextWins = clamp(
    prevStats.multiplayerWins + (params.isWinner ? 1 : 0),
    0,
    nextPlayed,
  );
  const nextTotalPoints = clamp(
    prevStats.multiplayerTotalPoints + params.score,
    MIN_TOTAL_POINTS,
    MAX_TOTAL_POINTS,
  );

  const nextStats: UserStats = {
    ...prevStats,
    multiplayerPlayed: nextPlayed,
    multiplayerWins: nextWins,
    multiplayerTotalPoints: nextTotalPoints,
    totalCorrect: prevStats.totalCorrect + params.correctCount,
    totalWrong: prevStats.totalWrong + params.wrongCount,
  };

  const userRef = ref(db, `users/${params.uid}`);
  if (!existing) {
    await set(userRef, {
      profile: {
        displayName: cleanName,
        authProvider: params.authProvider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      stats: nextStats,
      matchIds: {
        [params.matchId]: serverTimestamp(),
      },
    });
  } else {
    await update(userRef, {
      'profile/displayName': cleanName,
      'profile/authProvider': params.authProvider,
      'profile/updatedAt': serverTimestamp(),
      stats: nextStats,
      [`matchIds/${params.matchId}`]: serverTimestamp(),
    });
  }

  await set(ref(db, `leaderboards/multiplayer/${params.uid}`), {
    name: cleanName,
    wins: nextWins,
    totalPoints: nextTotalPoints,
    gamesPlayed: nextPlayed,
    updatedAt: serverTimestamp(),
  });
}

/* ===========================
 * Tek Kişilik Mod Maç, Rekor ve Sıralama Kaydı
 * =========================== */

/** Solo maç kimliği oyun biterken bir kez üretilir; kayıt yeniden denenince aynısı kullanılır. */
export function createMatchId(): string {
  const matchId = push(ref(requireDatabase(), 'matches')).key;
  if (!matchId) {
    throw new Error('Maç kimliği üretilemedi.');
  }
  return matchId;
}

/**
 * Tek kişilik oyunu geçmişe, istatistiklere, rekora ve sıralamaya yazar.
 * Yarıda kalan kayıt aynı matchId ile güvenle yeniden denenebilir; hiçbir adım iki kez sayılmaz.
 */
export async function recordSoloMatchAndStats(params: {
  uid: string;
  displayName: string;
  authProvider: AuthProviderType;
  matchId: string;
  session: SoloGameState;
}): Promise<void> {
  const { uid, matchId, session } = params;
  const db = requireDatabase();
  const cleanName = normalizePlayerName(params.displayName);
  const safeScore = clamp(session.score, 0, MAX_LEADERBOARD_SCORE);

  // 1) Maç geçmişine kaydet (solo modda yalnızca yazan kişinin kendisi)
  const matchRef = ref(db, `matches/${matchId}`);
  const matchPayload: Record<string, unknown> = {
    mode: 'solo',
    karmaMode: session.karmaMode,
    questionCount: session.correctCount + session.wrongCount,
    hadGoldenQuestion: false,
    winnerId: uid,
    finishedAt: serverTimestamp(),
    players: {
      [uid]: {
        name: cleanName,
        score: safeScore,
        rank: 1,
        correctCount: session.correctCount,
        wrongCount: session.wrongCount,
      },
    },
  };

  if (!session.karmaMode && session.categories && session.categories.length > 0) {
    matchPayload.categories = session.categories;
  }

  const existingMatch = await get(matchRef);
  if (!existingMatch.exists()) {
    await set(matchRef, matchPayload);
  }

  // 2) Kullanıcı profili, istatistikler ve rekorlar
  const existing = await getUserRecord(uid);
  const prevStats = existing?.stats ?? createEmptyStats();
  const nextSoloBest = Math.max(prevStats.soloBestScore, safeScore);

  const nextStats: UserStats = {
    ...prevStats,
    soloPlayed: prevStats.soloPlayed + 1,
    soloBestScore: nextSoloBest,
    totalCorrect: prevStats.totalCorrect + session.correctCount,
    totalWrong: prevStats.totalWrong + session.wrongCount,
  };

  const scope = resolveSoloLeaderboardScope(session.karmaMode, session.categories);
  const prevScopeBest = scope ? (existing?.soloBestByScope?.[scope]?.score ?? 0) : 0;
  const isNewScopeBest = scope !== null && safeScore > prevScopeBest;

  const userRef = ref(db, `users/${uid}`);
  if (!existing) {
    const initialUser: Record<string, unknown> = {
      profile: {
        displayName: cleanName,
        authProvider: params.authProvider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      stats: nextStats,
      matchIds: {
        [matchId]: serverTimestamp(),
      },
    };
    if (scope && isNewScopeBest) {
      initialUser.soloBestByScope = {
        [scope]: {
          score: safeScore,
          achievedAt: serverTimestamp(),
        },
      };
    }
    await set(userRef, initialUser);
  } else if (!existing.matchIds?.[matchId]) {
    const userUpdates: Record<string, unknown> = {
      'profile/displayName': cleanName,
      'profile/authProvider': params.authProvider,
      'profile/updatedAt': serverTimestamp(),
      stats: nextStats,
      [`matchIds/${matchId}`]: serverTimestamp(),
    };
    if (scope && isNewScopeBest) {
      userUpdates[`soloBestByScope/${scope}`] = {
        score: safeScore,
        achievedAt: serverTimestamp(),
      };
    }
    await update(userRef, userUpdates);
  }

  // 3) Liderlik tablosu (bestScore düşürülemez kuralına tam uyumlu)
  if (scope && safeScore > 0) {
    const lbRef = ref(db, `leaderboards/solo/${scope}/${uid}`);
    const existingLbSnap = await get(lbRef);
    const existingLbScore = existingLbSnap.exists()
      ? ((existingLbSnap.val() as SoloLeaderboardEntry).bestScore ?? -1)
      : -1;

    if (safeScore >= existingLbScore) {
      await set(lbRef, {
        name: cleanName,
        bestScore: safeScore,
        achievedAt: serverTimestamp(),
      });
    }
  }
}

/**
 * Tek kişilik Yakın Tahmin oyununu geçmişe ve kullanıcı istatistiklerine yazar.
 * Mevcut database.rules.json kurallarına %100 uyumludur.
 */
export async function recordSoloNumericMatchAndStats(params: {
  uid: string;
  displayName: string;
  authProvider: AuthProviderType;
  matchId: string;
  session: SoloNumericGameState;
}): Promise<void> {
  const { uid, matchId, session } = params;
  const db = requireDatabase();
  const cleanName = normalizePlayerName(params.displayName);
  const safeScore = clamp(session.score, 0, MAX_LEADERBOARD_SCORE);

  const matchRef = ref(db, `matches/${matchId}`);
  const matchPayload: Record<string, unknown> = {
    mode: 'solo',
    gameMode: 'numeric',
    karmaMode: session.karmaMode,
    questionCount: session.scoredCount + session.missCount,
    hadGoldenQuestion: false,
    winnerId: uid,
    finishedAt: serverTimestamp(),
    players: {
      [uid]: {
        name: cleanName,
        score: safeScore,
        rank: 1,
        correctCount: session.scoredCount,
        wrongCount: session.missCount,
      },
    },
  };

  const existingMatch = await get(matchRef);
  if (!existingMatch.exists()) {
    await set(matchRef, matchPayload);
  }

  const existing = await getUserRecord(uid);
  const prevStats = existing?.stats ?? createEmptyStats();
  const nextSoloBest = Math.max(prevStats.soloBestScore, safeScore);

  const nextStats: UserStats = {
    ...prevStats,
    soloPlayed: prevStats.soloPlayed + 1,
    soloBestScore: nextSoloBest,
    totalCorrect: prevStats.totalCorrect + session.scoredCount,
    totalWrong: prevStats.totalWrong + session.missCount,
  };

  const userRef = ref(db, `users/${uid}`);
  if (!existing) {
    await set(userRef, {
      profile: {
        displayName: cleanName,
        authProvider: params.authProvider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      stats: nextStats,
      matchIds: {
        [matchId]: serverTimestamp(),
      },
    });
  } else if (!existing.matchIds?.[matchId]) {
    await update(userRef, {
      'profile/displayName': cleanName,
      'profile/authProvider': params.authProvider,
      'profile/updatedAt': serverTimestamp(),
      stats: nextStats,
      [`matchIds/${matchId}`]: serverTimestamp(),
    });
  }
}

/* ===========================
 * Liderlik Tablosu ve Maç Geçmişi Okuma
 * =========================== */

export interface RankedSoloLeaderboardItem extends SoloLeaderboardEntry {
  uid: string;
}

export async function getSoloLeaderboard(
  scope: LeaderboardScope,
  limit = 20,
): Promise<RankedSoloLeaderboardItem[]> {
  const db = requireDatabase();
  const q = query(
    ref(db, `leaderboards/solo/${scope}`),
    orderByChild('bestScore'),
    limitToLast(limit),
  );
  const snapshot = await get(q);
  if (!snapshot.exists()) {
    return [];
  }

  const raw = snapshot.val() as Record<string, SoloLeaderboardEntry>;
  return Object.entries(raw)
    .map(([uid, entry]) => ({ uid, ...entry }))
    .sort((a, b) => {
      if (b.bestScore !== a.bestScore) {
        return b.bestScore - a.bestScore;
      }
      return a.achievedAt - b.achievedAt;
    });
}

export interface RankedMultiplayerLeaderboardItem extends MultiplayerLeaderboardEntry {
  uid: string;
}

export async function getMultiplayerLeaderboard(
  limit = 20,
): Promise<RankedMultiplayerLeaderboardItem[]> {
  const db = requireDatabase();
  const q = query(
    ref(db, 'leaderboards/multiplayer'),
    orderByChild('wins'),
    limitToLast(limit),
  );
  const snapshot = await get(q);
  if (!snapshot.exists()) {
    return [];
  }

  const raw = snapshot.val() as Record<string, MultiplayerLeaderboardEntry>;
  return Object.entries(raw)
    .map(([uid, entry]) => ({ uid, ...entry }))
    .sort((a, b) => {
      if (b.wins !== a.wins) {
        return b.wins - a.wins;
      }
      if (b.totalPoints !== a.totalPoints) {
        return b.totalPoints - a.totalPoints;
      }
      return b.gamesPlayed - a.gamesPlayed;
    });
}

export interface StoredMatchItem extends MatchRecord {
  id: string;
}

export async function getRecentUserMatches(
  uid: string,
  limit = 10,
): Promise<StoredMatchItem[]> {
  const user = await getUserRecord(uid);
  if (!user?.matchIds) {
    return [];
  }

  const matchIds = Object.entries(user.matchIds)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);

  const db = requireDatabase();
  const snapshots = await Promise.all(
    matchIds.map((id) => get(ref(db, `matches/${id}`))),
  );

  const items: StoredMatchItem[] = [];
  for (let i = 0; i < snapshots.length; i += 1) {
    const snap = snapshots[i];
    if (snap.exists()) {
      items.push({
        id: matchIds[i],
        ...(snap.val() as MatchRecord),
      });
    }
  }

  return items.sort((a, b) => b.finishedAt - a.finishedAt);
}
