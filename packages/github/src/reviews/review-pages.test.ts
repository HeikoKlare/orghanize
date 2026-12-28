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
  variables: { id?: string; states?: string[]; before?: string };
}

/** Hands out the latest 100 matching reviews before the cursor, oldest first, as GitHub does. */
function pageOf(reviews: Review[], states: string[], before?: string) {
  const matching = reviews.filter(({ state }) => states.includes(state));
  const end = before === undefined ? matching.length : Number(before);
  const start = Math.max(0, end - 100);
  return {
    totalCount: matching.length,
    pageInfo: { hasPreviousPage: start > 0, startCursor: String(start) },
    nodes: matching.slice(start, end),
  };
}

type Page = ReturnType<typeof pageOf>;

/**
 * Simulates pull requests with the given reviews, oldest first, and records the requests for
 * further reviews. `change` alters each of those further pages.
 */
function simulate(
  pullRequests: { reviews: Review[]; visibility?: string }[],
  change: (page: Page) => object = (page) => page,
) {
  const furtherRequests: GraphqlRequest[] = [];
  server.use(
    http.post<never, GraphqlRequest>(endpoint, async ({ request }) => {
      const { query, variables } = await request.json();
      if (variables.id !== undefined) {
        furtherRequests.push({ query, variables });
        const { reviews } = pullRequests[Number(variables.id)] ?? { reviews: [] };
        const page = pageOf(reviews, variables.states ?? [], variables.before);
        return HttpResponse.json({ data: { node: { reviews: change(page) } } });
      }
      const nodes = pullRequests.map(({ reviews, visibility = 'PUBLIC' }, index) => ({
        id: String(index),
        number: index,
        title: 'Change',
        url: `https://github.com/octo-org/tools/pull/${String(index)}`,
        createdAt: '2026-12-01T12:00:00Z',
        isDraft: false,
        timelineItems: { nodes: [] },
        headRefOid: 'head',
        author: { login: 'octocat' },
        opinions: pageOf(reviews, ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED']),
        comments: pageOf(reviews, ['COMMENTED']),
        repository: { nameWithOwner: 'octo-org/tools', visibility, isFork: false },
      }));
      const pageInfo = { hasNextPage: false, endCursor: null };
      return HttpResponse.json({
        data: { search: { issueCount: nodes.length, pageInfo, nodes } },
      });
    }),
  );
  return furtherRequests;
}

const collect = () => fetchOpenPullRequests('octocat', 'test-token');

test.each([98, 100, 350])('finds reviews that are older than %i replies', async (count) => {
  simulate([{ reviews: [copilotReview, review('ann', 'COMMENTED'), ...replies(count)] }]);

  const [pullRequest] = await collect();

  expect(pullRequest?.humanReview).toMatchObject({ state: 'commented', reviewers: ['ann'] });
  expect(pullRequest?.copilotReview).toMatchObject({ state: 'approved' });
});

test.each([
  ['APPROVED', 'approved'],
  ['CHANGES_REQUESTED', 'changes-requested'],
])('finds the review %s that is older than 100 others', async (state, expected) => {
  const dismissed = repeat(100, review('bob', 'DISMISSED'));
  simulate([{ reviews: [review('ann', state), ...dismissed] }]);

  const [pullRequest] = await collect();

  expect(pullRequest?.humanReview).toMatchObject({ state: expected, reviewers: ['ann'] });
});

test('keeps the reviews of several pull requests apart', async () => {
  simulate([
    { reviews: [review('ann', 'COMMENTED'), ...replies(100)] },
    { reviews: [review('bob', 'COMMENTED'), ...replies(100)] },
  ]);

  const pullRequests = await collect();

  const reviewers = pullRequests.map(({ humanReview }) => humanReview?.reviewers);
  expect(reviewers).toEqual([['ann'], ['bob']]);
});

test('asks for older reviews only where there are some', async () => {
  const furtherRequests = simulate([
    { reviews: [...replies(100), ...repeat(100, review('ann', 'APPROVED'))] },
    { reviews: replies(101) },
  ]);

  await collect();

  expect(furtherRequests.map(({ variables }) => variables)).toEqual([
    { id: '1', states: ['COMMENTED'], before: '1' },
  ]);
});

test('the query for older reviews uses the cursor and asks how to continue', async () => {
  const furtherRequests = simulate([{ reviews: replies(101) }]);

  await collect();

  const query = furtherRequests[0]?.query;
  expect(query).toContain('node(id: $id)');
  expect(query).toContain('reviews(states: $states, last: 100, before: $before)');
  expect(query).toMatch(/\btotalCount\s+pageInfo \{ hasPreviousPage startCursor \}/);
});

test('does not ask for reviews in repositories that are not public', async () => {
  const furtherRequests = simulate([{ reviews: replies(101), visibility: 'PRIVATE' }]);

  expect(await collect()).toEqual([]);
  expect(furtherRequests).toEqual([]);
});

test('accepts a review that is submitted during the collection', async () => {
  simulate([{ reviews: replies(150) }], (page) => ({ ...page, totalCount: 151 }));

  expect(await collect()).toHaveLength(1);
});

test('fails if GitHub returns fewer reviews than it counted', async () => {
  simulate([{ reviews: replies(150) }], (page) => ({ ...page, nodes: page.nodes.slice(1) }));

  await expect(collect()).rejects.toThrow('149 of 150 reviews');
});

test('fails if GitHub announces older reviews but does not say which', async () => {
  simulate([{ reviews: replies(250) }], (page) => ({
    ...page,
    pageInfo: { hasPreviousPage: true, startCursor: null },
  }));

  await expect(collect()).rejects.toThrow('older reviews');
});
