import type { CopilotReviewSummary } from '@orghanize/core';

type State = CopilotReviewSummary['state'];

export interface CopilotReview {
  /** GitHub's own state. Copilot comments unless a repository lets it approve. */
  state: string;
  body: string;
}

const headings = new Map<string | undefined, State>([
  ['🟢 Approval recommended', 'approved'],
  ['🟡 Changes recommended', 'changes-recommended'],
  ['🔵 Needs a closer look', 'human-review-required'],
]);

/** The first heading below the marker of the format, except for a title that is always the same. */
const resultHeading =
  /^<!-- ccr-overview-v2 -->\s+(?:## Copilot review overview\s+)?### (?<result>[^\r\n]+)/;

/**
 * GitHub has no field for Copilot's result, but since September 2026 the text of each review
 * starts with it in a fixed form. Anything else is not recognised, rather than guessed.
 */
export function recognizeCopilotState({ state, body }: CopilotReview): State {
  if (state === 'APPROVED') return 'approved';
  return headings.get(resultHeading.exec(body)?.groups?.result) ?? 'unrecognized';
}
