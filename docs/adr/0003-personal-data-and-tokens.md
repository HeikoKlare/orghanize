# 0003: Store personal data in a backend on the owner's NAS

Status: accepted (DATE)

**Context.** Reminders and read marks must be the same on phone and desktop and need a
backup. Tokens must never be in git or in the browser, as all Pages sites of an account
share browser storage. Changes should be tried before they reach real data. The owner has
a Synology DS923+. In a trial (#43), staging ran there and could be opened in the home
network. The VPN, a release, going back and restoring a backup have not been tried yet.

**Decision.** One container holds the API, the web app and an SQLite file.

- *Production and staging* run on the NAS as two containers with separate data. Staging
  follows `main`. Production changes only with a release.
- *One image per version.* A release marks the image that ran in staging for production
  and does not build it again.
- *The NAS fetches new versions.* GitHub has no access to the home network. The app is
  reachable in the home network, never from the internet. A private VPN can add access
  from elsewhere without changing the app.
- *Previews* stay on GitHub Pages, without a server. The browser stores what the user
  enters. Code that is not merged never runs on the NAS.
- *Going back keeps the data.* Each release can work with data written by the next one.
- *Tokens* stay on the server. There is no sign-in as long as the server holds only
  public data and what the user enters, such as reminders. A sign-in comes before private
  or company data.

**Consequences.** The owner maintains the NAS and a token that can read the images. Away
from home, the app only works once the VPN is set up. If the NAS is off, the app is too. Without a sign-in, everyone in the home network
can read and change reminders, so the server rejects requests from foreign websites. A
change that removes stored data needs two releases. Backups on the NAS also need a copy
elsewhere, and restoring is tried before real data is stored.

**Rejected.**

- *JSON files in a private repository, tokens in the browser:* nothing to host, but tokens
  are exposed to the browser and active notifications are not possible.
- *A rented server:* reachable from everywhere, but costs money, is open to the internet and
  needs a sign-in from the start.
- *Previews on the NAS:* would run unreviewed code in the home network.

**Left open.** Whether company data may be stored on the NAS (#18).
