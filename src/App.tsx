import { useEffect, useSyncExternalStore, useMemo, type CSSProperties } from 'react';
import { missionFor } from './features/phonics/missions';
import { GentleMusic } from './services/music';
import { formatTime, remaining } from './features/phonics/engine';
import type { GameController } from './features/phonics/controller';
import { GameScene } from './features/phonics/components/GameScene';
import { GamePanel, LearningSidebar } from './features/phonics/components/GamePanel';
import { earnsStreak } from './features/phonics/streak';
import { LevelCelebration } from './features/phonics/components/LevelCelebration';
import { ParentSpace } from './features/phonics/components/ParentSpace';

export function App({ controller }: { controller: GameController }) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  useEffect(() => controller.connect(), [controller]);
  const session = state.progress.session;
  const hasTime = Boolean(session && !session.finished);
  const music = useMemo(() => new GentleMusic(), []);
  useEffect(() => {
    music.set(
      state.progress.settings.music &&
        hasTime &&
        !state.parentOpen &&
        ['answering', 'home', 'levels', 'driving'].includes(state.phase),
      state.progress.settings.musicVolume,
    );
  }, [
    music,
    state.phase,
    state.parentOpen,
    state.progress.settings.music,
    state.progress.settings.musicVolume,
    hasTime,
  ]);
  useEffect(() => () => music.stop(), [music]);
  const timeLeft = session ? remaining(session, state.now) : 300000;
  const warning = Boolean(session && !session.finished && timeLeft <= 30000);
  return (
    <div className={`app ${state.progress.settings.reduceMotion ? 'reduced' : ''}`}>
      <header className="header">
        <div className="logo" aria-hidden="true">
          a
        </div>
        <div className="brand">
          little english arcade<small>SMALL GAMES. BIG ADVENTURES.</small>
        </div>
        <button
          className="parent-link"
          data-parent-trigger
          onClick={controller.openParent}
          title="Ctrl / Command + Shift + P"
        >
          Parent Space
        </button>
        <div className={`timer ${warning ? 'warning' : ''}`} aria-label="Time left to play">
          <div
            className="clock-ring"
            style={{ '--left': `${(timeLeft / 300000) * 100}%` } as CSSProperties}
          />
          <div>
            <strong data-testid="timer">{formatTime(timeLeft)}</strong>
            <small>{session?.finished ? 'Ask a grown-up' : 'Time left to play'}</small>
          </div>
        </div>
      </header>
      <div className="layout">
        <LearningSidebar state={state} />
        <main className="main">
          <GameScene
            theme={
              ['home', 'levels'].includes(state.phase)
                ? state.theme
                : (session?.theme ?? state.theme)
            }
            points={session?.points ?? 0}
            rewarding={state.phase === 'reward' && !state.parentOpen}
            driving={state.phase === 'driving' && !state.parentOpen}
            celebratingStreak={
              state.phase === 'reward' &&
              !state.parentOpen &&
              session?.question &&
              earnsStreak(session.question)
                ? session.streak
                : 0
            }
          />
          <section className="panel" data-phase={state.phase} aria-label="Listening game">
            <GamePanel state={state} controller={controller} />
          </section>
        </main>
      </div>
      <footer className="footer">
        <span>
          <kbd>←</kbd>
          <kbd>→</kbd> choose
        </span>
        <span>
          <kbd>Enter</kbd> confirm
        </span>
        <span>
          <kbd>Space</kbd> hear again
        </span>
        <span>
          <kbd>Esc</kbd> quiet moment
        </span>
        {session && !session.finished && !['home', 'levels'].includes(state.phase) && (
          <button className="levels-nav" data-game-nav onClick={controller.backToLevels}>
            <kbd>L</kbd> Back to levels
          </button>
        )}
        {session && !session.finished && state.phase !== 'home' && (
          <button className="levels-nav" data-game-nav onClick={controller.backToVehicles}>
            <kbd>V</kbd> Back to vehicles
          </button>
        )}
        <span className="quiet">No rush · No rankings · No microphone</span>
      </footer>
      {state.phase === 'celebrating' && !state.parentOpen && (
        <LevelCelebration
          reducedMotion={state.progress.settings.reduceMotion}
          message={missionFor(session?.theme ?? state.theme).celebration}
        />
      )}
      {state.parentOpen && <ParentSpace state={state} controller={controller} />}
    </div>
  );
}
