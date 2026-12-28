import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Locator, type Page } from '@playwright/test';
import { ago, testSnapshot } from './snapshot.ts';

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

const openFilter = (page: Page) => page.getByText('Filter by repository').click();

const pullRequestTable = (page: Page) => page.getByRole('table', { name: 'Pull requests' });

/** Finds the cell by its column heading, so that tests do not depend on the order of columns. */
async function cellIn(row: Locator, heading: string) {
  await expect(row).toBeVisible();
  const headings = await pullRequestTable(row.page()).getByRole('columnheader').allTextContents();
  // The heading may be followed by an arrow for the sort direction.
  const index = headings.findIndex((text) => text.startsWith(heading));
  expect(index).not.toBe(-1);
  return row.getByRole('cell').nth(index);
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
    await expect(pullRequestTable(page).getByRole('row')).toHaveCount(
      testSnapshot.pullRequests.length + 1,
    );
    await openFilter(page);
    for (const button of await pullRequestTable(page).getByRole('cell').getByRole('button').all()) {
      await button.click();
    }
    await expectNoSidewaysScrolling(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

for (const width of [767, 768, 1024, 1280, 1407, 1408]) {
  test(`the list fits a window that is ${String(width)} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page);

    await expect(pullRequestTable(page).getByRole('row')).toHaveCount(
      testSnapshot.pullRequests.length + 1,
    );
    await expectNoSidewaysScrolling(page);
    // The panel starts at 768 pixels, and the table needs enough space next to it.
    await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible({ visible: width < 768 });
    await expect(pullRequestTable(page)).toHaveCSS('display', width < 1408 ? 'block' : 'table');
  });
}

test('each entry links to GitHub and shows the repository and the ages', async ({ page }) => {
  await open(page);

  const row = pullRequestTable(page)
    .getByRole('row')
    .filter({ hasText: 'Add a list of open pull requests' });
  await expect(row.getByRole('link')).toHaveAttribute(
    'href',
    'https://github.com/octo-org/tools/pull/7',
  );
  await expect(await cellIn(row, 'Repository')).toHaveText('octo-org/tools');
  await expect(await cellIn(row, 'Open since')).toHaveText('47 hours');
  await expect(await cellIn(row, 'Ready since')).toHaveText('3 hours');
});

test('the entry that has been ready longest comes first and drafts come last', async ({ page }) => {
  await open(page);

  const rows = pullRequestTable(page).getByRole('row');
  await expect(rows.nth(1)).toContainText('#1347');
  await expect(rows.nth(2)).toContainText('#123456');
  await expect(rows.last()).toContainText('#12');
  await expect(rows.last()).toContainText('Draft');
});

test('the exact date can be opened with a tap or the keyboard', async ({ page, hasTouch }) => {
  await open(page);

  const row = pullRequestTable(page).getByRole('row').filter({ hasText: '#1347' });
  const cell = await cellIn(row, 'Open since');
  const age = cell.getByRole('button');
  if (hasTouch) await age.tap();
  else await age.press('Enter');
  await expect(cell.getByText('Mar 5, 2026')).toBeVisible();
});

test('the reviewers can be opened with a tap or the keyboard', async ({ page, hasTouch }) => {
  await open(page);

  const row = pullRequestTable(page).getByRole('row').filter({ hasText: '#123456' });
  const cell = await cellIn(row, 'Human review');
  const state = cell.getByRole('button', { name: 'Changes requested, outdated' });
  if (hasTouch) await state.tap();
  else await state.press('Enter');
  await expect(cell.getByText('octocat, monalisa')).toBeVisible();
});

test('ages and reviews are labelled where the column headings are not above them', async ({
  page,
}) => {
  await open(page);

  const isPhone = page.viewportSize()?.width === 360;
  for (const heading of ['Open since', 'Ready since', 'Human review', 'Copilot review']) {
    const cell = await cellIn(pullRequestTable(page).getByRole('row').nth(1), heading);
    const label = isPhone ? `"${heading} "` : 'none';
    await expect(cell).toHaveCSS('content', label, { pseudo: 'before' });
  }
});

test('each result of a Copilot review has the colour of its meaning', async ({ page }) => {
  await open(page);

  for (const [text, color] of [
    ['Approval', 'success'],
    ['Changes recommended', 'attention'],
    ['Human review required', 'accent'],
    ['Unknown result', 'muted'],
  ] as const) {
    const state = pullRequestTable(page).getByRole('cell').getByText(text, { exact: true });
    const expected = await state.evaluate((element, name) => {
      const sample = element.parentElement?.appendChild(document.createElement('span'));
      if (!sample) throw new Error('No parent');
      sample.style.color = `var(--fgColor-${name})`;
      const { color } = getComputedStyle(sample);
      sample.remove();
      return color;
    }, color);
    await expect(state).toHaveCSS('color', expected);
  }
});

test('without a Copilot review there is no label without a value', async ({ page }) => {
  await open(page);

  const cell = pullRequestTable(page)
    .getByRole('row')
    .filter({ hasText: 'Fix typo' })
    .locator('td')
    .last();
  await expect(cell).toHaveAttribute('data-label', 'Copilot review');
  await expect(cell).toHaveCSS(
    'display',
    page.viewportSize()?.width === 360 ? 'none' : 'table-cell',
  );
});

test('the list can be sorted with a tap or the keyboard', async ({ page, hasTouch }) => {
  await open(page);
  const heading = page.getByRole('button', { name: 'Repository' });
  const firstEntry = pullRequestTable(page).getByRole('row').nth(1);
  const change = () => (hasTouch ? heading.tap() : heading.press('Enter'));

  await change();
  await expect(firstEntry).toContainText('#123456');
  await change();
  await expect(firstEntry).toContainText('#1347');
  await expect(heading).toBeInViewport();
  await expectNoSidewaysScrolling(page);
});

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
    await expect(pullRequestTable(page).getByRole('row')).toHaveCount(4);
    await expect(pullRequestTable(page)).not.toContainText('octo-org/tools');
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
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

test('the page says so if there is no open pull request', async ({ page }) => {
  await open(page, { ...testSnapshot, pullRequests: [] });

  await expect(page.getByText('No open pull requests')).toBeVisible();
  await expectNoSidewaysScrolling(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the warning about old data is accessible in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page, { ...testSnapshot, collectedAt: ago(25) });

    await expect(page.getByText('This data is more than 24 hours old')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Refresh on GitHub' })).toBeVisible();
    await expectNoSidewaysScrolling(page);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}

test('the page only runs its own scripts', async ({ page }) => {
  await open(page);

  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]');
  await expect(policy).toHaveAttribute('content', /default-src 'none'; script-src 'self';/);
});

const pages = (page: Page) => page.getByRole('navigation', { name: 'Pages' });

test('the side panel is a menu on a phone and always visible on a desktop', async ({
  page,
  hasTouch,
}) => {
  await open(page);
  const menu = page.getByRole('button', { name: 'Menu' });
  const overview = pages(page).getByRole('link', { name: 'Overview' });
  if (!hasTouch) {
    await expect(menu).toBeHidden();
    await page.setViewportSize({ width: 1440, height: 400 });
    await expect(pullRequestTable(page)).toBeVisible();
    await pullRequestTable(page).getByRole('row').last().scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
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
  await expect(menu).toBeInViewport({ ratio: 1 });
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
  const inTable = pullRequestTable(page).locator('a, button');
  const controls = [
    main.getByRole('link', { name: 'Refresh on GitHub' }),
    page.locator('summary'),
    ...(await inTable.all()),
  ];
  for (const control of controls) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
    await expect(control).toBeInViewport();
  }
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
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
