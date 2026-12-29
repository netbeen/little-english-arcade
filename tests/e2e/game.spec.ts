import { expect, test, type Page } from '@playwright/test';
import { STORAGE_KEY } from '../../src/services/storage';
import type { Progress } from '../../src/features/phonics/model';

async function mockSpeech(page: Page, fail = false) {
  await page.route('**/audio/*', async (route) => {
    if (fail) {
      await route.fulfill({ status: 404, body: 'missing' });
      return;
    }
    // Valid small PCM WAV fixture; exercises real Web Audio decoding, no fake production switch.
    const samples = 8820;
    const bytes = Buffer.alloc(44 + samples * 2);
    bytes.write('RIFF');
    bytes.writeUInt32LE(bytes.length - 8, 4);
    bytes.write('WAVEfmt ', 8);
    bytes.writeUInt32LE(16, 16);
    bytes.writeUInt16LE(1, 20);
    bytes.writeUInt16LE(1, 22);
    bytes.writeUInt32LE(44100, 24);
    bytes.writeUInt32LE(88200, 28);
    bytes.writeUInt16LE(2, 32);
    bytes.writeUInt16LE(16, 34);
    bytes.write('data', 36);
    bytes.writeUInt32LE(samples * 2, 40);
    await route.fulfill({ contentType: 'audio/wav', body: bytes });
  });
}
async function saved(page: Page): Promise<Progress> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORAGE_KEY);
}
async function choose(page: Page, word: string) {
  const buttons = page.getByRole('group', { name: 'Word choices' }).getByRole('button');
  const labels = await buttons.allTextContents();
  const selected = await buttons.evaluateAll((nodes) =>
    nodes.findIndex((node) => node.getAttribute('aria-pressed') === 'true'),
  );
  const target = labels.indexOf(word);
  for (let step = 0; step < (target - selected + labels.length) % labels.length; step++)
    await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
}

// Test doubles verify orchestration, not real-world pronunciation quality.
test.beforeEach(async ({ page }) => {
  await mockSpeech(page);
});

test('English-only shell, keyboard start, wrong/correct sounds and immutable first attempt', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  expect(await page.locator('html').getAttribute('lang')).toBe('en');
  expect(await page.locator('body').innerText()).not.toMatch(/[\u3400-\u9fff]/);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const initial = await saved(page);
  expect(initial.session!.theme).toBe(1);
  const question = initial.session!.question!;
  await choose(page, question.options.find((word) => word !== question.target)!);
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  expect((await saved(page)).events[0].correct).toBe(false);
  await choose(page, question.target);
  await expect(page.locator('[data-phase="reward"]')).toBeVisible();
  expect((await saved(page)).session!.points).toBe(1);
  expect((await saved(page)).events).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('held keys cannot skip options and replay does not record an answer', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await page.keyboard.down('ArrowRight');
  const one = (await saved(page)).session!.question!.selected;
  await page.keyboard.down('ArrowRight');
  expect((await saved(page)).session!.question!.selected).toBe(one);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('Space');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  expect((await saved(page)).events).toHaveLength(0);
});

test('reload preserves deadline, pause keeps clock, expiry cannot restart', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const before = (await saved(page)).session!;
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enter Continue our adventure' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  expect((await saved(page)).session!.endAt).toBe(before.endAt);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-phase="paused"]')).toBeVisible();
  await page.clock.install();
  await page.clock.fastForward(301000);
  await expect(page.getByRole('heading', { name: 'All parked. Time for a break!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('timer')).toHaveText('00:00');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'All parked. Time for a break!' })).toBeVisible();
});

test('parent dialog is keyboard accessible and changes affect next session only', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const deadline = (await saved(page)).session!.endAt;
  await page.keyboard.press('Control+Shift+P');
  const challenge = await page.locator('label[for="parent-answer"]').innerText();
  const numbers = challenge.match(/\d+/g)!.map(Number);
  await page.getByLabel(challenge).fill(String(numbers[0] * numbers[1] + numbers[2]));
  await page.keyboard.press('Enter');
  await page.getByLabel('Session length').selectOption('3');
  await page.getByRole('button', { name: 'Save settings' }).click();
  expect((await saved(page)).session!.endAt).toBe(deadline);
  await page.getByRole('button', { name: 'Allow a new session' }).click();
  await expect(
    page.getByRole('button', { name: 'Enter Start a 3-minute adventure' }),
  ).toBeVisible();
});

