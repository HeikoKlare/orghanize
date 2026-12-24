import { chmodSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { GenericContainer, Wait } from 'testcontainers';
import { afterAll, beforeAll, expect, test } from 'vitest';

const data = mkdtempSync(path.join(tmpdir(), 'orghanize-'));
let versions: { one: GenericContainer; two: GenericContainer };

function build(version: string) {
  return GenericContainer.fromDockerfile(path.join(import.meta.dirname, '..'))
    .withBuildArgs({ VERSION: version })
    .build();
}

beforeAll(async () => {
  chmodSync(data, 0o777); // the server runs as another user
  versions = { one: await build('one'), two: await build('two') };
});
afterAll(() => {
  rmSync(data, { recursive: true });
});

/** Runs a version of the image, with the shared data or with a new volume of its own. */
async function start(version: keyof typeof versions, volume: 'shared' | 'new' = 'shared') {
  const container = await versions[version]
    .withBindMounts(volume === 'shared' ? [{ source: data, target: '/data' }] : [])
    .withExposedPorts(8080)
    .withWaitStrategy(Wait.forHealthCheck())
    .start();
  const url = `http://${container.getHost()}:${String(container.getMappedPort(8080))}`;
  return { container, url };
}

test('runs without root and stops before Docker has to kill it', async () => {
  const { container } = await start('one', 'new');
  expect((await container.exec(['id', '-u'])).output.trim()).toBe('1000');

  const before = Date.now();
  await container.stop({ timeout: 10_000 });
  expect(Date.now() - before).toBeLessThan(5_000);
});

test('keeps the counter after an update and after going back', async () => {
  const old = await start('one');
  await fetch(`${old.url}/count`, { method: 'POST' });
  await old.container.stop();

  for (const version of ['two', 'one'] as const) {
    const { container, url } = await start(version);
    const page = await (await fetch(url)).text();
    await container.stop();
    expect(page).toContain(`Version: ${version}<`);
    expect(page).toContain('<output>1</output>');
  }
});
