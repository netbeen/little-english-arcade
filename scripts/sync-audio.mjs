import { updateAudioInventory } from './audio-inventory.mjs';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { allWords } from '../src/features/phonics/curriculum.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = resolve(root, 'src/services/pronunciations.json');
const directory = resolve(root, 'public/audio');
const refresh = process.argv.includes('--refresh-manifest');
const userAgent = 'LittleEnglishArcade/0.1 (educational word recordings; attribution retained)';
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
async function request(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, {
      headers: { 'User-Agent': userAgent },
      signal: AbortSignal.timeout(25000),
    });
    if (response.ok) return response;
    if (response.status === 429 || response.status >= 500) {
      const retry = Number(response.headers.get('retry-after'));
      const waitSeconds = Number.isFinite(retry) && retry > 0 ? retry : 15 * (attempt + 1);
      console.warn(
        `Source returned ${response.status}; waiting ${waitSeconds}s before retry ${attempt + 1}/4.`,
      );
      await pause(waitSeconds * 1000);
      continue;
    }
    throw new Error(`${response.status}: ${url}`);
  }
  throw new Error(`Retry limit: ${url}`);
}
let manifest = {};
try {
  manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
} catch {
  /* First sync. */
}
const curatedManifest = { ...manifest };
if (refresh || !Object.keys(manifest).length) {
  manifest = {};
  const words = allWords.map((word) => word.text);
  for (let start = 0; start < words.length; start += 20) {
    const group = words.slice(start, start + 20);
    const titles = group.flatMap((word) => [`File:En-us-${word}.ogg`, `File:En-uk-${word}.ogg`]);
    const query = new URLSearchParams({
      action: 'query',
      format: 'json',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      titles: titles.join('|'),
    });
    const data = await (await request(`https://commons.wikimedia.org/w/api.php?${query}`)).json();
    for (const word of group) {
      const pages = Object.values(data.query.pages);
      const candidates = [`File:En-us-${word}.ogg`, `File:En-uk-${word}.ogg`]
        .map((title) => pages.find((page) => page.title === title))
        .filter((page) => page?.imageinfo?.length);
      const page = candidates[0];
      if (!page) {
        if (curatedManifest[word]) manifest[word] = curatedManifest[word];
        else console.warn(`Missing recording: ${word}`);
        continue;
      }
      const info = page.imageinfo[0];
      const metadata = info.extmetadata;
      const licence = metadata.LicenseShortName?.value ?? '';
      if (!/CC BY|Public domain|CC0/i.test(licence)) {
        console.warn(`Needs licence review: ${word} (${licence})`);
        continue;
      }
      const authorHtml = metadata.Artist?.value ?? '';
      const author =
        authorHtml.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&') ||
        curatedManifest[word]?.author ||
        '';
      manifest[word] = {
        file: `${word}.ogg`,
        url: info.url,
        source: info.descriptionurl,
        author,
        license: licence,
        licenseUrl: metadata.LicenseUrl?.value ?? '',
        accent: page.title.includes('En-us-') ? 'US' : 'UK',
        changes: 'None; original recording.',
      };
    }
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    await pause(1200);
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}
await mkdir(directory, { recursive: true });
for (const metadata of ['prompt-audio.json', 'celebration-audio.json']) {
  const promptInfo = JSON.parse(await readFile(resolve(root, 'src/services', metadata), 'utf8'));
  try {
    await access(resolve(directory, promptInfo.file));
  } catch {
    const response = await request(promptInfo.source);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.subarray(0, 4).toString() !== 'RIFF')
      throw new Error(
        'Invalid prompt WAV. Restore public/audio/prompt-find.wav from your local backup.',
      );
    await writeFile(resolve(directory, promptInfo.file), bytes);
  }
}
let failures = 0;
const entries = Object.entries(manifest);
let position = 0;
async function worker() {
  while (position < entries.length) {
    const [word, item] = entries[position++];
    const destination = resolve(directory, item.file);
    try {
      const existing = await readFile(destination);
      const signature = item.file.endsWith('.wav') ? 'RIFF' : 'OggS';
      if (existing.length < 1000 || existing.subarray(0, 4).toString() !== signature)
        throw new Error('Invalid cached recording');
      continue;
    } catch {
      /* Download missing originals only. */
    }
    try {
      const response = await request(item.url);
      const bytes = Buffer.from(await response.arrayBuffer());
      const signature = item.file.endsWith('.wav') ? 'RIFF' : 'OggS';
      if (bytes.length < 1000 || bytes.subarray(0, 4).toString() !== signature)
        throw new Error('Not a valid recording for its declared format');
      await writeFile(destination, bytes);
      await updateAudioInventory(root);
      console.log(
        `Downloaded ${word} (${bytes.length} bytes); checked ${position}/${entries.length}.`,
      );
      await pause(6000);
    } catch (error) {
      failures++;
      console.error(`Download failed: ${word}: ${error.message}`);
    }
  }
}
await updateAudioInventory(root);
await worker();
await updateAudioInventory(root);
console.log(`Recordings: ${entries.length}/${allWords.length}. Download failures: ${failures}.`);
if (failures) process.exitCode = 1;
