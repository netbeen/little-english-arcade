import { memo, useEffect, useState } from 'react';
import { constructionProgress, pileDimensions } from '../construction';
import { StreakCelebration } from './StreakCelebration';
import { themes, type ThemeId } from '../curriculum';

function Wheels({ positions }: { positions: number[] }) {
  return (
    <>
      {positions.map((x) => (
        <g key={x}>
          <circle cx={x} cy="306" r="25" fill="#34493e" />
          <circle cx={x} cy="306" r="12" fill="#b7c9bb" />
          <circle cx={x} cy="306" r="5" fill="#e7ecda" />
        </g>
      ))}
    </>
  );
}
function Landscape() {
  return (
    <>
      <defs>
        <pattern id="grass" width="29" height="23" patternUnits="userSpaceOnUse">
          <path d="M2 13l2-5 2 5" stroke="#97af7f" strokeWidth="1.3" fill="none" />
        </pattern>
      </defs>
      <rect width="1000" height="390" fill="#dceeea" />
      <circle cx="845" cy="69" r="31" fill="#f9dd80" />
      <g fill="#fcfcf1" className="cloud">
        <rect x="66" y="66" width="115" height="22" rx="11" />
        <circle cx="107" cy="66" r="22" />
        <circle cx="143" cy="62" r="27" />
      </g>
      <g fill="#f4faf1" className="cloud cloud2">
        <rect x="480" y="45" width="93" height="18" rx="9" />
        <circle cx="510" cy="43" r="18" />
        <circle cx="539" cy="39" r="22" />
      </g>
      <path d="M0 203Q120 110 255 182T540 165T790 188T1000 143V320H0" fill="#c4d9b8" />
      <path d="M0 231Q160 166 314 222T615 204T1000 211V390H0" fill="#b4cf9f" />
      <rect y="263" width="1000" height="127" fill="#d3dbb4" />
      <rect y="265" width="1000" height="125" fill="url(#grass)" />
      <path d="M0 318H1000" stroke="#e9dcc3" strokeWidth="83" />
      <path d="M0 325H1000" stroke="#f7efda" strokeWidth="3" strokeDasharray="28 21" />
      <g transform="translate(67 164)">
        <rect y="23" width="125" height="83" rx="5" fill="#eee8d5" />
        <path d="M-10 26L62-15 134 26Z" fill="#698b71" />
        <rect x="47" y="49" width="50" height="57" rx="4" fill="#c1cbae" />
        <path d="M52 63h39M52 75h39M52 87h39" stroke="#8eab8e" strokeWidth="3" />
        <rect x="13" y="49" width="22" height="24" rx="3" fill="#a4c8bf" />
        <rect x="25" y="9" width="75" height="22" rx="6" fill="#fff7dd" />
        <text
          x="62"
          y="24"
          textAnchor="middle"
          fontFamily="Arial"
          fontSize="11"
          fontWeight="bold"
          fill="#56745b"
        >
          GARAGE
        </text>
      </g>
      <g transform="translate(871 184)">
        <rect x="21" y="15" width="9" height="78" fill="#8e8268" />
        <circle cx="25" cy="8" r="32" fill="#73976c" />
        <circle cx="2" cy="29" r="26" fill="#80a878" />
        <circle cx="43" cy="29" r="24" fill="#89af7e" />
      </g>
      <g transform="translate(776 258)">
        <path d="M0 35L15 0 31 35" fill="#efab65" />
        <path d="M8 17h14M4 27h23" stroke="#fff6dd" strokeWidth="5" />
        <rect y="34" width="32" height="5" rx="2" fill="#b5895a" />
      </g>
    </>
  );
}
function Vehicle({ id }: { id: ThemeId }) {
  if (id === 'digger')
    return (
      <g className="vehicle-body">
        <rect x="350" y="287" width="198" height="42" rx="21" fill="#405746" />
        <path d="M371 300h155M371 315h155" stroke="#819980" strokeWidth="5" strokeLinecap="round" />
        <rect x="367" y="260" width="160" height="32" rx="9" fill="#e3a541" />
        <path
          d="M395 260V195q0-12 12-12h59q12 0 12 12v65"
          fill="#f2c75e"
          stroke="#d8a747"
          strokeWidth="3"
        />
        <path d="M409 202h50v43h-50z" fill="#b8dcd6" />
        <circle cx="448" cy="231" r="4" fill="#304c43" />
        <path
          d="M435 239q8 8 16 0"
          stroke="#304c43"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
        <rect x="365" y="237" width="31" height="29" rx="5" fill="#e9b449" />
        <g className="excavator-arm">
          <path
            d="M479 246L541 171 619 222"
            fill="none"
            stroke="#ebb747"
            strokeWidth="22"
            strokeLinejoin="round"
          />
          <path
            d="M483 238l51-59m16-1 59 39"
            stroke="#ffe08a"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <circle cx="541" cy="174" r="11" fill="#ca9238" />
          <path d="M608 215l17-1 17 47q-18 15-45 5Z" fill="#697866" />
          <g className="bucket-dirt">
            <path d="M603 251q9-14 29-4l6 13-35 5Z" fill="#9c673e" />
            <circle cx="614" cy="247" r="5" fill="#c18d58" />
          </g>
          <path d="M600 265l40-7" stroke="#34493e" strokeWidth="5" />
        </g>
        <circle cx="480" cy="245" r="12" fill="#cf9438" />
      </g>
    );
  if (id === 'fire')
    return (
      <g className="vehicle-body">
        <Wheels positions={[376, 518]} />
        <rect x="341" y="246" width="158" height="56" rx="8" fill="#df7459" />
        <path d="M485 216h50l34 44v39h-84Z" fill="#e78061" />
        <rect x="495" y="227" width="34" height="31" rx="4" fill="#bfddd3" />
        <path d="M536 233l19 25h-19Z" fill="#bfddd3" />
        <rect x="354" y="258" width="113" height="31" rx="4" fill="#f9e1b8" />
        <path d="M365 267h90m-90 10h90" stroke="#d4b492" strokeWidth="3" />
        <rect x="354" y="235" width="138" height="7" rx="3" fill="#afc1b0" />
        <path d="M360 233l113-54M365 241l113-54" stroke="#f6e6c6" strokeWidth="7" />
        <path
          d="M382 224l5 9m12-17 5 9m12-17 5 9m12-17 5 9m12-17 5 9"
          stroke="#bdac8e"
          strokeWidth="4"
        />
        <rect x="502" y="209" width="20" height="8" rx="4" fill="#7eb5ba" />
        <circle cx="540" cy="275" r="4" fill="#435b4b" />
        <path d="M548 282q7 5 13 0" fill="none" stroke="#435b4b" strokeWidth="3" />
        <path
          className="water"
          d="M479 181Q603 136 654 234"
          stroke="#a0d5de"
          strokeWidth="8"
          strokeDasharray="5 9"
          fill="none"
        />
      </g>
    );
  if (id === 'truck')
    return (
      <g className="vehicle-body">
        <Wheels positions={[374, 540]} />
        <rect x="332" y="245" width="159" height="54" rx="6" fill="#7a9b7a" />
        <path
          d="M331 253h160M343 259v28m26-28v28m26-28v28m26-28v28m26-28v28"
          stroke="#527e60"
          strokeWidth="4"
        />
        <g className="cargo">
          <rect x="349" y="217" width="47" height="31" rx="4" fill="#d1ac73" />
          <rect x="401" y="210" width="59" height="39" rx="4" fill="#e1c18a" />
          <path d="M372 217v31m58-38v39" stroke="#f9dfac" strokeWidth="7" />
        </g>
        <path d="M492 219h51l36 40v40h-87Z" fill="#ecc768" />
        <rect x="505" y="230" width="33" height="29" rx="4" fill="#bbd9ce" />
        <path d="M545 235l18 24h-18Z" fill="#bbd9ce" />
        <circle cx="552" cy="275" r="4" fill="#3f5846" />
        <path d="M561 283q5 4 10 0" fill="none" stroke="#3f5846" strokeWidth="3" />
      </g>
    );
  if (id === 'plane')
    return (
      <g className="vehicle-body">
        <g className="plane">
          <path d="M360 220l-42-67 35-1 67 63" fill="#e4aa52" />
          <path d="M346 212h227q38 1 46 26-14 20-49 20H369q-29-8-23-46" fill="#f7dfa1" />
          <path d="M441 217l42-86 39 1-19 93" fill="#789f99" />
          <path d="M447 253l66 60h39l-39-70" fill="#8bb1aa" />
          <rect x="547" y="213" width="23" height="16" rx="5" fill="#7faaa8" />
          <rect x="578" y="219" width="18" height="13" rx="5" fill="#7faaa8" />
          <circle cx="526" cy="228" r="6" fill="#8bb5b0" />
          <circle cx="503" cy="228" r="6" fill="#8bb5b0" />
          <circle cx="480" cy="228" r="6" fill="#8bb5b0" />
          <path d="M596 238q9 8 17 0" stroke="#8b835f" strokeWidth="3" fill="none" />
        </g>
      </g>
    );
  return (
    <g className="vehicle-body">
      <rect x="338" y="278" width="220" height="49" rx="24" fill="#435941" />
      {[363, 402, 442, 482, 531].map((x) => (
        <g key={x}>
          <circle cx={x} cy="303" r="16" fill="#8fa27c" />
          <circle cx={x} cy="303" r="6" fill="#536a48" />
        </g>
      ))}
      <path d="M352 278l20-37h153l26 37Z" fill="#b0bc74" />
      <path d="M402 241v-32q0-10 12-10h73q13 0 13 13v29" fill="#9fab68" />
      <path d="M490 215h99" stroke="#86975c" strokeWidth="19" strokeLinecap="round" />
      <rect x="420" y="194" width="34" height="8" rx="4" fill="#70834b" />
      <circle cx="439" cy="220" r="4" fill="#3e563c" />
      <path d="M451 228q8 6 14 0" stroke="#3e563c" strokeWidth="3" fill="none" />
      <circle className="ball" cx="600" cy="215" r="9" fill="#eaaa68" />
    </g>
  );
}

