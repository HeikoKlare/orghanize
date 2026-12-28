import { formatAge } from '@orghanize/core';
import { formatExactDate } from '../shared/exact-date.ts';
import { TextWithDetails } from '../shared/TextWithDetails.tsx';

/** An age that shows its exact date on hover, tap or click. */
export function Age({ since, now }: { since: Date; now: Date }) {
  return (
    <TextWithDetails details={formatExactDate(since)}>{formatAge(since, now)}</TextWithDetails>
  );
}
