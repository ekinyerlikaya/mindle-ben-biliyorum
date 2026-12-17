import { useState, type ReactNode } from 'react';
import { HomeScreen, type HomeScreenProps } from '../components/home/HomeScreen';
import { LobbyScreen } from '../components/lobby/LobbyScreen';
import { ProfileEditScreen } from '../components/profile/ProfileEditScreen';
import { ProfileScreen, type ProfileTab } from '../components/profile/ProfileScreen';
import { RankingScreen } from '../components/ranking/RankingScreen';
import { ResultScreen } from '../components/result/ResultScreen';
import { SoloPlayScreen } from '../components/solo/SoloPlayScreen';
import { SoloResultScreen } from '../components/solo/SoloResultScreen';
import { SoloSetupScreen, type SoloBests } from '../components/solo/SoloSetupScreen';
import { Screen } from '../components/ui/Controls';
import { getQuestionById } from '../data/questions';
import type {
  LeaderboardId,
  LeaderboardRow,
  LeaderboardState,
} from '../hooks/useLeaderboard';
import type { SoloOutcome } from '../hooks/useSoloGame';
import type { SoloGameState } from '../lib/gameEngine';
import { createEmptyStats, type StoredMatchItem } from '../lib/statsService';
import type { AvatarId } from '../types/avatar';
import type { RoomPlayer, RoomSettings, RoomState } from '../types/game';
import type { LeaderboardScope, UserRecord } from '../types/stats';

/**
 * Yalnızca geliştirme: Firebase olmadan ana sayfa, profil ve lobi durumlarını gösterir.
 * ?preview=menu listeyi, ?preview=menu&durum=lobi-kurucu tek ekranı açar. &uzun=1 uzun adla dener.
 */

const MY_UID = 'uid_ekin';
const ROOM_CODE = 'KTR4M7';
const DAY_MS = 86_400_000;

const query = new URLSearchParams(window.location.search);
const useLongNames = query.has('uzun');
const MY_NAME = useLongNames ? 'Muhammed Emirhan Yıldızl' : 'Ekin';
const THIRD_NAME = useLongNames ? 'Abdurrahman Karaosmanoğl' : 'Mert';

const noop = () => {};
const resolved = async () => {};

const profile: UserRecord['profile'] = {
  displayName: MY_NAME,
  avatarId: 'ufuk',
  authProvider: 'anonymous',
  createdAt: 1,
  updatedAt: 1,
};

const fullRecord: UserRecord = {
  profile,
  stats: {
    multiplayerPlayed: 15,
    multiplayerWins: 8,
    multiplayerTotalPoints: 7_340,
    soloPlayed: 6,
    soloBestScore: 2_300,
    totalCorrect: 136,
    totalWrong: 64,
  },
  soloBestByScope: {
    karma: { score: 2_300, achievedAt: 1 },
    'tarih-cografya': { score: 1_400, achievedAt: 1 },
    'bilim-teknoloji': { score: 900, achievedAt: 1 },
    spor: { score: 1_100, achievedAt: 1 },
  },
};

const emptyRecord: UserRecord = { profile, stats: createEmptyStats() };

function buildMatch(
  id: string,
  daysAgo: number,
  mine: { score: number; rank: number },
  rivals: string[],
  extra: Partial<StoredMatchItem> = {},
): StoredMatchItem {
  const players: StoredMatchItem['players'] = {
    [MY_UID]: { name: MY_NAME, correctCount: 5, wrongCount: 2, ...mine },
  };
  const rivalRanks = [1, 2, 3, 4].filter((rank) => rank !== mine.rank);
  rivals.forEach((name, index) => {
    players[`rakip_${index}`] = {
      name,
      score: 100,
      rank: rivalRanks[index],
      correctCount: 1,
      wrongCount: 1,
    };
  });
  return {
    id,
    mode: rivals.length > 0 ? 'multiplayer' : 'solo',
    karmaMode: true,
    questionCount: 10,
    hadGoldenQuestion: false,
    winnerId: mine.rank === 1 ? MY_UID : 'rakip_0',
    finishedAt: Date.now() - daysAgo * DAY_MS,
    players,
    ...extra,
  };
}

