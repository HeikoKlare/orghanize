import { inspect } from 'node:util';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { examples } from './reviews/copilot-review.examples.ts';
import { fetchOpenPullRequests } from './pull-requests.ts';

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

/** All reviews on a single page. */
const reviewPage = (nodes: object[]) => ({
  totalCount: nodes.length,
  pageInfo: { hasPreviousPage: false, startCursor: null },
  nodes,
});

function node(number: number, visibility = 'PUBLIC') {
  return {
    id: `PR_${String(number)}`,
    number,
    title: `Change ${String(number)}`,
    url: `https://github.com/octo-org/tools/pull/${String(number)}`,
    createdAt: '2026-12-01T12:00:00Z',
    isDraft: false,
    timelineItems: { nodes: [] as { createdAt: string }[] },
    headRefOid: 'head',
    author: { login: 'octocat' },
    reviews: reviewPage([]),
    repository: { nameWithOwner: 'octo-org/tools', visibility, isFork: false },
  };
}

interface GraphqlRequest {
  query: string;
  variables: Record<string, unknown>;
}

/** Answers with one page after the other and records what was asked. */
function respondWith(pages: unknown[][], issueCount = pages.flat().length) {
  const requests: (GraphqlRequest & { authorization: string | null })[] = [];
  server.use(
    http.post<never, GraphqlRequest>(endpoint, async ({ request }) => {
      const { query, variables } = await request.json();
      requests.push({ query, variables, authorization: request.headers.get('authorization') });
      const index = variables.cursor ? Number(variables.cursor) : 0;
      const hasNextPage = index + 1 < pages.length;
      const pageInfo = { hasNextPage, endCursor: String(index + 1) };
      return HttpResponse.json({ data: { search: { issueCount, pageInfo, nodes: pages[index] } } });
    }),
  );
  return requests;
}

test('maps a pull request to the data model', async () => {
  respondWith([[node(7)]]);

  expect(await fetchOpenPullRequests('octocat', 'test-token')).toEqual([
    {
      number: 7,
      title: 'Change 7',
      url: 'https://github.com/octo-org/tools/pull/7',
      repository: 'octo-org/tools',
      repositoryIsFork: false,
      createdAt: '2026-12-01T12:00:00Z',
      readySince: '2026-12-01T12:00:00Z',
      humanReview: null,
      copilotReview: null,
    },
  ]);
});

test('knows whether the repository is a fork', async () => {
  const requests = respondWith([
    [node(1), { ...node(2), repository: { ...node(2).repository, isFork: true } }],
  ]);

  const pullRequests = await fetchOpenPullRequests('octocat', 'test-token');

  expect(pullRequests.map(({ repositoryIsFork }) => repositoryIsFork)).toEqual([false, true]);
  expect(requests[0]?.query).toMatch(/repository \{[^}]*\bisFork\b/);
});

const review = (login: string, state: string, type = 'User', oid = 'head') => ({
  author: { __typename: type, login },
  state,
  body: '',
  isCopilotCodeReview: false,
  submittedAt: '2026-12-06T12:00:00Z',
  commit: { oid },
});

async function fetchHumanReview(reviews: object[]) {
  respondWith([[{ ...node(7), reviews: reviewPage(reviews) }]]);
  const [pullRequest] = await fetchOpenPullRequests('octocat', 'test-token');
  return pullRequest?.humanReview;
}

test.each([
  ['APPROVED', 'approved'],
  ['CHANGES_REQUESTED', 'changes-requested'],
])('maps the review %s to the state "%s" with its reviewer', async (state, expected) => {
  expect(await fetchHumanReview([review('ann', state)])).toEqual({
    state: expected,
    reviewers: [{ name: 'ann', state: expected }],
    outdated: false,
  });
});

test('a comment counts if nobody approved or requested changes', async () => {
  const comment = review('ann', 'COMMENTED');
  expect((await fetchHumanReview([comment]))?.state).toBe('commented');
  expect((await fetchHumanReview([review('bob', 'APPROVED'), comment]))?.state).toBe('approved');
});

test('a dismissed review does not count', async () => {
  expect(await fetchHumanReview([review('ann', 'DISMISSED')])).toBeNull();
});

test.each([
  ['of a bot', review('copilot-pull-request-reviewer', 'COMMENTED', 'Bot')],
  ['of the author', review('octocat', 'COMMENTED')],
  ['of an account that no longer exists', { ...review('', 'COMMENTED'), author: null }],
])('a review %s does not count', async (_, ignored) => {
  expect(await fetchHumanReview([ignored])).toBeNull();
  expect(await fetchHumanReview([{ ...ignored, state: 'APPROVED' }])).toBeNull();
});

