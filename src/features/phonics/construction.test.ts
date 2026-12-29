import { describe, expect, it } from 'vitest';
import { constructionProgress, pileDimensions } from './construction';

describe('20-scoop road rescue', () => {
  it('shrinks the pile after every answer', () => {
    for (let scoops = 0; scoops < 19; scoops++) {
      const before = pileDimensions(constructionProgress(scoops).remaining);
      const after = pileDimensions(constructionProgress(scoops + 1).remaining);
      expect(after.height).toBeLessThan(before.height);
      expect(after.width).toBeLessThan(before.width);
    }
  });
  it('clears the entire pile at exactly twenty scoops', () => {
    expect(constructionProgress(19).remaining).toBe(1);
    expect(constructionProgress(20)).toMatchObject({
      remaining: 0,
      complete: true,
      completedRoads: 1,
      scoops: 20,
    });
    expect(pileDimensions(0)).toEqual({ width: 0, height: 0 });
  });
  it('starts the next pile without losing completed roads', () => {
    expect(constructionProgress(21)).toMatchObject({
      remaining: 19,
      completedRoads: 1,
      mission: 2,
    });
    expect(constructionProgress(40).completedRoads).toBe(2);
  });
});
