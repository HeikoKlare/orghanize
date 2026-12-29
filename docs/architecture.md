# Architecture

This describes the target. Its parts are added by their stories, so not everything here
exists yet.

## MVP data flow

```
GitHub Action (scheduled)            GitHub Pages (public)
  collector  -- pull-requests.json -->      static React app
  uses the built-in token              has no token at all
```

The web app loads JSON over HTTP in a documented format (the contract) and does not
know who produced it. The collector is the first part of a server side: it already
does all GitHub access.

The contract is defined once, in `packages/core`, and checked on both sides. The `site`
workflow collects before every build, so app and data are published together. If
collecting fails, nothing is published and the previous site stays. The previews
of PRs show the same public data.

## Later data flow

```
backend (container)                  web app
  GitHub access, tokens    -- API -->  same app, same contract
  reminders, events
```

The backend already serves the web app and loads the pull requests (ADR 0003). Reminders follow. It
uses the same code as the collector and serves the same format, so the web app needs no rebuild of
its foundations. The preview on Pages has no server: it uses the snapshot, and the browser
stores what the user enters.

One build serves everywhere and asks where it is running. A preview has the answer in the file
`installation.json`, which is part of the build. A server answers that itself.

Each place has a single source of pull requests: a preview has the collected file, and a server
loads them from GitHub after every start and on request, and keeps them in memory. Its image
contains none. The server alone knows whether it is loading or failed to. The page asks for that
together with the list, and asks again every second while the server is loading.

## Stack

