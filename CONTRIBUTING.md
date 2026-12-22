# Contributing

## Setup

Needs the Node version in `.nvmrc`.

```
npm ci
npx playwright install chromium   # once, unless a browser is already installed
npm run dev                       # start the app
npm run check                     # format, lint, types, tests; the same as in CI
npm run check:security            # security scans, the same as in CI; needs Python 3
npm run format                    # fix formatting
```

## Where to find what

- [Product spec](docs/spec.md): what the app does
- [Architecture](docs/architecture.md): how it is built, including security and hosting
- [Decisions](docs/adr/): why it is built that way
- [Process](docs/process.md): issues, branches, pull requests, reviews and approval
- [Issues](https://github.com/HeikoKlare/orghanize/issues): what is built next

These documents hold the rules for everyone. `CLAUDE.md` and `.claude/skills/` only
add what is specific to AI agents.
