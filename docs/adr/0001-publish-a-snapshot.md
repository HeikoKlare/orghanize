# 0001: Publish a snapshot instead of calling GitHub from the browser

Status: accepted (2026-12-22)

**Context.** Without a token, GitHub allows 60 requests per hour. A token placed in
a Pages site is readable by every visitor, wherever it is hidden in the code.

**Decision.** A scheduled Action collects the data with the token GitHub gives every
workflow automatically, and publishes only the result. No token is created, stored
or shipped, so the site needs no sign-in.

**Consequences.** Data is up to an hour old during the day and older overnight. The
site can only show public data. The same model later accepts live data.

**Rejected.** A sign-in in front of the site: GitHub Pages runs no server code to
check it, and GitHub's sign-in flow needs a secret kept on a server.
