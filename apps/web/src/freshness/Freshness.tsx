import { isOutdated } from '@orghanize/core';
import { Banner, Link } from '@primer/react';
import { formatExactDate } from '../shared/exact-date.ts';
import { useInstallation } from '../shared/use-installation.ts';
import { usePullRequests } from '../shared/use-pull-requests.ts';
import styles from './Freshness.module.css';

const refreshUrl = 'https://github.com/HeikoKlare/orghanize/actions/workflows/site.yml';

interface Props {
  collectedAt: string;
  now: Date;
}

/** Tells when the data was collected, and warns if that is too long ago or cannot change. */
export function Freshness({ collectedAt, now }: Props) {
  const { data: installation } = useInstallation();
  const { isError } = usePullRequests();
  const isPreview = installation?.environment === 'preview';
  const isServer = installation && !isPreview;
  return (
    <>
      {isOutdated(new Date(collectedAt), now) && (
        <Banner
          variant="warning"
          title="This data is more than 24 hours old"
          description="Pull requests may have changed since then."
        />
      )}
      <p className={styles.collected}>
        Collected {formatExactDate(new Date(collectedAt))}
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
      {isServer && isError && (
        <div role="alert" className={styles.failure}>
          <Banner
            variant="critical"
            title="The server cannot be reached"
            description="The list may be out of date. The page keeps trying."
          />
        </div>
      )}
    </>
  );
}
