import { useEffect, useId, useState } from 'react';
import { bomberProgress, missionFor } from '../missions';
import { StreakCelebration } from './StreakCelebration';
import '../../../styles/bomber.css';

export function BomberMission({
  points,
  rewarding,
  driving,
  streak,
}: {
  points: number;
  rewarding: boolean;
  driving: boolean;
  streak: number;
}) {
  const clipId = useId();
  const [shownDrops, setShownDrops] = useState(points);
  useEffect(() => {
    if (!rewarding) {
      setShownDrops(points);
      return;
    }
    setShownDrops(Math.max(0, points - 1));
    const timer = setTimeout(() => setShownDrops(points), 1100);
    return () => clearTimeout(timer);
  }, [points, rewarding]);
  const house = bomberProgress(shownDrops);
  const progress = bomberProgress(points);
  const mission = missionFor(5);
  return (
    <div
      className={`scene bomber-scene ${driving ? 'bomber-victory' : ''}`}
      data-testid="bomber-mission"
    >
      <div className="scene-tag">BOMBER CHALLENGE · BLUE PLANE</div>
      <div className="mission-meter" aria-label={`${progress.drops} of 20 drops`}>
        <strong>
          {progress.drops}
          <span> / 20</span>
        </strong>
        <div>
          <i style={{ width: `${progress.drops * 5}%` }} />
        </div>
        <small>{house.complete ? mission.complete : mission.instruction}</small>
      </div>
      <svg
        viewBox="0 0 1000 390"
        role="img"
        aria-label={`A blue bomber above a single-storey enemy house, ${progress.drops} of 20 drops completed`}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="610" y={337 - house.height} width="230" height={house.height} />
          </clipPath>
        </defs>
        <rect width="1000" height="390" fill="#d9edf8" />
        <circle cx="905" cy="68" r="29" fill="#ffe4a0" />
        <g fill="#fffdf5" opacity=".85">
          <path d="M340 76a20 20 0 0 1 32-16 26 26 0 0 1 49 8 17 17 0 0 1 24 22H337a12 12 0 0 1 3-14Z" />
          <path d="M60 165a18 18 0 0 1 30-17 24 24 0 0 1 44 8 16 16 0 0 1 26 22H62a11 11 0 0 1-2-13Z" />
        </g>
        <path d="M0 265Q140 170 310 242T640 235T1000 230V390H0Z" fill="#b9d3b1" />
        <path d="M0 300Q190 240 405 294T1000 275V390H0Z" fill="#9fbe8d" />
        <rect y="337" width="1000" height="53" fill="#ddd1b4" />
        <path d="M0 359H1000" stroke="#f6ecd4" strokeWidth="3" strokeDasharray="25 19" />
        <g data-testid="enemy-house" data-drops={house.drops} data-remaining={house.remaining}>
          {!house.complete && (
            <g clipPath={`url(#${clipId})`} data-testid="house-building">
              <rect
                x="630"
                y="249"
                width="190"
                height="88"
                fill="#17191e"
                data-testid="house-body"
              />
              <path d="M612 249L725 192 838 249Z" fill="#484b52" data-testid="house-roof" />
              <path d="M612 249H838" stroke="#363940" strokeWidth="5" />
              <rect
                x="697"
                y="284"
                width="39"
                height="53"
                rx="2"
                fill="#f0efea"
                data-testid="house-door"
              />
              <circle cx="727" cy="311" r="2.5" fill="#92938e" />
              {[650, 777].map((x) => (
                <g key={x} data-testid="house-window">
                  <rect
                    x={x}
                    y="268"
                    width="27"
                    height="29"
                    rx="2"
                    fill="#875735"
                    stroke="#ac7950"
                    strokeWidth="3"
                  />
                  <path d={`M${x + 13.5} 268v29m-13.5-14.5h27`} stroke="#533821" strokeWidth="3" />
                </g>
              ))}
              <path
                d="M746 282l10 18 12-18-12 8Z"
                fill="#fff"
                stroke="#fff"
                strokeWidth="2"
                strokeLinejoin="round"
                data-testid="house-boomerang"
              />
              {house.drops > 0 && (
                <g fill="none" stroke="#a4a5ab" strokeWidth="2.5" data-testid="house-cracks">
                  <path d="M682 242l-7 17 12 12-8 13m8-13 9-5" />
                  {house.drops >= 7 && <path d="M792 251l-14 14 9 10-12 18" />}
                  {house.drops >= 13 && <path d="M643 311l17-8 12 13-8 17m8-17 13-5" />}
                </g>
              )}
            </g>
          )}
          <text
            x="725"
            y="378"
            textAnchor="middle"
            fill="#4c5848"
            fontSize="14"
            fontFamily="system-ui"
            fontWeight="800"
          >
            {house.complete ? 'HOUSE DEFEATED!' : 'ENEMY HOUSE'}
          </text>
        </g>
        <g className="bomber-actor" data-testid="blue-bomber">
          <g className="bomber-hover">
            <path d="M636 96l-30-44h28l45 44" fill="#3879c6" stroke="#225d9d" strokeWidth="3" />
            <path d="M693 99l-42-54h34l78 54" fill="#5a9fe4" stroke="#2869af" strokeWidth="3" />
            <path
              d="M611 91h155q30 0 44 22-12 22-44 22H627q-18 0-22-17Z"
              fill="#378ade"
              stroke="#225d9d"
              strokeWidth="3"
            />
            <path
              d="M729 91q28-26 53 5l10 11h-63Z"
              fill="#c7edff"
              stroke="#225d9d"
              strokeWidth="3"
            />
            <circle cx="754" cy="87" r="9" fill="#f3d4aa" />
            <path d="M745 83q5-13 16-2" fill="#56616b" />
            <circle cx="758" cy="88" r="1.7" fill="#283e53" />
            <path d="M671 120l-36 44h32l71-44" fill="#76b7ef" stroke="#2869af" strokeWidth="3" />
            <path
              d="M616 109h32m102 12h32"
              stroke="#a7d8ff"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <rect x="711" y="129" width="27" height="9" rx="4" fill="#225d9d" />
          </g>
        </g>
        {rewarding && (
          <g key={`drop-${points}`} aria-hidden="true">
            <g className="bomber-bomb" data-testid="bomber-bomb">
              <path
                d="M706 142l18 11 18-11-5 22h-26Z"
                fill="#495365"
                stroke="#202838"
                strokeWidth="2"
              />
              <path
                d="M711 159q13-9 26 0l3 23q0 19-16 27-16-8-16-27Z"
                fill="#303b50"
                stroke="#202838"
                strokeWidth="3"
              />
              <path d="M711 177h27" stroke="#f2c45e" strokeWidth="7" />
              <path d="M716 162v10" stroke="#8391a7" strokeWidth="3" strokeLinecap="round" />
            </g>
            <g className="bomber-impact" transform="translate(724 294)">
              <g className="bomber-impact-burst">
                <path
                  d="M0-42l10 24 26-14-12 26 29 9-29 10 11 26-26-13-9 27-10-27-28 14 14-28-30-9 30-9-14-27 28 13Z"
                  fill="#ffc76b"
                />
                <circle r="19" fill="#fff1bc" />
                <path
                  d="M-55-25l-15-9m120 7 16-10m-12 77 15 9m-121-9-14 7"
                  stroke="#dba875"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </g>
            </g>
          </g>
        )}
        {house.complete && driving && (
          <g className="bomber-victory-banner">
            <rect x="299" y="185" width="402" height="54" rx="18" fill="#fff7d7" />
            <text
              x="500"
              y="220"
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
        {driving ? mission.finale : house.complete ? mission.complete : 'Listen → choose → drop!'}
      </div>
    </div>
  );
}
