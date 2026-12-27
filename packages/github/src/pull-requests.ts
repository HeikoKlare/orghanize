import { graphql } from '@octokit/graphql';
import {
  summarizeHumanReviews,
  type CopilotReviewSummary,
  type PullRequest,
  type Review,
} from '@orghanize/core';
import { z } from 'zod';
import { recognizeCopilotState } from './copilot-review.ts';

/** GitHub's search never hands out more results than this, however many pages are requested. */
const searchLimit = 1000;

const query = `
  query ($searchQuery: String!, $cursor: String) {
    search(type: ISSUE, query: $searchQuery, first: 100, after: $cursor) {
      issueCount
      pageInfo { hasNextPage endCursor }
      nodes {
        ... on PullRequest {
          number
          title
          url
          createdAt
          isDraft
          timelineItems(itemTypes: READY_FOR_REVIEW_EVENT, last: 1) {
            nodes { ... on ReadyForReviewEvent { createdAt } }
          }
          headRefOid
          author { login }
          opinions: reviews(states: [APPROVED, CHANGES_REQUESTED, DISMISSED], last: 100) {
            nodes { ...review }
          }
          comments: reviews(states: COMMENTED, last: 100) {
            nodes { ...review }
          }
          repository { nameWithOwner visibility }
        }
      }
    }
  }
  fragment review on PullRequestReview {
    author { __typename login }
    state
    body
    submittedAt
    commit { oid }
  }
`;

const reviewStates = {
  APPROVED: 'approved',
  CHANGES_REQUESTED: 'changes-requested',
  COMMENTED: 'commented',
  DISMISSED: 'dismissed',
} as const;

const reviewSchema = z.object({
  // Accounts that no longer exist are missing.
  author: z.object({ __typename: z.string(), login: z.string() }).nullable(),
  state: z.enum(['APPROVED', 'CHANGES_REQUESTED', 'COMMENTED', 'DISMISSED']),
  body: z.string(),
  submittedAt: z.iso.datetime().transform((text) => new Date(text)),
  commit: z.object({ oid: z.string() }).nullable(),
});

const responseSchema = z.object({
  search: z.object({
    issueCount: z.number(),
    pageInfo: z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullable() }),
    nodes: z.array(
      z.object({
        number: z.number(),
        title: z.string(),
        url: z.string(),
        createdAt: z.string(),
        isDraft: z.boolean(),
        timelineItems: z.object({ nodes: z.array(z.object({ createdAt: z.string() })) }),
        headRefOid: z.string(),
        author: z.object({ login: z.string() }),
        opinions: z.object({ nodes: z.array(reviewSchema) }),
        comments: z.object({ nodes: z.array(reviewSchema) }),
        repository: z.object({ nameWithOwner: z.string(), visibility: z.string() }),
      }),
    ),
  }),
});

/** Keeps only reviews by people other than the author of the pull request. */
function toHumanReviews(reviews: z.infer<typeof reviewSchema>[], pullRequestAuthor: string) {
  return reviews.flatMap(({ author, state, submittedAt, commit }): Review[] =>
    author?.__typename === 'User' && author.login !== pullRequestAuthor
      ? [
          {
            reviewer: author.login,
            state: reviewStates[state],
            submittedAt,
            commit: commit?.oid ?? null,
          },
        ]
      : [],
  );
}

/** Summarises the latest review by Copilot, or returns `null` if there is none. */
function summarizeCopilotReviews(
  reviews: z.infer<typeof reviewSchema>[],
  headCommit: string,
): CopilotReviewSummary | null {
  const latest = reviews
    .filter(
      ({ author }) =>
        author?.__typename === 'Bot' && author.login === 'copilot-pull-request-reviewer',
    )
    .toSorted((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime())
    .at(-1);
  return latest
    ? { state: recognizeCopilotState(latest), outdated: latest.commit?.oid !== headCommit }
    : null;
}

/**
 * Returns every open pull request of the user in public repositories, drafts included.
 * Fails rather than returning only a part of them.
 */
export async function fetchOpenPullRequests(login: string, token: string): Promise<PullRequest[]> {
  const searchQuery = `is:pr is:open is:public author:${login} sort:created-asc`;
  // Added as late as possible, because errors contain the options of the failed query.
  const authorizedGraphql = graphql.defaults({
    request: {
      hook: (request: (options: object) => unknown, options: { headers: object }) =>
        request({ ...options, headers: { ...options.headers, authorization: `token ${token}` } }),
    },
  });
  const pullRequests: PullRequest[] = [];
  let found = 0;
  let received = 0;
  let cursor: string | null = null;
  do {
    const response: unknown = await authorizedGraphql(query, { searchQuery, cursor });
    const { issueCount, pageInfo, nodes } = responseSchema.parse(response).search;
    if (issueCount > searchLimit) {
      throw new Error(
        `Found ${String(issueCount)} pull requests, but GitHub returns at most ${String(searchLimit)}.`,
      );
    }
    if (pageInfo.hasNextPage && !pageInfo.endCursor) {
      throw new Error('GitHub announced a next page of pull requests, but not how to get it.');
    }
    // The number changes if a pull request is opened or closed in the meantime.
    found = Math.max(found, issueCount);
    received += nodes.length;
    for (const node of nodes) {
      const { number, title, url, createdAt, repository, isDraft, timelineItems } = node;
      // The search already asks for public ones only. The result gets published, so check again.
      if (repository.visibility !== 'PUBLIC') continue;
      const reviews = [...node.opinions.nodes, ...node.comments.nodes];
      const latestSwitchToReady = timelineItems.nodes[0]?.createdAt;
      pullRequests.push({
        number,
        title,
        url,
        createdAt,
        repository: repository.nameWithOwner,
        readySince: isDraft ? null : (latestSwitchToReady ?? createdAt),
        humanReview: summarizeHumanReviews(
          toHumanReviews(reviews, node.author.login),
          node.headRefOid,
        ),
        copilotReview: summarizeCopilotReviews(reviews, node.headRefOid),
      });
    }
    cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor);
  if (received < found) {
    throw new Error(`GitHub returned only ${String(received)} of ${String(found)} pull requests.`);
  }
  return pullRequests;
}
