import { useEffect, useSyncExternalStore } from 'react';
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
      </header>
      <div className="layout">
        <LearningSidebar state={state} />
        <main className="main">
          <GameScene
            theme={session?.theme ?? state.theme}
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
        <span className="quiet">No rush · No rankings · No microphone</span>
      </footer>
      {state.phase === 'celebrating' && !state.parentOpen && (
        <LevelCelebration reducedMotion={state.progress.settings.reduceMotion} />
      )}
      {state.parentOpen && <ParentSpace state={state} controller={controller} />}
    </div>
  );
}
