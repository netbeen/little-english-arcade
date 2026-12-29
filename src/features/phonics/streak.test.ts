import { describe, expect, it } from 'vitest';
import { answer, beginSession, nextQuestion } from './engine';
import { initialProgress, progressSchema, type Progress, type Question } from './model';
import { cheeringFriends, earnsStreak } from './streak';

const makeQuestion = (options: Partial<Question> = {}): Question => ({
  target: 'map',
  lesson: 1,
  options: ['map', 'tap', 'mat'],
  selected: 0,
  attempts: 0,
  helped: false,
  solved: false,
  recorded: false,
  mode: 'practice',
  ...options,
});
function ready(): Progress {
  return beginSession({ ...initialProgress(), calibrated: true }, 0, 1000, 'test');
}
function correctQuestion(progress: Progress, overrides: Partial<Question> = {}) {
  const prepared = {
    ...progress,
    session: { ...progress.session!, question: makeQuestion(overrides) },
  };
  return answer(prepared, 2000);
}

describe('instant streak rewards', () => {
  it('starts at one, celebrates at two and adds only one scoop per correct answer', () => {
    const first = correctQuestion(ready());
    expect(first.session!.streak).toBe(1);
    expect(cheeringFriends(first.session!.streak)).toBe(0);
    const second = correctQuestion(first);
    expect(second.session!.streak).toBe(2);
    expect(second.session!.bestStreak).toBe(2);
    expect(cheeringFriends(second.session!.streak)).toBe(2);
    expect(second.session!.points).toBe(2);
    expect(second.session!.endAt).toBe(first.session!.endAt);
  });
  it('awards at most once for repeated submits of the same question', () => {
    const progress = correctQuestion(correctQuestion(ready()));
    expect(answer(progress, 2100)).toBe(progress);
    expect(progress.session!.streak).toBe(2);
  });
  it('resets on a wrong answer without removing dirt-clearing progress', () => {
    const progress = correctQuestion(correctQuestion(ready()));
    progress.session!.question = makeQuestion({ selected: 1 });
    const wrong = answer(progress, 2200);
    expect(wrong.session!.streak).toBe(0);
    expect(wrong.session!.bestStreak).toBe(2);
    expect(wrong.session!.points).toBe(2);
    expect(wrong.events.at(-1)?.correct).toBe(false);
  });
  it('a successful retry earns its usual scoop, not a streak', () => {
    const progress = ready();
    progress.session!.question = makeQuestion({ selected: 1 });
    const wrong = answer(progress, 2000);
    wrong.session!.question!.selected = 0;
    const retry = answer(wrong, 2200);
    expect(retry.session!.points).toBe(1);
    expect(retry.session!.streak).toBe(0);
    expect(earnsStreak(retry.session!.question!)).toBe(false);
    expect(correctQuestion(retry).session!.streak).toBe(1);
  });
  it('modelled or helped examples do not extend a streak or celebrate it', () => {
    const progress = correctQuestion(correctQuestion(ready()));
    const modelled = correctQuestion(progress, { mode: 'teach', helped: true });
    expect(modelled.session!.streak).toBe(2);
    expect(earnsStreak(modelled.session!.question!)).toBe(false);
    const helped = correctQuestion(modelled, { helped: true });
    expect(helped.session!.streak).toBe(2);
    expect(earnsStreak(helped.session!.question!)).toBe(false);
  });
  it('never changes learning events or scheduling thresholds to award a combo', () => {
    const withoutStreak = ready();
    const withStreak = ready();
    withStreak.session!.streak = 10;
    const a = correctQuestion(withoutStreak);
    const b = correctQuestion(withStreak);
    expect(b.events).toEqual(a.events);
    expect(b.stats).toEqual(a.stats);
    expect(b.session!.points).toBe(a.session!.points);
    expect(b.session!.endAt).toBe(a.session!.endAt);
  });
  it('keeps the actual streak but caps the number of animals/fireworks at six', () => {
    let progress = ready();
    for (let i = 0; i < 20; i++) progress = correctQuestion(progress);
    expect(progress.session!.streak).toBe(20);
    expect(progress.session!.points).toBe(20);
    expect(cheeringFriends(20)).toBe(6);
  });
  it('preserves streak through serialization and starting a new question', () => {
    const progress = correctQuestion(correctQuestion(ready()));
    const reloaded = progressSchema.parse(JSON.parse(JSON.stringify(progress)));
    expect(nextQuestion(reloaded, 3000, () => 0.3).session!.streak).toBe(2);
  });
  it('loads an older v2 session with neutral defaults, without losing its timer', () => {
    const progress = ready();
    const { streak: _streak, bestStreak: _bestStreak, ...legacy } = progress.session!;
    expect(_streak).toBe(0);
    expect(_bestStreak).toBe(0);
    const loaded = progressSchema.parse({ ...progress, session: legacy });
    expect(loaded.session!.streak).toBe(0);
    expect(loaded.session!.bestStreak).toBe(0);
    expect(loaded.session!.endAt).toBe(progress.session!.endAt);
  });
  it('starts a new session with no streak and preserves expiry rules', () => {
    const progress = correctQuestion(correctQuestion(ready()));
    progress.session!.question = makeQuestion();
    const ended = answer(progress, progress.session!.endAt);
    expect(ended.session!.finished).toBe(true);
    expect(ended.session!.streak).toBe(2);
    const fresh = beginSession({ ...ended, session: null }, 0, 400000, 'next');
    expect(fresh.session!.streak).toBe(0);
  });
});
