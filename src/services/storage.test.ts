import { describe, expect, it } from 'vitest';
import { LocalProgressRepository, STORAGE_KEY } from './storage';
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
