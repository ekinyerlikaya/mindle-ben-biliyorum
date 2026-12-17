import { getCategoryById } from '../../data/categories';
import {
  getRemainingAnswerMs,
  getRemainingBuzzMs,
  getRoundStartTimestamp,
} from '../../lib/gameEngine';
import {
  ANSWER_DURATION_MS,
  BUZZ_DURATION_MS,
  ROOM_SLOTS,
  WRONG_ANSWER_PENALTY,
  type OptionIndex,
  type RoomPlayer,
  type RoomState,
} from '../../types/game';
import type { AvatarId } from '../../types/avatar';
import type { Question } from '../../types/question';

export const WRONG_FLASH_DURATION_MS = 1_500;

export function formatSignedPoints(delta: number): string {
  if (delta < 0) {
    return `−${Math.abs(delta)}`;
  }
  if (delta > 0) {
    return `+${delta}`;
  }
  return '0';
}

export type GameThemeKey =
  | 'amber'
  | 'cobalt'
  | 'charcoal'
  | 'emerald'
  | 'crimson'
  | 'stone';

export interface GamePalette {
  key: GameThemeKey;
  bg: string;
  panelDark: string;
  panelLight?: string;
  ink: string;
  scoreStripBg: string;
  selfScoreBg: string;
  selfScoreInk: string;
  brightScoreBg: string;
  brightScoreInk: string;
  panelIconCircleBg: string;
}

export const GAME_PALETTES: Record<GameThemeKey, GamePalette> = {
  amber: {
    key: 'amber',
    bg: '#F3AE24',
    panelDark: '#DB9613',
    panelLight: '#FCC858',
    ink: '#1D1405',
    scoreStripBg: 'rgba(219, 150, 19, 0.55)',
    selfScoreBg: '#1D1405',
    selfScoreInk: '#FCC858',
    brightScoreBg: '#1D1405',
    brightScoreInk: '#FCC858',
    panelIconCircleBg: 'rgba(29, 20, 5, 0.11)',
  },
  cobalt: {
    key: 'cobalt',
    bg: '#1E5AD7',
    panelDark: '#1644AD',
    panelLight: '#2E6EEB',
    ink: '#FFFFFF',
    scoreStripBg: 'rgba(255, 255, 255, 0.12)',
    selfScoreBg: '#FFFBF1',
    selfScoreInk: '#1644AD',
    brightScoreBg: '#FFFBF1',
    brightScoreInk: '#1644AD',
    panelIconCircleBg: 'rgba(255, 255, 255, 0.15)',
  },
  charcoal: {
    key: 'charcoal',
    bg: '#2B2C2F',
    panelDark: '#1D1E20',
    panelLight: '#414349',
    ink: '#F4F2ED',
    scoreStripBg: 'rgba(255, 255, 255, 0.06)',
    selfScoreBg: 'rgba(244, 242, 237, 0.14)',
    selfScoreInk: '#F4F2ED',
    brightScoreBg: '#F4F2ED',
    brightScoreInk: '#1D1E20',
    panelIconCircleBg: 'rgba(244, 242, 237, 0.09)',
  },
  emerald: {
    key: 'emerald',
    bg: '#0E6A48',
    panelDark: '#0A5439',
    ink: '#FFFFFF',
    scoreStripBg: 'rgba(255, 255, 255, 0.10)',
    selfScoreBg: '#FFFBF1',
    selfScoreInk: '#0E6A48',
    brightScoreBg: '#FFFBF1',
    brightScoreInk: '#0E6A48',
    panelIconCircleBg: 'rgba(255, 255, 255, 0.14)',
  },
  crimson: {
    key: 'crimson',
    bg: '#B53927',
    panelDark: '#962A1B',
    ink: '#FFFFFF',
    scoreStripBg: 'rgba(255, 255, 255, 0.11)',
    selfScoreBg: '#FFFBF1',
    selfScoreInk: '#962A1B',
    brightScoreBg: '#FFFBF1',
    brightScoreInk: '#962A1B',
    panelIconCircleBg: 'rgba(255, 255, 255, 0.14)',
  },
  stone: {
    key: 'stone',
    bg: '#CFC6B4',
    panelDark: '#BBB19D',
    ink: '#1F1B14',
    scoreStripBg: 'rgba(31, 27, 20, 0.08)',
    selfScoreBg: '#1F1B14',
    selfScoreInk: '#FFFBF1',
    brightScoreBg: '#1F1B14',
    brightScoreInk: '#FFFBF1',
    panelIconCircleBg: 'rgba(31, 27, 20, 0.10)',
  },
};