const matches: StoredMatchItem[] = [
  buildMatch('m1', 0, { score: 845, rank: 1 }, ['Ece', THIRD_NAME]),
  buildMatch('m2', 0, { score: -50, rank: 3 }, ['Ece', 'Deniz', THIRD_NAME]),
  buildMatch('m3', 1, { score: 2_300, rank: 1 }, []),
  buildMatch('m4', 1, { score: 612, rank: 2 }, ['Deniz']),
  buildMatch('m5', 4, { score: 720, rank: 1 }, ['Ece', 'Deniz'], {
    hadGoldenQuestion: true,
  }),
  buildMatch('m6', 5, { score: 1_100, rank: 1 }, [], {
    karmaMode: false,
    categories: ['spor'],
  }),
  buildMatch('m7', 400, { score: 310, rank: 2 }, ['Deniz']),
];

function buildPlayer(
  name: string,
  avatarId: AvatarId | undefined,
  connected = true,
): RoomPlayer {
  return {
    name,
    avatarId,
    score: 0,
    correctCount: 0,
    wrongCount: 0,
    connected,
    joinedAt: 1,
  };
}

function buildRoom(variant: 'full' | 'alone' | 'guest' | 'dropped'): RoomState {
  const me = buildPlayer(MY_NAME, 'ufuk');
  const base = {
    status: 'lobby',
    createdAt: 1,
    settings: { karmaMode: true, questionCount: 10 },
  } as const;

  if (variant === 'alone') {
    return {
      ...base,
      hostId: MY_UID,
      slots: { s1: MY_UID },
      players: { [MY_UID]: me },
    };
  }
  if (variant === 'guest') {
    return {
      ...base,
      hostId: 'uid_ece',
      slots: { s1: 'uid_ece', s2: MY_UID, s3: 'uid_mert' },
      players: {
        uid_ece: buildPlayer(useLongNames ? THIRD_NAME : 'Ece', 'tutulma'),
        [MY_UID]: me,
        uid_mert: buildPlayer(THIRD_NAME, 'kadran'),
      },
    };
  }
  return {
    ...base,
    hostId: MY_UID,
    slots: { s1: MY_UID, s2: 'uid_ece', s3: 'uid_mert' },
    players: {
      [MY_UID]: me,
      uid_ece: buildPlayer('Ece', 'tutulma'),
      uid_mert: buildPlayer(THIRD_NAME, 'kadran', variant !== 'dropped'),
    },
  };
}

function HomePreview(props: Partial<HomeScreenProps>) {
  const [code, setCode] = useState(props.code ?? '');
  const [codeError, setCodeError] = useState(props.codeError ?? null);
  return (
    <HomeScreen
      profileStatus="ready"
      record={fullRecord}
      createFailed={false}
      busy={null}
      onJoin={() => setCodeError('Oda bulunamadı')}
      onCreate={noop}
      onPlaySolo={noop}
      onOpenRanking={noop}
      onOpenProfile={noop}
      onRetryConnection={noop}
      {...props}
      code={code}
      codeError={codeError}
      onCodeChange={(next) => {
        setCode(next);
        setCodeError(null);
      }}
    />
  );
}

function ProfilePreview({ record, tab }: { record: UserRecord; tab: ProfileTab }) {
  return (
    <ProfileScreen
      uid={MY_UID}
      record={record}
      initialTab={tab}
      history={{ status: 'ready', matches: record === fullRecord ? matches : [] }}
      onBack={noop}
      onEdit={noop}
      onRetryHistory={noop}
    />
  );
}

function LobbyPreview({
  variant,
  sheetOpen = false,
  failing = false,
}: {
  variant: Parameters<typeof buildRoom>[0];
  sheetOpen?: boolean;
  failing?: boolean;
}) {
  const [room, setRoom] = useState(() => buildRoom(variant));
  const fail = () => Promise.reject(new Error('önizleme'));
  return (
    <LobbyScreen
      room={room}
      roomCode={ROOM_CODE}
      myUid={MY_UID}
      isLeaving={false}
      initialSheetOpen={sheetOpen}
      onLeave={resolved}
      onStart={fail}
      onKick={failing ? fail : resolved}
      onUpdateSettings={async (settings: RoomSettings) => {
        setRoom((previous) => ({ ...previous, settings }));
      }}
    />
  );
}

