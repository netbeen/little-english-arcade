# Little English Arcade

Small games, big English adventures. A keyboard-first English-learning playground for young children.

### First game: Phonics Construction Crew

Listen to a recorded word, choose its spelling with Left/Right, then press Enter. Each correct answer gives the digger one scoop: lower the bucket, lift the soil, turn, and tip it into a trailer. The pile visibly shrinks. **Twenty scoops clear a road**. Completion is explicitly sequenced: the last scoop finishes, full-viewport fireworks and cheering play, the overlay closes, the delivery truck drives through, and then level selection returns. The truck does not move during the fireworks interlude. Celebrations respect reduced-motion settings.

- **Every round uses two explicit choices:** Step 1 selects Digger / Fire engine / Tank / Bomber, Step 2 selects an English level, then play begins. Saved games never skip Step 2. After completion or parent renewal, Step 1 appears again. V goes back to vehicles; L returns directly to levels during play. Same-level selection resumes unfinished progress, different levels start a fresh mission, and neither choice resets the allowance.
- Level cards show five original difficulty bands: First sounds, Consonant pairs, Vowel teams, Consonant blends and New spellings. These are game labels, not official Oxford reading levels. Every vehicle can play every level.
- Entire game and parent interface in English.
- Four playable helpers: Digger, Fire engine, Tank and Bomber, independent of learning difficulty. The legacy Truck and Plane modes are no longer selectable. The small delivery truck remains only as the road-clear completion prop; it never appears in the tank or fire rescue mission.
- **Fire rescue mission:** each correct answer starts one water spray and extinguishes one of twenty flame patches. Both the flame count and size shrink, while the shed remains intact. Twenty sprays put out all fire and smoke, followed by full-screen cheering/fireworks, the fire engine returning to its station, and free level selection. No people or animals are in the fire, no frightening siren, and no extra progress from streaks.
- **Tank castle mission:** a correct answer fires one cartoon shell, the barrel recoils, the castle shows an impact and loses one of twenty masonry blocks. Twenty hits leave rubble, followed by full-screen cheering/fireworks, a tank victory parade, then free level selection. No people, injury, realistic weapon sound or extra progress from streaks.
- **Bomber house mission:** a blue plane with a pilot drops one large cartoon bomb per correct answer. Its target is a black single-storey house with a dark grey triangular roof, a very light grey door, brown windows and a white boomerang beside the door. Each drop removes one twentieth of the house; twenty drops remove it completely, followed by full-screen cheering/fireworks and the plane flying home. Mistakes do not drop bombs and streaks do not add progress. Bomber uses saved ID 5, preserving legacy IDs and the existing allowance.
- Vehicle selection previews immediately and also applies when resuming a saved level. Legacy removed-vehicle saves fall back to Digger, while legacy Tank ID 4 remains Tank; learning progress and the five-minute deadline are preserved.
- Freely choose any of the eighteen cumulative practice chapters, inspired by part of the Floppy’s Phonics progression. All cards expand naturally with document scrolling; there is no nested scrolling panel. Complete 20 question slots (retries allowed), enjoy the cheer and celebration, then choose the next level.
- **Listening-first questions:** only the candidate word cards appear before answering. New words do not trigger modelled spelling, correct-answer highlighting or grapheme hints. Errors replay the spoken question without revealing the target, however many retries occur. Space replays audio freely. Only a successfully answered question marks its correct card. Historical assisted records stay excluded from independent accuracy; they do not enable hints in the current interface.
- Cumulative review and unseen-word transfer within the selected level; no forced age-based unlocking.
- A fixed five-minute parent-controlled allowance across levels. The right-hand countdown shows the child how much playtime is left; it is not a per-level race. Reloads, pauses, celebrations and level selection do not extend it.
- **Streak cheer:** two or more independent first-try correct answers show “Great streak! ×N”, cheering animal friends and gentle fireworks. At most six friends/bursts appear at once; the numeric streak remains exact. Wrong answers reset the streak, while replays and pauses do not. Assisted demonstrations are neutral and retries never rebuild a streak. Rewards never add scoops, time or learning credit; reduced-motion settings keep a static badge.
- Multiplication + addition − subtraction parent gate, separate word/reward/music controls, progress export and reduced motion. Parents do not select a starting chapter; children select it themselves. Background music is generated gently in Web Audio and pauses during word playback. After expiry, solving a fresh challenge enables the next five minutes and preserves the unfinished level.
- No child account, microphone, ads, ranking or analytics.

