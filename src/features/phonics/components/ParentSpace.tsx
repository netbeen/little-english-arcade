import { pronunciations } from '../../../services/audio';
import { useEffect, useRef, useState } from 'react';
import { lessons } from '../curriculum';
import type { GameController, Snapshot } from '../controller';
import type { Settings } from '../model';
import { readyToAdvance } from '../engine';

export function ParentSpace({
  state,
  controller,
}: {
  state: Snapshot;
  controller: GameController;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [challenge] = useState(() => ({
    a: 6 + Math.floor(Math.random() * 4),
    b: 6 + Math.floor(Math.random() * 4),
    c: 1 + Math.floor(Math.random() * 6),
  }));
  const [answer, setAnswer] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [draft, setDraft] = useState<Settings>({ ...state.progress.settings });
  const [note, setNote] = useState('');
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const rows = state.progress.events
    .filter((event) => !['teach', 'placement'].includes(event.mode))
    .slice(-30);
  const correct = rows.filter((event) => event.correct && !event.helped).length;
  const weakWords = Object.entries(state.progress.stats)
    .filter(([, stats]) => stats.attempts > 0)
    .sort((a, b) => a[1].firstCorrect / a[1].attempts - b[1].firstCorrect / b[1].attempts)
    .slice(0, 8);

  function exportProgress() {
    const record = {
      ...state.progress,
      exportedAt: new Date().toISOString(),
      note: 'Game practice record, not a reading assessment.',
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'little-english-learning-record.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <dialog
      className="dialog"
      ref={dialog}
      aria-labelledby="parent-title"
      onCancel={(event) => {
        event.preventDefault();
        controller.closeParent();
      }}
    >
      <h2 id="parent-title">Parent Space</h2>
      {!unlocked ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (answer.trim() === String(challenge.a * challenge.b + challenge.c)) {
              setUnlocked(true);
              setNote('');
            } else setNote('Please ask a grown-up to try again.');
          }}
        >
          <p>A little gate for grown-ups. The session clock keeps going.</p>
          <label htmlFor="parent-answer">
            {challenge.a} × {challenge.b} + {challenge.c} = ?
          </label>
          <input
            id="parent-answer"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            inputMode="numeric"
            autoComplete="off"
            autoFocus
          />
          <div className="actions">
            <button className="primary" type="submit">
              Enter Parent Space
            </button>
            <button type="button" onClick={controller.closeParent}>
              Back to game
            </button>
          </div>
          <p role="status">{note}</p>
        </form>
      ) : (
        <>
          <p>
            English voice: <strong>{controller.voiceDescription()}</strong>
            <br />
            Local human target words, preceded by a generated “Can you help me find…” instruction.
            Please listen once before handing over the keyboard.
          </p>
          <button
            onClick={() => {
              setNote('Playing…');
              void controller
                .testAudio()
                .then((okay) =>
                  setNote(
                    okay
                      ? 'Playback completed. Please confirm you heard it clearly.'
                      : 'Playback failed. Run npm run audio:sync and check the speaker volume.',
                  ),
                );
            }}
          >
            Test sound: dog / mat / map
          </button>
          <div className="row">
            <div>
              <label htmlFor="minutes">Session length</label>
              <select
                id="minutes"
                value={draft.minutes}
                onChange={(event) =>
                  setDraft({ ...draft, minutes: Number(event.target.value) as Settings['minutes'] })
                }
              >
                {[3, 5, 8, 10].map((minutes) => (
                  <option value={minutes} key={minutes}>
                    {minutes} minutes
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="lesson">Starting chapter</label>
              <select
                id="lesson"
                value={draft.lesson}
                onChange={(event) => setDraft({ ...draft, lesson: Number(event.target.value) })}
              >
                {lessons.map((lesson) => (
                  <option key={lesson.id} value={lesson.id}>
                    {lesson.id + 1}. {lesson.title} · {lesson.sounds.join(' ')}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="row">
            <div>
              <label htmlFor="volume">Volume</label>
              <select
                id="volume"
                value={draft.volume}
                onChange={(event) => setDraft({ ...draft, volume: Number(event.target.value) })}
              >
                <option value={0.35}>Gentle</option>
                <option value={0.65}>Standard</option>
                <option value={0.9}>Louder</option>
              </select>
            </div>
            <div>
              <label htmlFor="motion">Animation</label>
              <select
                id="motion"
                value={draft.reduceMotion ? 'reduced' : 'normal'}
                onChange={(event) =>
                  setDraft({ ...draft, reduceMotion: event.target.value === 'reduced' })
                }
              >
                <option value="normal">Normal</option>
                <option value="reduced">Less movement</option>
              </select>
            </div>
          </div>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={draft.placement}
              onChange={(event) => setDraft({ ...draft, placement: event.target.checked })}
            />
            Use six-word warm-up on the first session
          </label>
          <p className="muted">
            Time and chapter changes apply to the next session. They never reset the current clock.
            Changing the starting chapter skips warm-up.
          </p>
          <div className="actions">
            <button
              className="primary"
              onClick={() => {
                controller.saveSettings(draft, draft.lesson !== state.progress.settings.lesson);
                setNote('Settings saved for the next session.');
              }}
            >
              Save settings
            </button>
            <button onClick={controller.authorizeNewSession}>Allow a new session</button>
            <button onClick={exportProgress}>Export learning record</button>
            {state.storageError && (
              <button
                onClick={() => {
                  controller.recoverStorage();
                  setNote(
                    'Recovery attempted. This replaces unreadable saved data with the available record.',
                  );
                }}
              >
                Recover saved data
              </button>
            )}
            <button onClick={controller.closeParent}>Back to game</button>
          </div>
          <p role="status">{note}</p>
          <h3>Learning record</h3>
          <p>
            First-try accuracy:{' '}
            <strong>{rows.length ? `${Math.round((correct / rows.length) * 100)}%` : '—'}</strong>{' '}
            across the latest {rows.length} independent questions. Replays are free; retries never
            replace the first attempt.
          </p>
          <table>
            <thead>
              <tr>
                <th>Word</th>
                <th>First-try correct / attempts</th>
                <th>Last seen</th>
              </tr>
            </thead>
            <tbody>
              {weakWords.length ? (
                weakWords.map(([word, stats]) => (
                  <tr key={word}>
                    <td>{word}</td>
                    <td>
                      {stats.firstCorrect} / {stats.attempts}
                    </td>
                    <td>{new Date(stats.lastSeen).toLocaleDateString('en-GB')}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3}>A few adventures will bring this record to life.</td>
                </tr>
              )}
            </tbody>
          </table>
          <p>
            {readyToAdvance(state.progress.events, state.progress.settings.lesson)
              ? 'Ready to try the next chapter on the next session.'
              : 'Progression: at least 12 of the latest 18 independent questions, 5 different words, 2 sessions, 85% first-try accuracy, and 2 successful new-word transfers.'}
          </p>
          <details>
            <summary>Recording credits</summary>
            <p>
              Human recordings from Wikimedia Commons, unchanged. The list below retains authors and
              per-file licences. Recordings are separate assets, not part of the source-code
              licence.
            </p>
            <ul>
              {Object.entries(pronunciations).map(([word, item]) => (
                <li key={word}>
                  <a href={item.source} target="_blank" rel="noreferrer">
                    {word}
                  </a>{' '}
                  — {item.author} · {item.accent} ·{' '}
                  {item.licenseUrl ? (
                    <a href={item.licenseUrl} target="_blank" rel="noreferrer">
                      {item.license}
                    </a>
                  ) : (
                    item.license
                  )}
                </li>
              ))}
            </ul>
          </details>
          <details>
            <summary>Learning scope, privacy and time limits</summary>
            <p>
              This original game follows part of the Floppy’s Phonics progression. Its 18 chapters
              are not the full programme, an official Oxford product, or a reading assessment. Pair
              it with kindergarten teaching, shared reading and conversations about meaning.
            </p>
            <p>
              No account, ads, rankings, microphone or learning-data upload. Records stay in this
              browser. Word recordings are loaded locally after setup; the game makes no
              speech-service requests.
            </p>
            <p>
              Reloading, background tabs and Parent Space do not extend a session. Clearing site
              data or changing browsers can bypass the limit. This is a family routine tool, not
              tamper-proof parental control.
            </p>
            <p>Source and coverage notes are in the repository README.</p>
          </details>
        </>
      )}
    </dialog>
  );
}
