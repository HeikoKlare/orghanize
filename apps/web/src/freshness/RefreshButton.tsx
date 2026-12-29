import { Button } from '@primer/react';
import { usePageData, type useRefresh } from '../shared/use-page-data.ts';

/** Lets the server load the pull requests from GitHub. Busy while it does so for any reason. */
export function RefreshButton({ refresh }: { refresh: ReturnType<typeof useRefresh> }) {
  const { isServerLoading } = usePageData();
  return (
    <Button
      size="small"
      loading={refresh.isPending || isServerLoading}
      loadingAnnouncement="Refreshing…"
      onClick={() => {
        refresh.mutate();
      }}
    >
      Refresh
    </Button>
  );
}
