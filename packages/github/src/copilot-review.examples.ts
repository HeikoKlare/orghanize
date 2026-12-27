/**
 * What Copilot wrote in reviews of public pull requests, shortened after the part that matters.
 * The number at the end of each link is the id of the review.
 */
export const examples = {
  /** https://github.com/github/github-mcp-server/pull/4264#pullrequestreview-6511448670 */
  approval: `<!-- ccr-overview-v2 -->

### 🟢 Approval recommended

No active review issues are reported for the change preserving GitHub defaults when optional pull-request booleans are omitted.

**No open issues** 🎉
`,
  /** https://github.com/OrlowskiDaniel/Hanys/pull/3#pullrequestreview-6100006102 */
  changes: `<!-- ccr-overview-v2 -->

### 🟡 Changes recommended

Approval is blocked by two critical persistence/runtime defects and one moderate data-loss defect that leave cycle prevention, retention deletion, and metric round-tripping incorrect.

<details open>
<summary><strong>3 open issues</strong></summary>
`,
  /** https://github.com/LBALab/lba2-classic-community/pull/716#pullrequestreview-5558937738 */
  humanReview: `<!-- ccr-overview-v2 -->

### 🔵 Needs a closer look

Native presentation and lifecycle support need final human review of the reported hardware validation and its conflicting recorded status.

<details open>
<summary><strong>1 open issue</strong></summary>
`,
  /** With one more heading, as in September 2026: https://github.com/octocat/Spoon-Knife/pull/41445#pullrequestreview-5285832953 */
  approvalWithTitle: `<!-- ccr-overview-v2 -->

## Copilot review overview

### 🟢 Approval recommended

No unresolved review issues were identified.

**Review effort:** Lite${'  '}
**Findings:** None
`,
  /** Before September 2026: https://github.com/near/nearcore/pull/15934#pullrequestreview-4517434744 */
  withoutResult: `## Pull request overview

Copilot reviewed 1 out of 1 changed files in this pull request and generated no new comments.
`,
  /** https://github.com/dotnet/aspnetcore/pull/70513#pullrequestreview-5863395237 */
  nothingReviewed: `Copilot wasn't able to review any files in this pull request. Check if the **Files changed** in this pull request are included in [default exclusions](https://docs.github.com/en/copilot/reference/review-excluded-files).
`,
};
