---
name: implement-story
description: Take a GitHub story or bug of this project from issue to merged and verified. Use when asked to implement an issue, continue the backlog, or work on the next story.
---

Follow "From story to production" in `docs/process.md`, and read the issue with the
spec and architecture. In addition, as an agent:

- **One story per session:** everything the next session needs belongs in the repository
  or the issue, not into the chat. When the story is done, suggest a new session.
- **Choosing:** take the given issue, otherwise the next one as defined in the process.
  If it turns out to be blocked before you have started, ask the owner and take another.
- **Implementing:** write the failing tests first.
- **Visible changes:** run the `verify-ui` skill before opening the PR.
- **Review:** start a fresh agent. Give it the issue, the diff and the docs, but not
  your reasoning. Ask for unmet criteria, bugs, weak tests and security problems. Run
  `/security-review` as well if data collection, tokens or workflows changed.
- **Waiting for the owner:** say what you need and stop. Other stories have their own
  session.
- **Looking back:** report the result in one line: the PR you opened, or "nothing".
- **Stuck:** after three failed attempts at the same problem, stop and report what you
  tried.
