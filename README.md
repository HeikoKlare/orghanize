# orGHanize

A small web app for keeping track of your open GitHub pull requests: how long
they have been open, who reviewed them, and when to proceed with them.

Status: project skeleton. The app is still an empty page.

- [Product spec](docs/spec.md)
- [Architecture](docs/architecture.md) and [decisions](docs/adr/)
- [How work is done](docs/process.md)
- [Backlog](https://github.com/HeikoKlare/orghanize/issues)

## Development

Needs the Node version in `.nvmrc`.

```
npm ci
npx playwright install chromium   # once, unless a browser is already installed
npm run dev                       # start the app
npm run check                     # every check, the same as in CI
npm run format                    # fix formatting
```

License: [MIT](LICENSE)
