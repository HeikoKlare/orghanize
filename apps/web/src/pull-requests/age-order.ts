import type { PullRequest } from '@orghanize/core';

type Dates = Pick<PullRequest, 'readySince' | 'createdAt'>;

/** Greater for older dates, as the page shows them as ages. */
export const ageOf = (date: string) => -Date.parse(date);

/** Drafts count as ready for the shortest time, the newest first. No real age is this small. */
export const readyAgeOf = ({ readySince, createdAt }: Dates) =>
  readySince ? ageOf(readySince) : ageOf(createdAt) - 1e14;

export const byReadySince = (a: Dates, b: Dates) => readyAgeOf(a) - readyAgeOf(b);
