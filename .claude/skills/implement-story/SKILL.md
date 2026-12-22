---
name: implement-story
description: Take a GitHub story or bug of this project from issue to merged and verified. Use when asked to implement an issue, continue the backlog, or work on the next story.
---

1. Pick the given issue, or the lowest-numbered `status:ready` issue whose
   dependencies are closed. Read it with the spec and architecture.
2. If an acceptance criterion cannot be tested or contradicts the spec, set
   `status:blocked`, ask the owner, and take another story.
3. Branch from the latest `main`, named as in `docs/process.md`; set `status:in-progress`.
4. Write a failing test per acceptance criterion, then implement.
5. Run the full check command. For visible changes, run `verify-ui`.
6. Open a PR with the template, written as described in `docs/process.md`. Apply `needs:*` labels per `docs/process.md`.
7. Start a fresh agent to review. Give it the issue, the diff and the docs, but not
   your reasoning. Ask for unmet criteria, bugs, weak tests and security problems.
   Run `/security-review` as well if data collection, tokens or workflows changed.
8. Fix findings, repeat the review for substantial fixes, wait for CI.
9. If the owner gate applies, ask in chat and continue with another story.
   Otherwise merge.
10. After deployment, open production and confirm the change. Revert if it is broken.

After three failed attempts at the same problem, stop and report what you tried.
