---
name: record-decision
description: Propose an architecture decision for this project. Use when a change affects the stack, a runtime dependency, data model, storage, security, permissions or hosting.
---

1. Check `docs/adr/` for an existing decision. Replace it with a new record rather
   than rewriting an accepted one.
2. Create `docs/adr/NNNN-short-title.md` with Status (proposed), Context, Decision,
   Consequences and Rejected. Keep it under one page.
3. Open a PR labelled `needs:architecture`.
4. Ask the owner in chat: the question, two or three options with their cost, and
   your recommendation.
5. After approval set the status to accepted and update `docs/architecture.md`.
   Do not build on the decision before that.
