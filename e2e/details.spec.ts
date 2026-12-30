import { expect } from '@playwright/test';
import {
  cellIn,
  entries,
  expectNoSidewaysScrolling,
  heights,
  open,
  openDetails,
  openTable,
  pullRequestTable,
  scrollArea,
  test,
  waitForAnimations,
} from './page.ts';
import { testSnapshot } from './snapshot.ts';

/** The details of the review with several reviewers. The search for text ignores line breaks. */
const allReviews =
  'areviewernamethatisexactly39letterslong: Changes requested octocat: Approved monalisa: Commented';

test('the exact date can be opened with a tap or the keyboard', async ({ page, hasTouch }) => {
  await open(page);

  const row = pullRequestTable(page).getByRole('row').filter({ hasText: '#1347' });
  const cell = await cellIn(row, 'Open since');
  const age = cell.getByRole('button');
  if (hasTouch) await age.tap();
  else await age.press('Enter');
  await expect(page.getByText('Mar 5, 2026')).toBeVisible();
});

test('the reviewers can be opened with a tap or the keyboard', async ({ page, hasTouch }) => {
  await open(page);

  const row = pullRequestTable(page).getByRole('row').filter({ hasText: '#123456' });
  const cell = await cellIn(row, 'Human review');
  const state = cell.getByRole('button', { name: 'Changes requested outdated' });
  if (hasTouch) await state.tap();
  else await state.press('Enter');
  await expect(page.getByText(allReviews)).toBeVisible();
});

test('what each reviewer said is completely visible, also with many long names', async ({
  page,
}) => {
  const reviewers = Array.from({ length: 12 }, (_, index) => ({
    name: `areviewernamethatisexactly39letters-${String(index + 100)}`,
    state: 'changes-requested',
  }));
  const pullRequests = testSnapshot.pullRequests.map((pullRequest) => ({
    ...pullRequest,
    humanReview: { state: 'changes-requested', reviewers, outdated: false },
  }));
  await open(page, { ...testSnapshot, pullRequests });

  const states = pullRequestTable(page).getByRole('button', { name: 'Changes requested' });
  await expect(states).toHaveCount(pullRequests.length);
  for (const state of await states.all()) {
    await openDetails(state);
    const details = page.getByRole('status').getByText('letters-100: Changes requested');
    await expect(details).toContainText('letters-111: Changes requested');
    await waitForAnimations(page);
    await expect(details).toBeInViewport({ ratio: 1 });
    // Nothing is cut off by the box around it either.
    const isCutOff = await details.evaluate(({ parentElement: box }) =>
      box ? box.scrollHeight > box.clientHeight || box.scrollWidth > box.clientWidth : true,
    );
    expect(isCutOff).toBe(false);
    await expectNoSidewaysScrolling(page);
    // They may cover the next button.
    await page.keyboard.press('Escape');
    await expect(details).toBeHidden();
  }
});

test('what each reviewer said has a line of its own', async ({ page }) => {
  await open(page);

  await openDetails(entries(page).getByRole('button', { name: /^Changes requested/ }));
  const details = page.getByRole('status').getByText(allReviews);
  expect((await details.innerText()).split('\n')).toEqual([
    'areviewernamethatisexactly39letterslong: Changes requested',
    'octocat: Approved',
    'monalisa: Commented',
  ]);
});

test('details that are higher than the screen stay open while they are scrolled', async ({
  page,
}) => {
  const reviewers = Array.from({ length: 80 }, (_, index) => ({
    name: `reviewer-${String(index + 100)}`,
    state: 'approved',
  }));
  const humanReview = { state: 'approved', reviewers, outdated: false };
  const pullRequests = testSnapshot.pullRequests
    .slice(0, 1)
    .map((pullRequest) => ({ ...pullRequest, humanReview }));
  await open(page, { ...testSnapshot, pullRequests });

  const button = entries(page).getByRole('button', { name: 'Approved' });
  await openDetails(button);
  const details = page.getByRole('status').getByText('reviewer-100: Approved');
  await waitForAnimations(page);
  await details.hover();
  await page.mouse.wheel(0, 5000);
  await expect
    .poll(() => details.evaluate(({ parentElement }) => parentElement?.scrollTop ?? 0))
    .toBeGreaterThan(100);
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(details).toBeVisible();
});

