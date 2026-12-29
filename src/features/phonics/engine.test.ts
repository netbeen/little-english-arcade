import { describe, expect, it } from 'vitest';
import { allWords, lessons, segment } from './curriculum';
import {
  answer,
  beginSession,
  chooseQuestion,
  distance,
  endSession,
  formatTime,
  nextQuestion,
  optionsFor,
  readyToAdvance,
  remaining,
  sameSound,
} from './engine';
import { initialProgress, progressSchema, type LearningEvent, type Progress } from './model';

const fixedRandom = () => 0.37;
function practice(): Progress {
  const progress = beginSession({ ...initialProgress(), calibrated: true }, 0, 1000, 'session-a');
  progress.session!.question = {
    target: 'map',
    options: ['tap', 'map', 'mat'],
    selected: 1,
    lesson: 1,
    mode: 'practice',
    attempts: 0,
    helped: false,
    solved: false,
    recorded: false,
  };
  return progress;
}

describe('curriculum boundaries', () => {
  it('contains 18 unique, English-only chapters and no duplicate words', () => {
    expect(lessons).toHaveLength(18);
    expect(new Set(allWords.map((word) => word.text)).size).toBe(allWords.length);
    expect(allWords.length).toBeGreaterThan(240);
    for (const word of allWords) expect(word.text).toMatch(/^[a-z]+$/);
  });
  it('only introduces listed cumulative graphemes (including split spellings)', () => {
    const known = new Set<string>();
    for (const lesson of lessons) {
      lesson.sounds.forEach((sound) => {
        if (sound.includes('-')) known.add(sound.replace('-', '…'));
        else {
          known.add(sound);
          if (['st', 'nd', 'nt', 'mp', 'fl', 'tr', 'cr', 'pl'].includes(sound))
            sound.split('').forEach((letter) => known.add(letter));
        }
      });
      for (const word of lesson.words)
        for (const chunk of word.chunks)
          expect(known.has(chunk), `${word.text}: ${chunk}`).toBe(true);
    }
  });
  it('groups digraphs without treating adjacent consonants as one sound', () => {
    expect(segment('ship')).toEqual(['sh', 'i', 'p']);
    expect(segment('truck')).toEqual(['t', 'r', 'u', 'ck']);
    expect(segment('plane')).toEqual(['p', 'l', 'a…e', 'n']);
  });
  it('creates unique, cumulative options without homophone ambiguity for every word', () => {
    for (const word of allWords) {
      const options = optionsFor(word.text, word.lesson, fixedRandom);
      expect(options).toHaveLength(3);
      expect(new Set(options).size).toBe(3);
      expect(options).toContain(word.text);
      for (const option of options) {
        expect(allWords.find((candidate) => candidate.text === option)!.lesson).toBeLessThanOrEqual(
          word.lesson,
        );
        if (option !== word.text) expect(sameSound(option, word.text)).toBe(false);
      }
    }
  });
  it('explicitly excludes see/sea and scores spelling differences', () => {
    expect(sameSound('see', 'sea')).toBe(true);
    expect(optionsFor('sea', 15)).not.toContain('see');
    expect(distance('map', 'tap')).toBe(1);
    expect(distance('map', 'ship')).toBe(3);
  });
});

describe('question scheduling', () => {
  it('starts unfamiliar words as independent listening rather than revealing modelled answers', () => {
    for (const lesson of lessons) {
      const first = chooseQuestion(lesson.id, {}, [], fixedRandom);
      expect(first.mode).toBe('transfer');
      expect(first.helped).toBe(false);
      expect(first.solved).toBe(false);
    }
  });
  it('reserves unseen words for transfer', () => {
    const stats = Object.fromEntries(
      lessons[1].words
        .slice(0, 2)
        .map((word) => [
          word.text,
          { introduced: true, attempts: 0, firstCorrect: 0, lastSeen: 0 },
        ]),
    );
    const question = chooseQuestion(1, stats, [], () => 0.95);
    expect(question.mode).toBe('transfer');
    expect(stats[question.target]).toBeUndefined();
  });
  it('reviews only introduced words from earlier chapters', () => {
    const stats = Object.fromEntries(
      [...lessons[0].words, ...lessons[1].words.slice(0, 2)].map((word) => [
        word.text,
        { introduced: true, attempts: 0, firstCorrect: 0, lastSeen: 0 },
      ]),
    );
    expect(chooseQuestion(1, stats, [], () => 0.65).lesson).toBe(0);
  });
});

