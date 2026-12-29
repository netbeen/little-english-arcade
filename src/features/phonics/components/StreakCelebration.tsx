import '../../../styles/streak.css';
import type { CSSProperties } from 'react';
import { memo } from 'react';
import { cheeringFriends, MIN_STREAK } from '../streak';

const friends = ['🐰', '🐻', '🐼', '🦊', '🐨', '🐸'];
const colours = ['#ecb758', '#8bb981', '#e59f86', '#90bfc8', '#b7a2d1', '#d7c672'];

/** Confined to the scene sky: no sounds, focus changes or obstruction of word choices. */
export const StreakCelebration = memo(function StreakCelebration({ streak }: { streak: number }) {
  if (streak < MIN_STREAK) return null;
  const count = cheeringFriends(streak);
  return (
    <div
      className="streak-celebration"
      data-testid="streak-celebration"
      role="status"
      aria-label={`${streak} correct in a row. Great streak!`}
    >
      <div className="streak-label">
        <span>Great streak!</span>
        <strong>×{streak}</strong>
      </div>
      <div className="cheering-friends" aria-hidden="true">
        {friends.slice(0, count).map((friend, index) => (
          <span
            key={friend}
            className="cheering-friend"
            style={{ '--cheer-delay': `${index * 90}ms` } as CSSProperties}
          >
            {friend}
          </span>
        ))}
      </div>
      <svg className="streak-fireworks" viewBox="0 0 400 135" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <g
            key={index}
            transform={`translate(${34 + index * (332 / Math.max(1, count - 1))} ${index % 2 ? 52 : 30})`}
          >
            <g
              className="firework-burst"
              style={
                { '--cheer-delay': `${index * 110}ms`, color: colours[index] } as CSSProperties
              }
            >
              {Array.from({ length: 8 }, (_, ray) => (
                <path key={ray} d="M0 -9V-16" transform={`rotate(${ray * 45})`} />
              ))}
              <circle r="2" />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
});
