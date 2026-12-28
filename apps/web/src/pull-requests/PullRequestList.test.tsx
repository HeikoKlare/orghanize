// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { App } from '../App.tsx';
import { findPullRequests, findRows, pullRequest, serve, setSpace } from '../shared/test-page.ts';

const fullTitles = () => screen.getByRole('button', { name: 'Full titles' });
const headings = async () =>
  (await findPullRequests())
    .getAllByRole('columnheader')
    .map((heading) => heading.textContent.replace(/[↑↓]$/, ''));

beforeEach(() => {
  serve([
    { ...pullRequest(1, 100, 60), repository: 'octo-org/tools', repositoryIsFork: true },
    { ...pullRequest(2, 90, 50), repository: 'octo-org/.github' },
  ]);
});

test('shows the table where space is wide', async () => {
  setSpace(1152);
  render(<App />);
  await findRows();
  expect(screen.queryByRole('combobox', { name: 'Sort by' })).toBeNull();
  expect(fullTitles()).toBeTruthy();
});

test('the table has the repository after the title where space is wide', async () => {
  setSpace(1152);
  render(<App />);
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
  render(<App />);
  await findRows();

  const name = screen.getByRole('button', { name: 'Fork tools' });
  expect(name.title).toBe('octo-org/tools');
  expect(screen.queryByText('octo-org/tools', { ignore: 'label' })).toBeNull();
  fireEvent.click(name);
  expect(screen.getByText('octo-org/tools', { ignore: 'label' })).toBeTruthy();

  expect((await findPullRequests()).getByText('octo-org/.github')).toBeTruthy();
});

test('shows blocks where space is narrow', async () => {
  setSpace(1151);
  render(<App />);
  await findRows();
  expect(screen.getByRole('combobox', { name: 'Sort by' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Full titles' })).toBeNull();
});

test('adapts when the space changes, and keeps the order', async () => {
  setSpace(1152);
  render(<App />);
  await findRows();
  fireEvent.click(screen.getByRole('button', { name: 'Ready since' }));
  setSpace(600);
  expect((await screen.findByRole('button', { name: /^Order: / })).textContent).toContain(
    'Ascending',
  );
});

test('remembers whether titles are complete', async () => {
  setSpace(1152);
  const { unmount } = render(<App />);
  await findRows();
  expect(fullTitles().getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(fullTitles());
  expect(fullTitles().getAttribute('aria-pressed')).toBe('true');
  unmount();

  render(<App />);
  await findRows();
  expect(fullTitles().getAttribute('aria-pressed')).toBe('true');
});

test.each(['{', '"yes"', '1'])('shortens titles if %s is stored', async (value) => {
  localStorage.setItem('orghanize.fullTitles', value);
  setSpace(1152);
  render(<App />);
  await findRows();
  expect(fullTitles().getAttribute('aria-pressed')).toBe('false');
});

test('closes details when the space changes', async () => {
  setSpace(1151);
  render(<App />);
  const [row] = await findRows();
  if (!row) throw new Error('No row');
  for (const button of within(row).getAllByRole('button')) fireEvent.click(button);
  expect(screen.getAllByRole('button', { expanded: true }).length).toBeGreaterThan(1);

  setSpace(1152);
  expect(screen.queryAllByRole('button', { expanded: true })).toEqual([]);
});
