# 0003: Where reminders, configuration and tokens live

Status: open. Decide before epic 3 starts. Not needed for the MVP.

**Context.** Reminders and read markers must be the same on phone and desktop and need
a backup. Tokens must never be in git, and all Pages sites of an account share browser
storage. Enterprise servers may only be reachable inside a company network.

**Current recommendation: a small backend.** One container with the API, the web app
and a SQLite file. Tokens stay on the server, encrypted. Backup is a copy of one file.
It can run on a computer, a home server or inside a company network, and can later
notify actively. It needs access protection as soon as others can reach it.

**Alternative: no backend.** JSON files in a private GitHub repository, tokens in the
browser on a separate origin. Nothing to host and git history as backup, but tokens
are exposed to the browser and active notifications are not possible.

**Open question for the owner.** Where would the container run so that it is reachable
from the phone, and may it hold company data?
