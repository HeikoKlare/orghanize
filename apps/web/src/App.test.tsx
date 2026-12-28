// @vitest-environment jsdom
import type { PullRequest } from '@orghanize/core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from './App.tsx';

const hour = 60 * 60 * 1000;

function pullRequest(number: number, hoursOpen: number, hoursReady: number | null = hoursOpen) {
  const ago = (hours: number) => new Date(Date.now() - hours * hour).toISOString();
  return {
    number,
    title: `Change ${String(number)}`,
    url: `https://github.com/octo-org/tools/pull/${String(number)}`,
    repository: 'octo-org/tools',
    createdAt: ago(hoursOpen),
    readySince: hoursReady === null ? null : ago(hoursReady),
    humanReview: null,
    copilotReview: null,
  };
}

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  // Before the cleanup, as nothing listens to it afterwards.
  window.dispatchEvent(new Event('online'));
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  fetchMock.mockReset();
});

function serve(pullRequests: PullRequest[], hoursSinceCollection = 0) {
  const collectedAt = new Date(Date.now() - hoursSinceCollection * hour).toISOString();
  fetchMock.mockImplementation(() => Promise.resolve(Response.json({ collectedAt, pullRequests })));
}

const findPullRequests = async () =>
  within(await screen.findByRole('table', { name: 'Pull requests' }));

/** The rows of the pull request table without the header. */
const findRows = async () => (await findPullRequests()).getAllByRole('row').slice(1);

/** The text below a column heading, wherever that column is. */
function textIn(row: HTMLElement, heading: string) {
  const table = within(screen.getByRole('table', { name: 'Pull requests' }));
  const headings = table.getAllByRole('columnheader');
  const index = headings.indexOf(table.getByRole('columnheader', { name: heading }));
  return within(row).getAllByRole('cell')[index]?.textContent;
}

/** The only place that knows the wording, so that a new one cannot hide a wrong warning. */
const queryOldDataWarning = () => screen.queryByText(/24 hours old/);

test('shows the app name as the page heading', () => {
  serve([]);
  render(<App />);
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('orGHanize');
});

test('shows title, number, repository and ages, linked to GitHub', async () => {
  serve([pullRequest(7, 100, 49)]);
  render(<App />);

  const [row] = await findRows();
  if (!row) throw new Error('No row');
  const link = within(row).getByRole('link', { name: 'Change 7 #7' });
  expect(link.getAttribute('href')).toBe('https://github.com/octo-org/tools/pull/7');
  expect(textIn(row, 'Repository')).toBe('octo-org/tools');
  expect(textIn(row, 'Open since')).toBe('4 days');
  expect(textIn(row, 'Ready since')).toBe('2 days');
});

test('shows "Draft" instead of how long a draft has been ready', async () => {
  serve([pullRequest(7, 100, null)]);
  render(<App />);

  const [row] = await findRows();
  if (!row) throw new Error('No row');
  expect(textIn(row, 'Open since')).toBe('4 days');
  expect(textIn(row, 'Ready since')).toBe('Draft');
});

test('shows ages under 48 hours in hours', async () => {
  serve([pullRequest(7, 100, 47)]);
  render(<App />);
  expect(await screen.findByRole('button', { name: '47 hours' })).toBeTruthy();
});

test('shows the exact date on hover, and on tap until the next tap', async () => {
  serve([{ ...pullRequest(7, 0, null), createdAt: '2026-03-05T12:00:00Z' }]);
  render(<App />);

  const age = await screen.findByRole('button', { name: /days$/ });
  expect(age.title).toContain('Mar 5, 2026');
  expect(screen.queryByText(/Mar 5, 2026/)).toBeNull();
  expect(age.getAttribute('aria-expanded')).toBe('false');

  fireEvent.click(age);
  expect(screen.getByText(/Mar 5, 2026/)).toBeTruthy();
  expect(age.getAttribute('aria-expanded')).toBe('true');

  fireEvent.click(age);
  expect(screen.queryByText(/Mar 5, 2026/)).toBeNull();
});

