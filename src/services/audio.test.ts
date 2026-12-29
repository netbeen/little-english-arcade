import { allWords } from '../features/phonics/curriculum';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { RecordedAudio, pronunciations } from './audio';

class FakeContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  resume = vi.fn(() => Promise.resolve());
  decodeAudioData = vi.fn(() => Promise.resolve({ duration: 0.8 }));
  createGain() {
    return { gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() };
  }
  createBufferSource() {
    const source = {
      buffer: null,
      playbackRate: { value: 0 },
      onended: null as (() => void) | null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      stop: vi.fn(),
      start: vi.fn(() => {
        queueMicrotask(() => source.onended?.());
      }),
    };
    return source;
  }
}

afterEach(() => vi.unstubAllGlobals());

describe('human recording adapter', () => {
  it('has an attributed human recording for every curriculum word, including original WAV assets', () => {
    for (const word of allWords) {
      expect(pronunciations[word.text], word.text).toBeDefined();
      expect(pronunciations[word.text].author).toBeTruthy();
      expect(pronunciations[word.text].license).toBeTruthy();
      expect(pronunciations[word.text].source).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    }
    expect(pronunciations.clap.file).toBe('clap.wav');
    expect(pronunciations.jet.file).toBe('jet.wav');
  });
  it('credits dog and mat as real source assets', () => {
    expect(pronunciations.dog.author).toBeTruthy();
    expect(pronunciations.mat.source).toContain('En-us-mat.ogg');
    expect(pronunciations.dog.license).toBeTruthy();
  });
  it('decodes a local file, plays it and caches it', async () => {
    const fetcher = vi.fn((url: string) => {
      expect(url).toContain('/audio/');
      if (url.endsWith('available.json'))
        return Promise.resolve(
          new Response(JSON.stringify(['map', 'dog']), {
            headers: { 'content-type': 'application/json' },
          }),
        );
      return Promise.resolve(
        new Response(new ArrayBuffer(8), { headers: { 'content-type': 'audio/ogg' } }),
      );
    });
    vi.stubGlobal('fetch', fetcher);
    vi.stubGlobal('AudioContext', FakeContext);
    const audio = new RecordedAudio();
    expect(await audio.ready()).toBe(true);
    expect(await audio.speak('map', 0.65)).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher.mock.calls[1][0]).toBe('/audio/map.ogg');
  });
  it('preloads the intro and target, then plays a complete spoken question', async () => {
    const fetcher = vi.fn((url: string) =>
      Promise.resolve(
        url.endsWith('available.json')
          ? new Response(JSON.stringify(['map', 'dog']), {
              headers: { 'content-type': 'application/json' },
            })
          : new Response(new ArrayBuffer(8), { headers: { 'content-type': 'audio/ogg' } }),
      ),
    );
    vi.stubGlobal('fetch', fetcher);
    vi.stubGlobal('AudioContext', FakeContext);
    const audio = new RecordedAudio();
    await audio.ready();
    expect(await audio.prompt('dog', 0.65)).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
  it('does not play half a question when the target is missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.endsWith('available.json')
          ? Promise.resolve(
              new Response(JSON.stringify(['map', 'dog']), {
                headers: { 'content-type': 'application/json' },
              }),
            )
          : Promise.resolve(
              new Response(new ArrayBuffer(8), {
                status: url.endsWith('dog.ogg') ? 404 : 200,
                headers: { 'content-type': 'audio/ogg' },
              }),
            ),
      ),
    );
    vi.stubGlobal('AudioContext', FakeContext);
    const audio = new RecordedAudio();
    await audio.ready();
    expect(await audio.prompt('dog', 0.65)).toBe(false);
  });
  it('fails closed on a missing recording rather than falling back to TTS', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('not found', { status: 404 }))),
    );
    vi.stubGlobal('AudioContext', FakeContext);
    const audio = new RecordedAudio();
    await expect(audio.ready()).rejects.toThrow('Recording inventory unavailable');
    expect(await audio.speak('notaword', 0.65)).toBe(false);
  });
  it('rejects an HTML fallback page from the dev server', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response('<html>', { headers: { 'content-type': 'text/html' } })),
      ),
    );
    vi.stubGlobal('AudioContext', FakeContext);
    await expect(new RecordedAudio().ready()).rejects.toThrow('Recording inventory unavailable');
  });
});