/** Altın Soru'da iki oyuncu aynı puandadır; kazananı winnerId belirler. */
function ResultPreview({
  winner,
  hostUid = MY_UID,
  golden = false,
  playerCount = 4,
  saveFailed = false,
}: {
  winner: 'me' | 'other';
  hostUid?: string;
  golden?: boolean;
  playerCount?: 2 | 4;
  saveFailed?: boolean;
}) {
  const otherScore = winner === 'me' ? (golden ? 845 : 612) : 845;
  const myScore = winner === 'me' ? 845 : golden ? 845 : 612;
  const score = (player: RoomPlayer, points: number, correct: number) => ({
    ...player,
    score: points,
    correctCount: correct,
    wrongCount: 2,
  });
  const players: RoomState['players'] = {
    [MY_UID]: score(buildPlayer(MY_NAME, 'ufuk'), myScore, 7),
    uid_ece: score(
      buildPlayer(useLongNames ? THIRD_NAME : 'Ece', 'tutulma'),
      otherScore,
      6,
    ),
  };
  if (playerCount === 4) {
    players.uid_mert = score(buildPlayer(THIRD_NAME, 'kadran'), 88, 1);
    players.uid_deniz = score(buildPlayer('Deniz', 'basamak', false), -150, 0);
  }

  return (
    <ResultScreen
      room={{
        status: 'finished',
        createdAt: 1,
        hostId: hostUid,
        settings: { karmaMode: true, questionCount: 10 },
        questionIds: Array.from({ length: 10 }, (_, index) => `s${index}`),
        usedQuestionIds: Object.fromEntries(
          Array.from({ length: golden ? 11 : 10 }, (_, index) => [`s${index}`, true]),
        ) as Record<string, true>,
        winnerId: winner === 'me' ? MY_UID : 'uid_ece',
        players,
      }}
      myUid={MY_UID}
      isLeaving={false}
      hasSaveFailed={saveFailed}
      onRetrySave={noop}
      onLeave={noop}
      onPlayAgain={() => Promise.reject(new Error('önizleme'))}
    />
  );
}

function buildSoloSession(
  score: number,
  wrongCount: number,
  status: SoloGameState['status'] = 'playing',
): SoloGameState {
  return {
    karmaMode: true,
    questionIds: [],
    currentIndex: 0,
    lives: 3 - wrongCount,
    score,
    correctCount: score / 100,
    wrongCount,
    status,
  };
}

function SoloSetupPreview() {
  const [scope, setScope] = useState<LeaderboardScope>('karma');
  const bests: SoloBests = {
    karma: 2_300,
    'tarih-cografya': 1_400,
    'bilim-teknoloji': 900,
    spor: 1_100,
  };
  return (
    <SoloSetupScreen
      scope={scope}
      bests={bests}
      onScopeChange={setScope}
      onStart={noop}
      onBack={noop}
    />
  );
}

function SoloPlayPreview({
  outcome,
  wrongCount = 1,
  ratio = 0.72,
}: {
  outcome: SoloOutcome | null;
  wrongCount?: number;
  ratio?: number;
}) {
  // Soru bankasındaki en uzun sorulardan biri: yazının sığdığı da görülsün
  const question = getQuestionById('genel-kultur-092');
  if (!question) return null;
  return (
    <SoloPlayScreen
      round={{
        session: buildSoloSession(700, wrongCount),
        question,
        questionNumber: 9,
        deadlineMs: 0,
        outcome,
      }}
      bestScore={2_300}
      onSelectOption={noop}
      onFinishEarly={noop}
      previewFreezeTimerRatio={ratio}
    />
  );
}

function SoloResultPreview({
  score,
  previousBest,
  saveFailed = false,
}: {
  score: number;
  previousBest: number | null;
  saveFailed?: boolean;
}) {
  return (
    <SoloResultScreen
      session={buildSoloSession(score, 3, 'finished')}
      scope="karma"
      avatarId="ufuk"
      previousBest={previousBest}
      hasSaveFailed={saveFailed}
      onRetrySave={noop}
      onPlayAgain={noop}
      onChangeCategory={noop}
      onExit={noop}
    />
  );
}

const RANKING_NAMES = ['Deniz', THIRD_NAME, 'Ece', 'Zeynep', 'Kerem', 'Selin', 'Burak'];

