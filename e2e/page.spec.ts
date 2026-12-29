import { expect, type Locator, type Page } from '@playwright/test';
import {
  cellIn,
  entries,
  expectAccessible,
  expectNoSidewaysScrolling,
  heights,
  open,
  openDetails,
  openFilter,
  openTable,
  pages,
  pullRequestTable,
  scrollArea,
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

const fullTitlesSwitch = (page: Page) => page.getByRole('button', { name: 'Full titles' });

for (const width of [360, 768, 1440]) {
  for (const full of [false, true]) {
    test(`the table has one line per text at ${String(width)} pixels with ${full ? 'full' : 'short'} titles`, async ({
      page,
    }) => {
      await openTable(page, width);
      const fontSize = () =>
        pullRequestTable(page).evaluate((table) =>
          [...table.querySelectorAll('td, td *')].map((part) => getComputedStyle(part).fontSize),
        );
      const sizeBefore = await fontSize();
      if (full) await fullTitlesSwitch(page).click();
      expect(await fontSize()).toEqual(sizeBefore);

      expect(new Set(await heights(page)).size).toBe(1);
      expect((await heights(page))[0]).toBeLessThan(60);
      const wrapped = await pullRequestTable(page).evaluate((table) =>
        [...table.querySelectorAll('th, td, td *')].flatMap((part) => {
          const range = document.createRange();
          return [...part.childNodes].flatMap((node) => {
            if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) return [];
            range.selectNodeContents(node);
            return new Set([...range.getClientRects()].map(({ top }) => top)).size > 1
              ? [node.textContent]
              : [];
          });
        }),
      );
      expect(wrapped).toEqual([]);

      const title = entries(page).filter({ hasText: '#1347' }).getByRole('link');
      const isShortened = await title
        .getByText('Explain in the documentation')
        .evaluate((text) => text.scrollWidth > text.clientWidth && text.clientWidth > 0);
      expect(isShortened).toBe(!full);
      await expect(title).toHaveAccessibleName(/^Explain .* it is read #1347$/);
      if (!full) await expect(title.getByText('#1347')).toBeInViewport({ ratio: 1 });
      await expectNoSidewaysScrolling(page);
    });
  }
}

test('the title and both ages fit on a phone without scrolling', async ({ page }) => {
  await openTable(page, 360);
  for (const name of ['Pull request', 'Open', 'Ready']) {
    const heading = pullRequestTable(page).getByRole('columnheader', { name, exact: true });
    await expect(heading.getByRole('button')).toBeInViewport({ ratio: 1 });
  }
  for (const age of await entries(page)
    .getByRole('button', { name: /days|hours/ })
    .all()) {
    await expect(age).toBeInViewport({ ratio: 1 });
  }
  // Also if sorted by the other age, whose heading then has the arrow.
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Open', exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expect(entries(page).first()).toContainText('#123456');
});

test('the title stays in place while the table scrolls sideways, unless it is complete', async ({
  page,
}) => {
  await openTable(page, 360);
  const link = entries(page).first().getByRole('link');
  const left = async () => (await link.boundingBox())?.x;
  const scroll = (to: number) => scrollArea(page).evaluate((area, x) => (area.scrollLeft = x), to);

  const start = await left();
  await scroll(200);
  expect(await left()).toBe(start);
  await expectNoSidewaysScrolling(page);
  // Otherwise the other columns would shine through.
  await expect(entries(page).first().getByRole('cell').first()).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );

  await scroll(0);
  await fullTitlesSwitch(page).click();
  await scroll(200);
  expect(await left()).toBe((start ?? 0) - 200);
});