| Area | Choice |
|---|---|
| Language | TypeScript, strict |
| App | React, Vite, single-page app |
| Components | Primer React (GitHub's own design system) |
| Tables | TanStack Table |
| Validation | Zod, for the snapshot and all stored data |
| GitHub access | Octokit with GraphQL; works for Enterprise via its base URL |
| Loading data | TanStack Query |
| Backend | Hono on Node, SQLite, one container |
| Runtime | Current Node LTS, npm |

## Modules

One repository with npm workspaces, so that parts can be deployed separately. An arrow
means "may import".

```mermaid
flowchart TD
  collector["apps/collector"] --> github["packages/github"]
  collector --> core["packages/core"]
  server["apps/server"] --> github
  server --> core
  web["apps/web"] --> core
  github --> core
```

| Module | Task | Main libraries |
|---|---|---|
| `packages/core` | Data model, contract and pure rules such as ages. No I/O, no React | Zod |
| `packages/github` | GitHub queries and mapping to the data model. Lets only public data through | Octokit, Zod |
| `apps/collector` | Command-line entry point used by the Action. Writes `pull-requests.json` | |
| `apps/web` | User interface. Reads `installation.json` and `pull-requests.json` over HTTP and checks them against the contract | React, Primer, TanStack, Zod |
| `apps/server` | Backend. Serves the web app and loads the PRs. Later it stores reminders, and replaces the collector, except perhaps for the preview | Hono, SQLite |

`e2e/` holds the browser tests of the built site.

Inside `apps/web/src`, files are grouped by topic, such as `repositories/`, and not by kind,
such as components or hooks. What changes together stays together, including its tests.
`shared/` holds what does not belong to a single topic. The page that combines the topics is
directly in `src`.

`apps/web` never imports `packages/github`. The two sides only share the contract in
`core`, so a backend can replace the collector without changes to the page's structure.
Every import between modules that the diagram does not show fails `npm run check`: the
allowed ones are listed in `eslint.config.js` and tested in `eslint.config.test.ts`.

Only entry points, such as `main.ts`, read environment variables. They pass the single values on,
not the environment. A lint rule checks this.

## Undocumented formats

Use documented, public interfaces instead of extracting information from texts, names or
pages, which can change without notice. Check the published schema or documentation before
deciding that there is none.

If extraction is the only way, keep what is expected in one file of its own, with the steps
to adapt it. Show anything that does not match as unknown, and list the format here:

| What | Defined in | If it changes |
|---|---|---|
| Result of a Copilot review, a heading in its text | `packages/github/src/reviews/copilot-review-format.ts`, with steps to adapt it | Reviews with a new wording show "Unknown result" |

## Quality tooling

| Purpose | Tool |
|---|---|
| Formatting, linting | Prettier, ESLint with type-aware and accessibility rules |
| Unused code | Knip |
| Unit and component tests | Vitest, Testing Library |
| Fake GitHub API | MSW with recorded, public responses |
| Browser tests | Playwright on phone and desktop sizes |
| Accessibility | axe inside the browser tests |
| Test strength | Stryker mutation testing on `packages/core` and `packages/github`, weekly. Fails below 90 % |

Tests find elements as a user does, by heading, label or text, not by position. Only a
test about the order itself uses positions. Moving a column must not break other tests.

A component test renders the smallest component that shows the behaviour, together with its real
children. A component that only needs properties is rendered directly. The whole `App` is for what
depends on several topics, on choices that the browser stores, or on answers of the server. Only
the edges are replaced, such as the network, the time and what the simulated browser lacks, never
our own components.

Rules that need no React, such as an order or a calculation, are pure functions with unit tests of
their own: in `packages/core` if they are about the data, otherwise next to the component.

Testcontainers runs the server's real image with invented pull requests, also in a browser.
The `image` workflow publishes exactly the image that passed. A fake GitHub server takes the place
of the real one, as the variable `GITHUB_API_URL` sets its address.

## Security

GitHub's CodeQL and secret scanning are not available for private repositories on
GitHub Pro, so open-source tools take their place.

| Risk | Measure |
|---|---|
| Private data on the public page | `packages/github` requests public PRs only **and** drops any result whose repository is not public. A test proves both |
| Token in the site | The app build receives no token. CI searches the built files for token patterns |
| Token of the server | Only in its environment, without any permissions. Errors are logged without the request, and browsers never get them |
| Secrets in git | Gitleaks on every PR |
| Vulnerable code | Semgrep on every PR |
| Vulnerable dependencies | Dependabot, `npm audit` on every PR |
| Manipulated Actions | Actions pinned to commit hashes, minimal permissions per job |
| Script injection through PR titles | React escaping, no raw HTML (lint rule), strict content security policy |
| Foreign websites changing data on the server | Changes need an `Origin` header with the address of the server itself |
| Foreign websites reading the server's data by pointing their name to it (DNS rebinding) | Only IP addresses and the names in `HOST_NAMES` are accepted as `Host` |
| Private data in the image | It contains the same app as the public page and the server's code, but no pull requests |
| Runtime weaknesses | OWASP ZAP baseline scan of the built site, weekly |

**The Pages site is public** even though the repository is private. Never publish
anything there that is not already public on GitHub. This includes test data, screenshots
and previews. Tokens never appear in code, builds or logs.

**All Pages sites of one account share one browser origin.** Another project page
under `heikoklare.github.io`, or a PR preview, could read tokens this app stores in
the browser. No token is stored in the browser on that origin (ADR 0003).

## Hosting

The app is on the GitHub Pages site of this repository, `heikoklare.github.io/orghanize/`. It
calls itself a preview there, as there is no server.
The root of `heikoklare.github.io` and all other paths stay free for other pages. Each PR
gets a preview under `/orghanize/preview/pr-<number>/`, removed when the PR closes.
PRs by Dependabot get none, as they may not publish.

Pages serves the branch `gh-pages`, which only the `site` workflow writes to. Previews are
public before anyone has reviewed the PR.

The backend runs on a dedicated server in a private network (ADR 0003), as staging and
production with separate data. The server fetches new versions itself. `deploy/` holds the
setup for the machine in use. Until there are reminders, a counter under `/count` tests that
stored data survives updates.

## Actions budget

GitHub Pro includes 3,000 minutes per month for private repositories, and each job
is rounded up to full minutes. A refresh takes up to five: two jobs of the `site` workflow
and three of GitHub's own Pages deployment, if GitHub bills those. Every hour during the
day would need up to 2,400 minutes per month. The MVP therefore collects every 12 hours, at
05:17 and 17:17 UTC, which needs up to 300, plus on every release and on demand.
Checks, security scans and the preview take about five more minutes per push to a PR.
Building, testing and publishing the image takes about five minutes per merge or release.
The weekly mutation tests take about three minutes, so up to 15 per month. Set
a spending limit so that exceeding the budget stops jobs instead of costing money.
