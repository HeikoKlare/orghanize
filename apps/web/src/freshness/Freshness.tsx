import { isOutdated } from '@orghanize/core';
import { Banner, Link, VisuallyHidden } from '@primer/react';
import { useState } from 'react';
import { formatExactDate } from '../shared/exact-date.ts';
import { useInstallation } from '../shared/use-installation.ts';
import { usePullRequests } from '../shared/use-pull-requests.ts';
import styles from './Freshness.module.css';
import { RefreshButton } from './RefreshButton.tsx';

const refreshUrl = 'https://github.com/HeikoKlare/orghanize/actions/workflows/site.yml';

interface Props {
  collectedAt: string;
  now: Date;
}

/** Tells when the data was collected, warns if that is too long ago, and lets the user refresh it. */
export function Freshness({ collectedAt, now }: Props) {
  const { data: installation } = useInstallation();
  const { data, isError, isServerLoading } = usePullRequests();
  const isPreview = installation?.environment === 'preview';
  const isServer = installation && !isPreview;
  /** The list for which a request to refresh it failed. If a newer one arrives, that is over. */
  const [notRefreshed, setNotRefreshed] = useState<string>();
  const hasFailed = !isServerLoading && (data?.status === 'failed' || notRefreshed === collectedAt);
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
        <p className={styles.collected} role={isServer ? 'status' : undefined}>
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
        {isServer && (
          <RefreshButton
            onError={() => {
              setNotRefreshed(collectedAt);
            }}
          />
        )}
      </div>
      {isServer && (isError || hasFailed) && (
        <div role="alert" className={styles.failure}>
          {isError ? (
            <Banner
              variant="critical"
              title="The server cannot be reached"
              description="The list may be out of date. The page keeps trying."
            />
          ) : (
            <Banner
              variant="critical"
              title="Refreshing failed"
              description="The list is the same as before. Try again later."
            />
          )}
        </div>
      )}
    </>
  );
}
