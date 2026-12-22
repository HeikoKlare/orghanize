import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';
import { testSnapshot } from './snapshot.ts';

/** Fails every test in which the page reports an error, such as a blocked script or style. */
const test = base.extend<{ failOnPageErrors: undefined }>({
  failOnPageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await use(undefined);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

async function open(page: Page, snapshot: unknown = testSnapshot) {
  // Only next to the page, as the site is served from a subfolder.
  await page.route(
    (url) => url.pathname === '/orghanize/preview/pr-1/snapshot.json',
    (route) => route.fulfill({ json: snapshot }),
  );
  await page.goto('./');
}

async function expectNoSidewaysScrolling(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return { scrollWidth, clientWidth };
  });
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the list is accessible and fits the screen in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page);

    await expect(page).toHaveTitle('orGHanize');
    await expect(page.getByRole('row')).toHaveCount(testSnapshot.pullRequests.length + 1);
    for (const age of await page.getByRole('button').all()) await age.click();
    await expectNoSidewaysScrolling(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

test('each entry links to GitHub and shows the repository and the age', async ({ page }) => {
  await open(page);

  const row = page.getByRole('row').filter({ hasText: 'Add a list of open pull requests' });
  await expect(row.getByRole('link')).toHaveAttribute(
    'href',
    'https://github.com/octo-org/tools/pull/7',
  );
  await expect(row.getByRole('cell')).toHaveText([
    'Add a list of open pull requests #7',
    'octo-org/tools',
    '47 hours',
  ]);
});

test('the exact date can be opened with a tap or the keyboard', async ({ page, hasTouch }) => {
  await open(page);

  const row = page.getByRole('row').filter({ hasText: '#1347' });
  const age = row.getByRole('button');
  if (hasTouch) await age.tap();
  else await age.press('Enter');
  await expect(row.getByText('Mar 5, 2026')).toBeVisible();
});

test('the page says so if there is no open pull request', async ({ page }) => {
  await open(page, { pullRequests: [] });

  await expect(page.getByText('No open pull requests')).toBeVisible();
  await expectNoSidewaysScrolling(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('the page only runs its own scripts', async ({ page }) => {
  await open(page);

  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]');
  await expect(policy).toHaveAttribute('content', /default-src 'none'; script-src 'self';/);
});
