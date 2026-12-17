import type { RoomState } from '../types/game';
import { rankRoomPlayers, type RankedPlayer } from './gameEngine';

/**
 * Biten maçın son sıralaması. Altın Soru puanı değiştirmediği için birincilik puana değil
 * winnerId'ye bakılarak verilir; aynı puandaki diğer oyuncular ikinci sayılır.
 */
export function rankFinalPlayers(
  room: Pick<RoomState, 'players' | 'winnerId'>,
): RankedPlayer[] {
  const ranked = rankRoomPlayers(room.players);
  const { winnerId } = room;
  if (!winnerId || !room.players?.[winnerId]) {
    return ranked;
  }

  return ranked
    .map((item) => {
      if (item.uid === winnerId) {
        return { ...item, rank: 1 };
      }
      return item.rank === 1 ? { ...item, rank: 2 } : item;
    })
    .sort((a, b) => a.rank - b.rank);
}

/** Planlanan sorulardan fazlası sorulduysa maç Altın Soru ile bitmiştir. */
export function hadGoldenQuestion(
  room: Pick<RoomState, 'questionIds' | 'usedQuestionIds' | 'settings'>,
): boolean {
  const usedCount = Object.keys(room.usedQuestionIds ?? {}).length;
  return usedCount > (room.questionIds?.length ?? room.settings.questionCount);
}
