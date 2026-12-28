import { formatAge } from '@orghanize/core';
import { formatExactDate } from '../shared/exact-date.ts';
import { Expandable } from '../shared/Expandable.tsx';

/** An age that shows its exact date on hover, tap or click. */
export function Age({ since, now }: { since: Date; now: Date }) {
  return <Expandable details={formatExactDate(since)}>{formatAge(since, now)}</Expandable>;
}
