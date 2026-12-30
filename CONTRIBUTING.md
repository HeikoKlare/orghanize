# Contributing

## Setup

Needs the Node version in `.nvmrc` and the npm version that comes with it. `nvm install`
installs both. npm only warns about other versions, but npm 10 changes `package-lock.json`
in ways that npm 11 reverts, so do not commit a lock file written by another version.

```
npm ci
npx playwright install chromium   # once, and after an update of Playwright
npm run dev                       # start the app
npm run check                     # format, lint, types, tests; CI also runs security scans
npm run check:container           # builds and tests the server's image, needs Docker
sudo scripts/server-deploy.test.sh # then tests the setup of the server with this image
npm run check:mutation            # injects bugs into the packages, to test their unit tests
npm run format                    # fix formatting
```

Cloud sessions of agents get all this from the setup script of their environment, but maybe
from before an update, or not at all if they are older than the script. If `node -v` does not
match `.nvmrc`, or Playwright misses its browser, run this in the checkout:

```
nvm install && ln -sf "$NVM_BIN"/{node,npm,npx} ~/.local/bin/
npm ci
npx playwright install --only-shell chromium
```

The app shows what `npm run collect -- <GitHub user>` wrote last. It needs a GitHub token
in the environment variable `GITHUB_TOKEN`; one without any permissions is enough.
Without collected data, the app shows an error.

To refresh the list on the live site, open the
[site workflow](https://github.com/HeikoKlare/orghanize/actions/workflows/site.yml) and
choose "Run workflow" on `main`.

## Where to find what

- [Product spec](docs/spec.md): what the app does
- [Design agreements](docs/design.md): choices about look and use that apply across pages
- [Architecture](docs/architecture.md): how it is built, including security and hosting
- [Decisions](docs/adr/): why it is built that way
- [Process](docs/process.md): issues, branches, pull requests, reviews and approval
- [Issues](https://github.com/HeikoKlare/orghanize/issues): what is built next

These documents hold the rules for everyone. `CLAUDE.md` and `.claude/` only
add what is specific to AI agents.