function buildRankingRows(kind: 'multiplayer' | 'solo', count: number): LeaderboardRow[] {
  return Array.from({ length: count }, (_, index) => {
    const isMe = index === 2;
    const row = {
      uid: isMe ? MY_UID : `uid_${index}`,
      name: isMe ? MY_NAME : RANKING_NAMES[index % RANKING_NAMES.length],
    };
    return kind === 'solo'
      ? { ...row, value: Math.max(100, 2_900 - index * 300) }
      : {
          ...row,
          value: Math.max(0, 12 - index * 2),
          gamesPlayed: Math.max(1, 21 - index * 3),
          totalPoints: 9_200 - index * 1_900,
        };
  });
}

function RankingPreview({
  initialBoard,
  leaderboard,
  uid = MY_UID,
  sheetOpen,
}: {
  initialBoard: LeaderboardId;
  leaderboard?: LeaderboardState;
  uid?: string;
  sheetOpen?: boolean;
}) {
  const [boardId, setBoardId] = useState<LeaderboardId>(initialBoard);
  return (
    <RankingScreen
      uid={uid}
      record={fullRecord}
      boardId={boardId}
      leaderboard={
        leaderboard ?? {
          status: 'ready',
          rows: buildRankingRows(boardId === 'multiplayer' ? 'multiplayer' : 'solo', 14),
        }
      }
      initialSheetOpen={sheetOpen}
      onBoardChange={setBoardId}
      onRetry={noop}
      onBack={noop}
    />
  );
}

