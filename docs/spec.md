# Product spec

What orGHanize is and how it behaves, independent of when each part is built. What is
built next is defined in GitHub issues and milestones. Parts marked *(outline)* are
agreed in direction only and get detailed before their epic starts.

**User:** one developer with open pull requests across many repositories, on
github.com and later on GitHub Enterprise, using both a phone and a desktop.

**Question the app answers:** which of my pull requests can I move forward now?

## Side panel

Entries: Overview, Notifications, Configuration. On a phone the panel collapses into
a menu.

## Overview: repository table

Sits above the PR table as a filter, so that the PRs stay the main content. It is closed
at first and then only shows how many repositories are selected. Opened, it lists every
repository with at least one listed PR, with the number of PRs. All repositories are
selected by default. Deselecting one hides its PRs. "Select all" and "Select none" are
available. The selection survives a page reload in the same browser.

## Overview: PR table

Has a heading with the number of PRs shown.

Contains every open PR authored by a configured user in the included repositories,
drafts included.

| Column | Content |
|---|---|
| Pull request | Title and number, linked to GitHub |
| Repository | `owner/name` |
| Open since | Age since creation; exact date on hover or tap |
| Ready since | Age since the PR last became ready for review; "Draft" for drafts |
| Human review | See below |
| Copilot review | See below |

Default order: longest ready first, drafts last. Every column can be sorted.
Ages under 48 hours are shown in hours, others in days. The two-day waiting rule
common in open source therefore stays readable to the hour.

**Blocks.** Without room for all columns, each PR is a block instead of a row: the title
with its number, the repository less prominently, then ages and reviews, labelled "Open",
"Ready", "Human review" and "Copilot review". On a phone, the ages share a line, each review
has its own, and labels are in front of the values. On wider screens, ages and reviews share
one line, aligned across all blocks, with the labels above. A field with all columns and a
button for the direction replace the column headings for sorting.

The page shows when its data was collected, and warns when that is more than 24
hours ago. Until a backend loads the data live, a link next to that time leads to the
GitHub workflow where people with access to the repository can refresh the list.

**Ready since.** The time of the latest "ready for review" event. If there is none
and the PR is not a draft, the creation time.

**Review states.** Human and Copilot reviews show their state in the same way: a coloured
badge with text, followed by "outdated" in grey where it applies.

**Human review.** Bots and the PR author never count. Take each reviewer's latest
approval or change request, ignoring dismissed ones:

1. any change request: "Changes requested"
2. otherwise any approval: "Approved"
3. otherwise any human review comment: "Commented"
4. otherwise: "None", as plain grey text

"Changes requested" is red, "Approved" green and "Commented" neutral.

A dismissed review does not bring back an older one of the same person.

The names of the reviewers behind the state are available on hover or tap. If commits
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

No open PRs; no repository selected; data missing or invalid; data outdated.

## Reminders *(outline)*

A date per PR, with a shortcut for "2 days after ready". Due reminders are
highlighted. Reminders are the same on every device.

## Notifications *(outline)*

A list of events to read: new human reviews, new Copilot reviews, reached reminders.
Entries can be marked as read. The app does not notify actively; this may come later.

## Configuration *(outline)*

GitHub instances (github.com and Enterprise, side by side), the user on each, the
included repositories, and access tokens.

## Demo mode

A public, read-only version without sign-in, with fixed configuration and public data
only. It never shows anything that is not already public on GitHub.

## Not planned

Merging or commenting from the app; several users sharing one installation.