test('shows the pull request first that has been ready longest, and drafts last', async () => {
  serve([
    pullRequest(1, 300, null),
    pullRequest(2, 200, 5),
    pullRequest(3, 400, null),
    pullRequest(4, 100),
    pullRequest(5, 500, 50),
  ]);
  render(<App />);

  const links = (await findRows()).map((row) => within(row).getByRole('link').textContent);
  expect(links).toEqual([
    'Change 4 #4',
    'Change 5 #5',
    'Change 2 #2',
    'Change 3 #3',
    'Change 1 #1',
  ]);
});

const humanReview = (
  state: 'changes-requested' | 'approved' | 'commented',
  reviewers = ['ann'],
  outdated = false,
) => ({ state, reviewers, outdated });

test.each([
  [humanReview('changes-requested'), 'Changes requested'],
  [humanReview('approved'), 'Approved'],
  [humanReview('commented'), 'Commented'],
  [null, 'None'],
  [humanReview('approved', ['ann'], true), 'Approved, outdated'],
])('shows the human review %j as "%s"', async (review, text) => {
  serve([{ ...pullRequest(7, 49), humanReview: review }]);
  render(<App />);

  const [row] = await findRows();
  if (!row) throw new Error('No row');
  expect(textIn(row, 'Human review')).toBe(text);
});

test.each([
  [{ state: 'approved', outdated: false }, 'Approval'],
  [{ state: 'changes-recommended', outdated: false }, 'Changes recommended'],
  [{ state: 'human-review-required', outdated: false }, 'Human review required'],
  [{ state: 'unrecognized', outdated: false }, 'Unknown result'],
  [{ state: 'changes-recommended', outdated: true }, 'Changes recommended, outdated'],
  [null, ''],
] as const)('shows the Copilot review %j as "%s"', async (copilotReview, text) => {
  serve([{ ...pullRequest(7, 49), copilotReview }]);
  render(<App />);

  const [row] = await findRows();
  if (!row) throw new Error('No row');
  expect(textIn(row, 'Copilot review')).toBe(text);
});

test('sorts by Copilot review from what needs work to no review, and the other way round', async () => {
  const states = [
    'unrecognized',
    'approved',
    'human-review-required',
    'changes-recommended',
  ] as const;
  serve([
    pullRequest(5, 100),
    ...states.map((state, index) => ({
      ...pullRequest(index + 1, 200 + index),
      copilotReview: { state, outdated: false },
    })),
  ]);
  render(<App />);
  await findRows();

  fireEvent.click(screen.getByRole('button', { name: 'Copilot review' }));
  expect(await shownNumbers()).toEqual([4, 3, 2, 1, 5]);

  fireEvent.click(screen.getByRole('button', { name: 'Copilot review' }));
  expect(await shownNumbers()).toEqual([5, 1, 2, 3, 4]);
});

test('shows the names of the reviewers on hover, and on tap until the next tap', async () => {
  serve([{ ...pullRequest(7, 49), humanReview: humanReview('approved', ['ann', 'bob']) }]);
  render(<App />);

  const state = await screen.findByRole('button', { name: 'Approved' });
  expect(state.title).toBe('ann, bob');
  expect(screen.queryByText('ann, bob')).toBeNull();

  fireEvent.click(state);
  expect(screen.getByText('ann, bob')).toBeTruthy();
  expect(state.getAttribute('aria-expanded')).toBe('true');

  fireEvent.click(state);
  expect(screen.queryByText('ann, bob')).toBeNull();
});

