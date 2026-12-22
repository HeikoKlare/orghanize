# 0004: Agents work through a bot account

Status: accepted

**Context.** Agents used the owner's GitHub account. GitHub lets nobody approve their own
PR, so a custom label and script stood in for reviews, and nothing could stop an agent
from approving its own work.

**Decision.** Agents work as `HeikoKlare-bot`, which has write access but is no
administrator. The owner approves with GitHub reviews. `CODEOWNERS` lists the files whose
changes need this approval, and rules for `main` enforce it.

**Consequences.** Approval is a standard GitHub review that the bot cannot give to its own
PRs. Merged commits show the bot as author. The Claude connection belongs to the bot in
all projects, so the bot needs access to every repository that agents work on.

**Rejected.**

- *A workflow that opens PRs with a token of the bot:* agents would still act as the owner
  in everything else, and the token would have to be stored.
- *Keeping the label:* it relies on discipline alone.
