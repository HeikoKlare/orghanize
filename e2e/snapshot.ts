import type { Snapshot } from '@orghanize/core';

export const ago = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const pullRequest = (
  repository: string,
  number: number,
  title: string,
  createdAt: string,
  readySince: string | null = createdAt,
) => ({
  repository,
  number,
  title,
  url: `https://github.com/${repository}/pull/${String(number)}`,
  createdAt,
  readySince,
  humanReview: null,
});

/** Invented pull requests, including texts that are hard to display. */
export const testSnapshot: Snapshot = {
  collectedAt: ago(0.5),
  pullRequests: [
    pullRequest('octo-org/tools', 7, 'Add a list of open pull requests', ago(47.5), ago(3.5)),
    pullRequest('octo-org/tools', 12, 'Fix typo', ago(1.5), null),
    pullRequest(
      'an-organization-with-a-long-name/a-repository.with.an.even.longer.name-and-more',
      123456,
      'Replace AbstractSingletonProxyFactoryBeanConfigurationInitializerRegistrationStrategy',
      ago(400 * 24),
      ago(120 * 24),
    ),
    pullRequest(
      'octocat/hello-world',
      1347,
      'Explain in the documentation how the configuration of several instances works together, including the order in which it is read',
      '2026-03-05T12:00:00Z',
    ),
    pullRequest('octocat/hello-world', 1350, '<img src=x onerror=alert(1)> & "quotes"', ago(49)),
  ],
};
