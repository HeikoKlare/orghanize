import type { graphql } from '@octokit/graphql';
import { z } from 'zod';
import { reviewFragment, reviewSchema, type GithubReview } from './review.ts';

/** What is asked about each page of reviews. GitHub returns at most 100 reviews per page. */
export const reviewPageFragment = `
  fragment reviewPage on PullRequestReviewConnection {
    totalCount
    pageInfo { hasPreviousPage startCursor }
    nodes { ...review }
  }
  ${reviewFragment}
`;

/** A page of reviews as GitHub returns it, oldest first. */
export const reviewPageSchema = z.object({
  totalCount: z.number(),
  pageInfo: z.object({ hasPreviousPage: z.boolean(), startCursor: z.string().nullable() }),
  nodes: z.array(reviewSchema),
});

const query = `
  query ($id: ID!, $states: [PullRequestReviewState!], $before: String) {
    node(id: $id) {
      ... on PullRequest {
        reviews(states: $states, last: 100, before: $before) { ...reviewPage }
      }
    }
  }
  ${reviewPageFragment}
`;

const responseSchema = z.object({ node: z.object({ reviews: reviewPageSchema }) });

/**
 * Returns the reviews of the latest page and all older ones with the same states, oldest first.
 * Only asks GitHub if there are older ones. Fails rather than returning only a part of them.
 */
export async function completeReviews(
  latestPage: z.infer<typeof reviewPageSchema>,
  pullRequestId: string,
  states: GithubReview['state'][],
  authorizedGraphql: typeof graphql,
): Promise<GithubReview[]> {
  // Reviews submitted in the meantime are not on older pages, so later numbers do not matter.
  const { totalCount } = latestPage;
  let { pageInfo, nodes: reviews } = latestPage;
  while (pageInfo.hasPreviousPage) {
    if (!pageInfo.startCursor) {
      throw new Error('GitHub announced older reviews, but not how to get them.');
    }
    const variables = { id: pullRequestId, states, before: pageInfo.startCursor };
    const response: unknown = await authorizedGraphql(query, variables);
    const page = responseSchema.parse(response).node.reviews;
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
