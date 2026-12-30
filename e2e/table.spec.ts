import { expect, type Locator, type Page } from '@playwright/test';
import {
  entries,
  expectAccessible,
  expectNoSidewaysScrolling,
  heights,
  open,
  openDetails,
  openTable,
  pullRequestTable,
  scrollArea,
  test,
} from './page.ts';
import { ago, testSnapshot } from './snapshot.ts';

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

for (const [width, textSize, full] of [
  [320, 16, false],
  [360, 20, false],
  [360, 21, false],
  [320, 16, true],
  [360, 16, true],
  [360, 20, true],
  [1440, 16, true],
] as const) {
  test(`the start of what gets the focus is visible at ${String(width)} pixels with a text size of ${String(textSize)} and ${full ? 'full' : 'short'} titles`, async ({
    page,
  }) => {
    await openTable(page, width);
    if (full) await fullTitlesSwitch(page).click();
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = `${String(size)}px`;
    }, textSize);
    // Short titles stay in place and cover the start of the table, full ones scroll away.
    const title = await entries(page).first().getByRole('cell').first().boundingBox();
    const titleEnd = (title?.x ?? 0) + (title?.width ?? 0);
    const { x: areaStart = 0, width: areaWidth = 0 } = (await scrollArea(page).boundingBox()) ?? {};
    const visibleFrom = full ? areaStart : titleEnd;
    const visibleTo = areaStart + areaWidth;
    // Coming from the keyboard, as only then the browser shows the focus.
    await scrollArea(page).press('Tab');
    for (const target of await entries(page)
      .locator(full ? 'a, button' : 'td button')
      .all()) {
      for (const end of ['left', 'right']) {
        await scrollArea(page).focus();
        await scrollArea(page).evaluate((area, end) => {
          area.scrollLeft = end === 'left' ? 0 : area.scrollWidth;
        }, end);
        await target.focus();
        const { x: start = 0, width: size = 0 } = (await target.boundingBox()) ?? {};
        const name = `${await target.innerText()} from the ${end}`;
        expect(start, name).toBeGreaterThanOrEqual(visibleFrom);
        // What does not fit starts at the edge, apart from a small gap.
        const isTooWide = size > visibleTo - visibleFrom;
        expect(start, name).toBeLessThan(isTooWide ? visibleFrom + 20 : visibleTo - 16);
        // What only just fits may lose as much of its end as the gap takes.
        if (full && !isTooWide) expect(start + size, name).toBeLessThanOrEqual(visibleTo + 4);
      }
    }
  });
}

for (const textSize of [19, 24, 28, 32]) {
  for (const full of [false, true]) {
    test(`everything can be read on a narrow phone with a text size of ${String(textSize)} and ${full ? 'full' : 'short'} titles`, async ({
      page,
    }) => {
      await openTable(page, 320);
      if (full) await fullTitlesSwitch(page).click();
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = `${String(size)}px`;
      }, textSize);
      const titleCell = entries(page).first().getByRole('cell').first();
      // Coming from the keyboard, as only then the browser shows the focus.
      await scrollArea(page).press('Tab');
      for (const control of await pullRequestTable(page).locator('a, button').all()) {
        const isInTitleColumn = await control.evaluate((element) =>
          element.matches(':is(th, td):first-child *'),
        );
        for (const from of ['the left', 'the right', 'its middle']) {
          await scrollArea(page).focus();
          await scrollArea(page).evaluate((area, from) => {
            area.scrollLeft = from === 'the right' ? area.scrollWidth : 0;
          }, from);
          if (from === 'its middle') {
            // Browsers do not scroll by themselves to what is partly visible.
            const { x = 0, width = 0 } = (await control.boundingBox()) ?? {};
            await scrollArea(page).evaluate(
              (area, middle) => {
                area.scrollLeft = middle - area.getBoundingClientRect().left;
              },
              x + width / 2,
            );
          }
          await control.focus();
          const title = await titleCell.boundingBox();
          const titleEnd = isInTitleColumn ? 0 : (title?.x ?? 0) + (title?.width ?? 0);
          const { x = 0, width = 0 } = (await control.boundingBox()) ?? {};
          const name = `${await control.innerText()} from ${from}`;
          // The margin of the page and the padding of the cells grow with the text.
          expect(x, name).toBeGreaterThanOrEqual(Math.max(textSize, titleEnd) - 0.5);
          // What is wider than the screen starts at its edge. Its rest can be scrolled to.
          const space = 320 - 1.5 * textSize - 1;
          expect(Math.min(x + width, 320) - x, name).toBeGreaterThanOrEqual(Math.min(width, space));
        }
      }
      await expectNoSidewaysScrolling(page);
    });
  }
}