const shownNumbers = async () =>
  (await findRows()).map((row) =>
    Number(/#(\d+)$/.exec(within(row).getByRole('link').textContent)?.[1]),
  );

test.each([
  ['Pull request', 'ascending', [2, 3, 1, 4]],
  ['Repository', 'ascending', [3, 1, 4, 2]],
  ['Open since', 'descending', [3, 1, 4, 2]],
  ['Ready since', 'descending', [1, 2, 4, 3]],
  ['Human review', 'ascending', [4, 2, 1, 3]],
])('sorts by "%s", first %s and then the other way round', async (heading, first, numbers) => {
  serve([
    {
      ...pullRequest(1, 300, 200),
      title: 'beta',
      repository: 'octo-org/b',
      humanReview: humanReview('commented'),
    },
    {
      ...pullRequest(2, 100, 90),
      title: 'Alpha',
      repository: 'octo-org/c',
      humanReview: humanReview('approved'),
    },
    { ...pullRequest(3, 400, 10), title: 'Alpine', repository: 'octo-org/A' },
    {
      ...pullRequest(4, 200, 50),
      title: 'Gamma',
      repository: 'octo-org/b',
      humanReview: humanReview('changes-requested'),
    },
  ]);
  render(<App />);
  const table = await findPullRequests();
  // Sorted by something else first, as one of the columns is the default.
  fireEvent.click(
    screen.getByRole('button', { name: heading === 'Repository' ? 'Open since' : 'Repository' }),
  );

  const button = screen.getByRole('button', { name: heading });
  const column = table.getByRole('columnheader', { name: heading });
  expect(column.getAttribute('aria-sort')).toBeNull();

  fireEvent.click(button);
  expect(await shownNumbers()).toEqual(numbers);
  expect(column.getAttribute('aria-sort')).toBe(first);

  fireEvent.click(button);
  // Pull requests 1 and 4 share a repository, so they stay oldest first.
  const reversed = heading === 'Repository' ? [2, 1, 4, 3] : numbers.toReversed();
  expect(await shownNumbers()).toEqual(reversed);
  expect(column.getAttribute('aria-sort')).toBe(first === 'ascending' ? 'descending' : 'ascending');
});

test('keeps the chosen order when newer data arrives', async () => {
  serve([pullRequest(1, 10), pullRequest(2, 30)]);
  render(<App />);
  await findRows();
  const button = screen.getByRole('button', { name: 'Open since' });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(await shownNumbers()).toEqual([1, 2]);

  serve([pullRequest(1, 10), pullRequest(2, 30), pullRequest(3, 20)]);
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));

  await waitFor(async () => {
    expect(await shownNumbers()).toEqual([1, 3, 2]);
  });
});

test('keeps drafts last if those ready for the shortest time come first', async () => {
  serve([
    pullRequest(1, 300, null),
    pullRequest(2, 200, 5),
    pullRequest(3, 400, null),
    pullRequest(4, 100),
  ]);
  render(<App />);
  await findRows();
  const column = screen.getByRole('columnheader', { name: 'Ready since' });
  expect(column.getAttribute('aria-sort')).toBe('descending');

  fireEvent.click(screen.getByRole('button', { name: 'Ready since' }));
  expect(await shownNumbers()).toEqual([2, 4, 3, 1]);
});

test('says so if there is no open pull request', async () => {
  serve([]);
  render(<App />);
  expect(await screen.findByText('No open pull requests')).toBeTruthy();
  expect(screen.queryByRole('table')).toBeNull();
});

test.each([
  ['missing', () => new Response('Not found', { status: 404 })],
  ['invalid', () => Response.json({ collectedAt: new Date(), pullRequests: [{}] })],
])('does not claim that there are no pull requests if the data is %s', async (_, respond) => {
  fetchMock.mockImplementation(() => Promise.resolve(respond()));
  render(<App />);
  expect((await screen.findByRole('alert')).textContent).toContain('could not be loaded');
  expect(screen.queryByText('No open pull requests')).toBeNull();
});

test.each([
  ['a list', [pullRequest(7, 49)]],
  ['an empty list', []],
])('shows when %s was collected and links to where it can be refreshed', async (_, list) => {
  fetchMock.mockImplementation(() =>
    Promise.resolve(Response.json({ collectedAt: '2026-03-05T12:00:00Z', pullRequests: list })),
  );
  render(<App />);

  expect(await screen.findByText(/^Collected Mar 5, 2026, \d/)).toBeTruthy();
  const link = screen.getByRole('link', { name: 'Refresh on GitHub' });
  // Any repository, so that the test still holds if this one is moved.
  expect(link.getAttribute('href')).toMatch(
    /^https:\/\/github\.com\/[^/]+\/[^/]+\/actions\/workflows\/site\.yml$/,
  );
});

