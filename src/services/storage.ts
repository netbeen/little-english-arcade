import { initialProgress, progressSchema, type Progress } from '../features/phonics/model';

export const STORAGE_KEY = 'little-english-arcade.progress.v2';
export interface ProgressRepository {
  load(): { progress: Progress; error?: string };
  save(progress: Progress): void;
}

/** Parse untrusted browser storage at the boundary; never interpolate it as markup. */
export class LocalProgressRepository implements ProgressRepository {
  constructor(private readonly storage: Storage = localStorage) {}

  load(): { progress: Progress; error?: string } {
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (raw === null) return { progress: initialProgress() };
      const result = progressSchema.safeParse(JSON.parse(raw));
      if (result.success) return { progress: result.data };
      return {
        progress: initialProgress(),
        error: 'Saved data is invalid. Ask a grown-up to recover or reset it in Parent Space.',
      };
    } catch {
      return {
        progress: initialProgress(),
        error: 'Saved data could not be read. Ask a grown-up to check browser storage.',
      };
    }
  }

  save(progress: Progress): void {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }
}
