import { z } from 'zod';
import type { GithubClient } from '../github-client.ts';
import { reviewFragment, reviewSchema, reviewStates, type GithubReview } from './review.ts';

/**
 * GitHub returns at most 100 reviews at once. The latest ones come with the pull request, which is
 * enough for nearly all of them. Only for the others, `loadAllReviews` asks for the older ones.
 */
const reviewPageFragment = `
  fragment reviewPage on PullRequestReviewConnection {
    totalCount
    pageInfo { hasPreviousPage startCursor }
    nodes { ...review }
  }
  ${reviewFragment}
`;

/** Reviews that are not submitted yet are left out. */
const states = `[${reviewStates.join(', ')}]`;

/** What a query for pull requests has to include for `loadAllReviews`. */
export const latestReviewsFragment = `
  fragment latestReviews on PullRequest {
    id
    reviews(states: ${states}, last: 100) { ...reviewPage }
  }
  ${reviewPageFragment}
`;

const olderReviewsQuery = `
  query ($id: ID!, $before: String!) {
    node(id: $id) {
      ... on PullRequest {
        reviews(states: ${states}, last: 100, before: $before) { ...reviewPage }
      }
    }
  }
  ${reviewPageFragment}
`;

const reviewPageSchema = z.object({
  totalCount: z.number(),
  pageInfo: z.object({ hasPreviousPage: z.boolean(), startCursor: z.string().nullable() }),
  nodes: z.array(reviewSchema),
});

/** What GitHub returns for `latestReviewsFragment`. */
export const latestReviewsSchema = z.object({ id: z.string(), reviews: reviewPageSchema });

const olderReviewsSchema = z.object({ node: z.object({ reviews: reviewPageSchema }) });

/**
 * Returns all submitted reviews of a pull request, oldest first. Goes back page by page from the
 * latest ones. Fails rather than returning only a part of them.
 */
export async function loadAllReviews(
  pullRequest: z.infer<typeof latestReviewsSchema>,
  github: GithubClient,
): Promise<GithubReview[]> {
  // Reviews submitted in the meantime are not on older pages, so later numbers do not matter.
  const { totalCount } = pullRequest.reviews;
  let { pageInfo, nodes: reviews } = pullRequest.reviews;
  while (pageInfo.hasPreviousPage) {
    if (!pageInfo.startCursor) {
      throw new Error('GitHub announced older reviews, but not how to get them.');
    }
    const variables = { id: pullRequest.id, before: pageInfo.startCursor };
    const response: unknown = await github(olderReviewsQuery, variables);
    const page = olderReviewsSchema.parse(response).node.reviews;
    reviews = [...page.nodes, ...reviews];
    pageInfo = page.pageInfo;
  }
  if (reviews.length < totalCount) {
    throw new Error(
      `GitHub returned only ${String(reviews.length)} of ${String(totalCount)} reviews.`,
    );
  }
  return reviews;
}
