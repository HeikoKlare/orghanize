import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest';
import { fetchOpenPullRequests } from '../pull-requests.ts';
import { examples } from './copilot-review.examples.ts';

const endpoint = 'https://api.github.com/graphql';
const server = setupServer();
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const review = (login: string, state: string, change = {}) => ({
  author: { __typename: 'User', login },
  state,
  body: '',
  isCopilotCodeReview: false,
  submittedAt: '2026-12-06T12:00:00Z',
  commit: { oid: 'head' },
  ...change,
});
type Review = ReturnType<typeof review>;

const copilotReview = review('copilot-pull-request-reviewer', 'COMMENTED', {
  author: { __typename: 'Bot', login: 'copilot-pull-request-reviewer' },
  body: examples.approval,
  isCopilotCodeReview: true,
});

const repeat = (count: number, repeated: Review) => Array.from({ length: count }, () => repeated);
const replies = (count: number) => repeat(count, review('octocat', 'COMMENTED'));

interface GraphqlRequest {
  query: string;
  variables: { id?: string; before?: string };
}

/** Hands out the latest 100 reviews before the cursor, oldest first, as GitHub does. */
function pageOf(reviews: Review[], before?: string, totalCount = reviews.length) {
  const end = before === undefined ? reviews.length : Number(before);
  const start = Math.max(0, end - 100);
  return {
    totalCount,
    pageInfo: { hasPreviousPage: start > 0, startCursor: String(start) },
    nodes: reviews.slice(start, end),
  };
}

type Page = ReturnType<typeof pageOf>;

/**
 * Simulates pull requests with the given reviews, oldest first, and records the requests.
 * `change` alters each page of older reviews.
 */
function simulate(
  pullRequests: { reviews: Review[]; totalCount?: number; visibility?: string }[],
  change: (page: Page) => object = (page) => page,
) {
  const requests: GraphqlRequest[] = [];
  server.use(
    http.post<never, GraphqlRequest>(endpoint, async ({ request }) => {
      const { query, variables } = await request.json();
      requests.push({ query, variables });
      if (variables.id !== undefined) {
        const { reviews } = pullRequests[Number(variables.id)] ?? { reviews: [] };
        const page = pageOf(reviews, variables.before);
        return HttpResponse.json({ data: { node: { reviews: change(page) } } });
      }
      const nodes = pullRequests.map(({ reviews, totalCount, visibility = 'PUBLIC' }, index) => ({
        id: String(index),
        number: index,
        title: 'Change',
        url: `https://github.com/octo-org/tools/pull/${String(index)}`,
        createdAt: '2026-12-01T12:00:00Z',
        isDraft: false,
        timelineItems: { nodes: [] },
        headRefOid: 'head',
        author: { login: 'octocat' },
        reviews: pageOf(reviews, undefined, totalCount),
        repository: { nameWithOwner: 'octo-org/tools', visibility, isFork: false },
      }));
      const pageInfo = { hasNextPage: false, endCursor: null };
      return HttpResponse.json({
        data: { search: { issueCount: nodes.length, pageInfo, nodes } },
      });
    }),
  );
  return requests;
}

const collect = () => fetchOpenPullRequests('octocat', 'test-token');

test.each([98, 100, 350])('finds reviews that are older than %i replies', async (count) => {
  simulate([{ reviews: [copilotReview, review('ann', 'COMMENTED'), ...replies(count)] }]);

  const [pullRequest] = await collect();

  expect(pullRequest?.humanReview).toMatchObject({
    state: 'commented',
    reviewers: [{ name: 'ann', state: 'commented' }],
  });
  expect(pullRequest?.copilotReview).toMatchObject({ state: 'approved' });
});

test.each([
  ['APPROVED', 'approved'],
  ['CHANGES_REQUESTED', 'changes-requested'],
])('finds the review %s that is older than 100 others', async (state, expected) => {
  const older = review('ann', state);
  simulate([
    { reviews: [older, ...repeat(100, review('bob', 'COMMENTED'))] },
    { reviews: [older, ...repeat(100, review('bob', 'DISMISSED'))] },
  ]);

  const pullRequests = await collect();

  const ann = { name: 'ann', state: expected };
  const bob = { name: 'bob', state: 'commented' };
  expect(pullRequests.map(({ humanReview }) => humanReview)).toEqual([
    { state: expected, reviewers: [ann, bob], outdated: false },
    { state: expected, reviewers: [ann], outdated: false },
  ]);
});

test('keeps the reviews of several pull requests apart', async () => {
  simulate([
    { reviews: [review('ann', 'COMMENTED'), ...replies(100)] },
    { reviews: [review('bob', 'COMMENTED'), ...replies(100)] },
  ]);

  const pullRequests = await collect();

  const reviewers = pullRequests.map(({ humanReview }) => humanReview?.reviewers);
  expect(reviewers).toEqual([
    [{ name: 'ann', state: 'commented' }],
    [{ name: 'bob', state: 'commented' }],
  ]);
});

test('asks for older reviews only where there are some', async () => {
  const requests = simulate([{ reviews: replies(100) }, { reviews: replies(101) }]);

  await collect();

  const [, ...forOlderReviews] = requests.map(({ variables }) => variables);
  expect(forOlderReviews).toEqual([{ id: '1', before: '1' }]);
});

test('asks for the latest submitted reviews, then for those before them', async () => {
  const requests = simulate([{ reviews: replies(101) }]);

  await collect();

  const [latest, older] = requests.map(({ query }) => query);
  const states = 'states: [APPROVED, CHANGES_REQUESTED, COMMENTED, DISMISSED]';
  expect(latest).toMatch(/\.\.\.latestReviews\s/);
  expect(latest).toMatch(/on PullRequest \{\s+id\s/);
  expect(latest).toContain(`reviews(${states}, last: 100)`);
  expect(older).toContain('node(id: $id)');
  expect(older).toContain(`reviews(${states}, last: 100, before: $before)`);
  for (const query of [latest, older]) {
    expect(query).toMatch(/\btotalCount\s+pageInfo \{ hasPreviousPage startCursor \}/);
  }
});

test('does not ask for reviews in repositories that are not public', async () => {
  const requests = simulate([{ reviews: replies(101), visibility: 'PRIVATE' }]);

  expect(await collect()).toEqual([]);
  expect(requests).toHaveLength(1);
});

test('accepts a review that is submitted during the collection', async () => {
  simulate([{ reviews: replies(150) }], (page) => ({ ...page, totalCount: 151 }));

  expect(await collect()).toHaveLength(1);
});

test('fails if GitHub returns fewer reviews than it counted', async () => {
  simulate([{ reviews: replies(150) }], (page) => ({ ...page, nodes: page.nodes.slice(1) }));

  await expect(collect()).rejects.toThrow('149 of 150 reviews');

  simulate([{ reviews: replies(2), totalCount: 3 }]);

  await expect(collect()).rejects.toThrow('2 of 3 reviews');
});

test('fails if GitHub announces older reviews but does not say which', async () => {
  simulate([{ reviews: replies(250) }], (page) => ({
    ...page,
    pageInfo: { hasPreviousPage: true, startCursor: null },
  }));

  await expect(collect()).rejects.toThrow('older reviews');
});
