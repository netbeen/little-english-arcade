import recordingManifest from '../../services/pronunciations.json';
import { allWords, lessons, placementQuestions } from './curriculum';
import type { LearningEvent, Progress, Question, QuestionMode, Session, WordStats } from './model';

export type RandomSource = () => number;
export function shuffle<T>(values: readonly T[], random: RandomSource = Math.random): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const homophones = [
  ['see', 'sea'],
  ['road', 'rode'],
  ['right', 'write'],
  ['sun', 'son'],
  ['hear', 'here'],
  ['pair', 'pear'],
  ['mail', 'male'],
  ['tail', 'tale'],
  ['night', 'knight'],
];
export function sameSound(a: string, b: string): boolean {
  return homophones.some((group) => group.includes(a) && group.includes(b));
}
export function distance(a: string, b: string): number {
  const table = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) table[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      table[i][j] = Math.min(
        table[i - 1][j] + 1,
        table[i][j - 1] + 1,
        table[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]),
      );
    }
  }
  return table[a.length][b.length];
}

/** Every distractor is cumulative, unique and acoustically distinguishable from the answer. */
export function optionsFor(
  target: string,
  level: number,
  random: RandomSource = Math.random,
): string[] {
  const candidates = shuffle(
    allWords.filter(
      (word) => word.lesson <= level && word.text !== target && !sameSound(word.text, target),
    ),
    random,
  );
  candidates.sort((a, b) => distance(a.text, target) - distance(b.text, target));
  return shuffle([target, ...candidates.slice(0, 2).map((word) => word.text)], random);
}

export function recommendPlacement(events: LearningEvent[]): number {
  if (events.length < placementQuestions.length) return 1;
  if (events.filter((event) => event.correct && !event.helped).length >= 5) return 5;
  return Math.min(events.find((event) => !event.correct || event.helped)?.lesson ?? 1, 4);
}

/** Scheduling heuristic, intentionally not a claim about reading-level mastery. */
export function readyToAdvance(events: LearningEvent[], level: number): boolean {
  const rows = events
    .filter(
      (event) => event.lesson === level && event.mode !== 'teach' && event.mode !== 'placement',
    )
    .slice(-18);
  return (
    rows.length >= 12 &&
    new Set(rows.map((row) => row.word)).size >= 5 &&
    new Set(rows.map((row) => row.session)).size >= 2 &&
    rows.filter((row) => row.correct && !row.helped).length / rows.length >= 0.85 &&
    new Set(
      rows
        .filter((row) => row.mode === 'transfer' && row.correct && !row.helped)
        .map((row) => row.word),
    ).size >= 2
  );
}

export function chooseQuestion(
  level: number,
  stats: Record<string, WordStats>,
  recent: string[],
  random: RandomSource = Math.random,
  availableWords?: readonly string[],
): Question {
  const available = (word: string) =>
    word in recordingManifest && (!availableWords || availableWords.includes(word));
  const draw = random();
  let mode: QuestionMode = draw < 0.5 ? 'practice' : draw < 0.8 ? 'review' : 'transfer';
  const words = lessons[level].words.filter((word) => available(word.text));
  if (!words.length) throw new Error('This level has no downloaded word recordings yet.');
  const unseen = words.filter((word) => !stats[word.text]?.introduced);
  const introduced = words.length - unseen.length;
  let pool;
  // Two modelled examples first; the rest are reserved for cumulative transfer.
  if (introduced < 2 && unseen.length) {
    mode = 'teach';
    pool = unseen;
  } else if (mode === 'review') {
    pool = allWords.filter(
      (word) => word.lesson < level && stats[word.text]?.introduced && available(word.text),
    );
  } else if (mode === 'transfer') {
    pool = unseen;
  } else {
    pool = words.filter((word) => stats[word.text]?.introduced);
  }
  if (!pool.length) {
    pool = unseen.length ? unseen : words;
    mode = unseen.length ? 'transfer' : 'practice';
  }
  const notRecent = pool.filter((word) => !recent.includes(word.text));
  if (notRecent.length) pool = notRecent;
  const weighted = pool.flatMap((word) =>
    Array<typeof word>(
      (stats[word.text]?.attempts ?? 0) > (stats[word.text]?.firstCorrect ?? 0) ? 2 : 1,
    ).fill(word),
  );
  const target = weighted[Math.floor(random() * weighted.length)];
  return {
    target: target.text,
    lesson: target.lesson,
    mode,
    options: optionsFor(target.text, level, random),
    selected: 0,
    attempts: 0,
    recorded: false,
    helped: mode === 'teach',
    solved: false,
  };
}

