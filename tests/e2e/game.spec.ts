import { allWords } from '../../src/features/phonics/curriculum';
import { expect, test, type Page } from '@playwright/test';
import { STORAGE_KEY } from '../../src/services/storage';
import { initialProgress } from '../../src/features/phonics/model';
import type { Progress } from '../../src/features/phonics/model';

async function mockSpeech(page: Page, fail = false) {
  await page.route('**/audio/*', async (route) => {
    if (fail) {
      await route.fulfill({ status: 404, body: 'missing' });
      return;
    }
    if (route.request().url().includes('available.json')) {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify(allWords.map((word) => word.text)),
      });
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
  await page.addInitScript(
    ({ key, progress }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(progress));
    },
    {
      key: STORAGE_KEY,
      progress: {
        ...initialProgress(),
        stats: {
          map: { introduced: true, attempts: 0, firstCorrect: 0, lastSeen: 0 },
          mat: { introduced: true, attempts: 0, firstCorrect: 0, lastSeen: 0 },
        },
      },
    },
  );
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
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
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
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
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
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const before = (await saved(page)).session!;
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enter Choose an English level' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  expect((await saved(page)).session!.endAt).toBe(before.endAt);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-phase="paused"]')).toBeVisible();
  await page.clock.install();
  await page.clock.fastForward(301000);
  await expect(page.getByRole('heading', { name: 'Let’s check with a grown-up' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('parent-timer')).toHaveText('00:00');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Let’s check with a grown-up' })).toBeVisible();
});

test('parent dialog is keyboard accessible and changes affect next session only', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const deadline = (await saved(page)).session!.endAt;
  await page.keyboard.press('Control+Shift+P');
  const challenge = await page.locator('label[for="parent-answer"]').innerText();
  const numbers = challenge.match(/\d+/g)!.map(Number);
  await page.getByLabel(challenge).fill(String(numbers[0] * numbers[1] + numbers[2] - numbers[3]));
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Starting chapter')).toHaveCount(0);
  await page.getByLabel('Background music', { exact: true }).selectOption('on');
  await page.getByLabel('Reward and error sounds').selectOption('off');
  await page.getByLabel('Music volume').selectOption('0.06');
  await page.getByRole('button', { name: 'Save settings' }).click();
  expect((await saved(page)).settings.music).toBe(true);
  expect((await saved(page)).settings.soundEffects).toBe(false);
  expect((await saved(page)).session!.endAt).toBe(deadline);
  await expect(page.getByRole('button', { name: 'Authorize next 5 minutes' })).toBeDisabled();
  await page.getByRole('button', { name: 'Back to game' }).click();
  await page.clock.install();
  await page.clock.fastForward(301000);
  await expect(page.getByRole('heading', { name: 'Let’s check with a grown-up' })).toBeVisible();
  await page.getByRole('button', { name: 'Enter Ask a grown-up to continue' }).click();
  const renewal = await page.locator('label[for="parent-answer"]').innerText();
  const parts = renewal.match(/\d+/g)!.map(Number);
  await page.getByLabel(renewal).fill('0');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Authorize next 5 minutes' })).toHaveCount(0);
  await page.getByLabel(renewal).fill(String(parts[0] * parts[1] + parts[2] - parts[3]));
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Authorize next 5 minutes' }).click();
  expect((await saved(page)).session!.finished).toBe(false);
  expect((await saved(page)).session!.endAt).toBeGreaterThan(deadline);
  await expect(page.locator('[data-phase="home"]')).toBeVisible();
});

test('audio absence blocks starting without creating a session', async ({ page }) => {
  await mockSpeech(page, true);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Let’s fix the sound' })).toBeVisible();
  expect((await saved(page)).session).toBeNull();
});

