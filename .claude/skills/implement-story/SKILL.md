---
name: implement-story
description: Take a GitHub story or bug of this project from issue to merged and verified. Use when asked to implement an issue, continue the backlog, or work on the next story.
---

Follow "From story to production" in `docs/process.md`, and read the issue with the
spec and architecture. In addition, as an agent:

- **Choosing:** take the given issue, otherwise the next one as defined in the process.
  If a story turns out to be blocked, ask the owner and take another one.
- **Implementing:** write the failing tests first.
- **Visible changes:** run the `verify-ui` skill before opening the PR.
- **Review:** start a fresh agent. Give it the issue, the diff and the docs, but not
  your reasoning. Ask for unmet criteria, bugs, weak tests and security problems. Run
  `/security-review` as well if data collection, tokens or workflows changed.
- **Waiting for the owner:** continue with another story.
- **Stuck:** after three failed attempts at the same problem, stop and report what you
  tried.
