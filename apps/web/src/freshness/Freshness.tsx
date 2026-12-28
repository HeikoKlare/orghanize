import { isOutdated } from '@orghanize/core';
import { Banner, Link } from '@primer/react';
import { formatExactDate } from '../shared/exact-date.ts';
import styles from './Freshness.module.css';

const refreshUrl = 'https://github.com/HeikoKlare/orghanize/actions/workflows/site.yml';

/** Tells when the data was collected, and warns if that is too long ago. */
export function Freshness({ collectedAt, now }: { collectedAt: Date; now: Date }) {
  return (
    <>
      {isOutdated(collectedAt, now) && (
        <Banner
          variant="warning"
          title="This data is more than 24 hours old"
          description="Pull requests may have changed since then."
        />
      )}
      <p className={styles.collected}>
        Collected {formatExactDate(collectedAt)} ·{' '}
        <Link inline href={refreshUrl}>
          Refresh on GitHub
        </Link>
      </p>
    </>
  );
}
