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

/** The pull requests without the headings of the table. */
const entries = (page: Page) =>
  pullRequestTable(page)
    .getByRole('row')
    .filter({ has: page.getByRole('link') });

/** Finds the cell by its column heading, so that tests do not depend on the order of columns. */
async function cellIn(row: Locator, heading: string) {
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
async function waitForAnimations(page: Page) {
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

async function expectAccessible(page: Page) {
  // Text that is still fading in has less contrast than in the end.
  await waitForAnimations(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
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

test('the entry that has been ready longest comes first and drafts come last', async ({ page }) => {
  await open(page);

  const rows = entries(page);
  await expect(rows.nth(0)).toContainText('#1347');
  await expect(rows.nth(1)).toContainText('#123456');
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
  await expect(page.getByText('Mar 5, 2026')).toBeVisible();
});

test('the reviewers can be opened with a tap or the keyboard', async ({ page, hasTouch }) => {
  await open(page);

  const row = pullRequestTable(page).getByRole('row').filter({ hasText: '#123456' });
  const cell = await cellIn(row, 'Human review');
  const state = cell.getByRole('button', { name: 'Changes requested outdated' });
  if (hasTouch) await state.tap();
  else await state.press('Enter');
  await expect(page.getByText('octocat, monalisa')).toBeVisible();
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
    const cell = await cellIn(entries(page).first(), heading);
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

    const [entry] = await entries(page).all();
    if (!entry) throw new Error('No entry');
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
    await expect(direction).toHaveAccessibleName('Order: Descending');
    await expect(direction).toContainText('↓');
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
  await expect(entries(page).first()).toContainText('#1347');
  if (hasTouch) await expect(direction).toHaveAccessibleName('Order: Descending');
  await expect(hasTouch ? direction : heading).toBeInViewport();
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
  const inTable = pullRequestTable(page).locator('a, button').filter({ visible: true });
  const controls = [
    main.getByRole('link', { name: 'Refresh on GitHub' }),
    page.locator('summary'),
    ...(hasTouch
      ? [page.getByRole('combobox'), page.getByRole('button', { name: /^Order/ })]
      : [main.getByRole('button', { name: 'Full titles' })]),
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
    await expectAccessible(page);
  });
}

const fullTitlesSwitch = (page: Page) => page.getByRole('button', { name: 'Full titles' });
const scrollArea = (page: Page) => page.getByRole('region', { name: /^Table of pull requests/ });

/** Opens the page in a window that has room for the table. */
async function openTable(page: Page, width = 1440, snapshot = testSnapshot) {
  await page.setViewportSize({ width, height: 800 });
  await open(page, snapshot);
  await expect(entries(page)).toHaveCount(testSnapshot.pullRequests.length);
  await expect(pullRequestTable(page)).toHaveCSS('display', 'table');
}

/** Its names are too long for the table to fit into the window. */
const wideSnapshot = {
  ...testSnapshot,
  pullRequests: testSnapshot.pullRequests.map((pullRequest) => ({
    ...pullRequest,
    repository: `octo-org/${'long-name-'.repeat(8)}`,
  })),
};

async function openDetails(button: Locator) {
  // Before opening them, as scrolling closes them.
  await button.scrollIntoViewIfNeeded();
  await button
    .page()
    .evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}

const heights = async (page: Page) =>
  entries(page).evaluateAll((rows) =>
    rows.map((row) => Math.round(row.getBoundingClientRect().height)),
  );

for (const width of [1408, 1440]) {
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

test('the title stays in place while the table scrolls sideways, unless it is complete', async ({
  page,
}) => {
  await openTable(page, 1440, wideSnapshot);
  const link = entries(page).first().getByRole('link');
  const left = async () => (await link.boundingBox())?.x;
  const scroll = (to: number) => scrollArea(page).evaluate((area, x) => (area.scrollLeft = x), to);

  const start = await left();
  await scroll(200);
  expect(await left()).toBe(start);
  await expectNoSidewaysScrolling(page);

  await scroll(0);
  await fullTitlesSwitch(page).click();
  await scroll(200);
  expect(await left()).toBe((start ?? 0) - 200);
});

for (const width of [1408, 1440]) {
  test(`opened details are complete and move nothing at ${String(width)} pixels`, async ({
    page,
  }) => {
    await openTable(page, width);
    const before = await heights(page);
    for (const [name, details] of [
      [/^4\d\d days$/, /\d{4}, \d/],
      [/^Changes requested/, 'areviewernamethatisexactly39letterslong, octocat, monalisa'],
      [
        /^a-repository/,
        'an-organization-with-a-long-name/a-repository.with.an.even.longer.name-and-more',
      ],
      [/^Fork hello-world/, 'octocat/hello-world'],
    ] as const) {
      const button = entries(page).getByRole('button', { name }).first();
      await openDetails(button);
      const shown = page.locator('#__primerPortalRoot__').getByText(details);
      await expect(shown).toBeInViewport({ ratio: 1 });
      expect(await heights(page)).toEqual(before);
      await expectNoSidewaysScrolling(page);
      if (name.source.startsWith('^4')) await page.keyboard.press('Escape');
      else await button.click();
      await expect(shown).toBeHidden();
    }
  });
}

test('details that are opened at the bottom of the screen are visible', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await open(page);
  const button = entries(page).getByRole('button', { name: '400 days' });
  await button.evaluate((element) => {
    element.scrollIntoView({ block: 'end' });
  });
  await openDetails(button);
  const shown = page.locator('#__primerPortalRoot__').getByText(/\d{4}, \d/);
  await expect(shown).toBeInViewport({ ratio: 1 });
});

test('opened details in the list are complete and move nothing', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await open(page);
  await expect(entries(page)).toHaveCount(testSnapshot.pullRequests.length);
  const before = await heights(page);
  for (const [name, details] of [
    [/^4\d\d days$/, /\d{4}, \d/],
    [/^Changes requested/, 'areviewernamethatisexactly39letterslong, octocat, monalisa'],
  ] as const) {
    await openDetails(entries(page).getByRole('button', { name }).first());
    const shown = page.locator('#__primerPortalRoot__').getByText(details);
    await expect(shown).toBeInViewport({ ratio: 1 });
    expect(await heights(page)).toEqual(before);
    await expectNoSidewaysScrolling(page);
    // They may cover the next button.
    await page.keyboard.press('Escape');
    await expect(shown).toBeHidden();
  }
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the table is accessible in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openTable(page);
    await expectAccessible(page);
    await openDetails(entries(page).getByRole('button', { name: /^Changes requested/ }));
    await expectAccessible(page);
  });
}

test('opened details close when the table scrolls below them or the focus moves on', async ({
  page,
}) => {
  await openTable(page, 1440, wideSnapshot);
  const button = entries(page).getByRole('button', { name: '400 days' });
  await button.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(button).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button).toHaveAttribute('aria-expanded', 'false');

  await button.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await scrollArea(page).evaluate((area) => (area.scrollLeft = 100));
  await expect(button).toHaveAttribute('aria-expanded', 'false');
});

test('opened details stay at their text while the page scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await open(page);
  // In the middle of the screen, as details change sides where they would not fit.
  const button = entries(page).getByRole('button', { name: /days$/ }).first();
  await openDetails(button);
  const shown = page.locator('#__primerPortalRoot__').getByText(/\d{4}, \d/);
  const distance = async () =>
    Math.round(((await shown.boundingBox())?.y ?? 0) - ((await button.boundingBox())?.y ?? 0));
  await waitForAnimations(page);
  const before = await distance();

  await page.evaluate(() => {
    window.scrollBy(0, 100);
  });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
  await expect.poll(distance).toBe(before);
  await expect(button).toHaveAttribute('aria-expanded', 'true');
});

test('opened details close when the focus moves on', async ({ page }) => {
  await open(page);
  const button = entries(page).getByRole('button', { name: '400 days' });
  await button.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(button).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
});
