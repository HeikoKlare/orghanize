import { expect, type Locator } from '@playwright/test';
import {
  cellIn,
  entries,
  expectAccessible,
  expectNoSidewaysScrolling,
  open,
  openFilter,
  pages,
  pullRequestTable,
  test,
} from './page.ts';
import { ago, testSnapshot } from './snapshot.ts';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the list is accessible and fits the screen in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await open(page);

    await expect(page).toHaveTitle('orGHanize');
    await expect(entries(page)).toHaveCount(testSnapshot.pullRequests.length);
    await openFilter(page);
    for (const button of await pullRequestTable(page).getByRole('cell').getByRole('button').all()) {
      // Closes the previous details, which may cover the button.
      await page.keyboard.press('Escape');
      await button.click();
      await expectNoSidewaysScrolling(page);
    }
    await expectAccessible(page);
  });
}

for (const width of [767, 768, 1024, 1280, 1407, 1408]) {
  test(`the list fits a window that is ${String(width)} pixels wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page);

    await expect(entries(page)).toHaveCount(testSnapshot.pullRequests.length);
    await expectNoSidewaysScrolling(page);
    // The panel starts at 768 pixels, and the table needs enough space next to it.
    await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible({ visible: width < 768 });
    await expect(pullRequestTable(page)).toHaveCSS('display', width < 1408 ? 'block' : 'table');
  });
}

test('each entry links to GitHub and shows the repository and the ages', async ({
  page,
  hasTouch,
}) => {
  await open(page);

  const row = pullRequestTable(page)
    .getByRole('row')
    .filter({ hasText: 'Add a list of open pull requests' });
  await expect(row.getByRole('link')).toHaveAttribute(
    'href',
    'https://github.com/octo-org/tools/pull/7',
  );
  await expect(await cellIn(row, 'Repository')).toHaveText(hasTouch ? 'octo-org/tools' : 'tools');
  await expect(await cellIn(row, 'Open since')).toHaveText('47 hours');
  await expect(await cellIn(row, 'Ready since')).toHaveText('3 hours');
});

test('drafts come first, then the entries that have been ready for the shortest time', async ({
  page,
}) => {
  await open(page);

  const rows = entries(page);
  await expect(rows.first()).toContainText('Fix typo');
  await expect(rows.first()).toContainText('Draft');
  await expect(rows.nth(1)).toContainText('#7');
  await expect(rows.nth(2)).toContainText('#1350');
  await expect(rows.last()).toContainText('#1347');
});

test('ages and reviews are labelled where the column headings are not above them', async ({
  page,
}) => {
  await open(page);

  const isPhone = page.viewportSize()?.width === 360;
  for (const [heading, label] of [
    ['Open since', 'Open'],
    ['Ready since', 'Ready'],
    ['Human review', 'Human review'],
    ['Copilot review', 'Copilot review'],
  ] as const) {
    const cell = await cellIn(entries(page).filter({ hasText: '#1347' }), heading);
    const content = isPhone ? `"${label} "` : 'none';
    await expect(cell).toHaveCSS('content', content, { pseudo: 'before' });
  }
});

/** Where the parts of an entry are, by the heading of their column. */
async function positionsIn(row: Locator) {
  const names = ['Pull request', 'Repository', 'Open since', 'Ready since', 'Human review'];
  const boxes = new Map<string, { x: number; y: number; width: number; height: number }>();
  for (const name of [...names, 'Copilot review']) {
    const box = await (await cellIn(row, name)).boundingBox();
    if (box) boxes.set(name, box);
  }
  return (name: string) => {
    const box = boxes.get(name);
    if (!box) throw new Error(`${name} is not visible`);
    return box;
  };
}

test('a block on a phone has the ages in one line and a line for each review', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);

  const row = entries(page).filter({ hasText: '#123456' });
  const at = await positionsIn(row);
  const lines = ['Pull request', 'Repository', 'Open since', 'Human review', 'Copilot review'];
  for (const [index, name] of lines.slice(1).entries()) {
    const above = at(lines[index] ?? '');
    expect(at(name).y).toBeGreaterThanOrEqual(above.y + above.height);
  }
  expect(at('Ready since').y).toBe(at('Open since').y);
  // One line each, so the label is in front of the value.
  for (const name of lines.slice(2)) expect(at(name).height).toBeLessThan(40);
  await expectNoSidewaysScrolling(page);
});

for (const width of [768, 1280]) {
  test(`blocks in a window of ${String(width)} pixels have ages and reviews in one line, aligned`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await open(page);

    await expect(entries(page)).toHaveCount(testSnapshot.pullRequests.length);
    const names = ['Open since', 'Ready since', 'Human review', 'Copilot review'];
    const columns = new Set<string>();
    for (const row of await entries(page).all()) {
      const at = await positionsIn(row);
      expect(new Set(names.map((name) => at(name).y)).size).toBe(1);
      columns.add(names.map((name) => at(name).x).join());
    }
    expect(columns.size).toBe(1);

    const entry = entries(page).filter({ hasText: '#1347' });
    for (const [heading, label] of [
      ['Open since', 'Open'],
      ['Ready since', 'Ready'],
      ['Human review', 'Human review'],
      ['Copilot review', 'Copilot review'],
    ] as const) {
      const cell = await cellIn(entry, heading);
      await expect(cell).toHaveCSS('content', `"${label} "`, { pseudo: 'before' });
      // A line of its own, so the label is above the value.
      await expect(cell).toHaveCSS('display', 'block', { pseudo: 'before' });
    }

    // No badge is cut off or reaches into the next column.
    for (const text of ['Changes requested', 'Human review required']) {
      const badge = pullRequestTable(page).getByText(text, { exact: true });
      const fits = await badge.evaluate((element) => {
        const cell = element.closest('td')?.getBoundingClientRect();
        return (
          element.scrollWidth <= element.clientWidth &&
          element.getBoundingClientRect().right <= (cell?.right ?? 0) + 0.5
        );
      });
      expect(fits).toBe(true);
    }
  });
}

test('the repository is less prominent than the rest of a block', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);

  const row = entries(page).filter({ hasText: '#7' });
  const style = async (heading: string) =>
    (await cellIn(row, heading)).evaluate((element) => {
      const { color, fontSize } = getComputedStyle(element);
      return { color, size: Number.parseFloat(fontSize) };
    });
  const repository = await style('Repository');
  for (const heading of ['Pull request', 'Open since', 'Human review']) {
    expect(repository.size).toBeLessThan((await style(heading)).size);
    expect(repository.color).not.toBe((await style(heading)).color);
  }
});

test('each state of a review is a badge with the colour of its meaning', async ({ page }) => {
  await open(page);

  for (const [text, color] of [
    ['Changes requested', 'danger'],
    ['Approved', 'success'],
    ['Commented', 'default'],
    ['Approval', 'success'],
    ['Changes recommended', 'attention'],
    ['Human review required', 'accent'],
    ['Unknown result', 'muted'],
  ] as const) {
    const badge = pullRequestTable(page).getByRole('cell').getByText(text, { exact: true });
    const expected = await badge.evaluate((element, name) => {
      const sample = element.parentElement?.appendChild(document.createElement('span'));
      if (!sample) throw new Error('No parent');
      sample.style.color = `var(--fgColor-${name})`;
      const { color } = getComputedStyle(sample);
      sample.remove();
      return color;
    }, color);
    await expect(badge).toHaveCSS('color', expected);
    await expect(badge).toHaveCSS('border-top-style', 'solid');
  }

  const grey = await pullRequestTable(page)
    .getByText('Unknown result', { exact: true })
    .evaluate((element) => getComputedStyle(element).color);
  for (const text of ['None', 'outdated']) {
    const plain = pullRequestTable(page).getByText(text, { exact: true });
    expect(await plain.count()).toBeGreaterThan(1);
    for (const element of await plain.all()) {
      await expect(element).toHaveCSS('color', grey);
      await expect(element).toHaveCSS('border-top-style', 'none');
    }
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

  // Between a phone and a desktop its place stays empty.
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(cell).toHaveCSS('display', 'block');
  await expect(cell).toHaveCSS('content', 'none', { pseudo: 'before' });
});

test('the list can be sorted with a tap or the keyboard', async ({ page, hasTouch }) => {
  await open(page);
  const field = page.getByRole('combobox', { name: 'Sort by' });
  const heading = page.getByRole('button', { name: 'Repository', exact: true });
  const direction = page.getByRole('button', { name: /^Order: / });
  if (hasTouch) {
    await expect(heading).toBeHidden();
    await expect(direction).toHaveAccessibleName('Order: Ascending');
    await expect(direction).toContainText('↑');
    const [fieldBox, directionBox] = [await field.boundingBox(), await direction.boundingBox()];
    expect(Math.abs((fieldBox?.y ?? 0) - (directionBox?.y ?? 100))).toBeLessThan(5);
    await field.selectOption('Repository');
    await expect(direction).toHaveAccessibleName('Order: Ascending');
  } else {
    await expect(field).toBeHidden();
    await expect(direction).toBeHidden();
    await heading.press('Enter');
  }
  await expect(entries(page).first()).toContainText('#123456');

  if (hasTouch) await direction.tap();
  else await heading.press('Enter');
  // A table sorts by the short names that it shows.
  await expect(entries(page).first()).toContainText(hasTouch ? '#1350' : 'Fix typo');
  if (hasTouch) await expect(direction).toHaveAccessibleName('Order: Descending');
  await expect(hasTouch ? direction : heading).toBeInViewport();
  await expectNoSidewaysScrolling(page);
});

test('the page says so if there is no open pull request', async ({ page }) => {
  await open(page, { ...testSnapshot, pullRequests: [] });

  await expect(page.getByText('No open pull requests')).toBeVisible();
  await expectNoSidewaysScrolling(page);
  await expectAccessible(page);
});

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
