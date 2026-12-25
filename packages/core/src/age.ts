const hour = 60 * 60 * 1000;

/** Whether data is so old that it must not be trusted without a warning. */
export function isOutdated(collectedAt: Date, now: Date): boolean {
  return now.getTime() - collectedAt.getTime() > 24 * hour;
}

/** Hours below 48 hours, otherwise days, both rounded down. */
export function formatAge(since: Date, now: Date): string {
  // The clock of the viewer may be behind the one of GitHub.
  const hours = Math.max(0, Math.floor((now.getTime() - since.getTime()) / hour));
  if (hours >= 48) return `${String(Math.floor(hours / 24))} days`;
  return hours === 1 ? '1 hour' : `${String(hours)} hours`;
}
