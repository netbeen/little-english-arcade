import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function updateAudioInventory(root = fileURLToPath(new URL('../', import.meta.url))) {
  const manifest = JSON.parse(
    await readFile(resolve(root, 'src/services/pronunciations.json'), 'utf8'),
  );
  const available = [];
  for (const [word, recording] of Object.entries(manifest)) {
    try {
      const bytes = await readFile(resolve(root, 'public/audio', recording.file));
      const signature = recording.file.endsWith('.wav') ? 'RIFF' : 'OggS';
      if (bytes.length >= 1000 && bytes.subarray(0, 4).toString() === signature)
        available.push(word);
    } catch {
      /* Missing recordings are deliberately excluded from playable questions. */
    }
  }
  await writeFile(
    resolve(root, 'public/audio/available.json'),
    `${JSON.stringify(available, null, 2)}\n`,
  );
  return available;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(`Playable recordings: ${(await updateAudioInventory()).length}`);
}
