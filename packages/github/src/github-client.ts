import { graphql } from '@octokit/graphql';

/** Sends GraphQL queries to GitHub. */
export type GithubClient = typeof graphql;

/** GitHub itself stops queries after ten seconds. */
const timeout = 30_000;

/**
 * Returns a client that authorizes its queries with the token and keeps it out of errors.
 * `apiUrl` is the address of GitHub's REST interface, as in the variable GITHUB_API_URL of Actions.
 */
export function createGithubClient(token: string, apiUrl = 'https://api.github.com'): GithubClient {
  // The error for a header that cannot be sent would contain the token.
  if (!/^[\x21-\x7e]+$/.test(token)) {
    throw new Error('The GitHub token contains a space or another character that no token has.');
  }
  // Added as late as possible, because errors contain the options of the failed query.
  return graphql.defaults({
    baseUrl: apiUrl,
    request: {
      hook: (
        request: (options: object) => unknown,
        options: { headers: object; request: object },
      ) =>
        request({
          ...options,
          headers: { ...options.headers, authorization: `token ${token}` },
          request: { ...options.request, signal: AbortSignal.timeout(timeout) },
        }),
    },
  });
}