export const GameScene = memo(function GameScene({
  theme,
  points,
  rewarding,
  celebratingStreak,
}: {
  theme: number;
  points: number;
  rewarding: boolean;
  celebratingStreak: number;
}) {
  const vehicle = themes[theme];
  const progress = constructionProgress(points);
  const [displayedPoints, setDisplayedPoints] = useState(points);
  useEffect(() => {
    if (!rewarding) {
      setDisplayedPoints(points);
      return;
    }
    setDisplayedPoints(Math.max(0, points - 1));
    const timer = setTimeout(() => setDisplayedPoints(points), 850);
    return () => clearTimeout(timer);
  }, [points, rewarding]);
  const shown = constructionProgress(displayedPoints);
  const dimensions = pileDimensions(shown.remaining);
  const roadClear = progress.complete && displayedPoints === points;
  const nextSite = !rewarding && progress.complete;
  return (
    <div
      className={`scene construction-scene ${rewarding ? 'reward digging' : ''} ${roadClear && rewarding ? 'road-cleared' : ''}`}
      key={`${theme}-${rewarding ? points : 'idle'}`}
    >
      <div className="scene-tag">ROAD RESCUE · {vehicle.name.toUpperCase()}</div>
      <div className="mission-meter" aria-label={`${progress.scoops} of 20 scoops`}>
        <strong>
          {progress.scoops}
          <span> / 20</span>
        </strong>
        <div>
          <i style={{ width: `${progress.scoops * 5}%` }} />
        </div>
        <small>{progress.complete ? 'Road cleared!' : 'Clear the pile. Help our friends.'}</small>
      </div>
      <svg
        viewBox="0 0 1000 390"
        role="img"
        aria-label={`A ${vehicle.name.toLowerCase()} clearing a dirt pile, ${progress.scoops} of 20 scoops completed`}
      >
        <Landscape />
        <g className="waiting-truck">
          <g transform="translate(-275 108) scale(.66)">
            <Vehicle id="truck" />
          </g>
        </g>
        <path d="M566 309H819" stroke="#939b90" strokeWidth="44" strokeLinecap="round" />
        <path d="M573 310H812" stroke="#eeeadd" strokeWidth="3" strokeDasharray="15 12" />
        <g
          className="dirt-pile"
          data-testid="dirt-pile"
          data-remaining={nextSite ? 20 : shown.remaining}
        >
          {(nextSite || shown.remaining > 0) && (
            <g
              transform={`translate(692 314) scale(${(nextSite ? 185 : dimensions.width) / 185} ${(nextSite ? 112 : dimensions.height) / 112})`}
            >
              <path d="M-95 0Q-72-35-45-45Q-23-106 8-112Q28-114 47-72Q75-56 96 0Z" fill="#b38150" />
              <path d="M-95 0Q-60-14-35-45Q-8-94 8-112Q-1-46 38-26L95 0Z" fill="#c89d66" />
              <path
                d="M-62-17l17-9m39-34 14 8m34 20 13 5"
                stroke="#996b42"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <ellipse cx="-9" cy="-13" rx="9" ry="5" fill="#966a46" />
              <ellipse cx="48" cy="-9" rx="7" ry="4" fill="#d9b681" />
            </g>
          )}
        </g>
        <ellipse cx="455" cy="334" rx="132" ry="12" fill="#85957b" opacity=".21" />
        <g className="working-vehicle">
          <Vehicle id={vehicle.id} />
        </g>
        <g className="dump-trailer" transform="translate(257 281)">
          <circle cx="14" cy="41" r="13" fill="#4f6251" />
          <circle cx="76" cy="41" r="13" fill="#4f6251" />
          <path d="M0 0h90l-9 31H9Z" fill="#789873" />
          <path d="M8 4h74" stroke="#abc49a" strokeWidth="5" />
          {points > 0 && <path d="M11 3q10-14 24-7 16-18 30-6l14 13Z" fill="#b48354" />}
        </g>
        <g className="falling-earth" fill="#b48354">
          <circle cx="292" cy="241" r="6" />
          <circle cx="305" cy="245" r="5" />
          <circle cx="314" cy="237" r="4" />
        </g>
        <g className="dig-dust" fill="#dbc69e">
          <circle cx="657" cy="309" r="8" />
          <circle cx="671" cy="307" r="5" />
          <circle cx="645" cy="304" r="6" />
        </g>
        <g className="spark" fill="#dca657">
          <path d="M641 167l4-11 4 11 11 4-11 4-4 11-4-11-11-4Z" />
          <path d="M354 174l3-8 3 8 8 3-8 3-3 8-3-8-8-3Z" />
        </g>
        {roadClear && rewarding && (
          <g className="finish-banner">
            <rect x="332" y="82" width="338" height="52" rx="18" fill="#fff8d6" />
            <text
              x="500"
              y="116"
              textAnchor="middle"
              fontSize="25"
              fontFamily="system-ui"
              fontWeight="800"
              fill="#38664d"
            >
              ROAD OPEN! THANK YOU!
            </text>
          </g>
        )}
      </svg>
      <StreakCelebration streak={celebratingStreak} />
      <div className="scene-caption">
        {roadClear && rewarding
          ? 'You did it! The delivery truck can go through.'
          : nextSite
            ? 'A new road is ready. Your next scoop starts here.'
            : 'Scoop → lift → tip → a little less mud'}
      </div>
    </div>
  );
});
