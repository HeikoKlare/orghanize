import type { PullRequest } from './pull-request-snapshot.ts';

type Dates = Pick<PullRequest, 'createdAt' | 'readySince'>;

/** Greater for older dates, as the page shows them as ages. */
const ageOf = (date: string) => -Date.parse(date);

/** Greater the longer a pull request has been open. Only for comparing. */
export const openAgeOf = ({ createdAt }: Pick<Dates, 'createdAt'>): number => ageOf(createdAt);

/**
 * Greater the longer a pull request has been ready. Only for comparing. Drafts count as ready
 * for the shortest time, the newest first. No real age is this small.
 */
export const readyAgeOf = ({ createdAt, readySince }: Dates): number =>
  readySince ? ageOf(readySince) : ageOf(createdAt) - 1e14;

/**
 * The order in which the page opens. Pull requests that are equal in what the user sorts by
 * keep it.
 */
export const inDefaultOrder = <T extends Dates>(pullRequests: readonly T[]): T[] =>
  pullRequests.toSorted((a, b) => readyAgeOf(a) - readyAgeOf(b));
