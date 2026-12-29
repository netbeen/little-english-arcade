import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(
  await readFile(resolve(root, 'src/services/pronunciations.json'), 'utf8'),
);
const missing = [];
for (const [word, recording] of Object.entries(manifest)) {
  try {
    const bytes = await readFile(resolve(root, 'public/audio', recording.file));
    if (bytes.subarray(0, 4).toString() !== 'OggS') missing.push(word);
  } catch {
    missing.push(word);
  }
}
console.log(
  `${Object.keys(manifest).length - missing.length}/${Object.keys(manifest).length} recordings available.`,
);
for (const file of ['prompt-find.wav', 'level-cheer.wav']) {
  try {
    const bytes = await readFile(resolve(root, 'public/audio', file));
    if (bytes.subarray(0, 4).toString() !== 'RIFF') missing.push(file);
  } catch {
    missing.push(file);
  }
}
if (missing.length) {
  console.error(`Missing: ${missing.join(', ')}. Run npm run audio:sync.`);
  process.exitCode = 1;
}
