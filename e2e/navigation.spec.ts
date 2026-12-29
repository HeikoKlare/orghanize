import { expect } from '@playwright/test';
import {
  expectAccessible,
  expectNoSidewaysScrolling,
  open,
  pages,
  pullRequestTable,
  test,
} from './page.ts';

test('the side panel is a menu on a phone and always visible on a desktop', async ({
  page,
  hasTouch,
}) => {
  await open(page);
  const menu = page.getByRole('button', { name: 'Menu' });
  const overview = pages(page).getByRole('link', { name: 'Overview' });
  if (!hasTouch) {
    await expect(menu).toBeHidden();
    await page.setViewportSize({ width: 1440, height: 300 });
    await expect(pullRequestTable(page)).toBeVisible();
    await pullRequestTable(page).getByRole('row').last().scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
    await expect(overview).toBeInViewport({ ratio: 1 });

    // In a very low window the panel scrolls on its own.
    await page.setViewportSize({ width: 1440, height: 130 });
    const last = pages(page).getByRole('link', { name: 'Configuration Later' });
    await expect(last).not.toBeInViewport();
    await page.getByRole('banner').hover();
    await page.mouse.wheel(0, 500);
    await expect(last).toBeInViewport();
    return;
  }

  await expect(overview).toBeHidden();
  await menu.tap();
  for (const name of ['Overview', 'Notifications Later', 'Configuration Later']) {
    await expect(pages(page).getByRole('link', { name })).toBeInViewport({ ratio: 1 });
  }
  await expectNoSidewaysScrolling(page);

  await menu.tap();
  await expect(overview).toBeHidden();

  await menu.tap();
  await overview.tap();
  await expect(overview).toBeHidden();
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page.getByRole('banner')).toBeInViewport({ ratio: 1 });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the navigation is accessible and follows the device in ${colorScheme} mode`, async ({
    page,
    hasTouch,
  }) => {
    await page.emulateMedia({ colorScheme });
    await open(page);
    await expect(pullRequestTable(page)).toBeVisible();
    if (hasTouch) await page.getByRole('button', { name: 'Menu' }).tap();
    await expect(pages(page)).toBeVisible();

    const brightness = (element: Element) =>
      Number(/\d+/.exec(getComputedStyle(element).backgroundColor)?.[0]);
    const values = [
      await page.getByRole('banner').evaluate(brightness),
      await page.locator('body').evaluate(brightness),
    ];
    for (const value of values) {
      if (colorScheme === 'light') expect(value).toBeGreaterThan(200);
      else expect(value).toBeLessThan(60);
    }
    const textColor = (name: string) =>
      pages(page)
        .getByText(name)
        .evaluate((element) => getComputedStyle(element).color);
    expect(await textColor('Notifications')).toBe(await textColor('Configuration'));
    expect(await textColor('Notifications')).not.toBe(await textColor('Overview'));
    await expectAccessible(page);
  });
}
