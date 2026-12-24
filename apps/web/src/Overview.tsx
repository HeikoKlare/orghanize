import { snapshotSchema } from '@orghanize/core';
import { Banner } from '@primer/react';
import { useQuery } from '@tanstack/react-query';
import { Freshness } from './Freshness.tsx';
import styles from './Overview.module.css';
import { PullRequestTable } from './PullRequestTable.tsx';

async function loadSnapshot() {
  // GitHub Pages lets browsers reuse files for ten minutes, which would hide a refresh.
  const response = await fetch('./snapshot.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Loading the snapshot failed: ${String(response.status)}`);
  return snapshotSchema.parse(await response.json());
}

export function Overview() {
  const { data, isError, dataUpdatedAt, errorUpdatedAt } = useQuery({
    queryKey: ['snapshot'],
    queryFn: loadSnapshot,
    retry: false,
  });

  if (data) {
    // The last attempt to load. If it failed, the previous data stays visible and gets older.
    const now = new Date(Math.max(dataUpdatedAt, errorUpdatedAt));
    return (
      <>
        <Freshness collectedAt={new Date(data.collectedAt)} now={now} />
        {data.pullRequests.length === 0 ? (
          <p className={styles.empty}>No open pull requests</p>
        ) : (
          <PullRequestTable pullRequests={data.pullRequests} now={now} />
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
