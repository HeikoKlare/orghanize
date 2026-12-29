import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Locator, type Page } from '@playwright/test';
import { testSnapshot } from './snapshot.ts';

/** Fails every test in which the page reports an error, such as a blocked script or style. */
export const test = base.extend<{ failOnPageErrors: undefined }>({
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

/** Answers instead of a file or a server. Only next to the page, as it is in a subfolder. */
const answer = (page: Page, file: string, json: () => unknown) =>
  page.route(
    (url) => url.pathname === `/orghanize/preview/pr-1/${file}`,
    (route) => route.fulfill({ json: json() }),
  );

/** Opens the built page, which is a preview, with a list of pull requests. */
export async function open(page: Page, snapshot: unknown = testSnapshot) {
  await answer(page, 'pull-requests.json', () => ({ status: 'ready', snapshot }));
  await page.goto('./');
}

/** Opens the page as on a server, with what that knows about the pull requests. */
export async function openOnServer(page: Page, pullRequests: () => unknown) {
  await answer(page, 'installation.json', () => ({ environment: 'staging' }));
  await answer(page, 'pull-requests.json', pullRequests);
  await page.goto('./');
}

export const openFilter = (page: Page) => page.getByText('Filter by repository').click();

export const pullRequestTable = (page: Page) => page.getByRole('table', { name: 'Pull requests' });

/** The links to the pages in the side panel. */
export const pages = (page: Page) => page.getByRole('navigation', { name: 'Pages' });

/** The pull requests without the headings of the table. */
export const entries = (page: Page) =>
  pullRequestTable(page)
    .getByRole('row')
    .filter({ has: page.getByRole('link') });

/** Finds the cell by its column heading, so that tests do not depend on the order of columns. */
export async function cellIn(row: Locator, heading: string) {
  await expect(row).toBeVisible();
  // Includes hidden ones, as there are no headings on a phone.
  const headings = await pullRequestTable(row.page())
    .getByRole('columnheader', { includeHidden: true })
    .allTextContents();
  // The heading may be followed by an arrow for the sort direction.
  const index = headings.findIndex((text) => text.startsWith(heading));
  expect(index).not.toBe(-1);
  return row.getByRole('cell').nth(index);
}

/** Leaves out what never finishes: hidden elements, and endless animations such as a spinner. */
export async function waitForAnimations(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        ({ playState, effect }) =>
          playState !== 'running' ||
          effect?.getComputedTiming().endTime === Infinity ||
          !(effect instanceof KeyframeEffect && effect.target?.checkVisibility()),
      ),
  );
}

export async function expectAccessible(page: Page) {
  // Text that is still fading in has less contrast than in the end.
  await waitForAnimations(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}

export async function expectNoSidewaysScrolling(page: Page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return { scrollWidth, clientWidth };
  });
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

const chooseTable = (page: Page) =>
  page.getByRole('button', { name: 'Table', exact: true }).click();

export const scrollArea = (page: Page) =>
  page.getByRole('region', { name: /^Table of pull requests/ });

/** Opens the table on every kind of screen. */
export async function openTable(page: Page, width: number) {
  await page.setViewportSize({ width, height: 800 });
  await open(page);
  await expect(entries(page)).toHaveCount(testSnapshot.pullRequests.length);
  if (width < 1408) await chooseTable(page);
  await expect(pullRequestTable(page)).toHaveCSS('display', 'table');
}

export async function openDetails(button: Locator) {
  // Before opening them, as scrolling closes them.
  await button.scrollIntoViewIfNeeded();
  await button
    .page()
    .evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}

export const heights = async (page: Page) =>
  entries(page).evaluateAll((rows) =>
    rows.map((row) => Math.round(row.getBoundingClientRect().height)),
  );