### Requirements and quick start

**Node.js 24 or newer**. The repository includes `.nvmrc` and `.node-version`.

Use the standard `npm` CLI. The project `.npmrc` selects the public npm registry (`https://registry.npmjs.org/`) instead of inheriting a global private registry such as bnpm. CI also sets `npm_config_registry=https://registry.npmjs.org/` for all npm/npx commands. If your shell overrides the registry, use `npm_config_registry=https://registry.npmjs.org/ npm ci` locally; no global npm configuration changes are needed.

1. Run `nvm use` if you use nvm.
2. Run `npm ci`.
3. Run `npm run audio:check` to verify the required, versioned audio assets.
4. If the check reports missing recordings, run `npm run audio:sync` and check again. This is a recovery/maintenance command, not a normal prerequisite for a complete clone.
5. Run `npm run dev` and open the local address printed by Vite.

The app is a React/TypeScript project, not a double-click HTML export. It has no server/API/key dependency at runtime. **`public/audio/` contains essential runtime assets and belongs in Git**, alongside its source/licence manifests. These media files are not compiled JavaScript, disposable caches or build output. A complete repository must include every recording required by `audio:check`, including `prompt-find.wav`, so a clone does not depend on third-party availability or expiring links. **Source code remains readable and formatted; build output and dependencies are ignored.**

The source host may rate-limit downloads. The sync command honours Retry-After and can be rerun: already downloaded files are not downloaded again. Do not hand the game to a child until `audio:check` passes. Words without a verified recording are excluded as question targets, rather than silently falling back to synthetic speech.

### Controls

| Key                      | Action                                                                                          |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| Left / Right             | Choose a vehicle or a word                                                                      |
| Enter                    | Start, confirm or resume                                                                        |
| L                        | Back to levels; same level resumes, a different level starts a new road; allowance never resets |
| V                        | Back to vehicles, then select an English level; no time reset                                   |
| Space                    | Hear the current word again                                                                     |
| Escape                   | Quiet moment; countdown continues                                                               |
| Ctrl/Command + Shift + P | Parent Space                                                                                    |
| Tab                      | Normal accessible focus navigation                                                              |

Before first play, open Parent Space and use **Test sound: dog / mat / map**. These are human dictionary recordings at their original speed. They are mostly US English, with some British and Australian recordings where needed. Original `.ogg` and `.wav` files are retained without converting synthetic speech into purported human recordings. They are not studio-recorded phonics lessons; a parent's listening review is still valuable. There are no answer-specific spelling groups before answering; the child must use the audio to choose between the word cards.

Each prompt is a complete listening turn: **“Can you help me find…” + the recorded word**. The short instruction is generated speech; target words remain the credited human recordings. Both parts are decoded before playback and answers stay locked until the full question ends. Space replays the question; a correct-answer recap reads only the word. Keep `public/audio/prompt-find.wav` under version control: its source link may expire and is provenance, not a runtime dependency.

### Engineering layout

- `src/features/phonics/curriculum.ts` — original cumulative word data and placement prompts.
- `src/features/phonics/model.ts` — TypeScript types and Zod validation at the storage boundary.
- `src/features/phonics/engine.ts` — pure, deterministic question/answer/progression rules.
- `src/features/phonics/controller.ts` — async orchestration, cancellation, lifecycle and time enforcement.
- `src/features/phonics/construction.ts` — twenty-scoop mission state and soil geometry.
- `src/features/phonics/missions.ts` — theme-specific mission language and deterministic twenty-block castle progress.
- `src/features/phonics/components/` — focused React views and editable SVG artwork, including `TankMission.tsx`.
- `src/services/audio.ts` — local recorded-word playback and generated reward/error tones.
- `src/services/storage.ts` — versioned local persistence; corrupt records are not silently overwritten.
- `src/services/pronunciations.json` — source URLs, authors, licences and dialects for recordings.
- `scripts/` — reproducible audio download and validation, no opaque generated application code.
- `tests/e2e/` — keyboard, audio failures, timer, persistence and parent-flow browser tests.

