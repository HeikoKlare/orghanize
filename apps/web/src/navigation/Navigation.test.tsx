// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../App.tsx';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() =>
      Promise.resolve(Response.json({ collectedAt: new Date(), pullRequests: [] })),
    ),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const panel = () => within(screen.getByRole('navigation', { name: 'Pages' }));
const menuButton = () => screen.getByRole('button', { name: 'Menu' });
const isOpen = () => menuButton().getAttribute('aria-expanded') === 'true';

test('offers the pages and marks the overview as the current one', () => {
  render(<App />);
  expect(
    panel()
      .getAllByRole('link')
      .map((link) => link.textContent),
  ).toEqual(['Overview', 'Notifications Later', 'Configuration Later']);

  const overview = panel().getByRole('link', { name: 'Overview' });
  expect(overview.getAttribute('aria-current')).toBe('page');
  const target = overview.getAttribute('href')?.replace(/^#/, '') ?? '';
  expect(document.getElementById(target)).toBe(screen.getByRole('main'));
});

test.each(['Notifications', 'Configuration'])('shows "%s" as not available yet', (name) => {
  render(<App />);
  const entry = panel().getByRole('link', { name: `${name} Later` });
  expect(entry.getAttribute('aria-disabled')).toBe('true');
  expect(entry.getAttribute('href')).toBeNull();
  expect(entry.tabIndex).toBe(-1);
  expect(entry.getAttribute('aria-current')).toBeNull();
});

test('opens and closes the menu with its button', () => {
  render(<App />);
  expect(isOpen()).toBe(false);

  fireEvent.click(menuButton());
  expect(isOpen()).toBe(true);

  fireEvent.click(menuButton());
  expect(isOpen()).toBe(false);
});

test('closes the menu when a page is chosen, but not by a page that is not available', () => {
  render(<App />);
  fireEvent.click(menuButton());

  fireEvent.click(panel().getByRole('link', { name: 'Configuration Later' }));
  expect(isOpen()).toBe(true);

  fireEvent.click(panel().getByRole('link', { name: 'Overview' }));
  expect(isOpen()).toBe(false);
});

test('closes the menu with Escape and returns to its button', () => {
  render(<App />);
  fireEvent.click(menuButton());
  const overview = panel().getByRole('link', { name: 'Overview' });
  overview.focus();

  fireEvent.keyDown(overview, { key: 'a' });
  expect(isOpen()).toBe(true);

  fireEvent.keyDown(overview, { key: 'Escape' });
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(menuButton());
});