test.each([
  ['a list', [pullRequest(7, 49)]],
  ['an empty list', []],
])('warns if %s is more than 24 hours old', async (_, list) => {
  serve(list, 24.1);
  render(<App />);
  await waitFor(() => {
    expect(queryOldDataWarning()).toBeTruthy();
  });
});

test('does not warn if the data is less than 24 hours old', async () => {
  serve([pullRequest(7, 49)], 23.9);
  render(<App />);
  await findRows();
  expect(queryOldDataWarning()).toBeNull();
});

test.each([
  ['loading newer data fails', 'online'],
  ['the device is offline', 'offline'],
])('warns when the user returns to old data and %s', async (_, connection) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  serve([pullRequest(7, 49)], 23);
  render(<App />);
  await findRows();

  fetchMock.mockImplementation(() => Promise.resolve(new Response('', { status: 503 })));
  window.dispatchEvent(new Event(connection));
  vi.setSystemTime(Date.now() + 2 * hour);
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));

  await waitFor(() => {
    expect(queryOldDataWarning()).toBeTruthy();
  });
  expect(await findRows()).toHaveLength(1);
});

test('warns while the page stays visible', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  serve([pullRequest(7, 49)], 23);
  render(<App />);
  await findRows();
  expect(queryOldDataWarning()).toBeNull();

  act(() => {
    vi.advanceTimersByTime(2 * hour);
  });

  expect(queryOldDataWarning()).toBeTruthy();
});

const inRepository = (repository: string, number: number, hoursOpen = 100) => ({
  ...pullRequest(number, hoursOpen),
  repository,
});

const twoRepositories = [
  inRepository('octo-org/tools', 1, 400),
  inRepository('octo-org/app', 2, 300),
  inRepository('octo-org/tools', 3, 200),
];

const findFilter = async () => {
  const summary = (await screen.findByText('Filter by repository')).closest('summary');
  const filter = summary?.closest('details');
  if (!summary || !filter) throw new Error('No filter');
  return { summary, filter };
};

async function openFilter() {
  const { summary, filter } = await findFilter();
  if (!filter.open) fireEvent.click(summary);
}

const findCheckbox = async (repository: string) => {
  await openFilter();
  return screen.findByRole<HTMLInputElement>('checkbox', { name: repository });
};

const click = (button: string) => {
  fireEvent.click(screen.getByRole('button', { name: button }));
};

test('lists every repository with its number of pull requests, all selected', async () => {
  serve(twoRepositories);
  render(<App />);

  await openFilter();
  const table = within(screen.getByRole('table', { name: 'Repositories' }));
  const rows = table.getAllByRole('row').slice(1);
  expect(
    rows.map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ),
  ).toEqual([
    ['octo-org/app', '1'],
    ['octo-org/tools', '2'],
  ]);
  for (const box of table.getAllByRole<HTMLInputElement>('checkbox')) {
    expect(box.checked).toBe(true);
  }
});

test('keeps the filter closed at first and tells how many repositories are selected', async () => {
  serve(twoRepositories);
  render(<App />);
  const { summary, filter } = await findFilter();
  expect(filter.open).toBe(false);
  expect(summary.textContent).toContain('All selected');

  fireEvent.click(await findCheckbox('octo-org/tools'));
  expect(filter.open).toBe(true);
  expect(summary.textContent).toContain('1 of 2 selected');

  reload();
  expect((await findFilter()).filter.open).toBe(false);
  expect((await findFilter()).summary.textContent).toContain('1 of 2 selected');
});

