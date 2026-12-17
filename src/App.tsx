import { lazy, Suspense, useState } from 'react';
import { MessageScreen } from './components/ui/Controls';
import { useAuthIdentity } from './hooks/useAuthIdentity';
import { isFirebaseConfigured, missingFirebaseEnvKeys } from './lib/firebase';
import { MainPage } from './pages/MainPage';

const DevGamePreviewPage = import.meta.env.DEV
  ? lazy(() => import('./pages/GamePreviewPage'))
  : null;
const DevMenuPreviewPage = import.meta.env.DEV
  ? lazy(() => import('./pages/MenuPreviewPage'))
  : null;

type PreviewMode = 'game' | 'menu' | null;

/** Geliştirmede ?preview=1 oyun ekranını, ?preview=menu ana sayfa / profil / lobi durumlarını açar. */
function readPreviewMode(): PreviewMode {
  if (!import.meta.env.DEV) {
    return null;
  }
  const value = new URLSearchParams(window.location.search).get('preview');
  if (value === null || value === '0') {
    return null;
  }
  return value === 'menu' ? 'menu' : 'game';
}

/** Firebase anahtarları girilmeden oyun çalışmaz; geliştiriciye neyin eksik olduğunu söyler. */
function SetupNeeded() {
  return (
    <MessageScreen
      title="Firebase ayarı eksik"
      subtitle={`.env.local dosyasında ${missingFirebaseEnvKeys.length} anahtar boş. Örneği .env.example dosyasında.`}
      actionLabel={import.meta.env.DEV ? 'Ekranlara bak' : undefined}
      onAction={() => window.location.assign('?preview=menu')}
    />
  );
}

function LiveApp() {
  const { identity, hasFailed, retry } = useAuthIdentity();
  return <MainPage identity={identity} hasAuthFailed={hasFailed} onRetryAuth={retry} />;
}

export default function App() {
  const [previewMode, setPreviewMode] = useState<PreviewMode>(readPreviewMode);

  if (previewMode === 'game' && DevGamePreviewPage) {
    return (
      <Suspense fallback={null}>
        <DevGamePreviewPage onExitPreview={() => setPreviewMode(null)} />
      </Suspense>
    );
  }

  if (previewMode === 'menu' && DevMenuPreviewPage) {
    return (
      <Suspense fallback={null}>
        <DevMenuPreviewPage />
      </Suspense>
    );
  }

  if (!isFirebaseConfigured) {
    return <SetupNeeded />;
  }

  return <LiveApp />;
}
