import { DIG_CYCLE_MS, LEVEL_CELEBRATION_MS, TRUCK_DRIVE_MS } from './construction';
import type { AudioPort } from '../../services/audio';
import type { ProgressRepository } from '../../services/storage';
import { STORAGE_KEY } from '../../services/storage';
import { lessons, themes } from './curriculum';
import { missionFor, rewardMessage } from './missions';
import { createParentChallenge, solveParentChallenge, type ParentChallenge } from './parentGate';
import {
  answer,
  beginSession,
  endSession,
  nextQuestion,
  remaining,
  selectRound,
  renewParentTime,
} from './engine';
import type { Phase, Progress, Settings } from './model';

export interface Snapshot {
  progress: Progress;
  phase: Phase;
  theme: number;
  selectedLevel: number;
  parentChallenge: ParentChallenge;
  parentUnlocked: boolean;
  parentOpen: boolean;
  storageError: string | null;
  blocked: boolean;
  message: string;
  now: number;
}
interface Dependencies {
  repository: ProgressRepository;
  audio: AudioPort;
  now?: () => number;
  random?: () => number;
  delay?: (milliseconds: number) => Promise<void>;
}

/** Single owner for async orchestration; pure learning rules live in engine.ts. */
export class GameController {
  private snapshot: Snapshot;
  private listeners = new Set<() => void>();
  private generation = 0;
  private saveAt = 0;
  private readonly clock: () => number;
  private readonly random: () => number;
  private readonly delay: (milliseconds: number) => Promise<void>;
  private disposed = false;
  private startSource: 'home' | 'levels' | 'paused' = 'home';
  private parentReturnPhase: Phase = 'home';

  constructor(private readonly dependencies: Dependencies) {
    const wallStart = Date.now();
    const monotonicStart = performance.now();
    this.clock =
      dependencies.now ??
      (() => Math.max(Date.now(), wallStart + performance.now() - monotonicStart));
    this.random = dependencies.random ?? Math.random;
    this.delay = dependencies.delay ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    const loaded = dependencies.repository.load();
    const now = this.clock();
    let progress = loaded.progress;
    if (progress.session && remaining(progress.session, now) === 0) progress = endSession(progress);
    this.snapshot = {
      progress,
      phase: progress.session?.finished ? 'ended' : 'home',
      theme: progress.session?.theme ?? 0,
      selectedLevel: progress.session?.lesson ?? progress.settings.lesson,
      parentChallenge: createParentChallenge(this.random),
      parentUnlocked: false,
      parentOpen: false,
      storageError: loaded.error ?? null,
      blocked: false,
      message: '',
      now,
    };
  }

  getSnapshot = (): Snapshot => this.snapshot;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  private update(patch: Partial<Snapshot>): void {
    if (this.disposed) return;
    this.snapshot = { ...this.snapshot, ...patch };
    this.listeners.forEach((listener) => listener());
  }
  private commit(progress: Progress, patch: Partial<Snapshot> = {}): boolean {
    try {
      this.dependencies.repository.save(progress);
      this.update({ progress, storageError: null, ...patch });
      return true;
    } catch {
      this.cancel();
      this.update({
        storageError: 'Progress cannot be saved. Ask a grown-up to check browser storage.',
        phase: 'paused',
      });
      return false;
    }
  }
  private cancel(): void {
    this.generation += 1;
    this.dependencies.audio.stop();
  }
  private valid(generation: number): boolean {
    return (
      !this.disposed &&
      generation === this.generation &&
      !this.snapshot.parentOpen &&
      !this.snapshot.blocked &&
      this.guard()
    );
  }
  private guard(): boolean {
    const session = this.snapshot.progress.session;
    if (!session || session.finished || this.snapshot.storageError) return false;
    if (remaining(session, this.clock()) <= 0) {
      this.finish();
      return false;
    }
    return true;
  }

