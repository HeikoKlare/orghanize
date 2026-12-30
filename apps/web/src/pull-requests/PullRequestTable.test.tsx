// @vitest-environment jsdom
import type { PullRequest } from '@orghanize/core';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { App } from '../App.tsx';
import {
  findPullRequests,
  findRows,
  noon,
  pullRequest,
  serve,
  shownNumbers,
} from '../shared/test-page.ts';
import type { Layout } from './layout.ts';
import { PullRequestTable } from './PullRequestTable.tsx';

function renderTable(pullRequests: PullRequest[], layout: Layout = 'blocks') {
  render(
    <PullRequestTable
      pullRequests={pullRequests}
      now={new Date()}
      layout={layout}
      fullTitles={false}
    />,
  );
}

/** The text below a column heading, wherever that column is. */
function textIn(row: HTMLElement, heading: string) {
  const table = within(screen.getByRole('table', { name: 'Pull requests' }));
  const headings = table.getAllByRole('columnheader');
  const index = headings.indexOf(table.getByRole('columnheader', { name: heading }));
  return within(row).getAllByRole('cell')[index]?.textContent;
}

test('shows title, number, repository and ages, linked to GitHub', async () => {
  renderTable([pullRequest(7, 100, 49)]);

  const [row] = await findRows();
  if (!row) throw new Error('No row');
  const link = within(row).getByRole('link', { name: 'Change 7 #7' });
  expect(link.getAttribute('href')).toBe('https://github.com/octo-org/tools/pull/7');
  expect(textIn(row, 'Repository')).toBe('octo-org/tools');
  expect(textIn(row, 'Open since')).toBe('4 days');
  expect(textIn(row, 'Ready since')).toBe('2 days');
});

test('marks repositories that are forks', async () => {
  renderTable([pullRequest(1, 10), { ...pullRequest(2, 20), repositoryIsFork: true }]);

  const [original, fork] = await findRows();
  if (!original || !fork) throw new Error('No rows');
  expect(within(original).queryByRole('img', { name: 'Fork' })).toBeNull();
  expect(within(fork).getByRole('img', { name: 'Fork' })).toBeTruthy();
  expect(textIn(fork, 'Repository')).toBe(' octo-org/tools');
});

test('shows "Draft" instead of how long a draft has been ready', async () => {
  renderTable([pullRequest(7, 100, null)]);

  const [row] = await findRows();
  if (!row) throw new Error('No row');
  expect(textIn(row, 'Open since')).toBe('4 days');
  expect(textIn(row, 'Ready since')).toBe('Draft');
});

test('shows ages under 48 hours in hours', async () => {
  renderTable([pullRequest(7, 100, 47)]);
  expect(await screen.findByRole('button', { name: '47 hours' })).toBeTruthy();
});

