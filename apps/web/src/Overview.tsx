import { snapshotSchema, type PullRequest } from '@orghanize/core';
import { Banner, CounterLabel, Heading } from '@primer/react';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Freshness } from './freshness/Freshness.tsx';
import styles from './Overview.module.css';
import { PullRequestTable } from './pull-requests/PullRequestTable.tsx';
import { RepositoryFilter } from './repositories/RepositoryFilter.tsx';
import { useDeselectedRepositories } from './repositories/use-deselected-repositories.ts';
import { useNow } from './shared/use-now.ts';

async function loadSnapshot() {
  // GitHub Pages lets browsers reuse files for ten minutes, which would hide a refresh.
  const response = await fetch('./snapshot.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Loading the snapshot failed: ${String(response.status)}`);
  return snapshotSchema.parse(await response.json());
}

export function Overview() {
  const now = useNow();
  const { data, isError } = useQuery({
    queryKey: ['snapshot'],
    queryFn: loadSnapshot,
    retry: false,
  });

  if (data) {
    return (
      <>
        <Freshness collectedAt={new Date(data.collectedAt)} now={now} />
        {data.pullRequests.length === 0 ? (
          <p className={styles.empty}>No open pull requests</p>
        ) : (
          <PullRequests pullRequests={data.pullRequests} now={now} />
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
      <div className={styles.heading}>
        <Heading as="h2" variant="medium">
          Pull requests
        </Heading>
        <CounterLabel>{selected.length}</CounterLabel>
      </div>
      <div role="status">
        {selected.length === 0 && <p className={styles.empty}>No repository selected</p>}
      </div>
      {/* Only hidden, so that it keeps the chosen order. */}
      <div hidden={selected.length === 0}>
        <PullRequestTable pullRequests={selected} now={now} />
      </div>
    </>
  );
}