test('only people whose review counts are listed', async () => {
  const humanReview = await fetchHumanReview([
    review('octocat', 'COMMENTED'),
    review('copilot-pull-request-reviewer', 'APPROVED', 'Bot'),
    review('cem', 'DISMISSED'),
    review('ann', 'COMMENTED'),
    review('bob', 'APPROVED'),
  ]);
  expect(humanReview?.reviewers).toEqual([
    { name: 'bob', state: 'approved' },
    { name: 'ann', state: 'commented' },
  ]);
});

test('a review of an older or vanished commit is outdated', async () => {
  const older = review('ann', 'APPROVED', 'User', 'older');
  expect((await fetchHumanReview([older]))?.outdated).toBe(true);
  expect((await fetchHumanReview([{ ...older, commit: null }]))?.outdated).toBe(true);
});

const copilotReview = (body: string, day: number, change = {}) => ({
  ...review('copilot-pull-request-reviewer', 'COMMENTED', 'Bot'),
  body,
  isCopilotCodeReview: true,
  submittedAt: `2026-12-0${String(day)}T12:00:00Z`,
  ...change,
});

async function fetchCopilotReview(reviews: object[]) {
  respondWith([[{ ...node(7), reviews: reviewPage(reviews) }]]);
  const [pullRequest] = await fetchOpenPullRequests('octocat', 'test-token');
  return pullRequest?.copilotReview;
}

test('a formal approval by Copilot counts like its other reviews', async () => {
  const comment = copilotReview(examples.changes, 5);
  const approval = (day: number) => copilotReview('', day, { state: 'APPROVED' });
  expect((await fetchCopilotReview([comment, approval(6)]))?.state).toBe('approved');
  expect((await fetchCopilotReview([comment, approval(4)]))?.state).toBe('changes-recommended');
});

test('a Copilot review of an older or vanished commit is outdated', async () => {
  const older = copilotReview(examples.approval, 5, { commit: { oid: 'older' } });
  const vanished = copilotReview(examples.approval, 5, { commit: null });
  expect(await fetchCopilotReview([older])).toEqual({ state: 'approved', outdated: true });
  expect((await fetchCopilotReview([vanished]))?.outdated).toBe(true);
});

test('GitHub decides what a Copilot review is, not the name of its author', async () => {
  const change = { author: { __typename: 'Bot', login: 'renamed' } };
  const renamed = copilotReview(examples.approval, 5, change);
  const copied = copilotReview(examples.approval, 5, { isCopilotCodeReview: false });
  expect((await fetchCopilotReview([renamed]))?.state).toBe('approved');
  expect(await fetchCopilotReview([copied])).toBeNull();
});

