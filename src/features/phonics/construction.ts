export const SCOOPS_PER_ROAD = 20;
export const DIG_CYCLE_MS = 2400;
export const LEVEL_CELEBRATION_MS = 3000;
export const TRUCK_DRIVE_MS = 3400;

export function constructionProgress(totalScoops: number) {
  const total = Math.max(0, Math.floor(totalScoops));
  const justCompleted = total > 0 && total % SCOOPS_PER_ROAD === 0;
  const scoops = justCompleted ? SCOOPS_PER_ROAD : total % SCOOPS_PER_ROAD;
  return {
    scoops,
    remaining: SCOOPS_PER_ROAD - scoops,
    completedRoads: Math.floor(total / SCOOPS_PER_ROAD),
    mission: Math.max(1, Math.ceil(total / SCOOPS_PER_ROAD)),
    complete: justCompleted,
  };
}

/** Continuous soil volume: both height and width shrink so every scoop is visible. */
export function pileDimensions(remainingScoops: number) {
  const fraction = Math.max(0, Math.min(1, remainingScoops / SCOOPS_PER_ROAD));
  return { height: 112 * Math.sqrt(fraction), width: 185 * Math.sqrt(fraction) };
}