describe('answer accounting', () => {
  it('records a first correct answer and awards once', () => {
    const initial = practice();
    const result = answer(initial, 2000);
    expect(result.events).toHaveLength(1);
    expect(result.stats.map.firstCorrect).toBe(1);
    expect(result.session!.points).toBe(1);
    expect(answer(result, 2100)).toBe(result);
    expect(initial.session!.points).toBe(0);
  });
  it('does not rewrite an incorrect first attempt after a correct retry', () => {
    const progress = practice();
    progress.session!.question!.selected = 0;
    const wrong = answer(progress, 2000);
    wrong.session!.question!.selected = 1;
    const retry = answer(wrong, 2100);
    expect(retry.events).toHaveLength(1);
    expect(retry.events[0].correct).toBe(false);
    expect(retry.stats.map.firstCorrect).toBe(0);
    expect(retry.session!.points).toBe(1);
  });
  it('keeps retries as listening questions, without revealing an answer or awarding progress', () => {
    let progress = practice();
    progress.session!.question!.selected = 0;
    for (let i = 0; i < 5; i++) {
      progress = answer(progress, 2000 + i * 100);
      expect(progress.session!.question!.helped).toBe(false);
      expect(progress.session!.question!.solved).toBe(false);
      expect(progress.session!.points).toBe(0);
    }
    progress.session!.question!.selected = 1;
    expect(answer(progress, 2700).session!.points).toBe(1);
  });
  it('does not count a modelled word as independently correct', () => {
    const progress = practice();
    progress.session!.question!.mode = 'teach';
    progress.session!.question!.helped = true;
    const result = answer(progress, 2000);
    expect(result.stats.map.attempts).toBe(0);
    expect(result.stats.map.introduced).toBe(true);
  });
  it('completes placement without assigning an Oxford reading level', () => {
    let progress = beginSession(initialProgress(), 0, 1000, 'placement');
    for (let i = 0; i < 6; i++) {
      progress = nextQuestion(progress, 2000 + i * 1000, fixedRandom);
      progress.session!.question!.selected = progress.session!.question!.options.indexOf(
        progress.session!.question!.target,
      );
      progress = answer(progress, 2200 + i * 1000);
    }
    progress = nextQuestion(progress, 9000, fixedRandom);
    expect(progress.calibrated).toBe(true);
    expect(progress.session!.placement).toBe(false);
    expect(progress.session!.lesson).toBe(5);
  });
});

describe('time contract', () => {
  it('starts at five minutes and preserves the original deadline on resume', () => {
    const progress = practice();
    expect(progress.session!.endAt).toBe(301000);
    expect(beginSession(progress, 2, 5000, 'other')).toBe(progress);
    expect(remaining(progress.session!, 11000)).toBe(290000);
  });
  it('does not gain time if the wall clock moves backwards', () => {
    const session = practice().session!;
    session.lastAt = 20000;
    expect(remaining(session, 5000)).toBe(281000);
  });
  it('stops accepting answers at the deadline', () => {
    const result = answer(practice(), 301000);
    expect(result.session!.finished).toBe(true);
    expect(result.events).toHaveLength(0);
  });
  it('keeps playing in the last thirty seconds until the parent allowance expires', () => {
    expect(nextQuestion(practice(), 271000).session!.question).not.toBeNull();
  });
  it('ending is idempotent and formatted time never goes negative', () => {
    const result = endSession(practice());
    expect(endSession(result)).toBe(result);
    expect(formatTime(300000)).toBe('05:00');
    expect(formatTime(-5)).toBe('00:00');
  });
});

describe('progression criteria', () => {
  function events(): LearningEvent[] {
    return Array.from({ length: 12 }, (_, index) => ({
      word: lessons[1].words[index % 6].text,
      lesson: 1,
      mode: index < 2 ? 'transfer' : 'practice',
      correct: true,
      helped: false,
      session: index < 6 ? 'a' : 'b',
      at: 1000 + index,
    }));
  }
  it('requires cross-session success and new-word transfer', () => {
    expect(readyToAdvance(events(), 1)).toBe(true);
    expect(
      readyToAdvance(
        events().map((event) => ({ ...event, session: 'a' })),
        1,
      ),
    ).toBe(false);
    expect(
      readyToAdvance(
        events().map((event) => ({ ...event, mode: 'practice' })),
        1,
      ),
    ).toBe(false);
  });
  it('rejects too few questions or low first-try accuracy', () => {
    expect(readyToAdvance(events().slice(0, 8), 1)).toBe(false);
    expect(
      readyToAdvance(
        events().map((event, index) => ({ ...event, correct: index > 3 })),
        1,
      ),
    ).toBe(false);
  });
  it('validates storage and rejects invalid questions/settings', () => {
    expect(progressSchema.safeParse(practice()).success).toBe(true);
    expect(
      progressSchema.safeParse({ ...initialProgress(), settings: { minutes: -3 } }).success,
    ).toBe(false);
    const invalid = practice();
    invalid.session!.question!.options = ['map', 'map'];
    expect(progressSchema.safeParse(invalid).success).toBe(false);
  });
});
