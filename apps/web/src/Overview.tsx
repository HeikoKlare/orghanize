import { snapshotSchema } from '@orghanize/core';
import { Banner, Blankslate } from '@primer/react/experimental';
import { useQuery } from '@tanstack/react-query';
import { PullRequestTable } from './PullRequestTable.tsx';

async function loadSnapshot() {
  // GitHub Pages lets browsers reuse files for ten minutes, which would hide a refresh.
  const response = await fetch('./snapshot.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Loading the snapshot failed: ${String(response.status)}`);
  return snapshotSchema.parse(await response.json());
}

export function Overview() {
  const { data, isError, dataUpdatedAt } = useQuery({
    queryKey: ['snapshot'],
    queryFn: loadSnapshot,
    retry: false,
  });

  if (data?.pullRequests.length === 0) {
    return (
      <Blankslate>
        <Blankslate.Heading>No open pull requests</Blankslate.Heading>
      </Blankslate>
    );
  }
  if (data) {
    return <PullRequestTable pullRequests={data.pullRequests} now={new Date(dataUpdatedAt)} />;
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