test('twentieth scoop clears the pile and opens the road', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const progress = await saved(page);
  progress.session!.points = 19;
  await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), {
    key: STORAGE_KEY,
    value: progress,
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enter Choose an English level' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const target = (await saved(page)).session!.question!.target;
  const cheerRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('level-cheer.wav')) cheerRequests.push(request.url());
  });
  await choose(page, target);
  await expect(page.getByTestId('dirt-pile')).toHaveAttribute('data-remaining', '0');
  expect((await saved(page)).session!.points).toBe(20);
  const fullScreen = page.getByTestId('level-celebration');
  await expect(fullScreen).toBeVisible();
  const overlayBounds = await fullScreen.boundingBox();
  expect(overlayBounds!.x).toBe(0);
  expect(overlayBounds!.y).toBe(0);
  expect(overlayBounds!.width).toBe(page.viewportSize()!.width);
  expect(overlayBounds!.height).toBe(page.viewportSize()!.height);
  expect(
    await page
      .getByTestId('delivery-truck')
      .evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('none');
  await expect(page.locator('[data-phase="driving"]')).toBeVisible();
  await expect(fullScreen).toHaveCount(0);
  await expect(page.getByText('ROAD OPEN! THANK YOU!')).toBeVisible();
  expect(
    await page
      .getByTestId('delivery-truck')
      .evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('drive-through');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  expect(cheerRequests.length).toBe(1);
  const deadline = (await saved(page)).session!.endAt;
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  expect((await saved(page)).session!.points).toBe(0);
  expect((await saved(page)).session!.endAt).toBe(deadline);
});

