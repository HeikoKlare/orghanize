# Product spec

What orGHanize is and how it behaves, independent of when each part is built. What is
built next is defined in GitHub issues and milestones. Parts marked *(outline)* are
agreed in direction only and get detailed before their epic starts.

**User:** one developer with open pull requests across many repositories, on
github.com and later on GitHub Enterprise, using both a phone and a desktop.

**Question the app answers:** which of my pull requests can I move forward now?

## Side panel

Entries: Overview, Notifications, Configuration. All of them can be reached on a phone as
well as on a desktop.

## Overview: repository table

A filter that lists every repository with at least one listed PR, with the number of PRs.
It takes little space until it is needed, so that the PRs stay the main content, but always
shows whether PRs are hidden. All repositories are selected by default, also those that
appear later. Deselecting one hides its PRs. All can be selected or deselected at once. The
selection survives a page reload in the same browser.

## Overview: PR table

Contains every open PR authored by a configured user in the included repositories,
drafts included.

| Column | Content |
|---|---|
| Pull request | Title and number, linked to GitHub |
| Repository | `owner/name`, with a symbol if it is a fork |
| Open since | Age since creation; exact date on hover or tap |
| Ready since | Age since the PR last became ready for review; "Draft" for drafts |
| Human review | See below |
| Copilot review | See below |

Default order: drafts first, then shortest ready first. Drafts count as ready for the
shortest time. Every column can be sorted. Pull requests that are equal in the sorted
column keep the default order. Those without a review come last in both directions.
Ages under 48 hours are shown in hours, others in days. The two-day waiting rule
common in open source therefore stays readable to the hour.

Without room for all columns, the user chooses between a list, with a block per PR in which
the review states stand out, and a table. Both have the same information and the same ways
to sort. The list is shown at first.

The table is for comparing many PRs at a glance: no text breaks into a new line, and all
rows have the same height, also while details are open. Too long titles are shortened until
the user asks for full titles. Repositories are shown without their owner, unless their name
starts with a dot, as many owners have a repository such as `.github`; the full name is
available on hover or tap. The table scrolls on its own if it is too wide. Both choices
survive a page reload in the same browser.

The page shows when its data was collected, and warns when that is more than 24
hours ago. In the preview, a link leads to the GitHub workflow where people with access to the
repository can refresh the list. A server loads the list from GitHub whenever it starts and
whenever the user refreshes it on the page. It never shows one that it did not load itself.
Without any, the page says that the server is loading, that this failed, or that it has no token.
While the user refreshes the list, if that failed or if the server cannot be reached, the page
says so and keeps the old one. After a restart, a server has no old one.

**Ready since.** The time of the latest "ready for review" event. If there is none
and the PR is not a draft, the creation time.

**Review states.** Human and Copilot reviews show their state in the same way.

**Human review.** Bots and the PR author never count. Take each reviewer's latest
approval or change request, ignoring dismissed ones:

1. any change request: "Changes requested"
2. otherwise any approval: "Approved"
3. otherwise any human review comment: "Commented"
4. otherwise: "None"

A dismissed review does not bring back an older one of the same person.

Everyone whose review counts is available on hover or tap, with their own state. If commits
were pushed after the deciding review, the state is marked "outdated". If several
reviews lead to the state, one for the current commits is enough to keep it current.

**Copilot review.** The state of the latest Copilot review:

| Shown as | Meaning |
|---|---|
| Green | Approval |
| Yellow | Changes recommended |
| Blue | Human review required |
| Grey | Reviewed, but the state could not be recognised |
| Empty | No Copilot review |

GitHub only offers the state as part of the review's text, in a wording that may change.
See [Undocumented formats](architecture.md#undocumented-formats). Where a repository allows
Copilot to approve, its formal approval is green as well. A dismissed review still shows
what its text says.

Colour is never the only signal: each state also has text. An unrecognised state
must appear as grey, never as a guess. If commits were pushed after the review, it
is marked "outdated".

## States that must be handled

No open PRs; no repository selected; data missing or invalid; data outdated; on a
server, data still loading, loading failed and no token.

## Reminders *(outline)*

A date per PR, with a shortcut for "2 days after ready". Due reminders are
highlighted. Reminders are the same on every device.

## Notifications *(outline)*

A list of events to read: new human reviews, new Copilot reviews, reached reminders.
Entries can be marked as read. The app does not notify actively; this may come later.

## Configuration *(outline)*

GitHub instances (github.com and Enterprise, side by side), the user on each, the
included repositories, and access tokens.

## Preview, staging and production

| | For | Data |
|---|---|---|
| Preview | Trying the app or a change, by anyone | Public on GitHub, or invented. What the user enters stays in their browser |
| Staging | Testing what comes next, by the owner | Its own, never that of production |
| Production | Daily use | The same on every device |

Every page can be tried in the preview, without sign-in. It never shows anything that is not
already public on GitHub, and never accepts a token.

The app always shows its version, and whether it is a preview, staging or production.
Production only gets versions that ran in staging before, and only when the owner releases
them. Both can be used in a private network and never be reached from the internet. Access
from elsewhere, through a private VPN, may come later.

Going back to the previous release keeps all data, also what was entered since.

## Not planned

Merging or commenting from the app; several users sharing one installation.
