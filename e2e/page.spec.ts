import { expect } from '@playwright/test';
import {
  entries,
  expectAccessible,
  expectNoSidewaysScrolling,
  open,
  openInstallation,
  pages,
  pullRequestTable,
  test,
} from './page.ts';
import { ago, testSnapshot } from './snapshot.ts';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the warning about old data is accessible in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page, { ...testSnapshot, collectedAt: ago(25) });

    await expect(page.getByText('This data is more than 24 hours old')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Refresh on GitHub' })).toBeVisible();
    await expectNoSidewaysScrolling(page);
    await expectAccessible(page);
  });
}

for (const status of ['failed', 'not-configured']) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the message "${status}" of a server is accessible in ${colorScheme} mode`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await openInstallation(page, { environment: 'staging', status });

      await expect(page.getByRole('alert')).toBeVisible();
      await expectNoSidewaysScrolling(page);
      await expectAccessible(page);
    });
  }
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the list of a server can be refreshed with the keyboard in ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    const list = { environment: 'staging', status: 'ready', snapshot: testSnapshot };
    await openInstallation(page, list);
    /** Stands in for the server from now on. */
    let data: object = list;
    await page.route('**/snapshot.json', (route) => route.fulfill({ json: data }));
    await page.route('**/refresh', (route) => {
      data = { ...list, status: 'loading' };
      return route.fulfill({ status: 202 });
    });

    const button = page.getByRole('button', { name: 'Refresh' });
    await button.focus();
    const place = await button.boundingBox();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAccessibleDescription('Refreshing…');
    await expectAccessible(page);

    data = { ...list, status: 'failed' };
    await expect(page.getByRole('alert')).toContainText('Refreshing failed');
    await expect(entries(page)).toHaveCount(testSnapshot.pullRequests.length);
    await expectAccessible(page);
    await expectNoSidewaysScrolling(page);
    // Trying again needs no search for the button.
    await expect(button).toBeFocused();
    expect(await button.boundingBox()).toEqual(place);

    await page.keyboard.press('Enter');
    await expect(button).toHaveAccessibleDescription('Refreshing…');
    data = { ...list, snapshot: { ...testSnapshot, pullRequests: [] } };
    await expect(page.getByText('No open pull requests')).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}

test('the page only runs its own scripts', async ({ page }) => {
  await open(page);

  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]');
  await expect(policy).toHaveAttribute('content', /default-src 'none'; script-src 'self';/);
});

test('the whole page can be used with the keyboard alone', async ({ page, hasTouch }) => {
  await open(page);
  await expect(pullRequestTable(page)).toBeVisible();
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
