# Backlog

Draft for review. Once approved, these become GitHub issues and this file is deleted.
Epics 0 and 1 form the milestone `MVP`.

## Epic 0: Foundation

**0.1 Project skeleton and checks.** Depends on: nothing.
- An empty page builds; format, lint, type, unit and browser checks run with one command
- CI runs the same command on every PR
- An import that breaks the package boundaries in architecture.md fails the lint check

**0.2 Security checks.** Depends on: 0.1.
- Gitleaks, Semgrep and `npm audit` run on every PR; ZAP runs weekly
- A planted fake token and a planted raw-HTML use each fail CI in a trial PR
- All Actions are pinned to commit hashes

**0.3 Deployment and previews.** Depends on: 0.1.
- Merging to `main` publishes the site
- Each PR gets a working preview link as a comment, removed on close
- A production release leaves open previews intact

**0.4 Repository rules.** Depends on: 0.1, 0.2. Needs the owner.
- `main` only changes through PRs with all required checks passing
- An Actions spending limit is set

## Epic 1: MVP viewer

**Goal:** see the state of all open public PRs of `HeikoKlare` at a glance.

**Included** from the spec: side panel, repository table, PR table with all listed
columns, special states, demo mode.

**Fixed for the MVP**
- Configuration: github.com, user `HeikoKlare`, public repositories only
- Runs only in demo mode on GitHub Pages, with hourly data during the day
- Notifications and Configuration are visible but disabled and marked "Later"

**Not included:** reminders, notifications, configuration, tokens, a backend.

**Done** when the owner has used production on phone and desktop and accepted it.

**1.1 How Copilot states appear in the API.** Depends on: nothing. Research.
- Real examples of green, yellow and blue are recorded as test data
- The recognition rule is documented, or it is documented that there is none

**1.2 Data model, contract and rules.** Depends on: 0.1.
- The snapshot format is defined once and validated by both producer and consumer
- Ages, "ready since", human review state, "outdated" and default order follow the spec
- Tests cover: draft turned ready twice, dismissed review, bot review, author's own
  comment, approval followed by a change request, 47 and 49 hours

**1.3 Collector.** Depends on: 1.1, 1.2.
- Produces a valid snapshot with all open public PRs of the user, beyond one result page
- Private repositories never appear, even if GitHub returns them
- A failed or incomplete collection keeps the previous snapshot and fails visibly

**1.4 App frame.** Depends on: 0.1.
- Side panel as specified; usable at 360 px width and by keyboard
- Light and dark follow the system setting

**1.5 PR table.** Depends on: 1.2, 1.4.
- All MVP columns, sorting and special states as specified
- No sideways scrolling of the page at 360 px width

**1.6 Repository table.** Depends on: 1.5.
- Selection filters the PR table and survives a reload
- A repository that appears later is selected by default

**1.7 Scheduled publication.** Depends on: 0.3, 1.3, 1.5.
- Production shows real data, collected on the schedule in architecture.md
- The data age is visible; data older than 24 hours shows a warning

## Later epics

When an epic is next, its spec section is detailed and approved by the owner first.
Then its stories are written.

- **Epic 2: More columns and filters**
- **Epic 3: Reminders and storage.** Starts with ADR 0003
- **Epic 4: Notifications tab**
- **Epic 5: Configuration and tokens**
- **Epic 6: GitHub Enterprise**

Saving reminders across devices needs a backend or a token, so epic 3 includes that
foundation and parts of epic 5 may move forward.
