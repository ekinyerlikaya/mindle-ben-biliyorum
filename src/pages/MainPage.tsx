import { useCallback, useEffect, useRef, useState } from 'react';
import { HomeScreen } from '../components/home/HomeScreen';
import { ProfileEditScreen } from '../components/profile/ProfileEditScreen';
import { ProfileScreen } from '../components/profile/ProfileScreen';
import { RankingScreen } from '../components/ranking/RankingScreen';
import { MessageScreen } from '../components/ui/Controls';
import { resolveAvatarId } from '../data/avatars';
import { useLeaderboard, type LeaderboardId } from '../hooks/useLeaderboard';
import { useMatchHistory } from '../hooks/useMatchHistory';
import { useProfile } from '../hooks/useProfile';
import type { AuthIdentity } from '../lib/authService';
import {
  createRoom,
  joinRoom,
  leaveLobby,
  normalizeRoomCode,
  RoomError,
} from '../lib/roomService';
import type { GameMode } from '../types/game';
import type { UserRecord } from '../types/stats';
import { withTimeout } from '../utils/withTimeout';
import { GamePage, type RoomExitReason } from './GamePage';
import { SoloPage } from './SoloPage';

const ROOM_CODE_LENGTH = 6;
const ROOM_ACTION_TIMEOUT_MS = 10_000;

type PendingAction = { type: 'create' } | { type: 'solo' } | { type: 'join'; code: string };

type View =
  | { name: 'home' | 'profile' | 'solo' | 'ranking' }
  | { name: 'edit'; returnTo: 'home' | 'profile'; pending: PendingAction | null }
  | { name: 'room'; code: string };

function readRoomCodeFromUrl(): string | null {
  const raw = new URLSearchParams(window.location.search).get('room');
  const code = raw ? normalizeRoomCode(raw) : '';
  return code.length === ROOM_CODE_LENGTH ? code : null;
}

/** Sayfa yenilenince aynı odaya dönülebilsin diye oda kodu adreste tutulur. */
function writeRoomCodeToUrl(code: string | null): void {
  const url = new URL(window.location.href);
  if (code) {
    url.searchParams.set('room', code);
  } else {
    url.searchParams.delete('room');
  }
  window.history.replaceState(window.history.state, '', url);
}

function describeJoinError(error: unknown): string {
  if (error instanceof RoomError) {
    switch (error.code) {
      case 'ROOM_NOT_FOUND':
      case 'INVALID_CODE':
        return 'Oda bulunamadı';
      case 'ROOM_FULL':
        return 'Oda dolu';
      case 'GAME_ALREADY_STARTED':
        return 'Oyun başlamış';
      case 'GAME_FINISHED':
        return 'Oyun bitmiş';
    }
  }
  return 'Katılınamadı, tekrar dene';
}

function ProfileView({
  uid,
  record,
  onBack,
  onEdit,
}: {
  uid: string;
  record: UserRecord;
  onBack: () => void;
  onEdit: () => void;
}) {
  const { history, retry } = useMatchHistory(uid);
  return (
    <ProfileScreen
      uid={uid}
      record={record}
      history={history}
      onBack={onBack}
      onEdit={onEdit}
      onRetryHistory={retry}
    />
  );
}

function RankingView({
  uid,
  record,
  onBack,
}: {
  uid: string;
  record: UserRecord | null;
  onBack: () => void;
}) {
  const [boardId, setBoardId] = useState<LeaderboardId>('multiplayer');
  const { leaderboard, retry } = useLeaderboard(boardId);
  return (
    <RankingScreen
      uid={uid}
      record={record}
      boardId={boardId}
      leaderboard={leaderboard}
      onBoardChange={setBoardId}
      onRetry={retry}
      onBack={onBack}
    />
  );
}

