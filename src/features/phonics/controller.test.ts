import { describe, expect, it } from 'vitest';
import { GameController } from './controller';
import { initialProgress, type Progress } from './model';
import type { AudioPort } from '../../services/audio';
import type { ProgressRepository } from '../../services/storage';

class MemoryRepository implements ProgressRepository {
  progress = initialProgress();
  fail = false;
  load() {
    return { progress: structuredClone(this.progress) };
  }
  save(progress: Progress) {
    if (this.fail) throw new Error('Storage full');
    this.progress = structuredClone(progress);
  }
}
class TestAudio implements AudioPort {
  available = true;
  spoken: string[] = [];
  effects: boolean[] = [];
  pending: ((okay: boolean) => void) | null = null;
  deferred = false;
  ready() {
    return Promise.resolve(this.available);
  }
  describeVoice() {
    return 'Test English voice';
  }
  prompt(word: string) {
    return this.speak(`Can you help me find ${word}?`);
  }
  speak(text: string) {
    this.spoken.push(text);
    if (this.deferred)
      return new Promise<boolean>((resolve) => {
        this.pending = resolve;
      });
    return Promise.resolve(this.available);
  }
  effect(correct: boolean) {
    this.effects.push(correct);
  }
  stop() {
    this.pending?.(false);
    this.pending = null;
  }
}
const flush = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};
function setup() {
  const repository = new MemoryRepository();
  const audio = new TestAudio();
  let now = 1000;
  const controller = new GameController({
    repository,
    audio,
    now: () => now,
    random: () => 0.37,
    delay: () => Promise.resolve(),
  });
  return {
    repository,
    audio,
    controller,
    setTime: (value: number) => {
      now = value;
    },
  };
}

describe('controller async contracts', () => {
  it('does not start the clock when no English audio is available', async () => {
    const { audio, controller } = setup();
    audio.available = false;
    await controller.start();
    expect(controller.getSnapshot().phase).toBe('audio-error');
    expect(controller.getSnapshot().progress.session).toBeNull();
  });
  it('starts once and rejects simultaneous Enter calls', async () => {
    const { controller } = setup();
    await Promise.all([controller.start(), controller.start()]);
    await flush();
    expect(controller.getSnapshot().phase).toBe('answering');
    expect(controller.getSnapshot().progress.session!.endAt).toBe(301000);
  });
  it('ignores submit until speech has completed', async () => {
    const { audio, controller } = setup();
    audio.deferred = true;
    await controller.start();
    await controller.submit();
    expect(controller.getSnapshot().progress.events).toHaveLength(0);
    audio.pending?.(true);
    await flush();
    expect(controller.getSnapshot().phase).toBe('answering');
  });
  it('invalidates an unfinished audio callback when Parent Space opens', async () => {
    const { audio, controller } = setup();
    audio.deferred = true;
    await controller.start();
    controller.openParent();
    await flush();
    expect(controller.getSnapshot().parentOpen).toBe(true);
    controller.closeParent();
    expect(controller.getSnapshot().phase).toBe('paused');
  });
  it('expiry during speech cannot revive answering', async () => {
    const { audio, controller, setTime } = setup();
    audio.deferred = true;
    await controller.start();
    setTime(302000);
    controller.tick();
    await flush();
    expect(controller.getSnapshot().phase).toBe('ended');
    expect(controller.getSnapshot().progress.session!.finished).toBe(true);
  });
  it('persists progress and never extends the deadline after reload', async () => {
    const { audio, controller, repository } = setup();
    await controller.start();
    await flush();
    const deadline = repository.progress.session!.endAt;
    const resumed = new GameController({ audio, repository, now: () => 10000 });
    await resumed.start();
    await flush();
    expect(resumed.getSnapshot().progress.session!.endAt).toBe(deadline);
  });
  it('distinguishes success and error effects, without duplicate submissions', async () => {
    const { audio, controller } = setup();
    await controller.start();
    await flush();
    const question = controller.getSnapshot().progress.session!.question!;
    controller.move(question.options.indexOf(question.target) - question.selected);
    await Promise.all([controller.submit(), controller.submit()]);
    await flush();
    expect(controller.getSnapshot().progress.session!.points).toBe(1);
    expect(audio.spoken[0]).toMatch(/^Can you help me find /);
    expect(audio.spoken[1]).toBe(question.target);
    expect(audio.effects).toEqual([true]);
  });
  it('blocks starting after storage failure', async () => {
    const { repository, controller } = setup();
    repository.fail = true;
    await controller.start();
    expect(controller.getSnapshot().storageError).not.toBeNull();
    expect(controller.getSnapshot().progress.session).toBeNull();
  });
  it('does not clear an ended session from child start', async () => {
    const { controller, setTime } = setup();
    await controller.start();
    await flush();
    setTime(302000);
    controller.tick();
    await controller.start();
    expect(controller.getSnapshot().phase).toBe('ended');
    controller.openParent();
    controller.authorizeNewSession();
    expect(controller.getSnapshot().progress.session).toBeNull();
  });
});