export function remaining(session: Session, now: number): number {
  if (session.finished) return 0;
  return Math.max(0, session.endAt - Math.max(now, session.lastAt));
}
export function formatTime(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
export function beginSession(progress: Progress, theme: number, now: number, id: string): Progress {
  if (progress.session) return progress;
  const lesson = progress.settings.lesson;
  return {
    ...progress,
    settings: { ...progress.settings, lesson },
    session: {
      id,
      startAt: now,
      endAt: now + 300000,
      lastAt: now,
      duration: 300000,
      lesson,
      theme,
      points: 0,
      streak: 0,
      bestStreak: 0,
      roundActive: false,
      roundsCompleted: 0,
      placement: !progress.calibrated && progress.settings.placement,
      placementResults: [],
      words: [],
      recent: [],
      question: null,
      finished: false,
    },
  };
}

export function nextQuestion(
  progress: Progress,
  now: number,
  random: RandomSource = Math.random,
  availableWords?: readonly string[],
): Progress {
  const session = progress.session;
  if (!session || session.finished) return progress;
  if (!remaining(session, now)) return endSession(progress);
  if (session.points >= 20) return progress;
  let next = { ...session };
  let calibrated = progress.calibrated;
  let settings = progress.settings;
  if (next.placement && next.placementResults.length >= placementQuestions.length) {
    next = { ...next, placement: false, lesson: recommendPlacement(next.placementResults) };
    calibrated = true;
    settings = { ...settings, lesson: next.lesson };
  }
  if (next.placement) {
    const prompt = placementQuestions[next.placementResults.length];
    next.question = {
      ...prompt,
      options: shuffle(prompt.options, random),
      mode: 'placement',
      selected: 0,
      attempts: 0,
      helped: false,
      recorded: false,
      solved: false,
    };
  } else {
    next.question = chooseQuestion(
      next.lesson,
      progress.stats,
      next.recent,
      random,
      availableWords,
    );
    next.recent = [...next.recent, next.question.target].slice(-3);
  }
  return { ...progress, calibrated, settings, session: next };
}

/** Pure answer transition: retries cannot rewrite a first attempt or award twice. */
export function answer(progress: Progress, now: number): Progress {
  const session = progress.session;
  const question = session?.question;
  if (!session || !question || session.finished || question.solved || session.points >= 20)
    return progress;
  if (!remaining(session, now)) return endSession(progress);
  const correct = question.options[question.selected] === question.target;
  const updated = { ...question, attempts: question.attempts + 1, recorded: true, solved: correct };
  const next = { ...session, question: updated };
  let events = progress.events;
  const stats = { ...progress.stats };
  if (!question.recorded) {
    const event: LearningEvent = {
      word: question.target,
      lesson: question.lesson,
      mode: question.mode,
      correct,
      helped: question.helped,
      session: session.id,
      at: now,
    };
    events = [...events, event].slice(-1200);
    if (question.mode === 'placement') next.placementResults = [...session.placementResults, event];
    else {
      const old = stats[question.target] ?? {
        attempts: 0,
        firstCorrect: 0,
        introduced: false,
        lastSeen: 0,
      };
      stats[question.target] = {
        introduced: true,
        lastSeen: now,
        attempts: old.attempts + Number(question.mode !== 'teach'),
        firstCorrect:
          old.firstCorrect + Number(question.mode !== 'teach' && correct && !question.helped),
      };
    }
  }
  // Streaks are presentation-only: no bonus scoops, time or learning credit.
  if (!correct) next.streak = 0;
  else if (
    !question.recorded &&
    question.attempts === 0 &&
    !question.helped &&
    question.mode !== 'teach'
  ) {
    next.streak += 1;
    next.bestStreak = Math.max(next.bestStreak, next.streak);
  }
  // Assisted demonstrations are neutral; successful retries never rebuild a broken streak.
  if (correct) {
    next.points += 1;
    if (next.points === 20) next.roundsCompleted += 1;
    next.words = [...new Set([...session.words, question.target])];
  } else if (updated.attempts >= 2) updated.helped = true;
  return { ...progress, session: next, events, stats };
}
export function selectRound(
  progress: Progress,
  lesson: number,
  theme: number,
  now: number,
): Progress {
  const session = progress.session;
  if (
    !session ||
    session.finished ||
    remaining(session, now) <= 0 ||
    lesson < 0 ||
    lesson >= lessons.length
  )
    return progress;
  return {
    ...progress,
    settings: { ...progress.settings, lesson },
    calibrated: true,
    session: {
      ...session,
      lesson,
      theme,
      points: 0,
      streak: 0,
      roundActive: true,
      placement: false,
      placementResults: [],
      words: [],
      recent: [],
      question: null,
    },
  };
}

export function renewParentTime(progress: Progress, now: number, id: string): Progress {
  const session = progress.session;
  if (!session || !session.finished) return progress;
  return {
    ...progress,
    session: {
      ...session,
      id,
      startAt: now,
      endAt: now + 300000,
      lastAt: now,
      duration: 300000,
      finished: false,
    },
  };
}

export function endSession(progress: Progress): Progress {
  if (!progress.session || progress.session.finished) return progress;
  // A parent-time boundary pauses a round; it must not erase its question or progress.
  return { ...progress, session: { ...progress.session, finished: true } };
}
