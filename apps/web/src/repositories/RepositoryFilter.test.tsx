// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { App } from '../App.tsx';
import { pullRequest, serve, shownNumbers } from '../shared/test-page.ts';
import { RepositoryFilter } from './RepositoryFilter.tsx';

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
  render(
    <RepositoryFilter pullRequests={twoRepositories} deselected={new Set()} onChange={vi.fn()} />,
  );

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
  expect(await shownNumbers()).toEqual([3, 2, 1]);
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
  expect(await shownNumbers()).toEqual([3, 2, 1]);
});

test('keeps the chosen order while no repository is selected', async () => {
  serve(twoRepositories);
  render(<App />);
  await openFilter();
  click('Open since');
  expect(await shownNumbers()).toEqual([1, 2, 3]);

  click('Select none');
  fireEvent.click(await findCheckbox('octo-org/tools'));

  expect(await shownNumbers()).toEqual([1, 3]);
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
  expect(await shownNumbers()).toEqual([3, 2, 1]);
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
    expect(await shownNumbers()).toEqual([3, 2, 1]);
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
