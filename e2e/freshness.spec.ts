import { expect } from '@playwright/test';
import {
  entries,
  expectAccessible,
  expectNoSidewaysScrolling,
  open,
  openOnServer,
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

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the list of a server can be refreshed with the keyboard in ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    const list = { status: 'ready', snapshot: testSnapshot };
    /** What the server knows at the moment. */
    let data: object = list;
    await page.route('**/refresh', (route) => {
      data = { ...list, status: 'loading' };
      return route.fulfill({ status: 202 });
    });
    await openOnServer(page, () => data);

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