test('asks for the text of the reviews and whether they are by Copilot', async () => {
  const requests = respondWith([[]]);

  await fetchOpenPullRequests('octocat', 'test-token');

  const fields = /on PullRequestReview \{(.*)/s.exec(requests[0]?.query ?? '')?.[1];
  expect(fields).toMatch(/\sbody\s/);
  expect(fields).toMatch(/\sisCopilotCodeReview\s/);
});

const switchedToReady = { nodes: [{ createdAt: '2026-12-05T12:00:00Z' }] };

test.each([
  ['its creation if it never was a draft', {}, '2026-12-01T12:00:00Z'],
  ['its switch from draft to ready', { timelineItems: switchedToReady }, '2026-12-05T12:00:00Z'],
  ['never if it is a draft', { isDraft: true }, null],
  ['never if it became a draft again', { isDraft: true, timelineItems: switchedToReady }, null],
])('a pull request is ready since %s', async (_, change, readySince) => {
  respondWith([[{ ...node(7), ...change }]]);

  const [pullRequest] = await fetchOpenPullRequests('octocat', 'test-token');

  expect(pullRequest?.readySince).toBe(readySince);
});

test('asks only for the latest switch from draft to ready', async () => {
  const requests = respondWith([[]]);

  await fetchOpenPullRequests('octocat', 'test-token');

  expect(requests[0]?.query).toContain('timelineItems(itemTypes: READY_FOR_REVIEW_EVENT, last: 1)');
});

test('collects all pages of results', async () => {
  const requests = respondWith([[node(1), node(2)], [node(3)], [node(4)]]);

  const pullRequests = await fetchOpenPullRequests('octocat', 'test-token');

  expect(pullRequests.map(({ number }) => number)).toEqual([1, 2, 3, 4]);
  expect(requests).toHaveLength(3);
});

test('asks only for open public pull requests of the user and does not exclude drafts', async () => {
  const requests = respondWith([[]]);

  await fetchOpenPullRequests('octocat', 'test-token');

  const terms = String(requests[0]?.variables.searchQuery).split(' ');
  expect(terms).toEqual(
    expect.arrayContaining(['is:pr', 'is:open', 'is:public', 'author:octocat']),
  );
  expect(terms.join(' ')).not.toContain('draft');
  expect(requests[0]?.authorization).toBe('token test-token');
});

test.each(['PRIVATE', 'INTERNAL'])(
  'drops pull requests from %s repositories even if GitHub returns them',
  async (visibility) => {
    respondWith([[node(1), node(2, visibility)], [node(3, visibility)]]);

    const pullRequests = await fetchOpenPullRequests('octocat', 'test-token');

    expect(pullRequests.map(({ number }) => number)).toEqual([1]);
  },
);

test('fails instead of returning a part if GitHub has more results than it hands out', async () => {
  respondWith([[node(1)]], 1001);

  await expect(fetchOpenPullRequests('octocat', 'test-token')).rejects.toThrow(
    'Found 1001 pull requests, but GitHub returns at most 1000.',
  );
});

test('fails if GitHub returns fewer results than it found', async () => {
  respondWith([[node(1), node(2)], [node(3)]], 4);

  await expect(fetchOpenPullRequests('octocat', 'test-token')).rejects.toThrow('3 of 4');
});

test('fails if a pull request may be missing because another one was closed meanwhile', async () => {
  const page = (issueCount: number, number: number, hasNextPage: boolean) =>
    HttpResponse.json({
      data: {
        search: { issueCount, pageInfo: { hasNextPage, endCursor: '1' }, nodes: [node(number)] },
      },
    });
  server.use(
    http.post(endpoint, () => page(3, 1, true), { once: true }),
    http.post(endpoint, () => page(2, 3, false)),
  );

  await expect(fetchOpenPullRequests('octocat', 'test-token')).rejects.toThrow('2 of 3');
});

test('accepts a pull request that is opened during the collection', async () => {
  respondWith([[node(1), node(2)], [node(3)]], 2);

  expect(await fetchOpenPullRequests('octocat', 'test-token')).toHaveLength(3);
});

test('fails if GitHub withholds a result', async () => {
  respondWith([[node(1), null]]);

  await expect(fetchOpenPullRequests('octocat', 'test-token')).rejects.toThrow();
});

test('fails if GitHub announces another page but does not say which', async () => {
  server.use(
    http.post(endpoint, () =>
      HttpResponse.json({
        data: {
          search: {
            issueCount: 250,
            pageInfo: { hasNextPage: true, endCursor: null },
            nodes: [node(1)],
          },
        },
      }),
    ),
  );

  await expect(fetchOpenPullRequests('octocat', 'test-token')).rejects.toThrow('next page');
});

test.each([
  ['a failed query', () => HttpResponse.json({ data: null, errors: [{ message: 'Failed' }] })],
  ['a rejected token', () => HttpResponse.json({ message: 'Failed' }, { status: 401 })],
])('does not reveal the token in the error for %s', async (_, respond) => {
  server.use(http.post(endpoint, respond));

  const error: unknown = await fetchOpenPullRequests('octocat', 'test-token').catch(
    (reason: unknown) => reason,
  );

  // Node prints errors that nobody catches like this, including all their properties.
  const printed = inspect(error, { depth: null });
  expect(printed).toContain('Failed');
  expect(printed).not.toContain('test-token');
});

test('fails if GitHub reports an error next to partial data', async () => {
  server.use(
    http.post(endpoint, () =>
      HttpResponse.json({
        data: {
          search: {
            issueCount: 1,
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [node(1)],
          },
        },
        errors: [{ message: 'Something went wrong' }],
      }),
    ),
  );

  await expect(fetchOpenPullRequests('octocat', 'test-token')).rejects.toThrow(
    'Something went wrong',
  );
});

test('asks another GitHub server if its address is given', async () => {
  server.use(
    http.post('https://github.example/api/graphql', () =>
      HttpResponse.json({
        data: {
          search: {
            issueCount: 1,
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [node(7)],
          },
        },
      }),
    ),
  );

  expect(
    await fetchOpenPullRequests('octocat', 'test-token', 'https://github.example/api/v3'),
  ).toHaveLength(1);
});

test('fails if GitHub does not answer', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  timeout.mockImplementation(() => AbortSignal.abort(new DOMException('Too slow', 'TimeoutError')));
  respondWith([[node(7)]]);

  await expect(fetchOpenPullRequests('octocat', 'test-token')).rejects.toThrow('Too slow');
  expect(timeout).toHaveBeenCalledWith(30_000);
  timeout.mockRestore();
});

test('does not reveal a token that cannot be sent', async () => {
  const error: unknown = await fetchOpenPullRequests('octocat', 'test\ntoken').catch(
    (reason: unknown) => reason,
  );

  expect(error).toBeInstanceOf(Error);
  expect(inspect(error, { depth: null })).not.toMatch(/test(\n|\\n)token/);
});
