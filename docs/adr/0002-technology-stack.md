# 0002: Separate web app and server side, no backend in the MVP

Status: accepted (2026-12-22)

**Context.** The app starts as a viewer on GitHub Pages, which only serves files. It
later gains reminders, an event list, configuration and Enterprise support, and may
be deployed as one unit or in parts.

**Decision.** TypeScript everywhere. A React and Vite single-page app that reads JSON
in a defined contract. All GitHub access sits outside the web app: in the MVP in the
collector, later in a backend that reuses the same code.

**Consequences.** The boundary exists from day one and costs little: a few workspace
packages. Adding a backend does not change the web app's structure. No running
service has to be hosted, secured or backed up before a feature needs it.

**Rejected.**

- *Next.js:* its strengths are server rendering and an integrated backend. Pages can
  run neither, and it ties both sides into one deployment. Search engines and first
  load time do not matter for a personal tool.
- *A backend from the start:* nothing in the MVP would use it, and Pages cannot host it.
- *Never a backend:* rules out safe token storage and active notifications.
