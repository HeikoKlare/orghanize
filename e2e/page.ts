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

export async function open(page: Page, snapshot: unknown = testSnapshot) {
  // Only next to the page, as the site is served from a subfolder.
  await page.route(
    (url) => url.pathname === '/orghanize/preview/pr-1/snapshot.json',
    (route) => route.fulfill({ json: snapshot }),
  );
  await page.goto('./');
}

export const openFilter = (page: Page) => page.getByText('Filter by repository').click();

export const pullRequestTable = (page: Page) => page.getByRole('table', { name: 'Pull requests' });

/** The details of the review with several reviewers. The search for text ignores line breaks. */
export const allReviews =
  'areviewernamethatisexactly39letterslong: Changes requested octocat: Approved monalisa: Commented';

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

/** Leaves out hidden elements, as their animations may never finish. */
export async function waitForAnimations(page: Page) {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        ({ playState, effect }) =>
          playState !== 'running' ||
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
