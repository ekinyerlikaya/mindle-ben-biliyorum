export class TimeoutError extends Error {
  constructor() {
    super('İşlem zaman aşımına uğradı.');
    this.name = 'TimeoutError';
  }
}

/**
 * Firebase çağrıları çevrimdışıyken sonsuza kadar bekleyebilir; bu yardımcı bekleyişe üst sınır koyar.
 * Asıl işlem süre dolduktan sonra yine de başarılı olursa onLateSuccess çağrılır.
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  onLateSuccess?: (value: T) => void,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let timedOut = false;
    const timerId = window.setTimeout(() => {
      timedOut = true;
      reject(new TimeoutError());
    }, timeoutMs);

    promise.then(
      (value) => {
        window.clearTimeout(timerId);
        if (timedOut) {
          onLateSuccess?.(value);
        } else {
          resolve(value);
        }
      },
      (error: unknown) => {
        window.clearTimeout(timerId);
        if (!timedOut) {
          reject(error);
        }
      },
    );
  });
}
