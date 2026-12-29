import { describe, expect, it } from 'vitest';
import {
  answer,
  beginSession,
  endSession,
  nextQuestion,
  renewParentTime,
  selectRound,
} from './engine';
import { initialProgress, type Question } from './model';
import { createParentChallenge, solveParentChallenge } from './parentGate';

const question = (): Question => ({
  target: 'map',
  lesson: 1,
  options: ['map', 'tap', 'mat'],
  selected: 0,
  attempts: 0,
  recorded: false,
  solved: false,
  helped: false,
  mode: 'practice',
});

describe('levels and parent time are independent', () => {
  it('starts the allowance without forcing a level', () => {
    const progress = beginSession(initialProgress(), 0, 1000, 'one');
    expect(progress.session!.roundActive).toBe(false);
    expect(progress.session!.duration).toBe(300000);
    expect(progress.session!.question).toBeNull();
  });
  it('allows any level without changing the parent deadline', () => {
    const progress = beginSession(initialProgress(), 0, 1000, 'one');
    const selected = selectRound(progress, 17, 4, 2000);
    expect(selected.session!.lesson).toBe(17);
    expect(selected.session!.theme).toBe(4);
    expect(selected.session!.endAt).toBe(progress.session!.endAt);
  });
  it('finishes exactly twenty question slots even with retries', () => {
    let progress = selectRound(beginSession(initialProgress(), 0, 1000, 'one'), 1, 0, 2000);
    for (let i = 0; i < 20; i++) {
      progress.session!.question = question();
      progress.session!.question!.selected = 1;
      progress = answer(progress, 2100 + i);
      progress.session!.question!.selected = 0;
      progress = answer(progress, 2200 + i);
    }
    expect(progress.session!.points).toBe(20);
    expect(progress.session!.roundsCompleted).toBe(1);
    expect(progress.events).toHaveLength(20);
    expect(nextQuestion(progress, 5000)).toBe(progress);
    const second = selectRound(progress, 3, 0, 6000);
    expect(second.session!.points).toBe(0);
    expect(second.session!.roundsCompleted).toBe(1);
    expect(second.session!.endAt).toBe(progress.session!.endAt);
  });
  it('expiry preserves the question and scoop count', () => {
    const progress = selectRound(beginSession(initialProgress(), 0, 1000, 'one'), 1, 0, 2000);
    progress.session!.points = 7;
    progress.session!.question = question();
    const expired = endSession(progress);
    expect(expired.session!.points).toBe(7);
    expect(expired.session!.question).toEqual(progress.session!.question);
    expect(selectRound(expired, 3, 0, 302000)).toBe(expired);
  });
  it('parent renewal adds one fresh allowance without erasing the level', () => {
    const progress = selectRound(beginSession(initialProgress(), 0, 1000, 'one'), 6, 0, 2000);
    progress.session!.points = 9;
    const renewed = renewParentTime(endSession(progress), 400000, 'two');
    expect(renewed.session!.endAt).toBe(700000);
    expect(renewed.session!.points).toBe(9);
    expect(renewed.session!.lesson).toBe(6);
    expect(renewed.session!.finished).toBe(false);
    expect(renewParentTime(renewed, 410000, 'three')).toBe(renewed);
  });
  it('cannot reset the allowance by re-entering the game', () => {
    const progress = beginSession(initialProgress(), 0, 1000, 'one');
    expect(beginSession(progress, 0, 200000, 'two')).toBe(progress);
  });
  it('generates and solves a multiply-add-subtract gate in standard order', () => {
    const challenge = createParentChallenge(() => 0.5);
    expect(solveParentChallenge(challenge)).toBe(
      challenge.a * challenge.b + challenge.c - challenge.d,
    );
    expect(challenge.d).toBeGreaterThan(0);
  });
});
