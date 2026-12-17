import { useCallback, useRef, useState } from 'react';
import { SoloNumericPlayScreen } from '../components/solo/SoloNumericPlayScreen';
import { SoloNumericResultScreen } from '../components/solo/SoloNumericResultScreen';
import { SoloPlayScreen } from '../components/solo/SoloPlayScreen';
import { isNewBest, SoloResultScreen } from '../components/solo/SoloResultScreen';
import { SoloSetupScreen, type SoloBests } from '../components/solo/SoloSetupScreen';
import { resolveAvatarId } from '../data/avatars';
import { useSoloGame } from '../hooks/useSoloGame';
import { useSoloNumericGame } from '../hooks/useSoloNumericGame';
import type { SoloGameState, SoloNumericGameState } from '../lib/gameEngine';
import { playMatchEnd } from '../lib/soundService';
import {
  createMatchId,
  recordSoloMatchAndStats,
  recordSoloNumericMatchAndStats,
} from '../lib/statsService';
import type { GameMode } from '../types/game';
import type { NumericSoloScope } from '../types/numericQuestion';
import type { AuthProviderType, LeaderboardScope, UserRecord } from '../types/stats';
import { saveOnce } from '../utils/saveOnce';

interface FinishedClassicGame {
  kind: 'classic';
  session: SoloGameState;
  previousBest: number | null;
  matchId: string;
}

interface FinishedNumericGame {
  kind: 'numeric';
  session: SoloNumericGameState;
  matchId: string;
}

type FinishedGame = FinishedClassicGame | FinishedNumericGame;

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

function RunningClassicGame({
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

function RunningNumericGame({
  scope,
  onFinish,
  onAbandon,
}: {
  scope: NumericSoloScope;
  onFinish: (session: SoloNumericGameState) => void;
  onAbandon: () => void;
}) {
  const { round, submitGuess, advanceNow } = useSoloNumericGame({ scope, onFinish });

  return (
    <SoloNumericPlayScreen
      round={round}
      onSubmitGuess={submitGuess}
      onAdvanceNow={advanceNow}
      onFinishEarly={() => {
        const { session } = round;
        if (session.scoredCount + session.missCount === 0) {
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
  initialGameMode = 'classic',
  onExit,
}: {
  uid: string;
  authProvider: AuthProviderType;
  record: UserRecord;
  initialGameMode?: GameMode;
  /** pendingSave: süren kayıt bitince çözülür, hata fırlatmaz */
  onExit: (pendingSave: Promise<void>) => void;
}) {
  const [gameMode, setGameMode] = useState<GameMode>(initialGameMode);
  const [scope, setScope] = useState<LeaderboardScope>('karma');
  const [numericScope, setNumericScope] = useState<NumericSoloScope>('karma');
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
        if (game.kind === 'numeric') {
          await saveOnce(`${game.matchId}:${uid}:solo-numeric`, () =>
            recordSoloNumericMatchAndStats({
              uid,
              displayName: record.profile.displayName,
              authProvider,
              matchId: game.matchId,
              session: game.session,
            }),
          );
        } else {
          await saveOnce(`${game.matchId}:${uid}:solo`, () =>
            recordSoloMatchAndStats({
              uid,
              displayName: record.profile.displayName,
              authProvider,
              matchId: game.matchId,
              session: game.session,
            }),
          );
        }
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

  const finishClassicGame = (session: SoloGameState) => {
    playMatchEnd();
    const previousBest = bests[scope] ?? null;
    const game: FinishedClassicGame = {
      kind: 'classic',
      session,
      previousBest,
      matchId: createMatchId(),
    };
    if (isNewBest(session.score, previousBest)) {
      setBests((current) => ({ ...current, [scope]: session.score }));
    }
    setStage({ name: 'result', game });
    unsavedGamesRef.current.push(game);
    saveUnsavedGames();
  };

  const finishNumericGame = (session: SoloNumericGameState) => {
    playMatchEnd();
    const game: FinishedNumericGame = {
      kind: 'numeric',
      session,
      matchId: createMatchId(),
    };
    setStage({ name: 'result', game });
    unsavedGamesRef.current.push(game);
    saveUnsavedGames();
  };

  const exit = () => onExit(pendingSaveRef.current.catch(() => undefined));

  if (stage.name === 'playing') {
    if (gameMode === 'numeric') {
      return (
        <RunningNumericGame
          key={stage.gameNumber}
          scope={numericScope}
          onFinish={finishNumericGame}
          onAbandon={() => setStage({ name: 'setup' })}
        />
      );
    }

    return (
      <RunningClassicGame
        key={stage.gameNumber}
        scope={scope}
        bestScore={bests[scope] ?? null}
        onFinish={finishClassicGame}
        onAbandon={() => setStage({ name: 'setup' })}
      />
    );
  }

  if (stage.name === 'result') {
    const { game } = stage;
    if (game.kind === 'numeric') {
      return (
        <SoloNumericResultScreen
          session={game.session}
          scope={numericScope}
          avatarId={resolveAvatarId(record.profile.avatarId)}
          hasSaveFailed={hasSaveFailed}
          onRetrySave={saveUnsavedGames}
          onPlayAgain={startGame}
          onChangeCategory={() => setStage({ name: 'setup' })}
          onExit={exit}
        />
      );
    }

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
      gameMode={gameMode}
      onGameModeChange={setGameMode}
      scope={scope}
      numericScope={numericScope}
      bests={bests}
      onScopeChange={setScope}
      onNumericScopeChange={setNumericScope}
      onStart={startGame}
      onBack={exit}
    />
  );
}
