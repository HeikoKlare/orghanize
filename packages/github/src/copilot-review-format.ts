import type { CopilotReviewSummary } from '@orghanize/core';

/**
 * How the text of a Copilot review shows its result. This is the only place that knows it.
 *
 * GitHub promises that each review contains an assessment, but has no API field for it and does
 * not document its wording. It can change at any time. New reviews then get the state
 * "unrecognized", which the page shows as "Unknown result", until this file is adapted:
 *
 * 1. Copy the beginning of a new public review to `copilot-review.examples.ts`, and add it to the
 *    first test in `copilot-review.test.ts`.
 * 2. Add its new lines below, exactly as they are, including symbols. Keep the old ones, as older
 *    reviews stay as they are.
 *
 * If the result is no longer a line of its own, `copilot-review.ts` has to change as well. A new
 * kind of result also needs a new state, starting in the spec and in `snapshot.ts`.
 *
 * If GitHub adds a field for the result, add it to the query in `pull-requests.ts`, use it in
 * `copilot-review.ts` and delete this file.
 *
 * Last checked in December 2026. The format exists since September 2026.
 */
export const copilotReviewFormat = {
  /** The first line. Without it, the text is in an unknown format. */
  markers: ['<!-- ccr-overview-v2 -->'],
  /** Lines that may come between the marker and the result. */
  titles: ['## Copilot review overview'],
  /** The line with the result, and what it means. */
  results: new Map<string | undefined, CopilotReviewSummary['state']>([
    ['### 🟢 Approval recommended', 'approved'],
    ['### 🟡 Changes recommended', 'changes-recommended'],
    ['### 🔵 Needs a closer look', 'human-review-required'],
  ]),
};