export type TimedRightIcon = 'bolt' | 'dots' | 'pencil' | 'lock';
export type ResultLeftIcon = 'check-emerald' | 'check-charcoal' | 'cross-crimson' | 'clock-stone';

export interface PlayerStatusTitle {
  name: string;
  suffix: 'cevaplıyor' | 'bildi';
}

export type StatusPanelModel =
  | {
      kind: 'timed';
      digit: number;
      deadlineMs: number;
      durationMs: number;
      title: string;
      playerTitle?: PlayerStatusTitle;
      subtitle: string;
      icon: TimedRightIcon;
    }
  | {
      kind: 'result';
      title: string;
      playerTitle?: PlayerStatusTitle;
      subtitle: string;
      icon: ResultLeftIcon;
    };

export type OptionVisualVariant =
  | 'recessed-amber'
  | 'recessed-cobalt'
  | 'recessed-outline-light'
  | 'recessed-outline-dark'
  | 'interactive-white'
  | 'selected-mine'
  | 'correct'
  | 'wrong-mine';

export interface OptionPlayerBadge {
  uid: string;
  name: string;
  avatarId?: AvatarId;
  isSelf: boolean;
  isCorrect: boolean;
}

export interface OptionVisualItem {
  index: OptionIndex;
  letter: 'A' | 'B' | 'C' | 'D';
  text: string;
  variant: OptionVisualVariant;
  rightBadge?: string;
  selectedBy?: OptionPlayerBadge[];
  interactive: boolean;
}

export type BuzzerVisualState = 'ready' | 'pending' | 'hidden';

export type GameStateNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface OrderedScorePlayer {
  uid: string;
  displayName: string;
  score: number;
  connected: boolean;
  isSelf: boolean;
  isBright: boolean;
}

export interface DerivedGameViewState {
  stateNumber: GameStateNumber;
  palette: GamePalette;
  players: OrderedScorePlayer[];
  panel: StatusPanelModel;
  options: [OptionVisualItem, OptionVisualItem, OptionVisualItem, OptionVisualItem];
  buzzer: BuzzerVisualState;
  wrongFlashRemainingMs: number;
}

const OPTION_LETTERS: readonly ['A', 'B', 'C', 'D'] = ['A', 'B', 'C', 'D'];

/**
 * Oyuncu sırasını koltuklara (s1..s4) göre sabitler; oyun boyunca puana göre yer değiştirmez.
 */
export function getStableOrderedPlayers(
  room: RoomState,
  myUid: string,
  brightPlayerUid?: string,
): OrderedScorePlayer[] {
  const playersMap: Record<string, RoomPlayer> = room.players ?? {};
  const orderedUids: string[] = [];
  const seen = new Set<string>();

  for (const slot of ROOM_SLOTS) {
    const uid = room.slots?.[slot];
    if (uid && playersMap[uid] && !seen.has(uid)) {
      orderedUids.push(uid);
      seen.add(uid);
    }
  }

  const extras = Object.entries(playersMap)
    .filter(([uid]) => !seen.has(uid))
    .sort((a, b) => {
      if (a[1].joinedAt !== b[1].joinedAt) {
        return a[1].joinedAt - b[1].joinedAt;
      }
      return a[0].localeCompare(b[0]);
    });

  for (const [uid] of extras) {
    orderedUids.push(uid);
  }

  return orderedUids.map((uid) => {
    const player = playersMap[uid];
    const isSelf = uid === myUid;
    return {
      uid,
      displayName: isSelf ? 'Sen' : player.name,
      score: player.score,
      connected: player.connected,
      isSelf,
      isBright: Boolean(brightPlayerUid && uid === brightPlayerUid),
    };
  });
}

