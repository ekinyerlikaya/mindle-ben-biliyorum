import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/overpass/latin-700.css';
import '@fontsource/overpass/latin-ext-700.css';
import '@fontsource/overpass/latin-800.css';
import '@fontsource/overpass/latin-ext-800.css';
import '@fontsource/overpass/latin-900.css';
import '@fontsource/overpass/latin-ext-900.css';
import App from './App';
import { initSoundUnlock } from './lib/soundService';
import { NativeShell } from './native/NativeShell';
import './index.css';

initSoundUnlock();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <>
      <App />
      <NativeShell />
    </>
  </StrictMode>,
);
