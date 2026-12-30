import type {
  CopilotReviewSummary,
  HumanReviewSummary,
  PullRequestSnapshot,
} from '@orghanize/core';

export const ago = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const pullRequest = (
  repository: string,
  number: number,
  title: string,
  createdAt: string,
  readySince: string | null = createdAt,
  humanReview: HumanReviewSummary | null = null,
  copilotReview: CopilotReviewSummary | null = null,
) => ({
  repository,
  repositoryIsFork: repository.startsWith('octocat/'),
  number,
  title,
  url: `https://github.com/${repository}/pull/${String(number)}`,
  createdAt,
  readySince,
  humanReview,
  copilotReview,
});

/** Invented pull requests, including texts that are hard to display. */
export const testSnapshot: PullRequestSnapshot = {
  collectedAt: ago(0.5),
  pullRequests: [
    pullRequest(
      'octo-org/tools',
      7,
      'Add a list of open pull requests',
      ago(47.5),
      ago(3.5),
      {
        state: 'approved',
        reviewers: [
          { name: 'octocat', state: 'approved' },
          { name: 'hubot-the-human', state: 'commented' },
        ],
        outdated: false,
      },
      { state: 'approved', outdated: false },
    ),
    pullRequest('octo-org/tools', 12, 'Fix typo', ago(1.5), null),
    pullRequest(
      'an-organization-with-a-long-name/a-repository.with.an.even.longer.name-and-more',
      123456,
      'Replace AbstractSingletonProxyFactoryBeanConfigurationInitializerRegistrationStrategy',
      ago(400 * 24),
      ago(120 * 24),
      {
        state: 'changes-requested',
        reviewers: [
          { name: 'areviewernamethatisexactly39letterslong', state: 'changes-requested' },
          { name: 'octocat', state: 'approved' },
          { name: 'monalisa', state: 'commented' },
        ],
        outdated: true,
      },
      { state: 'human-review-required', outdated: true },
    ),
    pullRequest(
      'octocat/hello-world',
      1347,
      'Explain in the documentation how the configuration of several instances works together, including the order in which it is read',
      // Noon where the test runs, as the page shows local dates.
      new Date('2026-03-05T12:00').toISOString(),
      undefined,
      null,
      { state: 'changes-recommended', outdated: false },
    ),
    pullRequest(
      'octocat/hello-world',
      1350,
      '<img src=x onerror=alert(1)> & "quotes"',
      ago(49),
      ago(49),
      { state: 'commented', reviewers: [{ name: 'monalisa', state: 'commented' }], outdated: true },
      { state: 'unrecognized', outdated: false },
    ),
  ],
};
