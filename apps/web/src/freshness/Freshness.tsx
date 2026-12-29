import { isOutdated } from '@orghanize/core';
import { Banner, Link, VisuallyHidden } from '@primer/react';
import { useState } from 'react';
import { formatExactDate } from '../shared/exact-date.ts';
import { useInstallationData } from '../shared/use-installation-data.ts';
import styles from './Freshness.module.css';
import { RefreshButton } from './RefreshButton.tsx';

const refreshUrl = 'https://github.com/HeikoKlare/orghanize/actions/workflows/site.yml';

interface Props {
  collectedAt: string;
  now: Date;
}

/** Tells when the data was collected, warns if that is too long ago, and lets the user refresh it. */
export function Freshness({ collectedAt, now }: Props) {
  const { data, isError, isServerLoading } = useInstallationData();
  const isPreview = data?.environment === 'preview';
  /** The list for which a request to refresh it failed. If a newer one arrives, that is over. */
  const [notRefreshed, setNotRefreshed] = useState<string>();
  const hasFailed =
    !isServerLoading && (data?.status === 'failed' || isError || notRefreshed === collectedAt);
  return (
    <>
      {isOutdated(new Date(collectedAt), now) && (
        <Banner
          variant="warning"
          title="This data is more than 24 hours old"
          description="Pull requests may have changed since then."
        />
      )}
      <div className={styles.freshness}>
        {/* Screen readers announce every change of a status, so also a new time. */}
        <p className={styles.collected} role={isPreview ? undefined : 'status'}>
          Collected {formatExactDate(new Date(collectedAt))}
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
        {!isPreview && (
          <RefreshButton
            onError={() => {
              setNotRefreshed(collectedAt);
            }}
          />
        )}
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