  tick = (): void => {
    const now = this.clock();
    this.update({ now });
    if (this.snapshot.blocked) return;
    const progress = this.snapshot.progress;
    if (!progress.session || progress.session.finished) return;
    if (remaining(progress.session, now) === 0) {
      this.finish();
      return;
    }
    if (!this.snapshot.storageError && now - this.saveAt >= 1000) {
      this.saveAt = now;
      this.commit({
        ...progress,
        session: { ...progress.session, lastAt: Math.max(now, progress.session.lastAt) },
      });
    }
  };

  selectTheme = (direction: number): void => {
    if (this.snapshot.phase !== 'home') return;
    const index = Math.max(
      0,
      themes.findIndex((theme) => theme.value === this.snapshot.theme),
    );
    this.update({
      theme: themes[(((index + direction) % themes.length) + themes.length) % themes.length].value,
    });
  };

  selectLevel = (level: number): void => {
    if (this.snapshot.phase !== 'levels' || level < 0 || level >= lessons.length) return;
    this.update({ selectedLevel: level });
  };
  moveLevel = (direction: number): void => {
    this.selectLevel((this.snapshot.selectedLevel + direction + lessons.length) % lessons.length);
  };

  start = async (): Promise<void> => {
    if (this.snapshot.parentOpen || this.snapshot.blocked || this.snapshot.storageError) return;
    if (!['home', 'levels', 'paused', 'audio-error'].includes(this.snapshot.phase)) return;
    if (this.snapshot.progress.session?.finished) return;
    if (
      this.snapshot.phase === 'home' ||
      this.snapshot.phase === 'levels' ||
      this.snapshot.phase === 'paused'
    )
      this.startSource = this.snapshot.phase;
    const choosingVehicle = this.startSource === 'home';
    const selectingLevel = this.startSource === 'levels';
    const generation = ++this.generation;
    this.update({ phase: 'speaking', message: 'Getting the sound ready…' });
    let ready = false;
    try {
      ready = await this.dependencies.audio.ready();
    } catch {
      /* Visible audio recovery below. */
    }
    if (generation !== this.generation || this.snapshot.parentOpen) return;
    if (!ready) {
      this.update({
        phase: 'audio-error',
        message: 'Word recordings are not ready. Ask a grown-up to run npm run audio:sync.',
      });
      return;
    }
    let progress = this.snapshot.progress;
    if (!progress.session) {
      progress = beginSession(progress, this.snapshot.theme, this.clock(), crypto.randomUUID());
      if (!this.commit(progress)) return;
    }
    if (choosingVehicle) {
      if (!this.guard()) return;
      this.update({ phase: 'levels', message: 'Now choose your English level.' });
      return;
    }
    if (selectingLevel) {
      if (!this.guard()) return;
      const sameRound =
        progress.session!.roundActive &&
        progress.session!.points < 20 &&
        progress.session!.lesson === this.snapshot.selectedLevel;
      if (sameRound)
        progress = { ...progress, session: { ...progress.session!, theme: this.snapshot.theme } };
      else
        progress = selectRound(
          progress,
          this.snapshot.selectedLevel,
          this.snapshot.theme,
          this.clock(),
        );
      if (!this.commit(progress)) return;
    } else if (progress.session && this.snapshot.theme !== progress.session.theme) {
      progress = { ...progress, session: { ...progress.session, theme: this.snapshot.theme } };
      if (!this.commit(progress)) return;
    }
    if (!selectingLevel && progress.session && !progress.session.roundActive) {
      this.update({ phase: 'levels', message: '' });
      return;
    }
    if (!this.guard()) return;
    const question = this.snapshot.progress.session?.question;
    const available = this.dependencies.audio.availableWords?.();
    if (!question || question.solved || (available && !available.includes(question.target)))
      this.advance();
    else await this.playPrompt();
  };