export function MainPage({
  identity,
  hasAuthFailed,
  onRetryAuth,
}: {
  identity: AuthIdentity | null;
  hasAuthFailed: boolean;
  onRetryAuth: () => void;
}) {
  const uid = identity?.uid ?? null;
  const { status, record, reload, save } = useProfile(identity);

  const [view, setView] = useState<View>({ name: 'home' });
  const [selectedGameMode, setSelectedGameMode] = useState<GameMode>('classic');
  const [code, setCode] = useState(() => readRoomCodeFromUrl() ?? '');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [createFailed, setCreateFailed] = useState(false);
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);

  // Davet bağlantısı veya sayfa yenileme: oturum ve profil hazır olunca bir kez kullanılır
  const [linkCode, setLinkCode] = useState<string | null>(readRoomCodeFromUrl);

  const busyRef = useRef(false);
  const roomCodeRef = useRef<string | null>(null);

  const enterRoom = useCallback((roomCode: string) => {
    roomCodeRef.current = roomCode;
    writeRoomCodeToUrl(roomCode);
    setLinkCode(null);
    setCode('');
    setCodeError(null);
    setCreateFailed(false);
    setView({ name: 'room', code: roomCode });
  }, []);

  /** "Süre doldu" dedikten sonra tamamlanan işlem odada hayalet oyuncu bırakmasın. */
  const undoLateEntry = useCallback((roomCode: string, playerUid: string) => {
    if (roomCodeRef.current === roomCode || busyRef.current) return;
    leaveLobby(roomCode, playerUid).catch(() => {});
  }, []);

  const runAction = useCallback(
    (action: PendingAction, profile: UserRecord['profile']) => {
      if (!uid || busyRef.current) return;
      if (action.type === 'solo') {
        setView({ name: 'solo' });
        return;
      }
      busyRef.current = true;
      setBusy(action.type);
      setCodeError(null);
      setCreateFailed(false);

      const avatarId = resolveAvatarId(profile.avatarId);
      const request =
        action.type === 'create'
          ? createRoom({
              hostUid: uid,
              hostName: profile.displayName,
              avatarId,
              settings: {
                gameMode: selectedGameMode,
                karmaMode: true,
                questionCount: 10,
              },
            })
          : joinRoom({
              roomCode: action.code,
              uid,
              playerName: profile.displayName,
              avatarId,
            }).then((result) => result.roomCode);

      withTimeout(request, ROOM_ACTION_TIMEOUT_MS, (lateCode) =>
        undoLateEntry(lateCode, uid),
      )
        .then(enterRoom)
        .catch((error: unknown) => {
          setLinkCode(null);
          writeRoomCodeToUrl(null);
          if (action.type === 'create') {
            setCreateFailed(true);
          } else {
            setCode(action.code);
            setCodeError(describeJoinError(error));
          }
        })
        .finally(() => {
          busyRef.current = false;
          setBusy(null);
        });
    },
    [uid, selectedGameMode, enterRoom, undoLateEntry],
  );

  /** Profil yoksa önce profil açtırır; kaydedince yarım kalan işlem kendiliğinden sürer. */
  const requestAction = useCallback(
    (action: PendingAction) => {
      if (status === 'ready' && record) {
        runAction(action, record.profile);
      } else if (status === 'missing') {
        setView({ name: 'edit', returnTo: 'home', pending: action });
      }
    },
    [status, record, runAction],
  );

  useEffect(() => {
    if (!linkCode || view.name !== 'home') return;
    requestAction({ type: 'join', code: linkCode });
  }, [linkCode, view.name, requestAction]);

  const handleExitRoom = useCallback(
    (reason: RoomExitReason) => {
      const leftCode = roomCodeRef.current;
      roomCodeRef.current = null;
      writeRoomCodeToUrl(null);
      if (reason === 'removed' && leftCode) {
        setCode(leftCode);
        setCodeError('Odadan çıkarıldın');
      }
      setView({ name: 'home' });
      // Oynanan maçtan sonra galibiyet ve oyun sayısı güncel görünsün
      reload();
    },
    [reload],
  );

  if (view.name === 'room' && uid && identity) {
    return (
      <GamePage
        key={`${view.code}:${uid}`}
        roomCode={view.code}
        uid={uid}
        authProvider={identity.provider}
        onExit={handleExitRoom}
      />
    );
  }

  if (view.name === 'edit') {
    const { pending, returnTo } = view;
    return (
      <ProfileEditScreen
        initial={
          record
            ? {
                displayName: record.profile.displayName,
                avatarId: resolveAvatarId(record.profile.avatarId),
              }
            : null
        }
        onSave={async (params) => {
          const next = await save(params);
          setView({ name: returnTo });
          if (pending) {
            runAction(pending, next.profile);
          }
        }}
        onCancel={() => {
          if (pending) {
            setLinkCode(null);
            writeRoomCodeToUrl(null);
          }
          setView({ name: returnTo });
        }}
      />
    );
  }

  if (view.name === 'profile' && uid && record) {
    return (
      <ProfileView
        uid={uid}
        record={record}
        onBack={() => setView({ name: 'home' })}
        onEdit={() => setView({ name: 'edit', returnTo: 'profile', pending: null })}
      />
    );
  }

  if (view.name === 'ranking' && uid) {
    return (
      <RankingView uid={uid} record={record} onBack={() => setView({ name: 'home' })} />
    );
  }

  if (view.name === 'solo' && identity && record) {
    return (
      <SoloPage
        uid={identity.uid}
        authProvider={identity.provider}
        record={record}
        initialGameMode={selectedGameMode}
        onExit={(pendingSave) => {
          setView({ name: 'home' });
          void pendingSave.then(reload);
        }}
      />
    );
  }

  const profileStatus = hasAuthFailed && !identity ? 'error' : status;

  // Bağlantıyla gelen veya sayfayı yenileyen oyuncu ana sayfayı görmeden odaya geçsin
  if (linkCode && profileStatus !== 'error') {
    return <MessageScreen title="Odaya bağlanılıyor" subtitle={`Oda ${linkCode}`} />;
  }

  return (
    <HomeScreen
      profileStatus={profileStatus}
      record={record}
      code={code}
      codeError={codeError}
      createFailed={createFailed}
      busy={busy}
      gameMode={selectedGameMode}
      onGameModeChange={setSelectedGameMode}
      onCodeChange={(next) => {
        setCode(next);
        setCodeError(null);
      }}
      onJoin={() => requestAction({ type: 'join', code })}
      onCreate={() => requestAction({ type: 'create' })}
      onPlaySolo={() => requestAction({ type: 'solo' })}
      onOpenRanking={() => setView({ name: 'ranking' })}
      onOpenProfile={() =>
        setView(
          record
            ? { name: 'profile' }
            : { name: 'edit', returnTo: 'home', pending: null },
        )
      }
      onRetryConnection={identity ? reload : onRetryAuth}
    />
  );
}
