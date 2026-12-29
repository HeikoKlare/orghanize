import { Button } from '@primer/react';
import { usePullRequests, useRefresh } from '../shared/use-pull-requests.ts';

/** Lets the server load the pull requests from GitHub. Busy while it does so for any reason. */
export function RefreshButton({ onError }: { onError?: () => void }) {
  const { isServerLoading } = usePullRequests();
  const refresh = useRefresh();
  return (
    <Button
      size="small"
      loading={refresh.isPending || isServerLoading}
      loadingAnnouncement="Refreshing…"
      onClick={() => {
        refresh.mutate(undefined, { onError: () => onError?.() });
      }}
    >
      Refresh
    </Button>
  );
}
