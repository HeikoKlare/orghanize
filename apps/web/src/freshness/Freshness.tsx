import { isOutdated, type Snapshot } from '@orghanize/core';
import { Banner, Link, VisuallyHidden } from '@primer/react';
import { formatExactDate } from '../shared/exact-date.ts';
import { usePageData, useRefresh } from '../shared/use-page-data.ts';
import styles from './Freshness.module.css';
import { RefreshButton } from './RefreshButton.tsx';

const refreshUrl = 'https://github.com/HeikoKlare/orghanize/actions/workflows/site.yml';

interface Props {
  snapshot: Snapshot;
  now: Date;
}

/** Tells when the data was collected, warns if that is too long ago, and lets the user refresh it. */
export function Freshness({ snapshot, now }: Props) {
  const { isError, isServerLoading } = usePageData();
  const collectedAt = new Date(snapshot.collectedAt);
  const isPreview = !snapshot.environment;
  const refresh = useRefresh();
  // If only the answer to the request was lost, a list that is newer than the request still arrives.
  const isRequestLost = refresh.isError && refresh.submittedAt > collectedAt.getTime();
  const hasFailed = !isServerLoading && (snapshot.status === 'failed' || isError || isRequestLost);
  return (
    <>
      {isOutdated(collectedAt, now) && (
        <Banner
          variant="warning"
          title="This data is more than 24 hours old"
          description="Pull requests may have changed since then."
        />
      )}
      <div className={styles.freshness}>
        {/* Screen readers announce every change of a status, so also a new time. */}
        <p className={styles.collected} role={isPreview ? undefined : 'status'}>
          Collected {formatExactDate(collectedAt)}
          {isServerLoading && <VisuallyHidden> Refreshing…</VisuallyHidden>}
          {isPreview && (
            <>
              {' '}
              ·{' '}
              <Link inline href={refreshUrl}>
                Refresh on GitHub
              </Link>
            </>
          )}
        </p>
        {!isPreview && <RefreshButton refresh={refresh} />}
      </div>
      {!isPreview && hasFailed && (
        <div role="alert" className={styles.failure}>
          <Banner
            variant="critical"
            title="Refreshing failed"
            description="The list is the same as before. Try again later."
          />
        </div>
      )}
    </>
  );
}
