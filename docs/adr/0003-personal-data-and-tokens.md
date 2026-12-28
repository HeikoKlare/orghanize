# 0003: Store personal data in a backend on a dedicated server

Status: accepted (2026-12-28)

**Context.** Reminders and read marks must be the same on phone and desktop and need a
backup. Tokens must never be in git, and all Pages sites of an account share browser
storage. Changes should be tried before they reach real data.

**Decision.** One container holds the API, the web app and an SQLite file. It runs on a
dedicated server in a private network. Any machine that is always on and runs containers
will do.

- *Production and staging* are two containers with separate data. Staging follows `main`.
  Production changes only with a release.
- *One image per version.* A release marks the image that ran in staging for production
  and does not build it again.
- *The server fetches new versions.* GitHub has no access to the private network, and the
  app cannot be reached from the internet. A VPN can add access from elsewhere without
  changing the app.
- *Previews* stay on GitHub Pages, without a server. The browser stores what the user
  enters. Code that is not merged never runs on the server.
- *Going back keeps the data.* Each release can work with data written by the next one.
- *Tokens* stay on the server. There is no sign-in as long as the server holds only
  public data and what the user enters, such as reminders. A sign-in comes before private
  or company data.

**Consequences.** Someone has to maintain the server and its token for fetching images. If
the server is off, the app is too. Without a sign-in, everyone in the private network can
read and change reminders. The server rejects requests from foreign websites. A change that
removes stored data needs two releases. Backups need a copy on another machine, and
restoring is tried before real data is stored.

**Rejected.**

- *JSON files in a private GitHub repository, with GitHub's sign-in:* nothing to maintain,
  usable everywhere, and a browser may reach company servers that the backend cannot. But
  the tokens of all instances would be in the browser, on every device. GitHub's web
  sign-in needs a secret, and so a server after all. Nothing runs while the app is closed.
- *A server on the internet:* reachable from everywhere, but needs a sign-in from the start.
- *Previews on the server:* would run unreviewed code in the private network.

**Left open.** Whether the server may hold company data, and how it reaches GitHub servers
inside a company network (#18).
