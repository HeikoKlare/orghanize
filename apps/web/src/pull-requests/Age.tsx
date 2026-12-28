import { formatAge } from '@orghanize/core';
import { formatExactDate } from '../shared/exact-date.ts';
import { Expandable } from '../shared/Expandable.tsx';

/** An age that shows its exact date on hover, tap or click. */
export function Age({ since, now, floating }: { since: Date; now: Date; floating: boolean }) {
  return (
    <Expandable details={formatExactDate(since)} floating={floating}>
      {formatAge(since, now)}
    </Expandable>
  );
}