  private advance(): void {
    if (!this.guard()) return;
    const session = this.snapshot.progress.session!;
    if (session.points >= 20 || !session.roundActive) {
      this.returnToVehicles();
      return;
    }
    let progress: Progress;
    try {
      progress = nextQuestion(
        this.snapshot.progress,
        this.clock(),
        this.random,
        this.dependencies.audio.availableWords?.(),
      );
    } catch {
      this.update({
        phase: 'levels',
        message: 'This level is still downloading. Please choose another level.',
      });
      return;
    }
    if (!this.commit(progress)) return;
    if (!progress.session?.question) {
      this.update({
        phase: progress.session?.finished ? 'ended' : 'closing',
        message: 'No new jobs. Time to head home.',
      });
      return;
    }
    void this.playPrompt();
  }

  private async playPrompt(): Promise<void> {
    if (!this.guard()) return;
    this.cancel();
    const generation = this.generation;
    const question = this.snapshot.progress.session!.question;
    if (!question) return;
    this.update({ phase: 'speaking', message: 'Can you help me find…?' });
    let okay = false;
    try {
      okay = await this.dependencies.audio.prompt(
        question.target,
        this.snapshot.progress.settings.volume,
        question.helped,
      );
    } catch {
      /* Adapter failures do not count as answers. */
    }
    if (!this.valid(generation)) return;
    this.update({
      phase: okay ? 'answering' : 'audio-error',
      message: okay
        ? question.helped
          ? 'Look at the spelling pieces. Find the word.'
          : 'Choose a word, then press Enter.'
        : 'The word did not play. Ask a grown-up to check the sound.',
    });
  }

  move = (direction: number): void => {
    if (this.snapshot.phase !== 'answering' || this.snapshot.parentOpen || !this.guard()) return;
    const progress = this.snapshot.progress;
    const session = progress.session!;
    const question = session.question!;
    this.commit({
      ...progress,
      session: {
        ...session,
        question: {
          ...question,
          selected:
            (question.selected + direction + question.options.length) % question.options.length,
        },
      },
    });
  };

  submit = async (): Promise<void> => {
    if (
      this.snapshot.phase !== 'answering' ||
      this.snapshot.parentOpen ||
      this.snapshot.blocked ||
      !this.guard()
    )
      return;
    const result = answer(this.snapshot.progress, this.clock());
    const question = result.session!.question!;
    const correct = question.solved;
    if (
      !this.commit(result, {
        phase: correct ? 'reward' : 'retry',
        message: correct
          ? rewardMessage(result.session!.theme, result.session!.points)
          : 'Nearly! Let’s listen again.',
      })
    )
      return;
    const generation = ++this.generation;
    const animationDone = correct ? this.delay(DIG_CYCLE_MS) : Promise.resolve();
    if (result.settings.soundEffects) {
      this.dependencies.audio.effect(correct, result.settings.volume);
      if (correct && result.session!.theme === 4)
        this.dependencies.audio.cannon?.(result.settings.volume);
    }
    await this.delay(430);
    if (!this.valid(generation)) return;
    let okay = false;
    try {
      okay = await (
        correct
          ? this.dependencies.audio.speak.bind(this.dependencies.audio)
          : this.dependencies.audio.prompt.bind(this.dependencies.audio)
      )(question.target, result.settings.volume, question.helped);
    } catch {
      /* Recovery remains on the current question. */
    }
    if (!this.valid(generation)) return;
    if (!okay) {
      this.update({
        phase: 'audio-error',
        message: 'The sound stopped. Press Enter to try again.',
      });
      return;
    }
    if (correct) {
      await animationDone;
      if (!this.valid(generation)) return;
      if (result.session!.points >= 20) {
        this.update({
          phase: 'celebrating',
          message: missionFor(result.session!.theme).celebration,
        });
        const fireworksDone = this.delay(LEVEL_CELEBRATION_MS);
        try {
          await this.dependencies.audio.celebrate(
            result.settings.soundEffects ? result.settings.volume : 0,
          );
        } catch {
          /* Visual celebration still completes when a cheer asset is unavailable. */
        }
        if (!this.valid(generation)) return;
        await fireworksDone;
        if (!this.valid(generation)) return;
        this.update({ phase: 'driving', message: missionFor(result.session!.theme).finale });
        await this.delay(TRUCK_DRIVE_MS);
        if (this.valid(generation)) this.returnToVehicles();
      } else this.advance();
    } else {
      this.update({
        phase: 'answering',
        message: question.helped
          ? 'Here is a hint. Find the highlighted word.'
          : 'Try again. You can do it!',
      });
    }
  };