test('two first-try answers trigger a visual streak without extra scoops; a mistake resets it', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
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
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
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
  await expect(page.getByRole('button', { name: 'Enter Choose an English level' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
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

test('level picker expands all cards and uses document scrolling only', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  const grid = page.getByRole('group', { name: 'Choose a level' });
  await expect(grid.getByRole('button')).toHaveCount(18);
  const geometry = await grid.evaluate((node) => ({
    maxHeight: getComputedStyle(node).maxHeight,
    overflowY: getComputedStyle(node).overflowY,
    scrollHeight: node.scrollHeight,
    clientHeight: node.clientHeight,
    pageHeight: document.documentElement.scrollHeight,
  }));
  expect(geometry.maxHeight).toBe('none');
  expect(geometry.overflowY).toBe('visible');
  expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.clientHeight + 1);
  expect(geometry.pageHeight).toBeGreaterThan(768);
  for (let i = 0; i < 16; i++) await page.keyboard.press('ArrowRight');
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect(await grid.evaluate((node) => node.scrollTop)).toBe(0);
});

test('child can return to level selection and resume or switch without extra time', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const before = await saved(page);
  await choose(page, before.session!.question!.target);
  await expect(page.locator('[data-phase="reward"]')).toBeVisible();
  await page.keyboard.press('l');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  expect((await saved(page)).session!.points).toBe(1);
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  expect((await saved(page)).session!.points).toBe(1);
  await page.keyboard.press('l');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const switched = await saved(page);
  expect(switched.session!.lesson).toBe(before.session!.lesson + 1);
  expect(switched.session!.points).toBe(0);
  expect(switched.session!.endAt).toBe(before.session!.endAt);
  await page.getByRole('button', { name: 'L Back to levels' }).click();
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
});

test('four helpers are selectable, tank previews and fires exactly once after a correct answer', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const helpers = page.getByRole('group', { name: 'Choose a vehicle' });
  await expect(helpers.getByRole('button')).toHaveCount(4);
  await expect(helpers.getByRole('button', { name: 'Truck', exact: true })).toHaveCount(0);
  await expect(helpers.getByRole('button', { name: 'Plane', exact: true })).toHaveCount(0);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(helpers.getByRole('button', { name: 'Tank', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByTestId('tank-mission')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const before = await saved(page);
  expect(before.session!.theme).toBe(4);
  await expect(page.getByTestId('dirt-pile')).toHaveCount(0);
  await expect(page.getByTestId('delivery-truck')).toHaveCount(0);
  const q = before.session!.question!;
  await choose(page, q.options.find((word) => word !== q.target)!);
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await expect(page.getByTestId('enemy-castle')).toHaveAttribute('data-remaining', '20');
  await expect(page.getByTestId('tank-shell')).toHaveCount(0);
  await choose(page, q.target);
  await expect(page.locator('[data-phase="reward"]')).toBeVisible();
  await expect(page.getByTestId('tank-shell')).toHaveCount(1);
  expect(
    await page.getByTestId('tank-shell').evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('tank-shot');
  await expect(page.getByTestId('enemy-castle')).toHaveAttribute('data-remaining', '19');
  expect((await saved(page)).session!.points).toBe(1);
  expect((await saved(page)).session!.endAt).toBe(before.session!.endAt);
  await page.screenshot({ path: 'test-results/tank-one-hit.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('tank hit twenty leaves rubble, celebrates first, then drives the tank and returns to levels', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const before = await saved(page);
  before.session!.points = 19;
  await page.evaluate(({ key, progress }) => localStorage.setItem(key, JSON.stringify(progress)), {
    key: STORAGE_KEY,
    progress: before,
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enter Choose an English level' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await expect(page.getByTestId('castle-block')).toHaveCount(1);
  await choose(page, (await saved(page)).session!.question!.target);
  await expect(page.getByTestId('enemy-castle')).toHaveAttribute('data-remaining', '0');
  await expect(page.getByTestId('castle-block')).toHaveCount(0);
  await expect(page.getByTestId('castle-rubble').locator('rect')).toHaveCount(20);
  await expect(page.getByTestId('level-celebration')).toBeVisible();
  await expect(page.getByTestId('level-celebration')).toContainText(
    'You defeated the enemy castle!',
  );
  expect(
    await page.getByTestId('working-tank').evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('none');
  await expect(page.locator('[data-phase="driving"]')).toBeVisible();
  await expect(page.getByTestId('level-celebration')).toHaveCount(0);
  await expect(page.getByText('VICTORY! WELL DONE!')).toBeVisible();
  await expect(page.getByTestId('delivery-truck')).toHaveCount(0);
  expect(
    await page.getByTestId('working-tank').evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('tank-parade');
  await page.screenshot({ path: 'test-results/tank-victory.png', fullPage: true });
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  expect((await saved(page)).session!.endAt).toBe(before.session!.endAt);
});

test('changing helper on a saved home screen applies to the same level without losing progress or time', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await choose(page, (await saved(page)).session!.question!.target);
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const before = await saved(page);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enter Choose an English level' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('tank-mission')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const after = await saved(page);
  expect(after.session!.theme).toBe(4);
  expect(after.session!.points).toBe(1);
  expect(after.session!.question).toEqual(before.session!.question);
  expect(after.session!.endAt).toBe(before.session!.endAt);
  await expect(page.getByTestId('enemy-castle')).toHaveAttribute('data-remaining', '19');
});

test('reduced motion keeps tank progress visible without firing movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await choose(page, (await saved(page)).session!.question!.target);
  await expect(page.locator('[data-phase="reward"]')).toBeVisible();
  expect(
    await page.getByTestId('tank-shell').evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('none');
  expect(
    await page.getByTestId('working-tank').evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('none');
  await expect(page.getByTestId('enemy-castle')).toHaveAttribute('data-remaining', '19');
  expect((await saved(page)).session!.points).toBe(1);
});

test('fire engine sprays only after a correct answer and puts out one flame', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('fire-mission')).toBeVisible();
  await expect(page.getByTestId('fire-flame')).toHaveCount(20);
  await expect(page.getByTestId('dirt-pile')).toHaveCount(0);
  await expect(page.getByTestId('delivery-truck')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const before = await saved(page);
  const question = before.session!.question!;
  await choose(page, question.options.find((word) => word !== question.target)!);
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await expect(page.getByTestId('water-spray')).toHaveCount(0);
  await expect(page.getByTestId('fire-target')).toHaveAttribute('data-remaining', '20');
  await choose(page, question.target);
  await expect(page.locator('[data-phase="reward"]')).toBeVisible();
  await expect(page.getByTestId('water-spray')).toHaveCount(1);
  expect(
    await page.getByTestId('water-spray').evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('rescue-spray');
  await expect(page.getByTestId('fire-target')).toHaveAttribute('data-remaining', '19');
  await expect(page.getByTestId('fire-flame')).toHaveCount(19);
  expect((await saved(page)).session!.points).toBe(1);
  expect((await saved(page)).session!.endAt).toBe(before.session!.endAt);
  await page.screenshot({ path: 'test-results/fire-one-spray.png', fullPage: true });
  await page.keyboard.press('l');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await expect(page.getByTestId('fire-target')).toHaveAttribute('data-remaining', '19');
  expect((await saved(page)).session!.endAt).toBe(before.session!.endAt);
  expect(errors).toEqual([]);
});

test('twentieth spray puts out all fire, celebrates before the fire engine returns to its station', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const before = await saved(page);
  before.session!.points = 19;
  await page.evaluate(({ key, progress }) => localStorage.setItem(key, JSON.stringify(progress)), {
    key: STORAGE_KEY,
    progress: before,
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Enter Choose an English level' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await expect(page.getByTestId('fire-flame')).toHaveCount(1);
  await choose(page, (await saved(page)).session!.question!.target);
  await expect(page.getByTestId('fire-target')).toHaveAttribute('data-remaining', '0');
  await expect(page.getByTestId('fire-flame')).toHaveCount(0);
  await expect(page.locator('.fire-smoke')).toHaveCount(0);
  await expect(page.getByTestId('rescue-shed')).toBeVisible();
  await expect(page.getByTestId('level-celebration')).toBeVisible();
  await expect(page.getByTestId('level-celebration')).toContainText('You put out the fire!');
  expect(
    await page
      .getByTestId('working-fire-engine')
      .evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('none');
  await expect(page.locator('[data-phase="driving"]')).toBeVisible();
  await expect(page.getByTestId('level-celebration')).toHaveCount(0);
  await expect(page.getByText('FIRE OUT! THANK YOU!')).toBeVisible();
  await expect(page.getByTestId('delivery-truck')).toHaveCount(0);
  expect(
    await page
      .getByTestId('working-fire-engine')
      .evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('return-to-station');
  await page.screenshot({ path: 'test-results/fire-complete.png', fullPage: true });
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  expect((await saved(page)).session!.endAt).toBe(before.session!.endAt);
});

test('reduced motion keeps the spray static and still extinguishes a flame', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await choose(page, (await saved(page)).session!.question!.target);
  await expect(page.locator('[data-phase="reward"]')).toBeVisible();
  expect(
    await page.getByTestId('water-spray').evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('none');
  await expect(page.getByTestId('fire-target')).toHaveAttribute('data-remaining', '19');
  expect((await saved(page)).session!.points).toBe(1);
});

test('vehicle selection always precedes level selection and a child can change both with keyboard', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await expect(page.getByTestId('selected-vehicle')).toHaveText('Your vehicle: Fire engine');
  const deadline = (await saved(page)).session!.endAt;
  const grid = page.getByRole('group', { name: 'Choose a level' });
  await expect(grid.locator('.level-difficulty').first()).toHaveText('1 · First sounds');
  await expect(grid.locator('.level-difficulty').last()).toHaveText('5 · New spellings');
  await page.keyboard.press('v');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('l');
  await expect(page.locator('[data-phase="home"]')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('selected-vehicle')).toHaveText('Your vehicle: Tank');
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight');
  await page.screenshot({ path: 'test-results/vehicle-level-picker.png', fullPage: true });
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const before = await saved(page);
  expect(before.session!.theme).toBe(4);
  expect(before.session!.lesson).toBe(9);
  expect(before.session!.endAt).toBe(deadline);
  await page.keyboard.press('v');
  await expect(page.locator('[data-phase="home"]')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  expect((await saved(page)).session!.theme).toBe(5);
  expect((await saved(page)).session!.question).toEqual(before.session!.question);
  expect((await saved(page)).session!.endAt).toBe(deadline);
});

test('unseen words and repeated errors never reveal the listening answer before success', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const before = await saved(page);
  const question = before.session!.question!;
  expect(question.mode).not.toBe('teach');
  expect(question.helped).toBe(false);
  const panel = page.getByRole('region', { name: 'Listening game' });
  async function assertNoAnswerCue() {
    await expect(page.locator('.sound-pieces')).toHaveCount(0);
    await expect(page.getByLabel('Spelling pieces')).toHaveCount(0);
    await expect(page.locator('.word-card.reveal, .word-card.correct')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Which word did you hear?' })).toBeVisible();
    const cards = page.getByRole('group', { name: 'Word choices' });
    const outsideChoices = await panel.evaluate((node) => {
      const copy = node.cloneNode(true) as HTMLElement;
      copy.querySelector('.choices')?.remove();
      return copy.textContent ?? '';
    });
    expect(outsideChoices).not.toMatch(/spelling pieces|highlighted word|here is a hint/i);
    expect(outsideChoices.split(/\W+/).filter((word) => word === question.target)).toHaveLength(0);
    await expect(cards.getByRole('button', { name: question.target, exact: true })).toHaveCount(1);
  }
  await assertNoAnswerCue();
  const wrong = question.options.find((word) => word !== question.target)!;
  for (let i = 0; i < 3; i++) {
    await choose(page, wrong);
    await expect(page.locator('[data-phase="answering"]')).toBeVisible();
    await assertNoAnswerCue();
    expect((await saved(page)).session!.points).toBe(0);
    expect((await saved(page)).session!.question!.helped).toBe(false);
  }
  await page.keyboard.press('Space');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await assertNoAnswerCue();
  expect((await saved(page)).events).toHaveLength(1);
  await page.screenshot({ path: 'test-results/listening-no-answer-hint.png', fullPage: true });
  await choose(page, question.target);
  await expect(page.locator('[data-phase="reward"]')).toBeVisible();
  await expect(page.locator('.word-card.correct')).toHaveText(question.target);
  expect((await saved(page)).session!.points).toBe(1);
  expect((await saved(page)).events[0].correct).toBe(false);
  expect((await saved(page)).session!.endAt).toBe(before.session!.endAt);
});

test('legacy assisted save cannot reveal target spelling or target styling', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const legacy = await saved(page);
  legacy.session!.lesson = 4;
  legacy.session!.question = {
    target: 'huff',
    lesson: 4,
    options: ['huff', 'hug', 'run'],
    selected: 1,
    mode: 'teach',
    helped: true,
    attempts: 0,
    recorded: false,
    solved: false,
  };
  await page.evaluate(({ key, progress }) => localStorage.setItem(key, JSON.stringify(progress)), {
    key: STORAGE_KEY,
    progress: legacy,
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await expect(page.locator('.sound-pieces, .word-card.reveal, .word-card.correct')).toHaveCount(0);
  const target = page
    .getByRole('group', { name: 'Word choices' })
    .getByRole('button', { name: 'huff', exact: true });
  await expect(target).toHaveAttribute('class', /word-card\s*$/);
  await expect(page.getByRole('heading', { name: 'Which word did you hear?' })).toBeVisible();
  await choose(page, 'hug');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await expect(page.locator('.sound-pieces, .word-card.reveal, .word-card.correct')).toHaveCount(0);
  expect((await saved(page)).session!.endAt).toBe(legacy.session!.endAt);
});

test('timer and answer cards fit a small laptop viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const fits = await page.locator('.word-card').evaluateAll((nodes) =>
    nodes.every((node) => {
      const r = node.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    }),
  );
  expect(fits).toBe(true);
  await expect(page.getByTestId('timer')).toBeVisible();
  await expect(page.getByTestId('timer')).toHaveText(/^04:\d{2}$/);
});

test('blue bomber drops once per correct answer, resumes and defeats the house after twenty drops', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.keyboard.press('ArrowLeft');
  const helpers = page.getByRole('group', { name: 'Choose a vehicle' });
  await expect(helpers.getByRole('button', { name: 'Bomber', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByTestId('bomber-mission')).toBeVisible();
  await expect(page.getByTestId('blue-bomber')).toBeVisible();
  await expect(page.getByTestId('house-roof')).toHaveAttribute('fill', '#484b52');
  await expect(page.getByTestId('house-roof')).toHaveAttribute('d', 'M612 249L725 192 838 249Z');
  await expect(page.getByTestId('house-body')).toHaveAttribute('fill', '#17191e');
  await expect(page.getByTestId('house-door')).toHaveAttribute('fill', '#f0efea');
  await expect(page.getByTestId('house-window')).toHaveCount(2);
  await expect(page.getByTestId('house-boomerang')).toHaveAttribute('fill', '#fff');
  await page.screenshot({ path: 'test-results/bomber-preview.png', fullPage: true });
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('selected-vehicle')).toHaveText('Your vehicle: Bomber');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  const before = await saved(page);
  expect(before.session!.theme).toBe(5);
  const q = before.session!.question!;
  await choose(page, q.options.find((word) => word !== q.target)!);
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await expect(page.getByTestId('enemy-house')).toHaveAttribute('data-remaining', '20');
  await expect(page.getByTestId('bomber-bomb')).toHaveCount(0);
  await choose(page, q.target);
  await expect(page.locator('[data-phase="reward"]')).toBeVisible();
  await expect(page.getByTestId('bomber-bomb')).toHaveCount(1);
  expect(
    await page.getByTestId('bomber-bomb').evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('bomber-drop');
  await expect(page.getByTestId('enemy-house')).toHaveAttribute('data-remaining', '19');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('bomber-mission')).toBeVisible();
  expect((await saved(page)).session!.theme).toBe(5);
  await expect(page.getByTestId('enemy-house')).toHaveAttribute('data-remaining', '19');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('selected-vehicle')).toHaveText('Your vehicle: Bomber');
  await page.keyboard.press('Enter');
  for (let drops = 2; drops <= 20; drops++) {
    await expect(page.locator('[data-phase="answering"]')).toBeVisible();
    await choose(page, (await saved(page)).session!.question!.target);
    await expect(page.locator('[data-phase="reward"]')).toBeVisible();
    await expect(page.getByTestId('bomber-bomb')).toHaveCount(1);
    await expect(page.getByTestId('enemy-house')).toHaveAttribute(
      'data-remaining',
      String(20 - drops),
    );
    expect((await saved(page)).session!.points).toBe(drops);
    if (drops < 20) await expect(page.getByTestId('house-building')).toHaveCount(1);
  }
  await expect(page.getByTestId('house-building')).toHaveCount(0);
  await expect(page.getByTestId('level-celebration')).toBeVisible();
  await expect(page.getByTestId('level-celebration')).toContainText(
    'You defeated the enemy house!',
  );
  await expect(page.locator('[data-phase="driving"]')).toBeVisible();
  await expect(page.getByTestId('level-celebration')).toHaveCount(0);
  expect(
    await page.getByTestId('blue-bomber').evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('bomber-fly-home');
  await expect(page.getByRole('heading', { name: 'Pick your helper. Let’s go!' })).toBeVisible();
  expect((await saved(page)).session!.endAt).toBe(before.session!.endAt);
  expect((await saved(page)).session!.roundsCompleted).toBe(1);
  expect(errors).toEqual([]);
});

test('bomber stays usable on mobile with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Bomber', exact: true }).click();
  await expect(page.getByTestId('bomber-mission')).toBeVisible();
  expect(
    await page.locator('.bomber-hover').evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: 'test-results/bomber-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Enter Choose an English level' }).click();
  await expect(page.getByRole('heading', { name: 'Choose a level!' })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-phase="answering"]')).toBeVisible();
  await choose(page, (await saved(page)).session!.question!.target);
  await expect(page.getByTestId('enemy-house')).toHaveAttribute('data-remaining', '19');
});
