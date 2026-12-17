import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameScreen } from '../components/game/GameScreen';
import { getQuestionById, QUESTIONS } from '../data/questions';
import {
  ANSWER_DURATION_MS,
  BUZZ_DURATION_MS,
  type OptionIndex,
  type RoomState,
} from '../types/game';
import type { Question } from '../types/question';

const MY_UID = 'uid_sen';

const REFERENCE_QUESTION: Question = {
  id: 'preview-uefa-001',
  category: 'spor',
  text: "UEFA Kupası'nı kazanan ilk Türk futbol kulübü hangisidir?",
  options: ['Fenerbahçe', 'Beşiktaş', 'Trabzonspor', 'Galatasaray'],
  correctIndex: 3,
};

export type PreviewPresetId =
  | '1-herkes-basabilir'
  | '2-bastin'
  | '3-sira-sende'
  | '4-sik-secildi'
  | '5-rakip-cevapliyor'
  | '6-dogru'
  | '7-yanlis'
  | '7b-suren-doldu'
  | '8-basamiyorum'
  | '9-sure-bitti'
  | '9b-cevap-suresi-bitti'
  | '10a-reveal-rakip-bildi'
  | '10b-reveal-kimse-basmadi'
  | '10c-reveal-son-kalan-ben-yanlis';

interface PreviewPresetMeta {
  id: PreviewPresetId;
  shortLabel: string;
  label: string;
}

const PREVIEW_PRESETS: readonly PreviewPresetMeta[] = [
  {
    id: '1-herkes-basabilir',
    shortLabel: '1',
    label: '1. Herkes basabilir',
  },
  {
    id: '2-bastin',
    shortLabel: '2',
    label: '2. Bastın (onay bekleniyor)',
  },
  {
    id: '3-sira-sende',
    shortLabel: '3',
    label: '3. Sıra sende',
  },
  {
    id: '4-sik-secildi',
    shortLabel: '4',
    label: '4. Şık seçildi',
  },
  {
    id: '5-rakip-cevapliyor',
    shortLabel: '5',
    label: '5. Rakip cevaplıyor',
  },
  {
    id: '6-dogru',
    shortLabel: '6',
    label: '6. Doğru (+135 puan)',
  },
  {
    id: '7-yanlis',
    shortLabel: '7',
    label: '7. Yanlış (1,5 sn → 8)',
  },
  {
    id: '7b-suren-doldu',
    shortLabel: '7t',
    label: '7b. Süren doldu (answer_timeout)',
  },
  {
    id: '8-basamiyorum',
    shortLabel: '8',
    label: '8. Bu soruda basamıyorum',
  },
  {
    id: '9-sure-bitti',
    shortLabel: '9',
    label: '9. Süre bitti (basma süresi)',
  },
  {
    id: '9b-cevap-suresi-bitti',
    shortLabel: '9c',
    label: '9b. Süre bitti (cevap süresi)',
  },
  {
    id: '10a-reveal-rakip-bildi',
    shortLabel: '10a',
    label: '10a. Reveal: Rakip bildi',
  },
  {
    id: '10b-reveal-kimse-basmadi',
    shortLabel: '10b',
    label: '10b. Reveal: Kimse basmadı',
  },
  {
    id: '10c-reveal-son-kalan-ben-yanlis',
    shortLabel: '10c',
    label: '10c. Reveal: Son kalan ben yanlış',
  },
];

