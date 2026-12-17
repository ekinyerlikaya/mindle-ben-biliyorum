import { withTimeout } from './withTimeout';

const SAVE_TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 1_500;

const startedSaves = new Map<string, Promise<void>>();

/**
 * Aynı maç kaydına ikinci kez başlamayı önler ve ilk hatada bir kez kendisi yeniden dener.
 * Başarısız kalan kayıt unutulur; oyuncu "Tekrar dene" ile yeniden başlatabilir.
 */
export function saveOnce(key: string, run: () => Promise<unknown>): Promise<void> {
  const started = startedSaves.get(key);
  if (started) {
    return started;
  }

  const attempt = () => withTimeout(run(), SAVE_TIMEOUT_MS);
  const save = attempt()
    .catch(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, RETRY_DELAY_MS));
      return attempt();
    })
    .then(() => undefined);

  startedSaves.set(key, save);
  save.catch(() => startedSaves.delete(key));
  return save;
}
