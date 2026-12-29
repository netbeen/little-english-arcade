import pronunciationData from './pronunciations.json';

export interface Pronunciation {
  file: string;
  url: string;
  source: string;
  author: string;
  license: string;
  licenseUrl: string;
  accent: string;
  changes: string;
}
export const pronunciations: Record<string, Pronunciation> = pronunciationData;

export interface AudioPort {
  availableWords?(): readonly string[];
  ready(): Promise<boolean>;
  describeVoice(): string;
  prompt(word: string, volume: number, slow?: boolean): Promise<boolean>;
  speak(text: string, volume: number, slow?: boolean): Promise<boolean>;
  celebrate(volume: number): Promise<boolean>;
  cannon?(volume: number): void;
  effect(correct: boolean, volume: number): void;
  stop(): void;
}

/** Human target words plus one generated spoken instruction; no runtime system TTS. */
export class RecordedAudio implements AudioPort {
  private context?: AudioContext;
  private pending?: () => void;
  private sources: (AudioBufferSourceNode | OscillatorNode)[] = [];
  private cache = new Map<string, AudioBuffer>();
  private generation = 0;
  private downloadedWords: string[] = [];
  availableWords(): readonly string[] {
    return this.downloadedWords;
  }

  async ready(): Promise<boolean> {
    this.context ??= new AudioContext();
    if (this.context.state === 'suspended') await this.context.resume();
    // The file inventory is refreshed by the resumable downloader, not assumed from source URLs.
    const inventory = await fetch(`${import.meta.env.BASE_URL}audio/available.json`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!inventory.ok || inventory.headers.get('content-type')?.includes('text/html'))
      throw new Error('Recording inventory unavailable');
    const words: unknown = await inventory.json();
    if (!Array.isArray(words) || !words.every((word) => typeof word === 'string'))
      throw new Error('Invalid audio inventory');
    this.downloadedWords = words.filter((word) => word in pronunciations);
    // A real decode check, before the child's session clock starts.
    await Promise.all([this.load('map'), this.load('prompt-find')]);
    return true;
  }

  describeVoice(): string {
    return 'Human word recordings · Wikimedia Commons · US, British and Australian English';
  }

  private async load(word: string): Promise<AudioBuffer> {
    const cached = this.cache.get(word);
    if (cached) return cached;
    const item = pronunciations[word];
    const file =
      word === 'prompt-find'
        ? 'prompt-find.wav'
        : word === 'level-cheer'
          ? 'level-cheer.wav'
          : item?.file;
    if (!file || !this.context) throw new Error(`No verified recording for ${word}`);
    // Keep word audio local and offline after the asset sync. No child data leaves the app.
    const response = await fetch(`${import.meta.env.BASE_URL}audio/${file}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok || response.headers.get('content-type')?.includes('text/html'))
      throw new Error(`Recording unavailable: ${word}`);
    const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
    if (buffer.duration < 0.15 || buffer.duration > 8)
      throw new Error(`Unexpected recording duration: ${word}`);
    this.cache.set(word, buffer);
    return buffer;
  }

  async prompt(word: string, volume: number, slow = false): Promise<boolean> {
    this.cancelPlayback();
    const generation = this.generation;
    if (!this.context || !(word in pronunciations)) return false;
    let introduction: AudioBuffer;
    let target: AudioBuffer;
    try {
      // Decode both before speaking: a slow disk/network must not split the question.
      [introduction, target] = await Promise.all([this.load('prompt-find'), this.load(word)]);
    } catch {
      return false;
    }
    if (generation !== this.generation) return false;
    if (!(await this.play(introduction, volume, false, generation))) return false;
    if (generation !== this.generation) return false;
    // The intro contains a short natural pause already; avoid a second long gap.
    return this.play(target, volume, slow, generation, 0.06);
  }

  async speak(text: string, volume: number, slow = false): Promise<boolean> {
    this.cancelPlayback();
    const generation = this.generation;
    const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
    if (!words.length || !this.context) return false;
    for (const word of words) {
      let buffer: AudioBuffer;
      try {
        buffer = await this.load(word);
      } catch {
        return false;
      }
      if (generation !== this.generation) return false;
      const okay = await this.play(buffer, volume, slow, generation);
      if (!okay) return false;
    }
    return true;
  }

  private play(
    buffer: AudioBuffer,
    volume: number,
    slow: boolean,
    generation: number,
    leadIn?: number,
  ): Promise<boolean> {
    const context = this.context!;
    return new Promise((resolve) => {
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      // Do not pitch-shift consonants or stretch recordings; repeat normally for a hint.
      source.playbackRate.value = 1;
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(context.destination);
      this.sources.push(source);
      let settled = false;
      const finish = (okay: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        source.onended = null;
        this.sources = this.sources.filter((candidate) => candidate !== source);
        this.pending = undefined;
        source.disconnect();
        gain.disconnect();
        resolve(okay && generation === this.generation);
      };
      const timeout = setTimeout(() => finish(false), 10000);
      this.pending = () => finish(false);
      source.onended = () => finish(true);
      // Short silent lead-in protects the first consonant after device wake-up.
      source.start(context.currentTime + (leadIn ?? (slow ? 0.28 : 0.18)));
    });
  }

  async celebrate(volume: number): Promise<boolean> {
    this.cancelPlayback();
    const generation = this.generation;
    try {
      const buffer = await this.load('level-cheer');
      if (generation !== this.generation) return false;
      return await this.play(buffer, volume * 0.85, false, generation);
    } catch {
      return false;
    }
  }

  /** Short, quiet cartoon pop; no loud realistic weapon sample. */
  cannon(volume: number): void {
    const context = this.context;
    if (!context || volume <= 0) return;
    const note = context.createOscillator();
    const gain = context.createGain();
    note.type = 'sine';
    note.frequency.setValueAtTime(150, context.currentTime);
    note.frequency.exponentialRampToValueAtTime(65, context.currentTime + 0.18);
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.linearRampToValueAtTime(volume * 0.12, context.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.22);
    note.connect(gain);
    gain.connect(context.destination);
    this.sources.push(note);
    note.onended = () => {
      this.sources = this.sources.filter((item) => item !== note);
      note.disconnect();
      gain.disconnect();
    };
    note.start();
    note.stop(context.currentTime + 0.24);
  }

  effect(correct: boolean, volume: number): void {
    const context = this.context;
    if (!context) return;
    const frequencies = correct ? [523.25, 659.25, 783.99] : [261.63, 220];
    const start = context.currentTime;
    frequencies.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = correct ? 'sine' : 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start + index * 0.11);
      gain.gain.linearRampToValueAtTime(volume * 0.14, start + index * 0.11 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, start + index * 0.11 + 0.18);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start + index * 0.11);
      oscillator.stop(start + index * 0.11 + 0.2);
      this.sources.push(oscillator);
      oscillator.onended = () => {
        this.sources = this.sources.filter((node) => node !== oscillator);
        oscillator.disconnect();
        gain.disconnect();
      };
    });
  }

  private cancelPlayback(): void {
    this.generation += 1;
    this.pending?.();
    this.pending = undefined;
    this.sources.forEach((source) => {
      try {
        source.stop();
      } catch {
        /* Already ended. */
      }
    });
    this.sources = [];
  }
  stop(): void {
    this.cancelPlayback();
  }
}
