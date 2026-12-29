import type { Question } from './model';

export const MIN_STREAK = 2;
export const MAX_CHEERING_FRIENDS = 6;

/** A reward is visual only. Assisted examples and retries do not earn streaks. */
export function earnsStreak(question: Question): boolean {
  return (
    !question.helped && question.mode !== 'teach' && question.attempts === 1 && question.solved
  );
}

export function cheeringFriends(streak: number): number {
  return streak < MIN_STREAK ? 0 : Math.min(Math.floor(streak), MAX_CHEERING_FRIENDS);
}
