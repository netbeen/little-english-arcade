import { useEffect, useState, type ReactNode } from 'react';
import { castleBlocks, castleProgress, missionFor } from '../missions';
import { StreakCelebration } from './StreakCelebration';
import '../../../styles/tank.css';

/** Original SVG toy battlefield: no people, injuries or realistic destruction. */
export function TankMission({
  points,
  rewarding,
  driving,
  streak,
  children,
}: {
  points: number;
  rewarding: boolean;
  driving: boolean;
  streak: number;
  children: ReactNode;
}) {
  const [shownHits, setShownHits] = useState(points);
  useEffect(() => {
    if (!rewarding) {
      setShownHits(points);
      return;
    }
    setShownHits(Math.max(0, points - 1));
    const timer = setTimeout(() => setShownHits(points), 1100);
    return () => clearTimeout(timer);
  }, [points, rewarding]);
  const castle = castleProgress(shownHits);
  const mission = missionFor(4);
  return (
    <div
      className={`scene tank-scene ${rewarding ? 'tank-firing' : ''} ${driving ? 'tank-victory' : ''}`}
      data-testid="tank-mission"
    >
      <div className="scene-tag">CASTLE CHALLENGE · TANK</div>
      <div className="mission-meter" aria-label={`${points} of 20 hits`}>
        <strong>
          {points}
          <span> / 20</span>
        </strong>
        <div>
          <i style={{ width: `${Math.min(points, 20) * 5}%` }} />
        </div>
        <small>{castle.complete ? mission.complete : mission.instruction}</small>
      </div>
      <svg
        viewBox="0 0 1000 390"
        role="img"
        aria-label={`A toy tank facing an enemy castle, ${points} of 20 hits completed`}
      >
        <rect width="1000" height="390" fill="#e6eff0" />
        <circle cx="830" cy="61" r="27" fill="#f8dfa1" />
        <path d="M0 238Q190 117 362 205T699 160T1000 191V390H0Z" fill="#c6d8bd" />
        <path d="M0 270Q221 186 436 251T1000 225V390H0Z" fill="#b5ca9e" />
        <rect y="315" width="1000" height="75" fill="#ddd2b9" />
        <path d="M0 341H1000" stroke="#f5ecd7" strokeWidth="3" strokeDasharray="24 18" />
        <g
          className="castle"
          data-testid="enemy-castle"
          data-hits={castle.hits}
          data-remaining={castle.standing.length}
        >
          <ellipse cx="732" cy="321" rx="129" ry="12" fill="#53614e" opacity=".15" />
          <g data-testid="castle-rubble">
            {castle.fallen.map((block) => (
              <rect
                key={block.id}
                x={632 + ((block.id * 29) % 190)}
                y={310 - Math.floor(block.id / 5) * 6}
                width="28"
                height="13"
                rx="3"
                fill={block.id % 2 ? '#a2a8b1' : '#8c949e'}
                transform={`rotate(${block.id % 2 ? 12 : -8} ${646 + ((block.id * 29) % 190)} 316)`}
              />
            ))}
          </g>
          {castle.standing.map((block) => (
            <g key={block.id} data-testid="castle-block">
              <rect
                x={block.x}
                y={block.y}
                width="36"
                height="27"
                rx="2"
                fill={block.id % 2 ? '#b5bbc3' : '#c5cad0'}
                stroke="#8d96a0"
                strokeWidth="1.5"
              />
              {castle.hits > 0 && block.id < castle.hits + 4 && (
                <path
                  d={`M${block.x + 12} ${block.y + 3}l5 9-6 7 8 7`}
                  stroke="#77818c"
                  strokeWidth="2"
                  fill="none"
                />
              )}
              {block.id < 5 && (
                <rect x={block.x + 5} y={block.y - 14} width="26" height="16" fill="#b2b9c1" />
              )}
            </g>
          ))}
          {castle.standing.length > 0 && (
            <path d="M711 315v-28a18 18 0 0 1 36 0v28" fill="#6f7a85" />
          )}
          {castle.hits < 5 && (
            <g>
              <path d="M733 204v-53" stroke="#78828d" strokeWidth="4" />
              <path d="M735 151h39l-9 12 9 12h-39" fill="#a883aa" />
              <path d="M747 157l14 12m0-12-14 12" stroke="#f6e4e6" strokeWidth="3" />
            </g>
          )}
          <text
            x="731"
            y={castle.complete ? 280 : 181}
            textAnchor="middle"
            fill="#53614f"
            fontSize="14"
            fontFamily="system-ui"
            fontWeight="700"
          >
            {castle.complete ? 'CASTLE DEFEATED!' : 'ENEMY CASTLE'}
          </text>
        </g>
        <g key={`shot-${rewarding ? points : 'idle'}-${driving}`}>
          <g className="tank-actor" data-testid="working-tank">
            {children}
          </g>
          {rewarding && (
            <g aria-hidden="true">
              <circle
                className="tank-shell"
                data-testid="tank-shell"
                cx="593"
                cy="215"
                r="8"
                fill="#b79d69"
                stroke="#7c735b"
                strokeWidth="2"
              />
              <g className="castle-impact" transform="translate(723 259)">
                <circle r="16" fill="#dbc9a4" />
                <path
                  d="M-22-10l8 6m31-14-5 9m13 24-10-4"
                  stroke="#bba779"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </g>
              <g className="castle-falling-block">
                <rect
                  x={castleBlocks[Math.min(19, Math.max(0, points - 1))].x}
                  y={castleBlocks[Math.min(19, Math.max(0, points - 1))].y}
                  width="36"
                  height="27"
                  rx="2"
                  fill="#b5bbc3"
                />
              </g>
            </g>
          )}
        </g>
        {castle.complete && driving && (
          <g className="tank-victory-banner">
            <rect x="307" y="65" width="385" height="54" rx="18" fill="#fff7d7" />
            <text
              x="500"
              y="100"
              textAnchor="middle"
              fill="#38664d"
              fontSize="26"
              fontFamily="system-ui"
              fontWeight="800"
            >
              VICTORY! WELL DONE!
            </text>
          </g>
        )}
      </svg>
      <StreakCelebration streak={streak} />
      <div className="scene-caption">
        {driving
          ? mission.finale
          : castle.complete
            ? mission.complete
            : 'Listen → choose → fire → one more hit!'}
      </div>
    </div>
  );
}