test('the table and its switches work with the keyboard alone and remember the choices', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  const table = page.getByRole('button', { name: 'Table', exact: true });
  await table.press('Enter');
  await expect(table).toHaveAttribute('aria-pressed', 'true');
  await expect(table).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(fullTitlesSwitch(page)).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(scrollArea(page)).toBeFocused();
  const scrolling = await scrollArea(page).evaluateHandle((area) => ({
    end: new Promise<number>((resolve) => {
      const onEnd = () => {
        resolve(area.scrollLeft);
      };
      area.addEventListener('scrollend', onEnd, { once: true });
    }),
  }));
  await page.keyboard.press('ArrowRight');
  // The browser adds the rest of a running animation to any later scroll position.
  expect(await scrolling.evaluate(({ end }) => end)).toBeGreaterThan(20);

  // What gets the focus is not covered by the title column.
  const review = entries(page)
    .filter({ hasText: '#123456' })
    .getByRole('button', { name: /^Changes/ });
  await scrollArea(page).evaluate((area) => (area.scrollLeft = area.scrollWidth));
  await review.focus();
  const title = await entries(page).first().getByRole('cell').first().boundingBox();
  const focused = await review.boundingBox();
  expect(focused?.x).toBeGreaterThanOrEqual((title?.x ?? 0) + (title?.width ?? 0));

  await fullTitlesSwitch(page).press('Space');
  await page.reload();
  await expect(table).toHaveAttribute('aria-pressed', 'true');
  await expect(fullTitlesSwitch(page)).toHaveAttribute('aria-pressed', 'true');
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the table is accessible in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openTable(page, page.viewportSize()?.width ?? 0);
    await expectAccessible(page);
    await openDetails(entries(page).getByRole('button', { name: /^Changes requested/ }));
    await expectAccessible(page);
  });
}

test('phones do not enlarge the text of the table', async ({ page }) => {
  await open(page);
  await expect(page.locator('html')).toHaveCSS('text-size-adjust', '100%');
});

test('whatever gets the focus in the table is visible as far as it fits', async ({ page }) => {
  await openTable(page, 360);
  const title = await entries(page).first().getByRole('cell').first().boundingBox();
  const titleEnd = (title?.x ?? 0) + (title?.width ?? 0);
  const stops = await entries(page).locator('a, button').count();
  await scrollArea(page).focus();
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let step = 0; step < stops; step++) {
      await page.keyboard.press(key);
      const focused = page.locator(':focus');
      const isButton = await focused.evaluate((element) => element.matches('td button'));
      if (!isButton) continue;
      const { x = 0, width = 0 } = (await focused.boundingBox()) ?? {};
      const visible = Math.min(x + width, 360) - Math.max(x, titleEnd);
      // Some are wider than the space next to the titles, to which they keep a small gap.
      expect(visible).toBeGreaterThanOrEqual(Math.min(width, 360 - titleEnd - 16));
    }
  }
});

test('the focus outline of a title is not cut off', async ({ page }) => {
  await openTable(page, 1440);
  await page.getByRole('button', { name: 'Copilot review' }).focus();
  await page.keyboard.press('Tab');
  const link = entries(page).first().getByRole('link');
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS('outline-offset', '-2px');
});

test('screen readers get titles once', async ({ page }) => {
  await openTable(page, 1440);
  const link = entries(page).filter({ hasText: '#1347' }).getByRole('link');
  await expect(link).toHaveAccessibleName(/^Explain .* it is read #1347$/);
  await expect(link).toHaveAccessibleDescription('');
  await expect(link.getByTitle(/^Explain .* it is read$/)).toBeVisible();
});

test('the switches are next to the heading on the right, or above the table', async ({ page }) => {
  const box = async (locator: Locator) => {
    const { x = 0, y = 0, width = 0, height = 0 } = (await locator.boundingBox()) ?? {};
    return { right: x + width, middle: y + height / 2, top: y };
  };
  const heading = page.getByRole('heading', { name: 'Pull requests' });
  const views = page.getByRole('list', { name: 'View' });

  await openTable(page, 360);
  expect((await box(views)).right).toBe(360 - 16);
  expect(Math.abs((await box(views)).middle - (await box(heading)).middle)).toBeLessThan(5);
  expect((await box(fullTitlesSwitch(page))).top).toBeGreaterThan((await box(views)).middle);

  await page.setViewportSize({ width: 1440, height: 800 });
  await expect(views).toBeHidden();
  expect((await box(fullTitlesSwitch(page))).right).toBeGreaterThan(1400);
  expect(
    Math.abs((await box(fullTitlesSwitch(page))).middle - (await box(heading)).middle),
  ).toBeLessThan(5);
});
