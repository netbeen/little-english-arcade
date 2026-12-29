import { missionFor } from '../missions';
import { LevelPicker } from './LevelPicker';
import { constructionProgress } from '../construction';
import { lessons, themes, wordByText } from '../curriculum';
import type { GameController, Snapshot } from '../controller';

const modeNames = {
  teach: 'Meet a new word',
  practice: 'Today’s little practice',
  review: 'Hello, old friend!',
  transfer: 'Try a new word',
  placement: 'A gentle warm-up',
};

export function GamePanel({ state, controller }: { state: Snapshot; controller: GameController }) {
  const { progress, phase } = state;
  const session = progress.session;
  const question = session?.question;
  const mission = missionFor(session?.theme ?? state.theme);
  if (state.blocked)
    return (
      <div className="hold-message">
        <h2>One adventure at a time</h2>
        <p>This game is open in another tab. Close the other tab, then refresh this one.</p>
      </div>
    );
  if (state.storageError)
    return (
      <div className="audio-error">
        <h2>Ask a grown-up for help</h2>
        <p>{state.storageError}</p>
        <p>Parent Space can help recover saved data.</p>
      </div>
    );
  if (phase === 'levels') return <LevelPicker state={state} controller={controller} />;
  if (phase === 'driving')
    return (
      <>
        <span className="mode-pill">
          {mission.fire ? 'FIRE OUT' : mission.castle ? 'VICTORY' : 'ROAD OPEN'}
        </span>
        <h2>{mission.finaleTitle}</h2>
        <p>{mission.finale}</p>
      </>
    );
  if (phase === 'celebrating')
    return (
      <>
        <span className="mode-pill">LEVEL COMPLETE</span>
        <h2>Hooray! {mission.complete}</h2>
        <div className="round-friends" aria-hidden="true">
          🐰 🐻 🐼 🦊
        </div>
        <p>{mission.celebration}</p>
        <p>Next, you can choose another adventure.</p>
      </>
    );
  if (phase === 'home')
    return (
      <>
        <span className="mode-pill">STEP 1 · CHOOSE YOUR VEHICLE</span>
        <h2>Pick your helper. Let’s go!</h2>
        <p>Choose your vehicle first. Then pick an English level.</p>
        <div className="vehicle-row" role="group" aria-label="Choose a vehicle">
          {themes.map((theme) => (
            <button
              key={theme.id}
              className={`vehicle-button ${theme.value === state.theme ? 'selected' : ''}`}
              aria-pressed={theme.value === state.theme}
              onClick={() =>
                controller.selectTheme(
                  themes.findIndex((item) => item.value === theme.value) -
                    themes.findIndex((item) => item.value === state.theme),
                )
              }
            >
              <span className="vehicle-icon" aria-hidden="true">
                {theme.icon}
              </span>
              {theme.name}
            </button>
          ))}
        </div>
        <button className="primary" onClick={() => void controller.start()}>
          <kbd>Enter</kbd>
          Choose an English level
        </button>
        <p role="status">{themes.find((theme) => theme.value === state.theme)?.mission}</p>
        {state.message && <p role="status">{state.message}</p>}
        <p>Every vehicle can play every level. You choose!</p>
      </>
    );
  if (phase === 'ended')
    return (
      <>
        <span className="mode-pill">TODAY’S LITTLE ADVENTURE</span>
        <h2>Let’s check with a grown-up</h2>
        <p>Your mission and your progress are safe.</p>
        <div className="results">
          <div className="result-tile">
            <b>{session?.points ?? 0}</b>
            <span>helpful actions</span>
          </div>
          <div className="result-tile">
            <b>{session?.words.length ?? 0}</b>
            <span>words we met</span>
          </div>
          <div className="result-tile">
            <b>{session?.roundsCompleted ?? 0}</b>
            <span>missions completed</span>
          </div>
        </div>
        <div className="word-list">
          {session?.words.slice(-10).map((word) => (
            <span key={word}>{word}</span>
          ))}
        </div>
        <button className="primary" onClick={controller.openParent}>
          <kbd>Enter</kbd>Ask a grown-up to continue
        </button>
      </>
    );
  if (phase === 'paused')
    return (
      <div className="hold-message">
        <h2>A quiet little moment</h2>
        <p>Your progress is saved. Resume whenever you are ready.</p>
        <p>
          <kbd>Enter</kbd> or <kbd>Esc</kbd> to continue
        </p>
      </div>
    );
  if (phase === 'closing')
    return (
      <>
        <div className="closing-icon" aria-hidden="true">
          ⌂
        </div>
        <h2>Time to head to the garage</h2>
        <p>No new jobs. Relax your hands and look at what we built.</p>
        <div className="word-list">
          {session?.words.slice(-8).map((word) => (
            <span key={word}>{word}</span>
          ))}
        </div>
      </>
    );
  if (phase === 'audio-error')
    return (
      <div className="audio-error">
        <h2>Let’s fix the sound</h2>
        <p>{state.message}</p>
        <button className="primary" onClick={() => void controller.start()}>
          Enter · Try sound again
        </button>
        <p>No answer is counted when a prompt cannot play.</p>
      </div>
    );
  if (!question)
    return (
      <>
        <h2>Getting ready…</h2>
        <p>{state.message}</p>
      </>
    );
  return (
    <>
      <span className="mode-pill">{modeNames[question.mode]}</span>
      <div className="question-top">
        <h2>{question.mode === 'teach' ? 'Listen. Find the word.' : 'Which word did you hear?'}</h2>
        <button
          className="sound-button"
          aria-label="Hear the word again"
          onClick={controller.replay}
          disabled={!['answering', 'speaking'].includes(phase)}
        >
          ♫
        </button>
      </div>
      {question.helped && (
        <div className="sound-pieces" aria-label="Spelling pieces">
          {wordByText.get(question.target)?.chunks.map((piece, index) => (
            <span key={index}>{piece}</span>
          ))}
        </div>
      )}
      <div className="choices" role="group" aria-label="Word choices">
        {question.options.map((word, index) => (
          <button
            key={word}
            className={`word-card ${index === question.selected ? 'selected' : ''} ${question.solved && word === question.target ? 'correct' : ''} ${question.helped && word === question.target ? 'reveal' : ''} ${phase === 'retry' && index === question.selected ? 'incorrect' : ''}`}
            aria-pressed={index === question.selected}
            aria-label={word}
            disabled={phase !== 'answering'}
            onClick={() => {
              controller.move(index - question.selected);
              void controller.submit();
            }}
          >
            {word}
          </button>
        ))}
      </div>
      <div className="feedback" aria-live="polite">
        {state.message}
      </div>
      <div className="helper">
        {question.helped
          ? 'A little help is okay. Let’s try it together.'
          : 'Need another listen? Press Space.'}
      </div>
    </>
  );
}

