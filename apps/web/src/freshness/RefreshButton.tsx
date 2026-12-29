import { Button } from '@primer/react';
import { useInstallationData, useRefresh } from '../shared/use-installation-data.ts';

/** Lets the server load the pull requests from GitHub. Busy while it does so for any reason. */
export function RefreshButton({ onError }: { onError?: () => void }) {
  const { isServerLoading } = useInstallationData();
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