A new mini-game should get its own feature directory, curriculum/state rules and tests; it can reuse the audio/storage interfaces. Keep learning rules separate from animation and theme selection.

### Quality commands

- `npm run typecheck` — strict TypeScript checks.
- `npm run lint` — ESLint and React Hooks rules.
- `npm run format:check` — Prettier source formatting.
- `npm test` — deterministic Vitest unit tests.
- `npm run test:e2e` — Playwright using installed Chrome locally; CI uses Chromium.
- `npm run build` — validate and produce `dist/`.
- `npm run preview` — preview the build.

Browser audio fixtures exercise decoding and control flow; they do **not** prove pronunciation accuracy. Real assets must also pass `audio:check`, and parents should audition the key words. Node dependencies are pinned and a lockfile is included.

### Learning design and limits

The curriculum is inspired by the [Floppy’s Phonics Teaching Progression Overview](https://cdn.oxfordowl.co.uk/2023/05/31/13/03/27/0ea1977a-a6be-4307-9628-3dc2056a7fd6/Floppys_Phonics_Teaching%20Progression_Chart.pdf). It is an original, **partial practice sequence**, not a licensed Oxford game or a complete reproduction of the programme. Some extension spellings, exception words, sentence reading and comprehension are not taught here.

Game chapters broadly cover short words, consonant digraphs, vowel digraphs/trigraphs, adjacent consonants and selected alternative/split spellings. Distractors are cumulative and homophones are never competing answers. First attempts and retries are kept distinct; historical assisted demonstrations remain marked as assisted rather than being relabelled as independent listening. Cross-session success and new-word transfers can inform parent recommendations but never lock a child out of a freely selected level; these are scheduling heuristics, **not a reading-level assessment**. Do not equate finishing this game with mastering Oxford Reading Tree.

Recommended use: short play alongside kindergarten instruction, a few aloud-reading checks with a parent, and shared books/conversations about word meaning. Difficulty follows demonstrated performance, not age or rare words memorised earlier.

### Privacy, storage and time

Records are stored only in the browser's localStorage; there is no upload. Exports contain game attempts and settings, not the child's name or birthday. After downloading assets, gameplay does not contact an audio service. The setup script contacts Wikimedia to retrieve publicly licensed word recordings and downloads the separately generated instruction from the source recorded in `prompt-audio.json`.

The session stores an absolute deadline and a last-seen timestamp. A level and a parent allowance are different concepts: each level ends after 20 correct completions; the allowance spans level selection, play and celebration. Reloading resumes the same allowance; returning after expiry shows a parent check screen. Quiet mode and Parent Space do not extend time. There is no final-thirty-second shutdown. A fresh mixed-operation challenge must be solved before granting the next fixed five minutes; the unfinished level, question and progress remain intact. Web Locks prevent concurrent writable tabs in supported browsers.

This is not tamper-proof parental control: clearing storage, using another origin/browser, modifying local data or manipulating system time can bypass local controls. The arithmetic parent gate is an age-appropriate friction mechanism, not authentication.

### Audio rights

Recordings are independent assets from Wikimedia Commons. Every included recording retains its exact source URL, credited author, licence, dialect and unchanged status in `src/services/pronunciations.json`; the Parent Space credit list exposes the same information. Most are CC BY-SA 3.0; some are public domain or other free licences. Respect the **per-file licence**, including attribution/share-alike when distributing adaptations. Do not relicense recordings as application source.

Commit the audio files together with their attribution manifests. If publishing a static build, include its copied audio directory and this attribution information. Core assets must not be omitted merely because their media format is binary. No Oxford illustrations, stories or proprietary recordings are copied.
