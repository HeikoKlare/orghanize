import { expect, type Locator, type Page } from '@playwright/test';
import {
  expectAccessible,
  expectNoSidewaysScrolling,
  open,
  openFilter,
  openOnServer,
  pages,
  pullRequestTable,
  test,
} from './page.ts';

for (const status of ['failed', 'not-configured']) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the message "${status}" of a server is accessible in ${colorScheme} mode`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await openOnServer(page, () => ({ status }));

      await expect(page.getByRole('alert')).toBeVisible();
      await expectNoSidewaysScrolling(page);
      await expectAccessible(page);
    });
  }
}

/** Up to twice the usual size, on the narrowest screen. */
async function expectToFitWithLargeText(page: Page) {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const size of [16, 20, 24, 28, 32]) {
    await test.step(`text size ${String(size)}`, async () => {
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = `${String(size)}px`;
      }, size);
      await expectNoSidewaysScrolling(page);
    });
  }
}

for (const view of ['List', 'Table']) {
  test(`the ${view.toLowerCase()} does not make the page scroll sideways with large text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page);
    await page.getByRole('button', { name: view, exact: true }).click();
    await expectToFitWithLargeText(page);
  });
}

test('the menu and the filter do not make the page scroll sideways with large text', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page);
  await page.getByRole('button', { name: 'Menu' }).click();
  await openFilter(page);
  await expect(page.getByRole('table', { name: 'Repositories' })).toBeVisible();
  await expectToFitWithLargeText(page);
});

test('with large text, long names in the filter start beside the checkbox and continue below it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page);
  await openFilter(page);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '24px';
  });
  const checkbox = page.getByRole('checkbox', { name: /^an-organization/ });
  const { x = 0, y = 0, width = 0, height = 0 } = (await checkbox.boundingBox()) ?? {};
  const lines = await page
    .locator('label')
    .filter({ has: checkbox })
    .evaluate((label) => {
      const range = document.createRange();
      range.selectNodeContents(label.lastChild ?? label);
      return [...range.getClientRects()].map(({ left, top, bottom }) => ({ left, top, bottom }));
    });
  expect(lines[0]?.left).toBeGreaterThan(x + width);
  expect(lines[0]?.top).toBeLessThan(y + height / 2);
  expect(lines[0]?.bottom).toBeGreaterThan(y + height / 2);
  expect(Math.abs((lines[1]?.left ?? 0) - x)).toBeLessThan(2);
});

test('large text of a review stays inside its badge', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page);
  const badge = pullRequestTable(page).getByText('Changes recommended', { exact: true });
  const height = async () => (await badge.boundingBox())?.height ?? 0;
  expect(await height()).toBe(20);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '32px';
  });
  // Twice the size, and two lines.
  expect(await height()).toBeGreaterThan(40);
  const spills = await badge.evaluate((element) => element.scrollHeight > element.clientHeight);
  expect(spills).toBe(false);
});

test('the controls keep their lines on a narrow phone with normal text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await open(page);
  await openFilter(page);
  const middle = async (locator: Locator) => {
    const { y = 0, height = 0 } = (await locator.boundingBox()) ?? {};
    return Math.round(y + height / 2);
  };
  const heading = page.getByRole('heading', { name: 'Pull requests' });
  const inOneLine: [Locator, Locator][] = [
    [heading, page.getByRole('list', { name: 'View' })],
    [page.getByRole('combobox'), page.getByRole('button', { name: /^Order/ })],
    [
      page.getByRole('button', { name: 'Select all' }),
      page.getByRole('button', { name: 'Select none' }),
    ],
  ];
  for (const [left, right] of inOneLine) {
    expect(Math.abs((await middle(left)) - (await middle(right)))).toBeLessThan(5);
  }
  const count = page.getByRole('columnheader', { name: 'Pull requests', exact: true });
  expect((await count.boundingBox())?.height).toBeLessThan(40);
});

test('the page only runs its own scripts', async ({ page }) => {
  await open(page);

  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]');
  await expect(policy).toHaveAttribute('content', /default-src 'none'; script-src 'self';/);
});

test('the whole page can be used with the keyboard alone', async ({ page, hasTouch }) => {
  await open(page);
  await expect(pullRequestTable(page)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Refresh on GitHub' })).toBeVisible();
  const menu = page.getByRole('button', { name: 'Menu' });
  const overview = pages(page).getByRole('link', { name: 'Overview' });

  await page.keyboard.press('Tab');
  if (hasTouch) {
    await expect(menu).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    await expect(overview).toBeHidden();
    await expect(menu).toBeFocused();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
  }
  await expect(overview).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Refresh on GitHub' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(overview).toBeFocused();
  await page.keyboard.press('Enter');
  if (hasTouch) await expect(overview).toBeHidden();

  // Entries that are not available yet are skipped, and the page continues with its content.
  const main = page.getByRole('main');
  const inTable = pullRequestTable(page).locator('a, button').filter({ visible: true });
  const controls = [
    main.getByRole('link', { name: 'Refresh on GitHub' }),
    page.locator('summary'),
    ...(hasTouch
      ? [
          main.getByRole('button', { name: 'List' }),
          main.getByRole('button', { name: 'Table' }),
          page.getByRole('combobox'),
          page.getByRole('button', { name: /^Order/ }),
        ]
      : [main.getByRole('button', { name: 'Full titles' })]),
    ...(await inTable.all()),
  ];
  for (const control of controls) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    await expect(control).toBeInViewport();
  }
});