export function LearningSidebar({ state }: { state: Snapshot }) {
  const session = state.progress.session;
  const selecting = ['home', 'levels'].includes(state.phase);
  const placement = !selecting && session?.placement;
  const lesson =
    lessons[
      state.phase === 'levels'
        ? state.selectedLevel
        : (session?.lesson ?? state.progress.settings.lesson)
    ];
  return (
    <aside className="sidebar">
      <div className="eyebrow">PLAYROOM / 01</div>
      <h1>
        Phonics
        <br />
        Construction
        <br />
        Crew<span className="accent">.</span>
      </h1>
      <p className="sub">
        SMALL GAMES.
        <br />
        BIG ENGLISH ADVENTURES.
      </p>
      <div className="rule-card">
        <div className="eyebrow">
          {placement
            ? 'CREW CHECK-IN'
            : `CHAPTER ${String(lesson.id + 1).padStart(2, '0')} / ${lessons.length}`}
        </div>
        <div className="lesson-name">{placement ? 'Find a comfy start' : lesson.title}</div>
        <div className="sound-tags">
          {(placement ? ['map', 'tap', 'lap'] : lesson.sounds).map((sound) => (
            <span key={sound}>{sound}</span>
          ))}
        </div>
        <div className="progress-label">
          {session?.roundsCompleted ?? 0} missions completed ·{' '}
          {constructionProgress(session?.points ?? 0).scoops}/20{' '}
          {missionFor(selecting ? state.theme : (session?.theme ?? state.theme)).unit}
        </div>
        <div className="stamps" aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <span
              key={index}
              className={`stamp ${index < Math.floor(constructionProgress(session?.points ?? 0).scoops / 4) ? 'done' : ''}`}
            >
              {index < Math.floor(constructionProgress(session?.points ?? 0).scoops / 4)
                ? '★'
                : '·'}
            </span>
          ))}
        </div>
      </div>
      <div className="sidebar-note">
        Little steps are good steps.
        <br />
        Listen again whenever you like.
        <br />
        Mistakes help us learn.
      </div>
    </aside>
  );
}