test('shows the exact date on hover, and on tap until the next tap', async () => {
  renderTable([{ ...pullRequest(7, 0, null), createdAt: noon('2026-03-05') }]);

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

const humanReview = (state: 'changes-requested' | 'approved' | 'commented', outdated = false) => ({
  state,
  reviewers: [{ name: 'ann', state }],
  outdated,
});

test.each([
  [humanReview('changes-requested'), 'Changes requested'],
  [humanReview('approved'), 'Approved'],
  [humanReview('commented'), 'Commented'],
  [null, 'None'],
  [humanReview('approved', true), 'Approved outdated'],
])('shows the human review %j as "%s"', async (review, text) => {
  renderTable([{ ...pullRequest(7, 49), humanReview: review }]);

  const [row] = await findRows();
  if (!row) throw new Error('No row');
  expect(textIn(row, 'Human review')).toBe(text);
});

test.each([
  [{ state: 'approved', outdated: false }, 'Approval'],
  [{ state: 'changes-recommended', outdated: false }, 'Changes recommended'],
  [{ state: 'human-review-required', outdated: false }, 'Human review required'],
  [{ state: 'unrecognized', outdated: false }, 'Unknown result'],
  [{ state: 'changes-recommended', outdated: true }, 'Changes recommended outdated'],
  [null, ''],
] as const)('shows the Copilot review %j as "%s"', async (copilotReview, text) => {
  renderTable([{ ...pullRequest(7, 49), copilotReview }]);

  const [row] = await findRows();
  if (!row) throw new Error('No row');
  expect(textIn(row, 'Copilot review')).toBe(text);
});

test('sorts by Copilot review from what needs work, always with no review last', async () => {
  const states = [
    'unrecognized',
    'approved',
    'human-review-required',
    'changes-recommended',
  ] as const;
  renderTable([
    pullRequest(5, 100),
    ...states.map((state, index) => ({
      ...pullRequest(index + 1, 200 + index),
      copilotReview: { state, outdated: false },
    })),
  ]);
  await findRows();

  fireEvent.click(screen.getByRole('button', { name: 'Copilot review' }));
  expect(await shownNumbers()).toEqual([4, 3, 2, 1, 5]);

  fireEvent.click(screen.getByRole('button', { name: 'Copilot review' }));
  expect(await shownNumbers()).toEqual([1, 2, 3, 4, 5]);
});

test('shows what each reviewer said on hover, and on tap until the next tap', async () => {
  const reviewers = [
    { name: 'bob', state: 'changes-requested' },
    { name: 'ann', state: 'approved' },
    { name: 'cem', state: 'commented' },
  ] as const;
  renderTable([
    {
      ...pullRequest(7, 49),
      humanReview: { state: 'changes-requested', reviewers: [...reviewers], outdated: false },
    },
  ]);

  const state = await screen.findByRole('button', { name: 'Changes requested' });
  // One line each. The search for text ignores line breaks.
  expect(state.title).toBe('bob: Changes requested\nann: Approved\ncem: Commented');
  const details = 'bob: Changes requested ann: Approved cem: Commented';
  expect(screen.queryByText(details)).toBeNull();

  fireEvent.click(state);
  expect(screen.getByText(details)).toBeTruthy();
  expect(state.getAttribute('aria-expanded')).toBe('true');

  fireEvent.click(state);
  expect(screen.queryByText(details)).toBeNull();
});

test.each([
  ['Pull request', 'ascending', [2, 3, 1, 4], [4, 1, 3, 2]],
  ['Repository', 'ascending', [3, 4, 1, 2], [2, 4, 1, 3]],
  ['Open since', 'descending', [3, 1, 4, 2], [2, 4, 1, 3]],
  ['Ready since', 'ascending', [3, 4, 2, 1], [1, 2, 4, 3]],
  ['Human review', 'ascending', [4, 2, 1, 3], [1, 2, 4, 3]],
])(
  'sorts by "%s", first %s and then the other way round',
  async (heading, first, numbers, reversed) => {
    renderTable([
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
    expect(await shownNumbers()).toEqual(reversed);
    expect(column.getAttribute('aria-sort')).toBe(
      first === 'ascending' ? 'descending' : 'ascending',
    );
  },
);

// Renders the whole app, as the newer data comes from the server.
test('keeps the chosen order when newer data arrives', async () => {
  serve([pullRequest(1, 10), pullRequest(2, 30)]);
  render(<App />);
  await findRows();
  fireEvent.click(screen.getByRole('button', { name: 'Open since' }));
  expect(await shownNumbers()).toEqual([2, 1]);

  serve([pullRequest(1, 10), pullRequest(2, 30), pullRequest(3, 20)]);
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));

  await waitFor(async () => {
    expect(await shownNumbers()).toEqual([2, 3, 1]);
  });
});

describe.each([
  ['list', 'blocks'],
  ['table', 'wide-table'],
] as const)('in the %s', (_, layout) => {
  test('opens with the newest drafts, then those ready for the shortest time', async () => {
    renderTable(
      [
        pullRequest(1, 300, null),
        pullRequest(2, 200, 5),
        pullRequest(3, 250, null),
        pullRequest(4, 100),
        pullRequest(5, 500, 50),
      ],
      layout,
    );

    expect(await shownNumbers()).toEqual([3, 1, 2, 5, 4]);
    const column = screen.getByRole('columnheader', { name: 'Ready since' });
    expect(column.getAttribute('aria-sort')).toBe('ascending');
  });

  test.each(['Human review', 'Copilot review', 'Repository'])(
    'keeps the order of the opened page for those equal in "%s", in both directions',
    async (heading) => {
      const reviewed = {
        humanReview: humanReview('approved'),
        copilotReview: { state: 'approved', outdated: false },
        repository: 'octo-org/a',
      } as const;
      renderTable(
        [
          { ...pullRequest(1, 300, 50), ...reviewed },
          pullRequest(2, 400, null),
          { ...pullRequest(3, 200, 60), ...reviewed },
          pullRequest(4, 100, 90),
          { ...pullRequest(5, 500, null), ...reviewed },
          pullRequest(6, 600, 20),
        ],
        layout,
      );
      await findRows();

      fireEvent.click(screen.getByRole('button', { name: heading }));
      expect(await shownNumbers()).toEqual([5, 1, 3, 2, 6, 4]);

      fireEvent.click(screen.getByRole('button', { name: heading }));
      // Without a review they come last in both directions.
      expect(await shownNumbers()).toEqual(
        heading === 'Repository' ? [2, 6, 4, 5, 1, 3] : [5, 1, 3, 2, 6, 4],
      );
    },
  );

  test('reversing "Ready since" shows exactly the opposite order', async () => {
    renderTable(
      [
        pullRequest(1, 300, null),
        pullRequest(2, 200, 5),
        pullRequest(3, 250, null),
        pullRequest(4, 100),
        pullRequest(5, 500, 50),
      ],
      layout,
    );
    expect(await shownNumbers()).toEqual([3, 1, 2, 5, 4]);

    fireEvent.click(screen.getByRole('button', { name: 'Ready since' }));
    expect(await shownNumbers()).toEqual([4, 5, 2, 1, 3]);
    const column = screen.getByRole('columnheader', { name: 'Ready since' });
    expect(column.getAttribute('aria-sort')).toBe('descending');
  });
});

const sortField = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Sort by' });

const choose = (name: string) => {
  const option = within(sortField()).getByRole<HTMLOptionElement>('option', { name });
  fireEvent.change(sortField(), { target: { value: option.value } });
};

const directionButton = () => screen.getByRole('button', { name: /^Order: / });

test('offers all columns in a field for sorting, and shows the current order', async () => {
  renderTable([pullRequest(1, 10)]);
  const table = await findPullRequests();

  const options = within(sortField()).getAllByRole('option');
  expect(options.map((option) => option.textContent)).toEqual(
    table.getAllByRole('columnheader').map((heading) => heading.textContent.replace(/[↑↓]$/, '')),
  );
  expect(sortField().selectedOptions[0]?.textContent).toBe('Ready since');
  expect(directionButton().textContent).toContain('Ascending');
});

test('sorts by the chosen column, starting with the same direction as its heading', async () => {
  renderTable([
    { ...pullRequest(1, 300, 10), title: 'beta' },
    { ...pullRequest(2, 100, 90), title: 'Alpha' },
    { ...pullRequest(3, 200, 50), title: 'Gamma' },
  ]);
  await findRows();

  choose('Pull request');
  expect(await shownNumbers()).toEqual([2, 1, 3]);
  expect(directionButton().textContent).toContain('Ascending');

  choose('Open since');
  expect(await shownNumbers()).toEqual([1, 3, 2]);
  expect(directionButton().textContent).toContain('Descending');

  choose('Ready since');
  expect(await shownNumbers()).toEqual([1, 3, 2]);
  expect(directionButton().textContent).toContain('Ascending');
});

test('reverses the order with the button next to the field', async () => {
  renderTable([pullRequest(1, 300), pullRequest(2, 100), pullRequest(3, 200)]);
  await findRows();

  fireEvent.click(directionButton());
  expect(await shownNumbers()).toEqual([1, 3, 2]);
  expect(directionButton().textContent).toContain('Descending');
  expect(sortField().selectedOptions[0]?.textContent).toBe('Ready since');

  fireEvent.click(directionButton());
  expect(await shownNumbers()).toEqual([2, 3, 1]);
  expect(directionButton().textContent).toContain('Ascending');
});

test('the field follows the headings of the table', async () => {
  renderTable([pullRequest(1, 10)]);
  await findRows();

  fireEvent.click(screen.getByRole('button', { name: 'Repository' }));
  expect(sortField().selectedOptions[0]?.textContent).toBe('Repository');
  expect(directionButton().textContent).toContain('Ascending');
});