function buildMockRoom(params: {
  preset: PreviewPresetId;
  now: number;
  isGolden: boolean;
  startAtTen: boolean;
  useLongRivalName: boolean;
  question: Question;
  selectedOptionOverride?: OptionIndex;
}): RoomState {
  const {
    preset,
    now,
    isGolden,
    startAtTen,
    useLongRivalName,
    question,
    selectedOptionOverride,
  } = params;
  const status = isGolden ? 'golden' : 'playing';
  const wrongOption: OptionIndex = question.correctIndex === 2 ? 1 : 2;
  const chosenOption = selectedOptionOverride ?? wrongOption;
  const rivalName = useLongRivalName ? 'Abdurrahman Karahisarlı' : 'Mert';

  let myScore = 259;
  let mertScore = 88;

  if (preset === '6-dogru' && !isGolden) {
    myScore = 394;
  } else if (
    (preset === '7-yanlis' ||
      preset === '7b-suren-doldu' ||
      preset === '8-basamiyorum' ||
      preset === '10c-reveal-son-kalan-ben-yanlis') &&
    !isGolden
  ) {
    myScore = 209;
  } else if (preset === '10a-reveal-rakip-bildi' && !isGolden) {
    mertScore = 223;
  }

  const baseRoom: Omit<RoomState, 'currentQuestion'> = {
    status,
    hostId: 'uid_ece',
    createdAt: now - 60_000,
    settings: {
      karmaMode: false,
      categories: [question.category],
      questionCount: 10,
    },
    slots: {
      s1: 'uid_ece',
      s2: MY_UID,
      s3: 'uid_mert',
      s4: 'uid_deniz',
    },
    questionIds: Array.from({ length: 10 }, (_, idx) =>
      idx === 5 ? question.id : `q_${idx}`,
    ),
    players: {
      uid_ece: {
        name: 'Ece',
        score: 274,
        correctCount: 2,
        wrongCount: 0,
        connected: true,
        joinedAt: 1000,
      },
      [MY_UID]: {
        name: 'Ekin',
        score: myScore,
        correctCount: 2,
        wrongCount: 0,
        connected: true,
        joinedAt: 2000,
      },
      uid_mert: {
        name: rivalName,
        score: mertScore,
        correctCount: 1,
        wrongCount: 1,
        connected: true,
        joinedAt: 3000,
      },
      uid_deniz: {
        name: 'Deniz',
        score: -50,
        correctCount: 0,
        wrongCount: 1,
        connected: true,
        joinedAt: 4000,
      },
    },
  };

  const eligibleIfGolden = isGolden
    ? ({ uid_ece: true, [MY_UID]: true, uid_mert: true } as Record<string, true>)
    : undefined;

  const buzzOpenedOffset = startAtTen ? 200 : 3_000;

  switch (preset) {
    case '1-herkes-basabilir':
    case '2-bastin':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'buzzing',
          roundNumber: 1,
          openedAt: now - buzzOpenedOffset,
          eligiblePlayers: eligibleIfGolden,
        },
      };

    case '3-sira-sende':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'answering',
          roundNumber: 1,
          openedAt: now - 4_000,
          activeBuzz: {
            playerId: MY_UID,
            buzzedAt: now - 1_000,
          },
          eligiblePlayers: eligibleIfGolden,
        },
      };

    case '4-sik-secildi':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'answering',
          roundNumber: 1,
          openedAt: now - 5_000,
          activeBuzz: {
            playerId: MY_UID,
            buzzedAt: now - 2_000,
            selectedOption: chosenOption,
          },
          eligiblePlayers: eligibleIfGolden,
        },
      };

    case '5-rakip-cevapliyor':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'answering',
          roundNumber: 1,
          openedAt: now - 5_000,
          activeBuzz: {
            playerId: 'uid_mert',
            buzzedAt: now - 2_000,
          },
          eligiblePlayers: eligibleIfGolden,
        },
      };

    case '6-dogru':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'reveal',
          roundNumber: 1,
          openedAt: now - 5_000,
          revealedAt: now,
          activeBuzz: {
            playerId: MY_UID,
            buzzedAt: now - 3_000,
            selectedOption: question.correctIndex,
          },
          eligiblePlayers: eligibleIfGolden,
          lastResult: {
            playerId: MY_UID,
            selectedOption: question.correctIndex,
            isCorrect: true,
            pointsDelta: isGolden ? 0 : 135,
            reason: 'correct',
          },
        },
      };

    case '7-yanlis':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'buzzing',
          roundNumber: 2,
          openedAt: now - 6_000,
          reopenedAt: now,
          eliminatedPlayers: { [MY_UID]: true },
          eligiblePlayers: eligibleIfGolden,
          lastResult: {
            playerId: MY_UID,
            selectedOption: wrongOption,
            isCorrect: false,
            pointsDelta: isGolden ? 0 : -50,
            reason: 'wrong',
          },
        },
      };

    case '7b-suren-doldu':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'buzzing',
          roundNumber: 2,
          openedAt: now - 8_000,
          reopenedAt: now,
          eliminatedPlayers: { [MY_UID]: true },
          eligiblePlayers: eligibleIfGolden,
          lastResult: {
            playerId: MY_UID,
            isCorrect: false,
            pointsDelta: isGolden ? 0 : -50,
            reason: 'answer_timeout',
          },
        },
      };

    case '8-basamiyorum':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'buzzing',
          roundNumber: 2,
          openedAt: now - 8_000,
          reopenedAt: startAtTen ? now - 200 : now - 2_500,
          eliminatedPlayers: isGolden ? undefined : { [MY_UID]: true },
          eligiblePlayers: isGolden
            ? { uid_ece: true, uid_mert: true }
            : undefined,
        },
      };

    case '9-sure-bitti':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'buzzing',
          roundNumber: 1,
          openedAt: now - BUZZ_DURATION_MS - 400,
          eligiblePlayers: eligibleIfGolden,
        },
      };

    case '9b-cevap-suresi-bitti':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'answering',
          roundNumber: 1,
          openedAt: now - 9_000,
          activeBuzz: {
            playerId: MY_UID,
            buzzedAt: now - ANSWER_DURATION_MS - 300,
          },
          eligiblePlayers: eligibleIfGolden,
        },
      };

    case '10a-reveal-rakip-bildi':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'reveal',
          roundNumber: 1,
          openedAt: now - 6_000,
          revealedAt: now,
          activeBuzz: {
            playerId: 'uid_mert',
            buzzedAt: now - 3_000,
            selectedOption: question.correctIndex,
          },
          eligiblePlayers: eligibleIfGolden,
          lastResult: {
            playerId: 'uid_mert',
            selectedOption: question.correctIndex,
            isCorrect: true,
            pointsDelta: isGolden ? 0 : 135,
            reason: 'correct',
          },
        },
      };

    case '10b-reveal-kimse-basmadi':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'reveal',
          roundNumber: 1,
          openedAt: now - 11_500,
          revealedAt: now,
          eligiblePlayers: eligibleIfGolden,
          lastResult: {
            isCorrect: false,
            pointsDelta: 0,
            reason: 'buzz_timeout',
          },
        },
      };

    case '10c-reveal-son-kalan-ben-yanlis':
      return {
        ...baseRoom,
        currentQuestion: {
          index: 5,
          questionId: question.id,
          phase: 'reveal',
          roundNumber: 4,
          openedAt: now - 18_000,
          revealedAt: now,
          eliminatedPlayers: {
            uid_ece: true,
            uid_mert: true,
            uid_deniz: true,
            [MY_UID]: true,
          },
          eligiblePlayers: eligibleIfGolden,
          lastResult: {
            playerId: MY_UID,
            selectedOption: wrongOption,
            isCorrect: false,
            pointsDelta: isGolden ? 0 : -50,
            reason: 'all_eliminated',
          },
        },
      };
  }
}

