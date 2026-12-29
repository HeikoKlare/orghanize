import { expect } from '@playwright/test';
import {
  entries,
  expectAccessible,
  expectNoSidewaysScrolling,
  open,
  openFilter,
  pullRequestTable,
  test,
} from './page.ts';

test('the selection of repositories survives a reload', async ({ page, hasTouch }) => {
  await open(page);
  const tools = page.getByRole('checkbox', { name: 'octo-org/tools' });
  await expect(tools).toBeHidden();
  const filter = page.locator('summary');
  if (hasTouch) await filter.tap();
  else await filter.press('Enter');
  const repositories = page.getByRole('table', { name: 'Repositories' });
  if (hasTouch) await repositories.getByText('octo-org/tools').tap();
  else await tools.press('Space');

  for (const reload of [false, true]) {
    if (reload) {
      await page.reload();
      await openFilter(page);
    }
    await expect(tools).not.toBeChecked();
    await expect(entries(page)).toHaveCount(3);
    await expect(pullRequestTable(page)).not.toContainText('Fix typo');
  }
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the page says so if no repository is selected in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page);
    await openFilter(page);
    await page.getByRole('button', { name: 'Select none' }).click();

    await expect(page.getByText('No repository selected')).toBeVisible();
    await expect(pullRequestTable(page)).toBeHidden();
    await expectNoSidewaysScrolling(page);
    await expectAccessible(page);
  });
}
