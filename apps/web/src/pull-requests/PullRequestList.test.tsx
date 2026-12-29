// @vitest-environment jsdom
import type { PullRequest } from '@orghanize/core';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import {
  findPullRequests,
  findRows,
  pullRequest,
  setSpace,
  shownNumbers,
} from '../shared/test-page.ts';
import { PullRequestList } from './PullRequestList.tsx';

const viewButton = (name: 'List' | 'Table') => screen.getByRole('button', { name });
const fullTitles = () => screen.getByRole('button', { name: 'Full titles' });
const headings = async () =>
  (await findPullRequests())
    .getAllByRole('columnheader')
    .map((heading) => heading.textContent.replace(/[↑↓]$/, ''));

const twoPullRequests = () => [
  { ...pullRequest(1, 100, 50), repository: 'octo-org/tools', repositoryIsFork: true },
  { ...pullRequest(2, 90, 60), repository: 'octo-org/.github' },
];

const renderList = (pullRequests: PullRequest[] = twoPullRequests()) =>
  render(<PullRequestList pullRequests={pullRequests} now={new Date()} />);

test('shows the list at first where space is narrow, and the table when chosen', async () => {
  setSpace(1151);
  renderList();
  await findRows();
  expect(viewButton('List').getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('combobox', { name: 'Sort by' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Full titles' })).toBeNull();

  fireEvent.click(viewButton('Table'));
  expect(viewButton('Table').getAttribute('aria-pressed')).toBe('true');
  expect(screen.queryByRole('combobox', { name: 'Sort by' })).toBeNull();
  expect(fullTitles().getAttribute('aria-pressed')).toBe('false');
});

test('always shows the table where space is wide', async () => {
  setSpace(1152);
  renderList();
  await findRows();
  expect(screen.queryByRole('button', { name: 'List' })).toBeNull();
  expect(screen.queryByRole('combobox', { name: 'Sort by' })).toBeNull();
  expect(fullTitles()).toBeTruthy();
});

test('adapts when the space changes', async () => {
  setSpace(1152);
  renderList();
  await findRows();
  setSpace(600);
  expect(await screen.findByRole('button', { name: 'List' })).toBeTruthy();
});

test('the table has the repository last and short headings where space is narrow', async () => {
  setSpace(600);
  renderList();
  await findRows();
  fireEvent.click(viewButton('Table'));
  expect(await headings()).toEqual([
    'Pull request',
    'Open',
    'Ready',
    'Human review',
    'Copilot review',
    'Repository',
  ]);
  const [row] = await findRows();
  if (!row) throw new Error('No row');
  const cells = within(row).getAllByRole('cell');
  expect(cells.at(-1)?.textContent).toContain('tools');
  expect(cells[1]?.textContent).toBe('4 days');
  // The small name below the title is there for the eye only.
  expect(cells[0]?.textContent).toContain('tools');
  expect(within(row).getAllByRole('img', { name: 'Fork' })).toHaveLength(1);
});

test('the table has the repository after the title where space is wide', async () => {
  setSpace(1152);
  renderList();
  await findRows();
  expect(await headings()).toEqual([
    'Pull request',
    'Repository',
    'Open since',
    'Ready since',
    'Human review',
    'Copilot review',
  ]);
  const [row] = await findRows();
  if (!row) throw new Error('No row');
  const cells = within(row).getAllByRole('cell');
  expect(cells[0]?.textContent).toBe('Change 1 #1');
  expect(cells[1]?.textContent).toContain('tools');
});

test('the table shortens repositories and offers the full name', async () => {
  setSpace(1152);
  renderList();
  await findRows();

  const name = screen.getByRole('button', { name: 'Fork tools' });
  expect(name.title).toBe('octo-org/tools');
  expect(screen.queryByText('octo-org/tools', { ignore: 'label' })).toBeNull();
  fireEvent.click(name);
  expect(screen.getByText('octo-org/tools', { ignore: 'label' })).toBeTruthy();

  expect((await findPullRequests()).getByText('octo-org/.github')).toBeTruthy();
});

test('remembers both choices', async () => {
  setSpace(600);
  const { unmount } = renderList();
  await findRows();
  fireEvent.click(viewButton('Table'));
  fireEvent.click(fullTitles());
  expect(fullTitles().getAttribute('aria-pressed')).toBe('true');
  unmount();

  renderList();
  await findRows();
  expect(viewButton('Table').getAttribute('aria-pressed')).toBe('true');
  expect(fullTitles().getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(viewButton('List'));
  expect(screen.getByRole('combobox', { name: 'Sort by' })).toBeTruthy();
});

test.each(['{', '"cards"', '1'])(
  'starts with the list if %s is stored as the view',
  async (value) => {
    localStorage.setItem('orghanize.view', value);
    setSpace(600);
    renderList();
    await findRows();
    expect(viewButton('List').getAttribute('aria-pressed')).toBe('true');
  },
);

test('keeps the order when the view changes', async () => {
  setSpace(600);
  renderList();
  await findRows();
  fireEvent.click(screen.getByRole('button', { name: /^Order: / }));
  fireEvent.click(viewButton('Table'));
  const [first] = await findRows();
  expect(first?.textContent).toContain('#2');
  const ready = (await findPullRequests()).getByRole('columnheader', { name: 'Ready' });
  expect(ready.getAttribute('aria-sort')).toBe('descending');
});

test.each(['{', '"yes"', '1'])('shortens titles if %s is stored', async (value) => {
  localStorage.setItem('orghanize.fullTitles', value);
  setSpace(1152);
  renderList();
  await findRows();
  expect(fullTitles().getAttribute('aria-pressed')).toBe('false');
});

test('closes details when the space changes', async () => {
  setSpace(1151);
  renderList();
  const [row] = await findRows();
  if (!row) throw new Error('No row');
  for (const button of within(row).getAllByRole('button')) fireEvent.click(button);
  expect(screen.getAllByRole('button', { expanded: true }).length).toBeGreaterThan(1);

  setSpace(1152);
  expect(screen.queryAllByRole('button', { expanded: true })).toEqual([]);
});

test('sorts repositories by the name that is shown', async () => {
  setSpace(1151);
  renderList([
    { ...pullRequest(1, 100), repository: 'a-owner/zeta' },
    { ...pullRequest(2, 90), repository: 'z-owner/alpha' },
    { ...pullRequest(3, 80), repository: 'b-owner/alpha' },
    { ...pullRequest(4, 70), repository: 'z-owner/alpha' },
  ]);
  await findRows();
  fireEvent.click(viewButton('Table'));
  fireEvent.click(screen.getByRole('button', { name: 'Repository' }));
  // Repositories with the same name stay together.
  expect(await shownNumbers()).toEqual([3, 4, 2, 1]);

  fireEvent.click(viewButton('List'));
  expect(await shownNumbers()).toEqual([1, 3, 4, 2]);
});