export default function GamePreviewPage({
  onExitPreview,
}: {
  onExitPreview?: () => void;
}) {
  const [preset, setPreset] = useState<PreviewPresetId>('1-herkes-basabilir');
  const [isGolden, setIsGolden] = useState(false);
  const [freezeTimers, setFreezeTimers] = useState(false);
  const [pinWrongState, setPinWrongState] = useState(false);
  const [startAtTen, setStartAtTen] = useState(false);
  const [useLongRivalName, setUseLongRivalName] = useState(false);
  const [customQuestionId, setCustomQuestionId] = useState<string | null>(null);
  const [questionIndex, setQuestionIndex] = useState<number>(-1);
  const [selectedOpt, setSelectedOpt] = useState<OptionIndex | undefined>(undefined);
  const [anchorNow, setAnchorNow] = useState(() => Date.now());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);

  const timersRef = useRef<number[]>([]);

  const clearSimulatedTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearSimulatedTimers(), [clearSimulatedTimers]);

  const selectPreset = useCallback(
    (next: PreviewPresetId) => {
      clearSimulatedTimers();
      setSelectedOpt(undefined);
      setAnchorNow(Date.now());
      setPreset(next);
    },
    [clearSimulatedTimers],
  );

  // Klavye kısayolları: 1-9, 0 (10a/b/c döngüsü), G (Altın Soru), M (Menü), H (HUD gizle/göster)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      const digitMap: Record<string, PreviewPresetId> = {
        '1': '1-herkes-basabilir',
        '2': '2-bastin',
        '3': '3-sira-sende',
        '4': '4-sik-secildi',
        '5': '5-rakip-cevapliyor',
        '6': '6-dogru',
        '7': '7-yanlis',
        '8': '8-basamiyorum',
        '9': '9-sure-bitti',
      };
      if (digitMap[key]) {
        selectPreset(digitMap[key]);
      } else if (key === '0') {
        setPreset((prev) => {
          setAnchorNow(Date.now());
          if (prev === '10a-reveal-rakip-bildi') return '10b-reveal-kimse-basmadi';
          if (prev === '10b-reveal-kimse-basmadi') return '10c-reveal-son-kalan-ben-yanlis';
          return '10a-reveal-rakip-bildi';
        });
      } else if (key === 'g') {
        setIsGolden((v) => !v);
        setAnchorNow(Date.now());
      } else if (key === 'm') {
        setDrawerOpen((v) => !v);
      } else if (key === 'h') {
        setHudHidden((v) => !v);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectPreset]);

  const activeQuestion = useMemo<Question>(() => {
    if (customQuestionId) {
      const found = getQuestionById(customQuestionId);
      if (found) return found;
    }
    if (questionIndex < 0 || QUESTIONS.length === 0) {
      return REFERENCE_QUESTION;
    }
    return QUESTIONS[questionIndex % QUESTIONS.length];
  }, [customQuestionId, questionIndex]);

  const getServerNow = useCallback(() => {
    if (freezeTimers) {
      return anchorNow;
    }
    return Date.now();
  }, [freezeTimers, anchorNow]);

  const mockRoom = useMemo(
    () =>
      buildMockRoom({
        preset,
        now: anchorNow,
        isGolden,
        startAtTen,
        useLongRivalName,
        question: activeQuestion,
        selectedOptionOverride: selectedOpt,
      }),
    [
      preset,
      anchorNow,
      isGolden,
      startAtTen,
      useLongRivalName,
      activeQuestion,
      selectedOpt,
    ],
  );

  const currentPresetMeta =
    PREVIEW_PRESETS.find((item) => item.id === preset) ?? PREVIEW_PRESETS[0];

  const handlePreviewBuzz = useCallback((): Promise<boolean> => {
    clearSimulatedTimers();
    return new Promise((resolve) => {
      const t = window.setTimeout(() => {
        setAnchorNow(Date.now());
        setPreset('3-sira-sende');
        resolve(true);
      }, 420);
      timersRef.current.push(t);
    });
  }, [clearSimulatedTimers]);

  const handlePreviewSelectOption = useCallback(
    (optionIndex: OptionIndex): Promise<void> => {
      clearSimulatedTimers();
      setSelectedOpt(optionIndex);
      setAnchorNow(Date.now());
      setPreset('4-sik-secildi');

      return new Promise((resolve) => {
        const t = window.setTimeout(() => {
          setAnchorNow(Date.now());
          if (optionIndex === activeQuestion.correctIndex) {
            setPreset('6-dogru');
          } else {
            setPreset('7-yanlis');
          }
          resolve();
        }, 550);
        timersRef.current.push(t);
      });
    },
    [activeQuestion.correctIndex, clearSimulatedTimers],
  );

  const freezeRatio = useMemo(() => {
    if (!freezeTimers) {
      return undefined;
    }
    const q = mockRoom.currentQuestion;
    if (!q) return undefined;
    if (q.activeBuzz) {
      return Math.max(
        0,
        Math.min(
          1,
          (q.activeBuzz.buzzedAt + ANSWER_DURATION_MS - anchorNow) / ANSWER_DURATION_MS,
        ),
      );
    }
    const start = q.reopenedAt ?? q.openedAt;
    return Math.max(
      0,
      Math.min(1, (start + BUZZ_DURATION_MS - anchorNow) / BUZZ_DURATION_MS),
    );
  }, [freezeTimers, mockRoom, anchorNow]);

  return (
    <div className="relative h-dvh w-full overflow-hidden">
      <GameScreen
        room={mockRoom}
        myUid={MY_UID}
        question={activeQuestion}
        getServerNow={getServerNow}
        onBuzz={handlePreviewBuzz}
        onSelectOption={handlePreviewSelectOption}
        previewForceBuzzPending={preset === '2-bastin'}
        previewPinWrongFlash={
          (preset === '7-yanlis' || preset === '7b-suren-doldu') &&
          (pinWrongState || freezeTimers)
        }
        previewFreezeTimerRatio={freezeRatio}
      />

      {!hudHidden && (
        <aside
          aria-label="Geliştirici durum önizleme seçicisi"
          className="fixed top-2 right-2 z-50 flex flex-col items-end"
        >
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="rounded-full bg-black/75 px-3 py-1 text-[12px] font-bold text-white shadow-lg backdrop-blur-sm"
          >
            DEV: {currentPresetMeta.shortLabel} {isGolden ? '• Altın' : ''} ▾
          </button>

          {drawerOpen && (
            <div className="mt-1.5 max-h-[82dvh] w-[285px] overflow-y-auto rounded-2xl border border-white/15 bg-neutral-950/95 p-3 text-white shadow-2xl backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-extrabold tracking-wide text-amber-300 uppercase">
                  10 Durum Önizleme
                </span>
                <div className="flex items-center gap-1.5">
                  {onExitPreview && (
                    <button
                      type="button"
                      onClick={onExitPreview}
                      className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold hover:bg-white/20"
                    >
                      Çık
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold hover:bg-white/20"
                  >
                    Kapat
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-1">
                {PREVIEW_PRESETS.map((item) => {
                  const active = item.id === preset;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectPreset(item.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-left text-[12px] font-bold transition-colors ${
                        active
                          ? 'bg-amber-400 text-neutral-950'
                          : 'bg-white/6 text-neutral-200 hover:bg-white/12'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 space-y-1.5 border-t border-white/12 pt-2.5 text-[12px]">
                <label className="flex cursor-pointer items-center justify-between">
                  <span className="font-bold">Altın Soru modu (G)</span>
                  <input
                    type="checkbox"
                    checked={isGolden}
                    onChange={(e) => {
                      setIsGolden(e.target.checked);
                      setAnchorNow(Date.now());
                    }}
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between">
                  <span className="font-bold">Sayacı dondur</span>
                  <input
                    type="checkbox"
                    checked={freezeTimers}
                    onChange={(e) => {
                      setAnchorNow(Date.now());
                      setFreezeTimers(e.target.checked);
                    }}
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between">
                  <span className="font-bold">Sayaç 10 iken göster</span>
                  <input
                    type="checkbox"
                    checked={startAtTen}
                    onChange={(e) => {
                      setStartAtTen(e.target.checked);
                      setAnchorNow(Date.now());
                    }}
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between">
                  <span className="font-bold">Uzun rakip adı</span>
                  <input
                    type="checkbox"
                    checked={useLongRivalName}
                    onChange={(e) => {
                      setUseLongRivalName(e.target.checked);
                      setAnchorNow(Date.now());
                    }}
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between">
                  <span className="font-bold">7. Yanlış durumunu sabitle</span>
                  <input
                    type="checkbox"
                    checked={pinWrongState}
                    onChange={(e) => {
                      setPinWrongState(e.target.checked);
                      setAnchorNow(Date.now());
                    }}
                  />
                </label>

                <div className="flex flex-wrap gap-1 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomQuestionId(null);
                      setQuestionIndex(-1);
                      setAnchorNow(Date.now());
                    }}
                    className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold hover:bg-white/20"
                  >
                    UEFA
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomQuestionId('tarih-cografya-100');
                      setAnchorNow(Date.now());
                    }}
                    className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold hover:bg-white/20"
                  >
                    tarih-100
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomQuestionId('populer-kultur-038');
                      setAnchorNow(Date.now());
                    }}
                    className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold hover:bg-white/20"
                  >
                    populer-038
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomQuestionId(null);
                      setQuestionIndex((prev) =>
                        prev < 0 ? 0 : (prev + 37) % QUESTIONS.length,
                      );
                      setAnchorNow(Date.now());
                    }}
                    className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold hover:bg-white/20"
                  >
                    Rastgele
                  </button>
                </div>

                <p className="pt-1 text-[10px] leading-snug text-neutral-400">
                  Kısayollar: 1–9, 0 (Reveal a/b/c), G (Altın), M (Menü), H (Rozeti gizle)
                </p>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
