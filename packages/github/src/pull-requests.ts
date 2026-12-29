import { summarizeCopilotReviews, summarizeHumanReviews, type PullRequest } from '@orghanize/core';
import { z } from 'zod';
import { createGithubClient } from './github-client.ts';
import {
  latestReviewsFragment,
  latestReviewsSchema,
  loadAllReviews,
} from './reviews/all-reviews.ts';
import { toCopilotReviews } from './reviews/copilot-reviews.ts';
import { toHumanReviews } from './reviews/human-reviews.ts';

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
          ...latestReviews
          repository { nameWithOwner visibility isFork }
        }
      }
    }
  }
  ${latestReviewsFragment}
`;

const responseSchema = z.object({
  search: z.object({
    issueCount: z.number(),
    pageInfo: z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullable() }),
    nodes: z.array(
      z.object({
        ...latestReviewsSchema.shape,
        number: z.number(),
        title: z.string(),
        url: z.string(),
        createdAt: z.string(),
        isDraft: z.boolean(),
        timelineItems: z.object({ nodes: z.array(z.object({ createdAt: z.string() })) }),
        headRefOid: z.string(),
        author: z.object({ login: z.string() }),
        repository: z.object({
          nameWithOwner: z.string(),
          visibility: z.string(),
          isFork: z.boolean(),
        }),
      }),
    ),
  }),
});

/**
 * Returns every open pull request of the user in public repositories, drafts included.
 * Fails rather than returning only a part of them or of their reviews.
 */
export async function fetchOpenPullRequests(
  login: string,
  token: string,
  apiUrl?: string,
): Promise<PullRequest[]> {
  const searchQuery = `is:pr is:open is:public author:${login} sort:created-asc`;
  const github = createGithubClient(token, apiUrl);
  const pullRequests: PullRequest[] = [];
  let found = 0;
  let received = 0;
  let cursor: string | null = null;
  do {
    const response: unknown = await github(query, { searchQuery, cursor });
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
      const reviews = await loadAllReviews(node, github);
      const latestSwitchToReady = timelineItems.nodes[0]?.createdAt;
      pullRequests.push({
        number,
        title,
        url,
        createdAt,
        repository: repository.nameWithOwner,
        repositoryIsFork: repository.isFork,
        readySince: isDraft ? null : (latestSwitchToReady ?? createdAt),
        humanReview: summarizeHumanReviews(
          toHumanReviews(reviews, node.author.login),
          node.headRefOid,
        ),
        copilotReview: summarizeCopilotReviews(toCopilotReviews(reviews), node.headRefOid),
      });
    }
    cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor);
  if (received < found) {
    throw new Error(`GitHub returned only ${String(received)} of ${String(found)} pull requests.`);
  }
  return pullRequests;
}