for (const [width, textSize] of [
  [320, 16],
  [360, 21],
  [767, 32],
] as const) {
  test(`titles stay in place at ${String(width)} pixels with a text size of ${String(textSize)}`, async ({
    page,
  }) => {
    await openTable(page, width);
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = `${String(size)}px`;
    }, textSize);
    const link = entries(page).first().getByRole('link');
    const start = (await link.boundingBox())?.x;
    const scrolled = await scrollArea(page).evaluate((area) => {
      area.scrollLeft = area.scrollWidth;
      return area.scrollLeft;
    });
    expect(scrolled).toBeGreaterThan(0);
    expect((await link.boundingBox())?.x).toBe(start);
  });
}

test('the table does not scroll for what is already visible when it gets the focus', async ({
  page,
}) => {
  await openTable(page, 360);
  await scrollArea(page).press('Tab');
  const age = entries(page).getByRole('button', { name: '3 hours' }).first();
  await age.focus();
  await expect(age).toBeInViewport({ ratio: 1 });
  expect(await scrollArea(page).evaluate((area) => area.scrollLeft)).toBe(0);
});

test('tabbing from a title to a visible repository does not scroll', async ({ page }) => {
  await openTable(page, 1440);
  await fullTitlesSwitch(page).click();
  await scrollArea(page).press('Tab');
  await entries(page).first().getByRole('link').focus();
  await page.keyboard.press('Tab');
  await expect(entries(page).first().getByRole('button', { name: 'tools' })).toBeFocused();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
  expect(await scrollArea(page).evaluate((area) => area.scrollLeft)).toBe(0);
});

test('pressing the mouse on a title does not move it away', async ({ page }) => {
  await openTable(page, 360);
  await fullTitlesSwitch(page).click();
  const scrollLeft = () => scrollArea(page).evaluate((area) => area.scrollLeft);
  await scrollArea(page).evaluate((area) => (area.scrollLeft = 200));
  const title = entries(page).filter({ hasText: '#1347' }).getByRole('link');
  const { y = 0, height = 0 } = (await title.boundingBox()) ?? {};
  await page.mouse.move(180, y + height / 2);
  await page.mouse.down();
  await expect(title).toBeFocused();
  expect(await scrollLeft()).toBe(200);
});

for (const view of ['List', 'Table']) {
  test(`the page stays in place with very large text when something in the ${view.toLowerCase()} gets the focus`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page);
    await page.getByRole('button', { name: view, exact: true }).press('Enter');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '24px';
    });
    for (const button of await entries(page).locator('a, button').all()) {
      await button.focus();
      const moved = await page.evaluate(() => document.scrollingElement?.scrollLeft);
      expect(moved, await button.innerText()).toBe(0);
    }
  });
}

// The width of the columns, and with it the position after scrolling, depends on the ages.
for (const days of [301, 302, 313]) {
  test(`titles do not cover what gets the focus if a pull request is ${String(days)} days old`, async ({
    page,
  }) => {
    const createdAt = ago(days * 24 + 1);
    const pullRequests = testSnapshot.pullRequests.map((pullRequest) =>
      pullRequest.number === 1347
        ? { ...pullRequest, createdAt, readySince: createdAt }
        : pullRequest,
    );
    await page.setViewportSize({ width: 360, height: 800 });
    await open(page, { ...testSnapshot, pullRequests });
    await page.getByRole('button', { name: 'Table', exact: true }).click();
    await scrollArea(page).evaluate((area) => (area.scrollLeft = area.scrollWidth));
    const review = entries(page)
      .filter({ hasText: '#123456' })
      .getByRole('button', { name: /^Changes/ });
    await review.focus();
    const title = await entries(page).first().getByRole('cell').first().boundingBox();
    const focused = await review.boundingBox();
    expect(focused?.x).toBeGreaterThanOrEqual((title?.x ?? 0) + (title?.width ?? 0));
  });
}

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
