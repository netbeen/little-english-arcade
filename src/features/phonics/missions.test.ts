import { describe, expect, it } from 'vitest';
import { themes } from './curriculum';
import { castleProgress, fireProgress, missionFor, rewardMessage } from './missions';

describe('vehicle-specific missions', () => {
  it('offers only digger, fire engine and tank with stable saved IDs', () => {
    expect(themes.map((theme) => theme.id)).toEqual(['digger', 'fire', 'tank']);
    expect(themes.map((theme) => theme.value)).toEqual([0, 1, 4]);
  });
  it('removes exactly one block per hit and keeps twenty hits bounded', () => {
    for (let hits = 0; hits <= 20; hits++) {
      const castle = castleProgress(hits);
      expect(castle.standing).toHaveLength(20 - hits);
      expect(castle.fallen).toHaveLength(hits);
      expect(new Set([...castle.standing, ...castle.fallen].map((block) => block.id)).size).toBe(
        20,
      );
      expect(castle.complete).toBe(hits === 20);
    }
    expect(castleProgress(-2).hits).toBe(0);
    expect(castleProgress(25).hits).toBe(20);
  });
  it('extinguishes exactly one flame per spray with monotonically shrinking fire', () => {
    for (let sprays = 0; sprays <= 20; sprays++) {
      const fire = fireProgress(sprays);
      expect(fire.flames).toHaveLength(20 - sprays);
      expect(fire.remaining).toBe(20 - sprays);
      expect(fire.intensity).toBe((20 - sprays) / 20);
      expect(fire.complete).toBe(sprays === 20);
      expect(new Set(fire.flames.map((flame) => flame.id)).size).toBe(20 - sprays);
    }
    expect(fireProgress(-5).sprays).toBe(0);
    expect(fireProgress(25).sprays).toBe(20);
  });
  it('uses fire rescue language rather than digging or castle instructions', () => {
    expect(missionFor(1).fire).toBe(true);
    expect(missionFor(1).unit).toBe('sprays');
    expect(rewardMessage(1, 1)).toBe('Spray 1 of 20. The fire is getting smaller!');
    expect(rewardMessage(1, 20)).toBe('Fire out!');
    expect(missionFor(1).celebration).toBe('You put out the fire!');
    expect(missionFor(1).finaleTitle).toContain('station');
  });
  it('uses castle-specific reward, finale and celebration text', () => {
    expect(rewardMessage(4, 1)).toContain('Hit 1 of 20');
    expect(rewardMessage(4, 20)).toBe('Castle defeated!');
    expect(missionFor(4).celebration).toContain('enemy castle');
    expect(missionFor(4).finaleTitle).not.toContain('truck');
    expect(missionFor(0).unit).toBe('scoops');
  });
});
