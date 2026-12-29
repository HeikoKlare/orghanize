import { execFileSync } from 'node:child_process';
import { expect } from '@playwright/test';
import { open, test } from './page.ts';

test('says that it is a preview and which commit it was built from, also with a closed menu', async ({
  page,
}) => {
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
  await open(page);

  const text = page.getByRole('banner').getByText('Preview');
  await expect(text).toHaveText(`Preview · Version ${commit.slice(0, 7)}`);
  await expect(text).toBeInViewport({ ratio: 1 });
});
