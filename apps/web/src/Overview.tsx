import type { PullRequest } from '@orghanize/core';
import { Banner } from '@primer/react';
import { useMemo } from 'react';
import { Freshness } from './freshness/Freshness.tsx';
import styles from './Overview.module.css';
import { PullRequestList } from './pull-requests/PullRequestList.tsx';
import { RepositoryFilter } from './repositories/RepositoryFilter.tsx';
import { useDeselectedRepositories } from './repositories/use-deselected-repositories.ts';
import { useNow } from './shared/use-now.ts';
import { useInstallationData } from './shared/use-installation-data.ts';

export function Overview() {
  const now = useNow();
  const { data, isError } = useInstallationData();

  if (data) {
    const { collectedAt, pullRequests } = data.snapshot;
    return (
      <>
        <Freshness
          collectedAt={new Date(collectedAt)}
          now={now}
          isPreview={data.environment === 'preview'}
        />
        {pullRequests.length === 0 ? (
          <p className={styles.empty}>No open pull requests</p>
        ) : (
          <PullRequests pullRequests={pullRequests} now={now} />
        )}
      </>
    );
  }
  if (isError) {
    return (
      <div role="alert">
        <Banner
          variant="critical"
          title="The pull requests could not be loaded"
          description="Reload the page to try again."
        />
      </div>
    );
  }
  return <p>Loading…</p>;
}

/** The pull requests of the repositories that the user selects above them. */
function PullRequests({ pullRequests, now }: { pullRequests: PullRequest[]; now: Date }) {
  const [deselected, setDeselected] = useDeselectedRepositories();
  const selected = useMemo(
    () => pullRequests.filter(({ repository }) => !deselected.has(repository)),
    [pullRequests, deselected],
  );
  return (
    <>
      <RepositoryFilter
        pullRequests={pullRequests}
        deselected={deselected}
        onChange={setDeselected}
      />
      <PullRequestList pullRequests={selected} now={now} />
    </>
  );
}
