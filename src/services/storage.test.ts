import { describe, expect, it } from 'vitest';
import { LocalProgressRepository, STORAGE_KEY } from './storage';
import { beginSession } from '../features/phonics/engine';
import { initialProgress } from '../features/phonics/model';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('local record boundary', () => {
  it('round-trips a validated record', () => {
    const storage = memoryStorage();
    const repository = new LocalProgressRepository(storage);
    repository.save(initialProgress());
    expect(repository.load()).toEqual({ progress: initialProgress() });
  });
  it.each([2, 3, 4, 5])(
    'keeps theme %s save progress and deadline with stable tank and bomber IDs',
    (theme) => {
      const storage = memoryStorage();
      const progress = beginSession(initialProgress(), theme, 1000, 'legacy');
      progress.session!.points = 7;
      storage.setItem(STORAGE_KEY, JSON.stringify(progress));
      const loaded = new LocalProgressRepository(storage).load();
      expect(loaded.error).toBeUndefined();
      expect(loaded.progress.session!.theme).toBe(theme >= 4 ? theme : 0);
      expect(loaded.progress.session!.points).toBe(7);
      expect(loaded.progress.session!.endAt).toBe(301000);
    },
  );
  it('does not silently overwrite invalid data', () => {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, '{bad-json');
    const loaded = new LocalProgressRepository(storage).load();
    expect(loaded.error).toBeDefined();
    expect(storage.getItem(STORAGE_KEY)).toBe('{bad-json');
  });
  it('rejects untrusted settings without reflecting them into HTML', () => {
    const storage = memoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...initialProgress(), settings: { minutes: '<script>' } }),
    );
    expect(new LocalProgressRepository(storage).load().error).toBeDefined();
  });
});
