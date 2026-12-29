import { useEffect, useRef } from 'react';
import type { GameController, Snapshot } from '../controller';
import { lessons, themes, difficultyFor } from '../curriculum';
import '../../../styles/levels.css';

export function LevelPicker({
  state,
  controller,
}: {
  state: Snapshot;
  controller: GameController;
}) {
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    grid.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [state.selectedLevel]);
  return (
    <div className="level-picker">
      <span className="mode-pill">STEP 2 · CHOOSE YOUR ENGLISH LEVEL</span>
      <h2>Choose a level!</h2>
      {state.message && <p role="status">{state.message}</p>}
      <p data-testid="selected-vehicle">
        Your vehicle: <strong>{themes.find((theme) => theme.value === state.theme)?.name}</strong>
      </p>
      <button className="levels-nav" data-game-nav onClick={controller.backToVehicles}>
        <kbd>V</kbd> Change vehicle
      </button>
      <p>
        Choose your challenge: first sounds → sound pairs → vowel teams → blends → new spellings.
      </p>
      <p>Every level has 20 helpful jobs. All levels are available.</p>
      <div ref={grid} className="level-grid" role="group" aria-label="Choose a level">
        {lessons.map((lesson) => (
          <button
            key={lesson.id}
            className={`level-card ${state.selectedLevel === lesson.id ? 'selected' : ''}`}
            aria-pressed={state.selectedLevel === lesson.id}
            onClick={() => controller.selectLevel(lesson.id)}
          >
            <span className="level-number">{String(lesson.id + 1).padStart(2, '0')}</span>
            <strong>{lesson.title}</strong>
            <small className="level-difficulty">{difficultyFor(lesson.id)}</small>
            <small>{lesson.sounds.join(' · ')}</small>
          </button>
        ))}
      </div>
      <button className="primary" onClick={() => void controller.start()}>
        <kbd>Enter</kbd>Play {lessons[state.selectedLevel].title}
      </button>
      <p>Arrow keys to choose. Enter to play.</p>
    </div>
  );
}
