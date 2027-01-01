import { z } from 'zod';
import { lessons, wordByText } from './curriculum';

const lessonId = z
  .number()
  .int()
  .min(0)
  .max(lessons.length - 1);
const word = z.string().refine((value) => wordByText.has(value), 'Unknown curriculum word');
const nonNegative = z.number().finite().nonnegative();
export const modeSchema = z.enum(['teach', 'practice', 'review', 'transfer', 'placement']);
export type QuestionMode = z.infer<typeof modeSchema>;
export const questionSchema = z
  .object({
    target: word,
    lesson: lessonId,
    options: z.array(word).min(2).max(3),
    selected: z.number().int().min(0).max(2),
    attempts: nonNegative,
    helped: z.boolean(),
    solved: z.boolean(),
    recorded: z.boolean(),
    mode: modeSchema,
  })
  .refine(
    (q) =>
      q.options.includes(q.target) &&
      new Set(q.options).size === q.options.length &&
      q.selected < q.options.length,
  );
export type Question = z.infer<typeof questionSchema>;
export const eventSchema = z.object({
  word,
  lesson: lessonId,
  mode: modeSchema,
  correct: z.boolean(),
  helped: z.boolean(),
  session: z.string().max(100),
  at: nonNegative,
});
export type LearningEvent = z.infer<typeof eventSchema>;
export const statsSchema = z.object({
  attempts: nonNegative,
  firstCorrect: nonNegative,
  introduced: z.boolean(),
  lastSeen: nonNegative,
});
export type WordStats = z.infer<typeof statsSchema>;
export const settingsSchema = z.object({
  minutes: z.union([z.literal(3), z.literal(5), z.literal(8), z.literal(10)]),
  lesson: lessonId,
  volume: z.number().min(0).max(1),
  soundEffects: z.boolean().default(true),
  music: z.boolean().default(false),
  musicVolume: z.number().min(0).max(0.5).default(0.12),
  reduceMotion: z.boolean(),
  placement: z.boolean(),
});
export type Settings = z.infer<typeof settingsSchema>;
export const sessionSchema = z
  .object({
    id: z.string().max(100),
    startAt: nonNegative,
    endAt: nonNegative,
    lastAt: nonNegative,
    duration: z.number().positive().max(600000),
    lesson: lessonId,
    // Preserve legacy tank ID 4; new bomber uses 5, removed truck/plane saves stay digger.
    theme: z
      .number()
      .int()
      .min(0)
      .max(5)
      .transform((value) => (value === 2 || value === 3 ? 0 : value)),
    points: nonNegative,
    // Defaults preserve existing v2 saves created before streak rewards were added.
    streak: z.number().int().nonnegative().default(0),
    bestStreak: z.number().int().nonnegative().default(0),
    roundActive: z.boolean().default(true),
    roundsCompleted: z.number().int().nonnegative().default(0),
    placement: z.boolean(),
    placementResults: z.array(eventSchema).max(6),
    words: z.array(word).max(400),
    recent: z.array(word).max(3),
    question: questionSchema.nullable(),
    finished: z.boolean(),
  })
  .refine((s) => s.endAt >= s.startAt && s.endAt - s.startAt <= 600000);
export type Session = z.infer<typeof sessionSchema>;
export const progressSchema = z.object({
  version: z.literal(2),
  settings: settingsSchema,
  calibrated: z.boolean(),
  stats: z.record(word, statsSchema),
  events: z.array(eventSchema).max(1200),
  session: sessionSchema.nullable(),
});
export type Progress = z.infer<typeof progressSchema>;
export type Phase =
  | 'home'
  | 'levels'
  | 'celebrating'
  | 'driving'
  | 'speaking'
  | 'answering'
  | 'reward'
  | 'retry'
  | 'paused'
  | 'closing'
  | 'ended'
  | 'audio-error';

export function initialProgress(): Progress {
  return {
    version: 2,
    settings: {
      minutes: 5,
      lesson: 1,
      volume: 0.65,
      soundEffects: true,
      music: false,
      musicVolume: 0.12,
      reduceMotion: false,
      placement: true,
    },
    calibrated: false,
    stats: {},
    events: [],
    session: null,
  };
}
