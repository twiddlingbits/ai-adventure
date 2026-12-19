export type Store<T> = {
  update<R>(
    key: string,
    change: (current: T | null) => { value: T | null; result: R },
  ): Promise<R>;
  reserveCall(maxTotal: number): Promise<boolean>;
};

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function memoryStore<T>(now: () => number = Date.now): Store<T> {
  const sessions = new Map<string, { json: string; expiresAt: number }>();
  let calls = 0;

  return {
    async update(key, change) {
      // This synchronous block is atomic within a worker.
      const time = now();
      for (const [sessionKey, record] of sessions) {
        if (record.expiresAt <= time) sessions.delete(sessionKey);
      }

      const existing = sessions.get(key);
      const current = existing ? JSON.parse(existing.json) as T : null;
      const { value, result } = change(current);

      if (value === null) {
        sessions.delete(key);
      } else {
        const json = JSON.stringify(value);
        if (json !== existing?.json) {
          sessions.set(key, { json, expiresAt: time + SESSION_TTL_MS });
        }
      }
      return result;
    },

    async reserveCall(maxTotal) {
      if (!Number.isSafeInteger(maxTotal) || calls >= maxTotal) return false;
      calls += 1;
      return true;
    },
  };
}