  private returnToVehicles(): void {
    if (!this.guard()) return;
    const progress = this.snapshot.progress;
    this.commit(
      { ...progress, session: { ...progress.session!, roundActive: false, question: null } },
      {
        phase: 'home',
        selectedLevel: progress.session!.lesson,
        message: 'Choose a vehicle, then choose your next English level!',
      },
    );
  }

  backToLevels = (): void => {
    if (this.snapshot.phase === 'home') return;
    if (
      this.snapshot.parentOpen ||
      this.snapshot.blocked ||
      this.snapshot.storageError ||
      !this.guard()
    )
      return;
    this.cancel();
    this.update({
      phase: 'levels',
      selectedLevel: this.snapshot.progress.session!.lesson,
      message: 'Choose any level. Pick the same level to continue your mission.',
    });
  };

  backToVehicles = (): void => {
    if (
      this.snapshot.parentOpen ||
      this.snapshot.blocked ||
      this.snapshot.storageError ||
      !this.guard()
    )
      return;
    this.cancel();
    this.update({
      phase: 'home',
      message: 'Choose your vehicle. Your progress and time are saved.',
    });
  };

  replay = (): void => {
    if (!this.snapshot.parentOpen && ['answering', 'speaking'].includes(this.snapshot.phase))
      void this.playPrompt();
  };
  pause = (): void => {
    if (this.snapshot.parentOpen || !this.guard()) return;
    this.cancel();
    this.update({
      phase: ['home', 'levels'].includes(this.snapshot.phase) ? this.snapshot.phase : 'paused',
      message: 'Take a quiet moment. Your progress is saved.',
    });
  };
  finish = (): void => {
    this.cancel();
    this.commit(endSession(this.snapshot.progress), {
      phase: 'ended',
      message: 'A grown-up can unlock another five minutes.',
      parentUnlocked: false,
      parentChallenge: createParentChallenge(this.random),
    });
  };
  openParent = (): void => {
    if (!this.snapshot.parentOpen) this.parentReturnPhase = this.snapshot.phase;
    this.cancel();
    this.update({
      parentOpen: true,
      parentUnlocked: false,
      parentChallenge: createParentChallenge(this.random),
    });
  };
  closeParent = (): void => {
    this.cancel();
    const session = this.snapshot.progress.session;
    this.update({
      parentOpen: false,
      phase: session?.finished
        ? 'ended'
        : ['home', 'levels'].includes(this.parentReturnPhase)
          ? this.parentReturnPhase
          : session?.roundActive && session.points < 20
            ? 'paused'
            : 'home',
      parentUnlocked: false,
      message: '',
    });
  };
  saveSettings = (settings: Settings): void => {
    const progress = this.snapshot.progress;
    if (!this.snapshot.parentOpen || !this.snapshot.parentUnlocked) return;
    this.commit({
      ...progress,
      settings: { ...settings, minutes: 5, lesson: progress.settings.lesson },
    });
  };
  verifyParent = (response: string): boolean => {
    if (!this.snapshot.parentOpen) return false;
    const correct = response.trim() === String(solveParentChallenge(this.snapshot.parentChallenge));
    if (correct) this.update({ parentUnlocked: true });
    return correct;
  };
  authorizeNewSession = (): void => {
    if (
      !this.snapshot.parentOpen ||
      !this.snapshot.parentUnlocked ||
      !this.snapshot.progress.session?.finished
    )
      return;
    this.cancel();
    const progress = renewParentTime(this.snapshot.progress, this.clock(), crypto.randomUUID());
    this.commit(progress, {
      phase: 'home',
      parentOpen: false,
      parentUnlocked: false,
      message: '',
    });
  };
  recoverStorage = (): void => {
    // Parent-only explicit action. Never silently throw away corrupt stored records.
    if (!this.snapshot.parentOpen || !this.snapshot.parentUnlocked) return;
    this.commit(this.snapshot.progress, {
      phase: this.snapshot.progress.session?.finished ? 'ended' : 'home',
    });
  };
  voiceDescription = (): string => this.dependencies.audio.describeVoice();
  testAudio = async (): Promise<boolean> => {
    try {
      if (!(await this.dependencies.audio.ready())) return false;
      return await this.dependencies.audio.speak(
        'dog. mat. map.',
        this.snapshot.progress.settings.volume,
      );
    } catch {
      return false;
    }
  };