test('has a heading for the pull requests with the number of those shown', async () => {
  serve(twoRepositories);
  render(<App />);
  const heading = await screen.findByRole('heading', { level: 2, name: 'Pull requests' });
  expect(heading.parentElement?.textContent).toContain('3');

  fireEvent.click(await findCheckbox('octo-org/tools'));
  expect(heading.parentElement?.textContent).toContain('1');
});

test('hides the pull requests of a deselected repository until it is selected again', async () => {
  serve(twoRepositories);
  render(<App />);
  const tools = await findCheckbox('octo-org/tools');

  fireEvent.click(tools);
  expect(tools.checked).toBe(false);
  expect(await shownNumbers()).toEqual([2]);

  fireEvent.click(tools);
  expect(tools.checked).toBe(true);
  expect(await shownNumbers()).toEqual([1, 2, 3]);
});

test('says so if no repository is selected, and can select all again', async () => {
  serve(twoRepositories);
  render(<App />);
  const tools = await findCheckbox('octo-org/tools');
  // Exists before its text, as screen readers may miss a new element.
  const status = screen.getByRole('status');
  expect(status.textContent).toBe('');

  click('Select none');
  expect(status.textContent).toBe('No repository selected');
  expect(screen.queryByRole('table', { name: 'Pull requests' })).toBeNull();
  expect(tools.checked).toBe(false);

  click('Select all');
  expect(status.textContent).toBe('');
  expect(await shownNumbers()).toEqual([1, 2, 3]);
});

test('keeps the chosen order while no repository is selected', async () => {
  serve(twoRepositories);
  render(<App />);
  await openFilter();
  click('Open since');
  click('Open since');
  expect(await shownNumbers()).toEqual([3, 2, 1]);

  click('Select none');
  fireEvent.click(await findCheckbox('octo-org/tools'));

  expect(await shownNumbers()).toEqual([3, 1]);
});

/** Like a new visit in the same browser: only what the browser stores is kept. */
function reload() {
  cleanup();
  render(<App />);
}

test('keeps the selection after reloading the page', async () => {
  serve(twoRepositories);
  render(<App />);
  fireEvent.click(await findCheckbox('octo-org/tools'));

  reload();
  expect((await findCheckbox('octo-org/tools')).checked).toBe(false);
  expect(await shownNumbers()).toEqual([2]);

  click('Select all');
  reload();
  expect(await shownNumbers()).toEqual([1, 2, 3]);
});

test('selects a repository that appears later', async () => {
  serve(twoRepositories);
  render(<App />);
  await openFilter();
  click('Select none');

  serve([...twoRepositories, inRepository('octo-org/new', 4)]);
  reload();

  expect((await findCheckbox('octo-org/new')).checked).toBe(true);
  expect(await shownNumbers()).toEqual([4]);
});

test('remembers a deselected repository while it has no pull requests', async () => {
  serve(twoRepositories);
  render(<App />);
  fireEvent.click(await findCheckbox('octo-org/tools'));

  serve([inRepository('octo-org/app', 2)]);
  reload();
  expect((await findFilter()).summary.textContent).toContain('All selected');
  await openFilter();
  click('Select none');

  serve(twoRepositories);
  reload();
  expect((await findCheckbox('octo-org/tools')).checked).toBe(false);
});

test.each(['not JSON', '{"octo-org/tools":true}', '["octo-org/tools",1]'])(
  'selects all repositories if the stored selection is %s',
  async (stored) => {
    serve(twoRepositories);
    render(<App />);
    fireEvent.click(await findCheckbox('octo-org/tools'));
    const key = localStorage.key(0);
    if (key === null) throw new Error('Nothing stored');
    localStorage.setItem(key, stored);

    reload();
    expect(await shownNumbers()).toEqual([1, 2, 3]);
  },
);

test('the selection works without being stored if the browser blocks that', async () => {
  const block = () => {
    throw new DOMException('Blocked', 'SecurityError');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(block);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(block);
  serve(twoRepositories);
  render(<App />);

  fireEvent.click(await findCheckbox('octo-org/tools'));
  expect(await shownNumbers()).toEqual([2]);
});
