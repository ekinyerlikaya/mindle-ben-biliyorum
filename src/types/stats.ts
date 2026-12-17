import type { AvatarId } from './avatar';
import type { GameMode } from './game';
import type { CategoryId } from './question';

export type AuthProviderType = 'anonymous' | 'google' | 'apple' | 'email';
export type LeaderboardScope = 'karma' | CategoryId;
export type MatchMode = 'multiplayer' | 'solo';

export interface UserProfile {
  displayName: string;
  avatarId?: AvatarId;
  authProvider: AuthProviderType;
  createdAt: number;
  updatedAt: number;
}

export interface UserStats {
  multiplayerPlayed: number;
  multiplayerWins: number;
  multiplayerTotalPoints: number;
  soloPlayed: number;
  soloBestScore: number;
  totalCorrect: number;
  totalWrong: number;
}

export interface SoloBestRecord {
  score: number;
  achievedAt: number;
}

export interface UserRecord {
  profile: UserProfile;
  stats: UserStats;
  soloBestByScope?: Partial<Record<LeaderboardScope, SoloBestRecord>>;
  matchIds?: Record<string, number>;
}

export interface MatchPlayerSummary {
  name: string;
  score: number;
  rank: number;
  correctCount: number;
  wrongCount: number;
}

export interface MatchRecord {
  mode: MatchMode;
  gameMode?: GameMode;
  roomCode?: string;
  categories?: CategoryId[];
  karmaMode: boolean;
  questionCount: number;
  hadGoldenQuestion: boolean;
  winnerId?: string;
  finishedAt: number;
  players: Record<string, MatchPlayerSummary>;
}

export interface SoloLeaderboardEntry {
  name: string;
  bestScore: number;
  achievedAt: number;
}

export interface MultiplayerLeaderboardEntry {
  name: string;
  wins: number;
  totalPoints: number;
  gamesPlayed: number;
  updatedAt: number;
}
