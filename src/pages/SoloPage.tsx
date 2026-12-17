import { useCallback, useRef, useState } from 'react';
import { SoloPlayScreen } from '../components/solo/SoloPlayScreen';
import { isNewBest, SoloResultScreen } from '../components/solo/SoloResultScreen';
import { SoloSetupScreen, type SoloBests } from '../components/solo/SoloSetupScreen';
import { resolveAvatarId } from '../data/avatars';
import { useSoloGame } from '../hooks/useSoloGame';
import type { SoloGameState } from '../lib/gameEngine';
import { playMatchEnd } from '../lib/soundService';
import { createMatchId, recordSoloMatchAndStats } from '../lib/statsService';
import type { AuthProviderType, LeaderboardScope, UserRecord } from '../types/stats';
import { saveOnce } from '../utils/saveOnce';

interface FinishedGame {
  session: SoloGameState;
  previousBest: number | null;
  matchId: string;
}

type Stage =
  | { name: 'setup' }
  | { name: 'playing'; gameNumber: number }
  | { name: 'result'; game: FinishedGame };

function readBests(record: UserRecord): SoloBests {
  return Object.fromEntries(
    Object.entries(record.soloBestByScope ?? {}).map(([scope, best]) => [
      scope,
      best.score,
    ]),
  );
}

function RunningGame({
  scope,
  bestScore,
  onFinish,
  onAbandon,
}: {
  scope: LeaderboardScope;
  bestScore: number | null;
  onFinish: (session: SoloGameState) => void;
  /** Hiç cevap verilmeden bitirilen oyun kaydedilmez */
  onAbandon: () => void;
}) {
  const { round, selectOption } = useSoloGame({ scope, onFinish });

  return (
    <SoloPlayScreen
      round={round}
      bestScore={bestScore}
      onSelectOption={selectOption}
      onFinishEarly={() => {
        const { session } = round;
        if (session.correctCount + session.wrongCount === 0) {
          onAbandon();
        } else {
          onFinish({ ...session, status: 'finished' });
        }
      }}
    />
  );
}

export function SoloPage({
  uid,
  authProvider,
  record,
  onExit,
}: {
  uid: string;
  authProvider: AuthProviderType;
  record: UserRecord;
  /** pendingSave: süren kayıt bitince çözülür, hata fırlatmaz */
  onExit: (pendingSave: Promise<void>) => void;
}) {
  const [scope, setScope] = useState<LeaderboardScope>('karma');
  const [stage, setStage] = useState<Stage>({ name: 'setup' });
  // Kayıt gecikse veya başarısız olsa da sonraki oyun doğru rekorla karşılaştırılsın
  const [bests, setBests] = useState<SoloBests>(() => readBests(record));
  const [hasSaveFailed, setHasSaveFailed] = useState(false);
  const pendingSaveRef = useRef<Promise<void>>(Promise.resolve());
  const unsavedGamesRef = useRef<FinishedGame[]>([]);
  const gameNumberRef = useRef(0);

  /** Kaydedilemeyen oyunlar sırada kalır; sonraki kayıt veya "Tekrar dene" hepsini yazar */
  const saveUnsavedGames = useCallback(() => {
    setHasSaveFailed(false);
    const previous = pendingSaveRef.current.catch(() => undefined);
    const pending = previous.then(async () => {
      for (const game of [...unsavedGamesRef.current]) {
        await saveOnce(`${game.matchId}:${uid}:solo`, () =>
          recordSoloMatchAndStats({
            uid,
            displayName: record.profile.displayName,
            authProvider,
            matchId: game.matchId,
            session: game.session,
          }),
        );
        unsavedGamesRef.current = unsavedGamesRef.current.filter(
          (item) => item !== game,
        );
      }
    });
    pendingSaveRef.current = pending;
    pending.catch(() => {
      if (pendingSaveRef.current === pending) {
        setHasSaveFailed(true);
      }
    });
  }, [uid, authProvider, record.profile.displayName]);

  const startGame = () => {
    gameNumberRef.current += 1;
    setStage({ name: 'playing', gameNumber: gameNumberRef.current });
  };

  const finishGame = (session: SoloGameState) => {
    playMatchEnd();
    const previousBest = bests[scope] ?? null;
    const game: FinishedGame = { session, previousBest, matchId: createMatchId() };
    if (isNewBest(session.score, previousBest)) {
      setBests((current) => ({ ...current, [scope]: session.score }));
    }
    setStage({ name: 'result', game });
    unsavedGamesRef.current.push(game);
    saveUnsavedGames();
  };

  const exit = () => onExit(pendingSaveRef.current.catch(() => undefined));

  if (stage.name === 'playing') {
    return (
      <RunningGame
        key={stage.gameNumber}
        scope={scope}
        bestScore={bests[scope] ?? null}
        onFinish={finishGame}
        onAbandon={() => setStage({ name: 'setup' })}
      />
    );
  }

  if (stage.name === 'result') {
    const { game } = stage;
    return (
      <SoloResultScreen
        session={game.session}
        scope={scope}
        avatarId={resolveAvatarId(record.profile.avatarId)}
        previousBest={game.previousBest}
        hasSaveFailed={hasSaveFailed}
        onRetrySave={saveUnsavedGames}
        onPlayAgain={startGame}
        onChangeCategory={() => setStage({ name: 'setup' })}
        onExit={exit}
      />
    );
  }

  return (
    <SoloSetupScreen
      scope={scope}
      bests={bests}
      onScopeChange={setScope}
      onStart={startGame}
      onBack={exit}
    />
  );
}