test('audio absence blocks starting without creating a session', async ({ page }) => {
  await mockSpeech(page, true);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Let’s fix the sound' })).toBeVisible();
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();
});

test('twentieth scoop clears the pile and opens the road', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const progress = await saved(page);
  progress.session!.points = 19;
  await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), {
    key: STORAGE_KEY,
    value: progress,
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enter Continue our adventure' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const target = (await saved(page)).session!.question!.target;
  await choose(page, target);
  await expect(page.getByTestId('dirt-pile')).toHaveAttribute('data-remaining', '0');
  await expect(page.getByText('ROAD OPEN! THANK YOU!')).toBeVisible();
  expect((await saved(page)).session!.points).toBe(20);
});

test('two first-try answers trigger a visual streak without extra scoops; a mistake resets it', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const deadline = (await saved(page)).session!.endAt;
  await choose(page, (await saved(page)).session!.question!.target);
  await expect(page.locator('[data-phase="reward"]')).toBeVisible();
  await expect(page.getByTestId('streak-celebration')).toHaveCount(0);
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  expect((await saved(page)).session!.streak).toBe(1);
  await choose(page, (await saved(page)).session!.question!.target);
  const cheer = page.getByTestId('streak-celebration');
  await expect(cheer).toBeVisible();
  await expect(cheer).toContainText('Great streak!');
  await expect(cheer).toContainText('×2');
  await expect(cheer.locator('.cheering-friend')).toHaveCount(2);
  await expect(cheer.locator('.firework-burst')).toHaveCount(2);
  const rewarded = await saved(page);
  expect(rewarded.session!.points).toBe(2);
  expect(rewarded.session!.streak).toBe(2);
  expect(rewarded.session!.endAt).toBe(deadline);
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await expect(cheer).toHaveCount(0);
  const q = (await saved(page)).session!.question!;
  await choose(page, q.options.find((word) => word !== q.target)!);
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  expect((await saved(page)).session!.streak).toBe(0);
  await choose(page, q.target);
  await expect(page.locator('[data-phase="reward"]')).toBeVisible();
  await expect(cheer).toHaveCount(0);
  expect((await saved(page)).session!.points).toBe(3);
});

test('large streaks remain bounded and reduced motion keeps a static reward', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const progress = await saved(page);
  progress.session!.streak = 12;
  progress.session!.bestStreak = 12;
  await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), {
    key: STORAGE_KEY,
    value: progress,
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enter Continue our adventure' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await choose(page, (await saved(page)).session!.question!.target);
  const cheer = page.getByTestId('streak-celebration');
  await expect(cheer).toContainText('×13');
  await expect(cheer.locator('.cheering-friend')).toHaveCount(6);
  expect(
    await cheer
      .locator('.cheering-friend')
      .first()
      .evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('none');
  const badgeBox = await cheer.boundingBox();
  const answersBox = await page.getByRole('group', { name: 'Word choices' }).boundingBox();
  expect(badgeBox!.y + badgeBox!.height).toBeLessThan(answersBox!.y);
});

test('timer and answer cards fit a small laptop viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const fits = await page.locator('.word-card').evaluateAll((nodes) =>
    nodes.every((node) => {
      const r = node.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    }),
  );
  expect(fits).toBe(true);
  const clock = await page.getByTestId('timer').boundingBox();
  expect(clock!.y).toBeLessThan(100);
});
