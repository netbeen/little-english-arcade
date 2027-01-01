import { solveParentChallenge } from './parentGate';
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
  celebrate() {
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
const startRound = async (controller: GameController) => {
  await controller.start();
  if (controller.getSnapshot().phase === 'levels') await controller.start();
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
  it('requires vehicle then level on every resumed start and lets children return to vehicles', async () => {
    const { controller } = setup();
    await startRound(controller);
    await flush();
    const before = structuredClone(controller.getSnapshot().progress.session!);
    controller.backToVehicles();
    expect(controller.getSnapshot().phase).toBe('home');
    controller.backToLevels();
    expect(controller.getSnapshot().phase).toBe('home');
    controller.selectTheme(-2);
    await controller.start();
    expect(controller.getSnapshot().phase).toBe('levels');
    expect(controller.getSnapshot().progress.session!.question).toEqual(before.question);
    await controller.start();
    await flush();
    expect(controller.getSnapshot().phase).toBe('answering');
    expect(controller.getSnapshot().progress.session!.theme).toBe(4);
    expect(controller.getSnapshot().progress.session!.endAt).toBe(before.endAt);
  });
  it('sends a completed mission back to vehicle selection before the next level', async () => {
    const { controller, repository, audio } = setup();
    await startRound(controller);
    await flush();
    repository.progress.session!.points = 19;
    const resumed = new GameController({
      repository,
      audio,
      now: () => 2000,
      delay: () => Promise.resolve(),
    });
    await startRound(resumed);
    await flush();
    const question = resumed.getSnapshot().progress.session!.question!;
    resumed.move(question.options.indexOf(question.target) - question.selected);
    await resumed.submit();
    await flush();
    expect(resumed.getSnapshot().phase).toBe('home');
    expect(resumed.getSnapshot().progress.session!.roundActive).toBe(false);
    await resumed.start();
    expect(resumed.getSnapshot().phase).toBe('levels');
  });
  it('uses only audio replay after repeated wrong answers, never answer-specific text', async () => {
    const { controller } = setup();
    await startRound(controller);
    await flush();
    const question = controller.getSnapshot().progress.session!.question!;
    const wrong = question.options.findIndex((word) => word !== question.target);
    controller.move(wrong - question.selected);
    for (let i = 0; i < 3; i++) {
      await controller.submit();
      await flush();
      expect(controller.getSnapshot().phase).toBe('answering');
      expect(controller.getSnapshot().message).not.toMatch(/spelling|highlighted|hint/i);
      expect(controller.getSnapshot().progress.session!.question!.helped).toBe(false);
      expect(controller.getSnapshot().progress.session!.points).toBe(0);
    }
  });
  it('cycles four selectable helpers and applies tank when resuming without resetting time', async () => {
    const { controller, repository, audio } = setup();
    controller.selectTheme(-2);
    expect(controller.getSnapshot().theme).toBe(4);
    controller.selectTheme(1);
    expect(controller.getSnapshot().theme).toBe(5);
    controller.selectTheme(1);
    expect(controller.getSnapshot().theme).toBe(0);
    await startRound(controller);
    await flush();
    const original = structuredClone(controller.getSnapshot().progress.session!);
    repository.progress.session!.points = 7;
    const resumed = new GameController({ repository, audio, now: () => 2000 });
    resumed.selectTheme(-2);
    await resumed.start();
    expect(resumed.getSnapshot().phase).toBe('levels');
    await resumed.start();
    await flush();
    expect(resumed.getSnapshot().progress.session!.theme).toBe(4);
    expect(resumed.getSnapshot().progress.session!.points).toBe(7);
    expect(resumed.getSnapshot().progress.session!.endAt).toBe(original.endAt);
    expect(resumed.getSnapshot().progress.session!.question).toEqual(original.question);
  });
  it('does not start the clock when no English audio is available', async () => {
    const { audio, controller } = setup();
    audio.available = false;
    await startRound(controller);
    expect(controller.getSnapshot().phase).toBe('audio-error');
    expect(controller.getSnapshot().progress.session).toBeNull();
  });
  it('starts once and rejects simultaneous Enter calls', async () => {
    const { controller } = setup();
    await Promise.all([controller.start(), controller.start()]);
    await flush();
    expect(controller.getSnapshot().phase).toBe('levels');
    await controller.start();
    await flush();
    expect(controller.getSnapshot().phase).toBe('answering');
    expect(controller.getSnapshot().progress.session!.endAt).toBe(301000);
  });
  it('ignores submit until speech has completed', async () => {
    const { audio, controller } = setup();
    audio.deferred = true;
    await startRound(controller);
    await controller.submit();
    expect(controller.getSnapshot().progress.events).toHaveLength(0);
    audio.pending?.(true);
    await flush();
    expect(controller.getSnapshot().phase).toBe('answering');
  });
  it('invalidates an unfinished audio callback when Parent Space opens', async () => {
    const { audio, controller } = setup();
    audio.deferred = true;
    await startRound(controller);
    controller.openParent();
    await flush();
    expect(controller.getSnapshot().parentOpen).toBe(true);
    controller.closeParent();
    expect(controller.getSnapshot().phase).toBe('paused');
  });
  it('expiry during speech cannot revive answering', async () => {
    const { audio, controller, setTime } = setup();
    audio.deferred = true;
    await startRound(controller);
    setTime(302000);
    controller.tick();
    await flush();
    expect(controller.getSnapshot().phase).toBe('ended');
    expect(controller.getSnapshot().progress.session!.finished).toBe(true);
  });
  it('persists progress and never extends the deadline after reload', async () => {
    const { audio, controller, repository } = setup();
    await startRound(controller);
    await flush();
    const deadline = repository.progress.session!.endAt;
    const resumed = new GameController({ audio, repository, now: () => 10000 });
    await resumed.start();
    expect(resumed.getSnapshot().phase).toBe('levels');
    await resumed.start();
    await flush();
    expect(resumed.getSnapshot().progress.session!.endAt).toBe(deadline);
  });
  it('distinguishes success and error effects, without duplicate submissions', async () => {
    const { audio, controller } = setup();
    await startRound(controller);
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
    await startRound(controller);
    expect(controller.getSnapshot().storageError).not.toBeNull();
    expect(controller.getSnapshot().progress.session).toBeNull();
  });
  it('keeps unfinished question and progress after parent renewal', async () => {
    const { controller, setTime } = setup();
    await startRound(controller);
    await flush();
    const q = controller.getSnapshot().progress.session!.question!;
    controller.move(q.options.indexOf(q.target) - q.selected);
    await controller.submit();
    await flush();
    const before = structuredClone(controller.getSnapshot().progress.session!);
    setTime(302000);
    controller.tick();
    controller.openParent();
    controller.verifyParent(String(solveParentChallenge(controller.getSnapshot().parentChallenge)));
    controller.authorizeNewSession();
    const renewed = controller.getSnapshot().progress.session!;
    expect(renewed.points).toBe(before.points);
    expect(renewed.question).toEqual(before.question);
    expect(renewed.lesson).toBe(before.lesson);
    expect(controller.getSnapshot().phase).toBe('home');
  });
  it('requires a fresh verification if time expires while Parent Space is unlocked', async () => {
    const { controller, setTime } = setup();
    await startRound(controller);
    await flush();
    controller.openParent();
    controller.verifyParent(String(solveParentChallenge(controller.getSnapshot().parentChallenge)));
    expect(controller.getSnapshot().parentUnlocked).toBe(true);
    setTime(302000);
    controller.tick();
    expect(controller.getSnapshot().parentUnlocked).toBe(false);
    controller.authorizeNewSession();
    expect(controller.getSnapshot().progress.session!.finished).toBe(true);
  });
  it('cannot renew early even after a correct parent challenge', async () => {
    const { controller } = setup();
    await startRound(controller);
    await flush();
    const before = controller.getSnapshot().progress.session!.endAt;
    controller.openParent();
    controller.verifyParent(String(solveParentChallenge(controller.getSnapshot().parentChallenge)));
    controller.authorizeNewSession();
    expect(controller.getSnapshot().progress.session!.endAt).toBe(before);
  });
  it('does not clear an ended session from child start', async () => {
    const { controller, setTime } = setup();
    await startRound(controller);
    await flush();
    setTime(302000);
    controller.tick();
    await startRound(controller);
    expect(controller.getSnapshot().phase).toBe('ended');
    controller.openParent();
    controller.authorizeNewSession();
    expect(controller.getSnapshot().progress.session!.finished).toBe(true);
    expect(controller.verifyParent('wrong')).toBe(false);
    expect(
      controller.verifyParent(
        String(solveParentChallenge(controller.getSnapshot().parentChallenge)),
      ),
    ).toBe(true);
    controller.authorizeNewSession();
    expect(controller.getSnapshot().progress.session!.endAt).toBe(602000);
    expect(controller.getSnapshot().progress.session!.finished).toBe(false);
  });
});