for (const width of [360, 1440]) {
  test(`opened details are complete and move nothing at ${String(width)} pixels`, async ({
    page,
  }) => {
    await openTable(page, width);
    const before = await heights(page);
    for (const [name, details] of [
      [/^4\d\d days$/, /\d{4}, \d/],
      [/^Changes requested/, allReviews],
      [
        /^a-repository/,
        'an-organization-with-a-long-name/a-repository.with.an.even.longer.name-and-more',
      ],
      [/^Fork hello-world/, 'octocat/hello-world'],
    ] as const) {
      const button = entries(page).getByRole('button', { name }).first();
      await openDetails(button);
      const shown = page.locator('#__primerPortalRoot__').getByText(details);
      await expect(shown).toBeInViewport({ ratio: 1 });
      expect(await heights(page)).toEqual(before);
      await expectNoSidewaysScrolling(page);
      if (name.source.startsWith('^4')) await page.keyboard.press('Escape');
      else await button.click();
      await expect(shown).toBeHidden();
    }
  });
}

test('details that are opened at the bottom of the screen are visible', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await open(page);
  const button = entries(page).getByRole('button', { name: '400 days' });
  await button.evaluate((element) => {
    element.scrollIntoView({ block: 'end' });
  });
  await openDetails(button);
  const shown = page.locator('#__primerPortalRoot__').getByText(/\d{4}, \d/);
  await expect(shown).toBeInViewport({ ratio: 1 });
});

test('opened details in the list are complete and move nothing', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  await expect(entries(page)).toHaveCount(testSnapshot.pullRequests.length);
  const before = await heights(page);
  for (const [name, details] of [
    [/^4\d\d days$/, /\d{4}, \d/],
    [/^Changes requested/, allReviews],
  ] as const) {
    await openDetails(entries(page).getByRole('button', { name }).first());
    const shown = page.locator('#__primerPortalRoot__').getByText(details);
    await expect(shown).toBeInViewport({ ratio: 1 });
    expect(await heights(page)).toEqual(before);
    await expectNoSidewaysScrolling(page);
    // They may cover the next button.
    await page.keyboard.press('Escape');
    await expect(shown).toBeHidden();
  }
});

test('opened details close when the table scrolls below them or the focus moves on', async ({
  page,
}) => {
  await openTable(page, 360);
  const button = entries(page).getByRole('button', { name: '400 days' });
  await button.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(button).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button).toHaveAttribute('aria-expanded', 'false');

  await page.keyboard.press('Shift+Tab');
  await expect(button).toBeFocused();
  // Nobody presses the next key before the table has scrolled to what got the focus.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
  await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await scrollArea(page).evaluate((area) => (area.scrollLeft += 20));
  await expect(button).toHaveAttribute('aria-expanded', 'false');
});

test('a click on a partly visible control opens its details and moves nothing', async ({
  page,
}) => {
  await openTable(page, 360);
  const button = entries(page).getByRole('button', { name: /^Changes requested/ });
  const { x = 0, y = 0, height = 0 } = (await button.boundingBox()) ?? {};
  expect(x).toBeLessThan(358);
  await page.mouse.click(358, y + height / 2);
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(await scrollArea(page).evaluate((area) => area.scrollLeft)).toBe(0);
});

test('opened details stay at their text while the page scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await open(page);
  // In the middle of the screen, as details change sides where they would not fit.
  const button = entries(page).getByRole('button', { name: '47 hours' });
  await openDetails(button);
  const shown = page.locator('#__primerPortalRoot__').getByText(/\d{4}, \d/);
  const distance = async () =>
    Math.round(((await shown.boundingBox())?.y ?? 0) - ((await button.boundingBox())?.y ?? 0));
  await waitForAnimations(page);
  const before = await distance();

  await page.evaluate(() => {
    window.scrollBy(0, 100);
  });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
  await expect.poll(distance).toBe(before);
  await expect(button).toHaveAttribute('aria-expanded', 'true');
});

test('opened details close when the focus moves on', async ({ page }) => {
  await open(page);
  const button = entries(page).getByRole('button', { name: '400 days' });
  await button.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(button).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
});
