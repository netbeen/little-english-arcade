import { allWords } from '../src/features/phonics/curriculum.ts';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(
  await readFile(resolve(root, 'src/services/pronunciations.json'), 'utf8'),
);
const missing = allWords
  .filter((word) => !manifest[word.text])
  .map((word) => `${word.text} (no source)`);
const invalid = [];
for (const [word, recording] of Object.entries(manifest)) {
  try {
    const bytes = await readFile(resolve(root, 'public/audio', recording.file));
    const signature = recording.file.endsWith('.wav') ? 'RIFF' : 'OggS';
    if (bytes.length < 1000 || bytes.subarray(0, 4).toString() !== signature) invalid.push(word);
    if (!recording.source || !recording.author || !recording.license)
      invalid.push(`${word} (no credit)`);
  } catch {
    missing.push(word);
  }
}
console.log(
  `${Object.keys(manifest).length - missing.length - invalid.filter((word) => !word.includes(' (')).length}/${Object.keys(manifest).length} recordings available; ${allWords.length} curriculum words require coverage.`,
);
for (const file of ['prompt-find.wav', 'level-cheer.wav']) {
  try {
    const bytes = await readFile(resolve(root, 'public/audio', file));
    if (bytes.subarray(0, 4).toString() !== 'RIFF') missing.push(file);
  } catch {
    missing.push(file);
  }
}
if (invalid.length) {
  console.error(`Invalid: ${invalid.join(', ')}`);
  process.exitCode = 1;
}
if (missing.length) {
  console.error(`Missing: ${missing.join(', ')}. Run npm run audio:sync.`);
  process.exitCode = 1;
}
