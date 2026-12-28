import { graphql } from '@octokit/graphql';

/** Sends GraphQL queries to GitHub. */
export type GithubClient = typeof graphql;

/** Returns a client that authorizes itself with the token. Nothing else needs to know the token. */
export function createGithubClient(token: string): GithubClient {
  // Added as late as possible, because errors contain the options of the failed query.
  return graphql.defaults({
    request: {
      hook: (request: (options: object) => unknown, options: { headers: object }) =>
        request({ ...options, headers: { ...options.headers, authorization: `token ${token}` } }),
    },
  });
}