const STATES: readonly { id: string; label: string; render: () => ReactNode }[] = [
  { id: 'ana', label: 'Ana sayfa', render: () => <HomePreview /> },
  {
    id: 'ana-ilk',
    label: 'Ana sayfa: ilk açılış',
    render: () => <HomePreview profileStatus="missing" record={null} />,
  },
  {
    id: 'ana-hata',
    label: 'Ana sayfa: oda bulunamadı',
    render: () => <HomePreview code="KTR4M8" codeError="Oda bulunamadı" />,
  },
  {
    id: 'ana-yukleniyor',
    label: 'Ana sayfa: yükleniyor',
    render: () => <HomePreview profileStatus="loading" record={null} />,
  },
  {
    id: 'ana-baglanti-yok',
    label: 'Ana sayfa: bağlantı yok',
    render: () => <HomePreview profileStatus="error" record={null} />,
  },
  {
    id: 'ana-kurulamadi',
    label: 'Ana sayfa: oda kurulamadı',
    render: () => <HomePreview createFailed />,
  },
  {
    id: 'profil-gecmis',
    label: 'Profil: geçmiş',
    render: () => <ProfilePreview record={fullRecord} tab="history" />,
  },
  {
    id: 'profil-rekor',
    label: 'Profil: rekorlar',
    render: () => <ProfilePreview record={fullRecord} tab="records" />,
  },
  {
    id: 'profil-bos',
    label: 'Profil: henüz oyun yok',
    render: () => <ProfilePreview record={emptyRecord} tab="history" />,
  },
  {
    id: 'duzenle',
    label: 'Ad ve avatar',
    render: () => (
      <ProfileEditScreen
        initial={{ displayName: MY_NAME, avatarId: 'prizma' }}
        onSave={() => Promise.reject(new Error('önizleme'))}
        onCancel={noop}
      />
    ),
  },
  {
    id: 'duzenle-ilk',
    label: 'Ad ve avatar: ilk açılış',
    render: () => <ProfileEditScreen initial={null} onSave={resolved} onCancel={noop} />,
  },
  {
    id: 'lobi-kurucu',
    label: 'Lobi: kurucu',
    render: () => <LobbyPreview variant="full" />,
  },
  {
    id: 'lobi-tek',
    label: 'Lobi: kurucu tek başına',
    render: () => <LobbyPreview variant="alone" />,
  },
  {
    id: 'lobi-misafir',
    label: 'Lobi: misafir',
    render: () => <LobbyPreview variant="guest" />,
  },
  {
    id: 'lobi-koptu',
    label: 'Lobi: bir oyuncu koptu',
    render: () => <LobbyPreview variant="dropped" failing />,
  },
  {
    id: 'kategori',
    label: 'Lobi: kategori seçimi',
    render: () => <LobbyPreview variant="full" sheetOpen />,
  },
  {
    id: 'sonuc-kazandin',
    label: 'Sonuç: kazandın',
    render: () => <ResultPreview winner="me" />,
  },
  {
    id: 'sonuc-kaybettin',
    label: 'Sonuç: başkası kazandı',
    render: () => <ResultPreview winner="other" hostUid="uid_ece" />,
  },
  {
    id: 'sonuc-altin',
    label: 'Sonuç: Altın Soru, kurucu',
    render: () => <ResultPreview winner="other" golden />,
  },
  {
    id: 'sonuc-iki-kisi',
    label: 'Sonuç: iki kişilik oyun',
    render: () => <ResultPreview winner="me" playerCount={2} hostUid="uid_ece" />,
  },
  {
    id: 'sonuc-kayit-hatasi',
    label: 'Sonuç: kayıt hatası',
    render: () => <ResultPreview winner="me" saveFailed />,
  },
  {
    id: 'solo-hazirlik',
    label: 'Tek başına: kategori seçimi',
    render: () => <SoloSetupPreview />,
  },
  {
    id: 'solo-soru',
    label: 'Tek başına: soru',
    render: () => <SoloPlayPreview outcome={null} />,
  },
  {
    id: 'solo-dogru',
    label: 'Tek başına: doğru',
    render: () => <SoloPlayPreview outcome={{ isCorrect: true, selectedOption: 1 }} />,
  },
  {
    id: 'solo-yanlis',
    label: 'Tek başına: yanlış',
    render: () => (
      <SoloPlayPreview
        outcome={{ isCorrect: false, selectedOption: 3 }}
        wrongCount={2}
      />
    ),
  },
  {
    id: 'solo-sure',
    label: 'Tek başına: süre doldu, can bitti',
    render: () => <SoloPlayPreview outcome={{ isCorrect: false }} wrongCount={3} />,
  },
  {
    id: 'solo-rekor',
    label: 'Tek başına: yeni rekor',
    render: () => <SoloResultPreview score={2_600} previousBest={2_300} />,
  },
  {
    id: 'solo-sonuc',
    label: 'Tek başına: rekor kırılmadı',
    render: () => <SoloResultPreview score={700} previousBest={2_300} saveFailed />,
  },
  {
    id: 'sira-cok',
    label: 'Sıralama: çok oyunculu',
    render: () => <RankingPreview initialBoard="multiplayer" />,
  },
  {
    id: 'sira-tek',
    label: 'Sıralama: tek başına',
    render: () => <RankingPreview initialBoard="karma" />,
  },
  {
    id: 'sira-kategori',
    label: 'Sıralama: kategori seçimi',
    render: () => <RankingPreview initialBoard="karma" sheetOpen />,
  },
  {
    id: 'sira-disi',
    label: 'Sıralama: ilk 50 dışında',
    render: () => (
      <RankingPreview
        initialBoard="karma"
        uid="uid_yok"
        leaderboard={{ status: 'ready', rows: buildRankingRows('solo', 50) }}
      />
    ),
  },
  {
    id: 'sira-bos',
    label: 'Sıralama: liste boş',
    render: () => (
      <RankingPreview
        initialBoard="spor"
        leaderboard={{ status: 'ready', rows: [] }}
      />
    ),
  },
  {
    id: 'sira-yukleniyor',
    label: 'Sıralama: yükleniyor',
    render: () => (
      <RankingPreview initialBoard="multiplayer" leaderboard={{ status: 'loading' }} />
    ),
  },
  {
    id: 'sira-hata',
    label: 'Sıralama: yüklenemedi',
    render: () => (
      <RankingPreview initialBoard="multiplayer" leaderboard={{ status: 'error' }} />
    ),
  },
];

export default function MenuPreviewPage() {
  const active = STATES.find((state) => state.id === query.get('durum'));
  if (active) {
    return active.render();
  }

  return (
    <Screen>
      <h1 className="py-3 text-[28px] leading-[1.1] font-black">Ekran önizlemesi</h1>
      <nav className="flex flex-col gap-2 pb-4">
        {STATES.map((state) => (
          <a
            key={state.id}
            href={`?preview=menu&durum=${state.id}${useLongNames ? '&uzun=1' : ''}`}
            className="ui-tint flex min-h-[48px] items-center rounded-[16px] px-4 text-[18px] font-extrabold text-inherit no-underline"
          >
            {state.label}
          </a>
        ))}
        <a
          href="?preview=1"
          className="ui-tint flex min-h-[48px] items-center rounded-[16px] px-4 text-[18px] font-extrabold text-inherit no-underline"
        >
          Oyun ekranı
        </a>
      </nav>
    </Screen>
  );
}