export function buildOptions(
  question: Question,
  mapper: (index: OptionIndex) => {
    variant: OptionVisualVariant;
    rightBadge?: string;
    selectedBy?: OptionPlayerBadge[];
    interactive?: boolean;
  },
): [OptionVisualItem, OptionVisualItem, OptionVisualItem, OptionVisualItem] {
  const indices: readonly [0, 1, 2, 3] = [0, 1, 2, 3];
  return indices.map((index) => {
    const mapped = mapper(index);
    return {
      index,
      letter: OPTION_LETTERS[index],
      text: question.options[index],
      variant: mapped.variant,
      rightBadge: mapped.rightBadge,
      selectedBy: mapped.selectedBy,
      interactive: Boolean(mapped.interactive),
    };
  }) as [OptionVisualItem, OptionVisualItem, OptionVisualItem, OptionVisualItem];
}

function getRevealPlayerAnswersByOption(
  room: RoomState,
  myUid: string,
  question: Question,
): Record<OptionIndex, OptionPlayerBadge[]> {
  const byOption: Record<OptionIndex, OptionPlayerBadge[]> = {
    0: [],
    1: [],
    2: [],
    3: [],
  };

  const q = room.currentQuestion;
  if (!q) {
    return byOption;
  }

  const answers: Record<string, OptionIndex> = {
    ...(q.playerAnswers ?? {}),
  };

  if (
    q.lastResult?.playerId &&
    q.lastResult.selectedOption !== undefined &&
    answers[q.lastResult.playerId] === undefined
  ) {
    answers[q.lastResult.playerId] = q.lastResult.selectedOption;
  }

  const orderedPlayers = getStableOrderedPlayers(room, myUid);
  for (const player of orderedPlayers) {
    const picked = answers[player.uid];
    if (picked === 0 || picked === 1 || picked === 2 || picked === 3) {
      byOption[picked].push({
        uid: player.uid,
        name: player.displayName,
        avatarId: room.players?.[player.uid]?.avatarId,
        isSelf: player.isSelf,
        isCorrect: picked === question.correctIndex,
      });
    }
  }

  return byOption;
}