  handleKey = (event: KeyboardEvent): void => {
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.code === 'KeyP') {
      event.preventDefault();
      this.openParent();
      return;
    }
    if (this.snapshot.parentOpen || this.snapshot.blocked) return;
    // Native Tab/Enter behaviour remains available for the Parent Space button.
    if (event.code === 'KeyL' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      if (!event.repeat) this.backToLevels();
      return;
    }
    if (event.code === 'KeyV' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      if (!event.repeat) this.backToVehicles();
      return;
    }
    if (
      event.target instanceof HTMLElement &&
      event.target.closest('[data-parent-trigger], [data-game-nav]')
    )
      return;
    if (
      !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Escape'].includes(
        event.key,
      )
    )
      return;
    event.preventDefault();
    if (event.repeat) return;
    const phase = this.snapshot.phase;
    if (event.key === 'Escape') {
      if (phase === 'paused') void this.start();
      else this.pause();
    } else if (phase === 'home') {
      if (event.key === 'ArrowLeft') this.selectTheme(-1);
      if (event.key === 'ArrowRight') this.selectTheme(1);
      if (event.key === 'Enter') void this.start();
    } else if (phase === 'levels') {
      if (event.key === 'ArrowLeft') this.moveLevel(-1);
      if (event.key === 'ArrowRight') this.moveLevel(1);
      if (event.key === 'ArrowUp') this.moveLevel(-3);
      if (event.key === 'ArrowDown') this.moveLevel(3);
      if (event.key === 'Enter') void this.start();
    } else if (phase === 'ended') {
      if (event.key === 'Enter') this.openParent();
    } else if (['paused', 'audio-error'].includes(phase) && event.key === 'Enter') {
      void this.start();
    } else if (phase === 'answering') {
      if (event.key === 'ArrowLeft') this.move(-1);
      if (event.key === 'ArrowRight') this.move(1);
      if (event.key === 'Enter') void this.submit();
      if (event.key === ' ') this.replay();
    } else if (phase === 'speaking' && event.key === ' ') this.replay();
  };

  /** Web Locks prevent multi-tab competing writes. Degrade to a storage-event pause. */
  connect(): () => void {
    const timer = setInterval(this.tick, 200);
    const onVisibility = () => {
      if (document.hidden) this.pause();
      else this.tick();
    };
    const onPageHide = () => {
      this.tick();
      this.cancel();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || this.snapshot.blocked) return;
      const loaded = this.dependencies.repository.load();
      this.cancel();
      this.update({
        progress: loaded.progress,
        phase: loaded.progress.session?.finished ? 'ended' : 'home',
        storageError: loaded.error ?? null,
        message: 'Progress changed in another tab. Use just one game tab.',
      });
    };
    window.addEventListener('keydown', this.handleKey);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisibility);
    let release: (() => void) | undefined;
    if (navigator.locks) {
      this.update({ blocked: true });
      void navigator.locks.request(
        'little-english-arcade.writer',
        { ifAvailable: true },
        async (lock) => {
          if (!lock || this.disposed) return;
          this.update({ blocked: false });
          await new Promise<void>((resolve) => {
            release = resolve;
          });
        },
      );
    }
    return () => {
      this.disposed = true;
      clearInterval(timer);
      release?.();
      this.cancel();
      window.removeEventListener('keydown', this.handleKey);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }
}
