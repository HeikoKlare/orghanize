import { isOutdated, type Snapshot } from '@orghanize/core';
import { Banner, Button, Link, VisuallyHidden } from '@primer/react';
import { formatExactDate } from '../shared/exact-date.ts';
import { useRefresh } from '../shared/use-snapshot.ts';
import styles from './Freshness.module.css';

const refreshUrl = 'https://github.com/HeikoKlare/orghanize/actions/workflows/site.yml';

interface Props {
  snapshot: Snapshot;
  now: Date;
}

/** Tells when the data was collected, warns if that is too long ago, and lets the user refresh it. */
export function Freshness({ snapshot, now }: Props) {
  const collectedAt = new Date(snapshot.collectedAt);
  const refresh = useRefresh();
  // The server also loads after its start, or because another device asked for it.
  const isRefreshing = refresh.isPending || snapshot.isRefreshing === true;
  // A newer list can still arrive, for example when the user returns to the page.
  const hasFailed = refresh.isError && refresh.variables === snapshot.collectedAt;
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
        <p className={styles.collected}>
          Collected {formatExactDate(collectedAt)}
          {/* The workflow only refreshes the preview, not the list on a server. */}
          {!snapshot.environment && (
            <>
              {' '}
              ·{' '}
              <Link inline href={refreshUrl}>
                Refresh on GitHub
              </Link>
            </>
          )}
        </p>
        {snapshot.canRefresh && (
          <Button
            size="small"
            loading={isRefreshing}
            loadingAnnouncement="Refreshing…"
            onClick={() => {
              refresh.mutate(snapshot.collectedAt);
            }}
          >
            Refresh
          </Button>
        )}
      </div>
      {snapshot.canRefresh && (
        <VisuallyHidden role="status">
          {isRefreshing ? 'Refreshing…' : refresh.isSuccess && 'List refreshed'}
        </VisuallyHidden>
      )}
      {hasFailed && (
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
