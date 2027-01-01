import { constructionProgress } from './construction';

/** Presentation only. A correct question always advances the learning engine by one. */
export function missionFor(theme: number) {
  const castle = theme === 4;
  const fire = theme === 1;
  const bomber = theme === 5;
  if (bomber)
    return {
      castle,
      fire,
      bomber,
      tag: 'BOMBER CHALLENGE',
      unit: 'drops',
      instruction: 'Bomb the enemy house. Complete 20 drops!',
      complete: 'House defeated!',
      celebration: 'You defeated the enemy house!',
      finaleTitle: 'Victory! Our blue plane is flying home!',
      finale: 'The house is gone. Our blue plane is heading home!',
    };
  return {
    castle,
    fire,
    bomber,
    tag: fire ? 'FIRE RESCUE' : castle ? 'CASTLE CHALLENGE' : 'ROAD RESCUE',
    unit: fire ? 'sprays' : castle ? 'hits' : 'scoops',
    instruction: fire
      ? 'Spray the water. Put out the fire!'
      : castle
        ? 'Hit the enemy castle. Complete 20 hits!'
        : 'Clear the pile. Help our friends.',
    complete: fire ? 'Fire out!' : castle ? 'Castle defeated!' : 'Road cleared!',
    celebration: fire
      ? 'You put out the fire!'
      : castle
        ? 'You defeated the enemy castle!'
        : 'You cleared the road!',
    finaleTitle: fire
      ? 'Great rescue! Back to the station!'
      : castle
        ? 'Victory! Here comes our tank!'
        : 'Here comes our delivery truck!',
    finale: fire
      ? 'The fire is out. Our fire engine is heading home.'
      : castle
        ? 'The castle is down. Well done, little champion!'
        : 'The road is open. Our friends are on their way!',
  };
}

export function rewardMessage(theme: number, points: number): string {
  const mission = missionFor(theme);
  const progress = constructionProgress(points);
  if (progress.complete) return mission.complete;
  if (mission.bomber) return `Drop ${progress.scoops} of 20. The house is crumbling!`;
  if (mission.fire) return `Spray ${progress.scoops} of 20. The fire is getting smaller!`;
  return mission.castle
    ? `Hit ${progress.scoops} of 20. The castle is crumbling!`
    : `Scoop ${progress.scoops} of 20. A little less mud!`;
}

/** One correct answer removes one twentieth of the single-storey house. */
export function bomberProgress(drops: number) {
  const completed = Math.max(0, Math.min(20, Math.floor(drops)));
  return {
    drops: completed,
    remaining: 20 - completed,
    height: (145 * (20 - completed)) / 20,
    complete: completed === 20,
  };
}

/** Exactly twenty masonry blocks; remove one from the top down per correct answer. */
export const castleBlocks = Array.from({ length: 20 }, (_, index) => ({
  id: index,
  x: 639 + [2, 1, 3, 0, 4][index % 5] * 38,
  y: 203 + Math.floor(index / 5) * 28,
}));

/** Twenty small flame patches: each successful spray extinguishes exactly one. */
export const flamePatches = Array.from({ length: 20 }, (_, index) => ({
  id: index,
  x: 654 + ((index * 3) % 5) * 40,
  y: 245 + Math.floor(index / 5) * 22,
}));

export function fireProgress(sprays: number) {
  const completed = Math.max(0, Math.min(20, Math.floor(sprays)));
  return {
    sprays: completed,
    flames: flamePatches.slice(completed),
    remaining: 20 - completed,
    intensity: (20 - completed) / 20,
    complete: completed === 20,
  };
}

export function castleProgress(hits: number) {
  const completed = Math.max(0, Math.min(20, Math.floor(hits)));
  return {
    hits: completed,
    standing: castleBlocks.slice(completed),
    fallen: castleBlocks.slice(0, completed),
    complete: completed === 20,
  };
}
