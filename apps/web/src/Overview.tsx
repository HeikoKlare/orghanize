import type { PullRequest } from '@orghanize/core';
import { Banner, Link } from '@primer/react';
import { useMemo, type ReactNode } from 'react';
import { Freshness } from './freshness/Freshness.tsx';
import { RefreshButton } from './freshness/RefreshButton.tsx';
import styles from './Overview.module.css';
import { PullRequestList } from './pull-requests/PullRequestList.tsx';
import { RepositoryFilter } from './repositories/RepositoryFilter.tsx';
import { useDeselectedRepositories } from './repositories/use-deselected-repositories.ts';
import { useNow } from './shared/use-now.ts';
import { useInstallationData } from './shared/use-installation-data.ts';

const guideUrl = 'https://github.com/HeikoKlare/orghanize/blob/main/deploy/server/README.md';

export function Overview() {
  const now = useNow();
  const { data, isError } = useInstallationData();

  if (data?.status === 'not-configured') {
    return (
      <Problem title="The server has no access to GitHub">
        GITHUB_USER or GITHUB_TOKEN is not set on the server. The{' '}
        <Link inline href={guideUrl}>
          guide
        </Link>{' '}
        describes how to do that.
      </Problem>
    );
  }
  if (data?.snapshot) {
    const { collectedAt, pullRequests } = data.snapshot;
    return (
      <>
        <Freshness collectedAt={collectedAt} now={now} />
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
      <Problem title="The pull requests could not be loaded">Reload the page to try again.</Problem>
    );
  }
  if (data) return <FirstLoad hasFailed={data.status === 'failed'} />;
  return <p>Loading…</p>;
}

/** Shown while the server has no pull requests yet. The button stays, and so does the focus on it. */
function FirstLoad({ hasFailed }: { hasFailed: boolean }) {
  return (
    <>
      {hasFailed ? (
        <Problem title="The pull requests could not be loaded from GitHub">
          Refresh to try again. The log of the server says why it failed.
        </Problem>
      ) : (
        <p>Loading…</p>
      )}
      <div className={styles.retry}>
        <RefreshButton />
      </div>
    </>
  );
}

/** Shown instead of the pull requests. */
function Problem({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="alert">
      <Banner variant="critical" title={title} description={children} />
    </div>
  );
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
