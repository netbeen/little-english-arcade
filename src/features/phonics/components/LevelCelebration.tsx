import { useEffect, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import '../../../styles/celebration.css';

const colours = ['#f5cf65', '#9dd1b1', '#f3af9e', '#abd9ef', '#d0b5eb', '#eee3a4'];
const positions = [
  [12, 18],
  [36, 10],
  [66, 13],
  [87, 26],
  [18, 66],
  [82, 67],
  [43, 82],
  [63, 83],
];

/** A viewport-sized interlude, separate from the later truck-driving phase. */
export function LevelCelebration({
  reducedMotion,
  message = 'You cleared the road!',
}: {
  reducedMotion: boolean;
  message?: string;
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return createPortal(
    <div
      className={`level-celebration ${reducedMotion ? 'reduced' : ''}`}
      data-testid="level-celebration"
      role="status"
      aria-label="Level complete. Hooray!"
    >
      <svg
        className="celebration-sky"
        viewBox="0 0 1000 700"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {positions.map(([x, y], index) => (
          <g key={index} transform={`translate(${x * 10} ${y * 7})`}>
            <g
              className="celebration-burst"
              style={
                {
                  '--burst-delay': `${index * 120}ms`,
                  color: colours[index % colours.length],
                } as CSSProperties
              }
            >
              {Array.from({ length: 12 }, (_, ray) => (
                <g key={ray} transform={`rotate(${ray * 30})`}>
                  <path d="M0 -22V-54" />
                  <circle cy="-65" r="4" />
                </g>
              ))}
              <circle r="7" />
            </g>
          </g>
        ))}
        {Array.from({ length: 30 }, (_, index) => (
          <rect
            key={index}
            className="celebration-confetti"
            x={18 + ((index * 137) % 960)}
            y={-20 - (index % 5) * 35}
            width="8"
            height="16"
            rx="2"
            fill={colours[index % colours.length]}
            style={{ '--burst-delay': `${(index % 8) * 110}ms` } as CSSProperties}
          />
        ))}
      </svg>
      <div className="celebration-message">
        <span>20 / 20 · LEVEL COMPLETE</span>
        <h2>Hooray!</h2>
        <p>{message}</p>
        <div className="celebration-friends" aria-hidden="true">
          🐰 🐻 🐼 🦊
        </div>
        <small>Our friends are cheering for you.</small>
      </div>
    </div>,
    document.body,
  );
}