export function deriveGameViewState(params: {
  room: RoomState;
  myUid: string;
  question: Question;
  serverNow: number;
  isBuzzPending: boolean;
  optimisticOption?: OptionIndex;
  pinWrongFlash?: boolean;
}): DerivedGameViewState {
  const {
    room,
    myUid,
    question,
    serverNow,
    isBuzzPending,
    optimisticOption,
    pinWrongFlash = false,
  } = params;

  const q = room.currentQuestion!;
  const isGolden = room.status === 'golden';
  const categoryShort = getCategoryById(question.category).shortName;
  const totalQuestions = room.questionIds?.length ?? room.settings.questionCount;
  const questionMetaText = isGolden
    ? `Altın Soru • ${categoryShort}`
    : `Soru ${q.index + 1}/${totalQuestions} • ${categoryShort}`;

  // 1) REVEAL FAZI (Durum 6 ve Durum 10)
  if (q.phase === 'reveal') {
    const res = q.lastResult;
    const answersByOption = getRevealPlayerAnswersByOption(room, myUid, question);
    const badgesFor = (idx: OptionIndex): OptionPlayerBadge[] | undefined =>
      answersByOption[idx].length > 0 ? answersByOption[idx] : undefined;

    // Durum 6: Ben doğru bildim
    if (res?.isCorrect && res.playerId === myUid) {
      return {
        stateNumber: 6,
        palette: GAME_PALETTES.emerald,
        players: getStableOrderedPlayers(room, myUid),
        panel: {
          kind: 'result',
          title: 'Doğru',
          subtitle: isGolden ? 'Altın Soru' : `${formatSignedPoints(res.pointsDelta)} puan`,
          icon: 'check-emerald',
        },
        options: buildOptions(question, (idx) =>
          idx === question.correctIndex
            ? { variant: 'correct', selectedBy: badgesFor(idx) }
            : { variant: 'recessed-outline-light', selectedBy: badgesFor(idx) },
        ),
        buzzer: 'hidden',
        wrongFlashRemainingMs: 0,
      };
    }

    // Durum 10a: Rakip doğru bildi
    if (res?.isCorrect && res.playerId && res.playerId !== myUid) {
      const winnerName = room.players?.[res.playerId]?.name ?? 'Rakip';
      return {
        stateNumber: 10,
        palette: GAME_PALETTES.charcoal,
        players: getStableOrderedPlayers(room, myUid, res.playerId),
        panel: {
          kind: 'result',
          title: `${winnerName} bildi`,
          playerTitle: { name: winnerName, suffix: 'bildi' },
          subtitle: isGolden ? 'Altın Soru' : `${formatSignedPoints(res.pointsDelta)} puan`,
          icon: 'check-charcoal',
        },
        options: buildOptions(question, (idx) =>
          idx === question.correctIndex
            ? { variant: 'correct', selectedBy: badgesFor(idx) }
            : { variant: 'recessed-outline-light', selectedBy: badgesFor(idx) },
        ),
        buzzer: 'hidden',
        wrongFlashRemainingMs: 0,
      };
    }

    // Durum 10c: Son kalan ben yanlış yaptım veya cevap sürem doldu -> doğru şıkkı da göster
    if (!res?.isCorrect && res?.playerId === myUid) {
      const isAnswerTimeout =
        res.reason === 'answer_timeout' || res.selectedOption === undefined;
      return {
        stateNumber: 10,
        palette: GAME_PALETTES.crimson,
        players: getStableOrderedPlayers(room, myUid),
        panel: {
          kind: 'result',
          title: isAnswerTimeout ? 'Süren doldu' : 'Yanlış',
          subtitle: isGolden ? 'Altın Soru' : `${formatSignedPoints(res.pointsDelta)} puan`,
          icon: 'cross-crimson',
        },
        options: buildOptions(question, (idx) => {
          const selectedBy = badgesFor(idx);
          if (idx === question.correctIndex) {
            return { variant: 'correct', rightBadge: 'Doğru cevap', selectedBy };
          }
          if (res.selectedOption !== undefined && idx === res.selectedOption) {
            return { variant: 'wrong-mine', rightBadge: 'Senin cevabın', selectedBy };
          }
          return { variant: 'recessed-outline-light', selectedBy };
        }),
        buzzer: 'hidden',
        wrongFlashRemainingMs: 0,
      };
    }

    // Durum 10b: Kimse basmadı (veya son kalan rakip yanlış bildi)
    const title = res?.reason === 'all_eliminated' ? 'Kimse bilemedi' : 'Kimse basmadı';
    return {
      stateNumber: 10,
      palette: GAME_PALETTES.stone,
      players: getStableOrderedPlayers(room, myUid),
      panel: {
        kind: 'result',
        title,
        subtitle: questionMetaText,
        icon: 'clock-stone',
      },
      options: buildOptions(question, (idx) =>
        idx === question.correctIndex
          ? { variant: 'correct', selectedBy: badgesFor(idx) }
          : { variant: 'recessed-outline-dark', selectedBy: badgesFor(idx) },
      ),
      buzzer: 'hidden',
      wrongFlashRemainingMs: 0,
    };
  }

  // 2) BİR OYUNCU BASMIŞ DURUMDA (Durum 3, 4, 5 veya cevap süresi dolunca 9)
  if (q.activeBuzz) {
    const remainingAnswerMs = getRemainingAnswerMs(q, serverNow);
    const buzzUid = q.activeBuzz.playerId;
    const isMine = buzzUid === myUid;
    const effectiveOption =
      q.activeBuzz.selectedOption ?? (isMine ? optimisticOption : undefined);
    const answerDeadlineMs = q.activeBuzz.buzzedAt + ANSWER_DURATION_MS;

    // Şık seçilmeden 5 sn cevap süresi dolduysa: alt yazı "Sonuç bekleniyor"
    if (effectiveOption === undefined && remainingAnswerMs <= 0) {
      return {
        stateNumber: 9,
        palette: GAME_PALETTES.stone,
        players: getStableOrderedPlayers(room, myUid),
        panel: {
          kind: 'result',
          title: 'Süre bitti',
          subtitle: 'Sonuç bekleniyor',
          icon: 'clock-stone',
        },
        options: buildOptions(question, () => ({
          variant: 'recessed-outline-dark',
        })),
        buzzer: 'hidden',
        wrongFlashRemainingMs: 0,
      };
    }

    if (isMine) {
      const digit = Math.max(1, Math.ceil(remainingAnswerMs / 1000));

      // Durum 4: Şık seçildi
      if (effectiveOption !== undefined) {
        return {
          stateNumber: 4,
          palette: GAME_PALETTES.cobalt,
          players: getStableOrderedPlayers(room, myUid),
          panel: {
            kind: 'timed',
            digit,
            deadlineMs: answerDeadlineMs,
            durationMs: ANSWER_DURATION_MS,
            title: 'Cevabın gönderildi',
            subtitle: 'Sonuç bekleniyor',
            icon: 'pencil',
          },
          options: buildOptions(question, (idx) =>
            idx === effectiveOption
              ? { variant: 'selected-mine', rightBadge: 'Seçildi' }
              : { variant: 'recessed-cobalt' },
          ),
          buzzer: 'hidden',
          wrongFlashRemainingMs: 0,
        };
      }

      // Durum 3: Sıra sende
      return {
        stateNumber: 3,
        palette: GAME_PALETTES.cobalt,
        players: getStableOrderedPlayers(room, myUid),
        panel: {
          kind: 'timed',
          digit,
          deadlineMs: answerDeadlineMs,
          durationMs: ANSWER_DURATION_MS,
          title: 'Sıra sende',
          subtitle: 'Şıkkını seç',
          icon: 'pencil',
        },
        options: buildOptions(question, () => ({
          variant: 'interactive-white',
          interactive: true,
        })),
        buzzer: 'hidden',
        wrongFlashRemainingMs: 0,
      };
    }

    // Durum 5: Rakip cevaplıyor
    const rivalName = room.players?.[buzzUid]?.name ?? 'Rakip';
    const digit = Math.max(1, Math.ceil(remainingAnswerMs / 1000));
    return {
      stateNumber: 5,
      palette: GAME_PALETTES.charcoal,
      players: getStableOrderedPlayers(room, myUid, buzzUid),
      panel: {
        kind: 'timed',
        digit,
        deadlineMs: answerDeadlineMs,
        durationMs: ANSWER_DURATION_MS,
        title: `${rivalName} cevaplıyor`,
        playerTitle: { name: rivalName, suffix: 'cevaplıyor' },
        subtitle: questionMetaText,
        icon: 'lock',
      },
      options: buildOptions(question, () => ({
        variant: 'recessed-outline-light',
      })),
      buzzer: 'hidden',
      wrongFlashRemainingMs: 0,
    };
  }

  // 3) BUZZING FAZI (Durum 7 -> 8, Durum 9, Durum 8, Durum 2, Durum 1)
  const roundStart = getRoundStartTimestamp(q);
  const buzzDeadlineMs = roundStart + BUZZ_DURATION_MS;
  const remainingBuzzMs = getRemainingBuzzMs(q, serverNow);

  // Durum 7: Ben yanlış yaptım / cevap sürem doldu ve soru kalan oyunculara açıldı (1,5 sn)
  const justEliminatedMe = Boolean(
    q.eliminatedPlayers?.[myUid] &&
      q.lastResult &&
      !q.lastResult.isCorrect &&
      q.lastResult.playerId === myUid,
  );
  const elapsedSinceReopen = Math.max(0, serverNow - roundStart);
  const wrongFlashRemainingMs = justEliminatedMe
    ? Math.max(0, WRONG_FLASH_DURATION_MS - elapsedSinceReopen)
    : 0;

  if (justEliminatedMe && (pinWrongFlash || wrongFlashRemainingMs > 0)) {
    const myWrongOpt = q.lastResult?.selectedOption;
    const isAnswerTimeout = q.lastResult?.reason === 'answer_timeout';
    const penaltyText = formatSignedPoints(
      q.lastResult?.pointsDelta ?? WRONG_ANSWER_PENALTY,
    );

    return {
      stateNumber: 7,
      palette: GAME_PALETTES.crimson,
      players: getStableOrderedPlayers(room, myUid),
      panel: {
        kind: 'result',
        title: isAnswerTimeout ? 'Süren doldu' : 'Yanlış',
        subtitle: isGolden
          ? 'Soru diğerlerinde'
          : `${penaltyText} puan, soru diğerlerinde`,
        icon: 'cross-crimson',
      },
      options: buildOptions(question, (idx) =>
        myWrongOpt !== undefined && idx === myWrongOpt
          ? { variant: 'wrong-mine', rightBadge: 'Senin cevabın' }
          : { variant: 'recessed-outline-light' },
      ),
      buzzer: 'hidden',
      wrongFlashRemainingMs: pinWrongFlash ? WRONG_FLASH_DURATION_MS : wrongFlashRemainingMs,
    };
  }

  // Durum 9: 10 sn basma süresi 0 oldu ("Doğru cevap geliyor" yalnızca burada yazar)
  if (remainingBuzzMs <= 0) {
    return {
      stateNumber: 9,
      palette: GAME_PALETTES.stone,
      players: getStableOrderedPlayers(room, myUid),
      panel: {
        kind: 'result',
        title: 'Süre bitti',
        subtitle: 'Doğru cevap geliyor',
        icon: 'clock-stone',
      },
      options: buildOptions(question, () => ({
        variant: 'recessed-outline-dark',
      })),
      buzzer: 'hidden',
      wrongFlashRemainingMs: 0,
    };
  }

  const buzzDigit = Math.max(1, Math.ceil(remainingBuzzMs / 1000));
  const amIneligible = Boolean(
    q.eliminatedPlayers?.[myUid] ||
      q.absentPlayers?.[myUid] ||
      (q.eligiblePlayers && !q.eligiblePlayers[myUid]) ||
      !room.players?.[myUid]?.connected,
  );

  // Durum 8: Bu soruda basamıyorum
  if (amIneligible) {
    return {
      stateNumber: 8,
      palette: GAME_PALETTES.charcoal,
      players: getStableOrderedPlayers(room, myUid),
      panel: {
        kind: 'timed',
        digit: buzzDigit,
        deadlineMs: buzzDeadlineMs,
        durationMs: BUZZ_DURATION_MS,
        title: 'Diğerleri basabilir',
        subtitle: questionMetaText,
        icon: 'lock',
      },
      options: buildOptions(question, () => ({
        variant: 'recessed-outline-light',
      })),
      buzzer: 'hidden',
      wrongFlashRemainingMs: 0,
    };
  }

  // Durum 2: Bastın (onay bekleniyor)
  if (isBuzzPending) {
    return {
      stateNumber: 2,
      palette: GAME_PALETTES.amber,
      players: getStableOrderedPlayers(room, myUid),
      panel: {
        kind: 'timed',
        digit: buzzDigit,
        deadlineMs: buzzDeadlineMs,
        durationMs: BUZZ_DURATION_MS,
        title: 'Bastın',
        subtitle: 'Onay bekleniyor',
        icon: 'dots',
      },
      options: buildOptions(question, () => ({
        variant: 'recessed-amber',
      })),
      buzzer: 'pending',
      wrongFlashRemainingMs: 0,
    };
  }

  // Durum 1: Herkes basabilir
  return {
    stateNumber: 1,
    palette: GAME_PALETTES.amber,
    players: getStableOrderedPlayers(room, myUid),
    panel: {
      kind: 'timed',
      digit: buzzDigit,
      deadlineMs: buzzDeadlineMs,
      durationMs: BUZZ_DURATION_MS,
      title: 'Herkes basabilir',
      subtitle: questionMetaText,
      icon: 'bolt',
    },
    options: buildOptions(question, () => ({
      variant: 'recessed-amber',
    })),
    buzzer: 'ready',
    wrongFlashRemainingMs: 0,
  };
}
