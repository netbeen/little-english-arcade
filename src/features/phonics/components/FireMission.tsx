import { useEffect, useState, type ReactNode } from 'react';
import { fireProgress, missionFor } from '../missions';
import { StreakCelebration } from './StreakCelebration';
import '../../../styles/fire.css';

/** Original, gentle toy rescue scene. No people or animals are placed in danger. */
export function FireMission({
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
  const [shownSprays, setShownSprays] = useState(points);
  useEffect(() => {
    if (!rewarding) {
      setShownSprays(points);
      return;
    }
    setShownSprays(Math.max(0, points - 1));
    const timer = setTimeout(() => setShownSprays(points), 1000);
    return () => clearTimeout(timer);
  }, [points, rewarding]);
  const fire = fireProgress(shownSprays);
  const mission = missionFor(1);
  return (
    <div
      className={`scene fire-scene ${rewarding ? 'fire-spraying' : ''} ${driving ? 'fire-returning' : ''}`}
      data-testid="fire-mission"
    >
      <div className="scene-tag">FIRE RESCUE · FIRE ENGINE</div>
      <div className="mission-meter" aria-label={`${points} of 20 sprays`}>
        <strong>
          {points}
          <span> / 20</span>
        </strong>
        <div>
          <i style={{ width: `${Math.min(points, 20) * 5}%` }} />
        </div>
        <small>{fire.complete ? mission.complete : mission.instruction}</small>
      </div>
      <svg
        viewBox="0 0 1000 390"
        role="img"
        aria-label={`A fire engine putting out a fire, ${points} of 20 sprays completed`}
      >
        <rect width="1000" height="390" fill="#e2eff0" />
        <circle cx="877" cy="72" r="27" fill="#f8dfa1" />
        <g fill="#f8fbf4">
          <rect x="215" y="64" width="126" height="25" rx="12" />
          <circle cx="253" cy="61" r="24" />
          <circle cx="293" cy="57" r="29" />
        </g>
        <path d="M0 242Q140 128 350 215T702 177T1000 214V390H0Z" fill="#c7d9b8" />
        <path d="M0 278Q232 207 471 257T1000 251V390H0Z" fill="#b6cc9f" />
        <rect y="315" width="1000" height="75" fill="#e7dcc5" />
        <path d="M0 343H1000" stroke="#fff4dd" strokeWidth="3" strokeDasharray="24 18" />
        <g transform="translate(80 173)">
          <rect y="18" width="155" height="131" rx="7" fill="#f1e9d6" />
          <path d="M-9 24L78-18 164 24Z" fill="#8aa08a" />
          <rect x="46" y="66" width="65" height="83" rx="6" fill="#b6c6af" />
          <path d="M53 85h51m-51 17h51m-51 17h51" stroke="#8aa187" strokeWidth="4" />
          <rect x="19" y="30" width="118" height="25" rx="7" fill="#fff7dc" />
          <text
            x="78"
            y="47"
            fontFamily="system-ui"
            fontWeight="700"
            fontSize="11"
            textAnchor="middle"
            fill="#597660"
          >
            FIRE STATION
          </text>
        </g>
        <g data-testid="rescue-shed">
          <rect x="635" y="234" width="200" height="84" rx="5" fill="#cbb291" />
          <path d="M615 241l120-55 120 55Z" fill="#9eac94" />
          <path d="M648 256h176m-176 20h176m-176 20h176" stroke="#b69878" strokeWidth="3" />
          <rect x="711" y="264" width="46" height="54" rx="4" fill="#91a78d" />
        </g>
        <g data-testid="fire-target" data-remaining={fire.remaining} data-sprays={fire.sprays}>
          {!fire.complete && (
            <g className="fire-smoke" opacity={fire.intensity * 0.35} fill="#adb8b4">
              <circle cx="707" cy="207" r="17" />
              <circle cx="727" cy="185" r="23" />
              <circle cx="751" cy="159" r="19" />
            </g>
          )}
          {fire.flames.map((patch) => (
            <g
              key={patch.id}
              transform={`translate(${patch.x} ${patch.y})`}
              data-testid="fire-flame"
            >
              <g className="flame-shape" transform={`scale(${0.4 + 0.6 * fire.intensity})`}>
                <path d="M0 9C-25-5-15-29-2-44C-4-23 20-25 15-43C41-12 22 13 0 9Z" fill="#eea95d" />
                <path d="M0 6C-13-4-7-18 3-27C1-12 17-8 10 2Z" fill="#f9d88a" />
              </g>
            </g>
          ))}
          <text
            x="735"
            y={fire.complete ? 201 : 180}
            textAnchor="middle"
            fontFamily="system-ui"
            fontSize="13"
            fontWeight="700"
            fill="#506e58"
          >
            {fire.complete ? 'FIRE OUT! WELL DONE!' : 'HELP PUT OUT THE FIRE'}
          </text>
        </g>
        {points > 0 && (
          <g className="wet-ground" fill="#a3d4d8" opacity=".55">
            <ellipse cx="682" cy="323" rx="30" ry="5" />
            <ellipse cx="784" cy="325" rx="35" ry="5" />
          </g>
        )}
        <g key={`spray-${rewarding ? points : 'idle'}-${driving}`}>
          <g className="fire-engine-actor" data-testid="working-fire-engine">
            {children}
          </g>
          {rewarding && (
            <g className="rescue-water" data-testid="water-spray" aria-hidden="true">
              <path
                className="water-jet"
                d="M530 219Q615 154 739 261"
                stroke="#81c8d7"
                strokeWidth="9"
                strokeLinecap="round"
                fill="none"
              />
              <path
                className="water-drops"
                d="M530 219Q615 154 739 261"
                stroke="#ddf5f8"
                strokeWidth="4"
                strokeDasharray="5 14"
                strokeLinecap="round"
                fill="none"
              />
              <g className="water-splash" fill="#a3dfe9">
                <circle cx="727" cy="259" r="6" />
                <circle cx="751" cy="250" r="4" />
                <circle cx="761" cy="272" r="5" />
                <circle cx="730" cy="278" r="4" />
              </g>
            </g>
          )}
        </g>
        {fire.complete && driving && (
          <g className="rescue-banner">
            <rect x="305" y="68" width="390" height="54" rx="18" fill="#fff7d7" />
            <text
              x="500"
              y="103"
              textAnchor="middle"
              fontFamily="system-ui"
              fontSize="25"
              fontWeight="800"
              fill="#38664d"
            >
              FIRE OUT! THANK YOU!
            </text>
          </g>
        )}
      </svg>
      <StreakCelebration streak={streak} />
      <div className="scene-caption">
        {driving
          ? 'Great rescue! Back to the station.'
          : fire.complete
            ? mission.complete
            : 'Listen → choose → spray → a little less fire'}
      </div>
    </div>
  );
}
