# How work is done

GitHub issues are the only task list. The owner decides direction; contributors, mostly
AI agents, deliver. The rules are the same for both people and agents.

## Structure

- **Epic:** an issue labelled `type:epic`, with its stories as sub-issues.
- **Story:** an issue labelled `type:story` that delivers something usable, in one or more
  small PRs.
- **Milestone:** a usable version, made of one or more epics. The first is `MVP`.

What stays true lives in the repository; what gets finished lives in issues. The spec
describes lasting behaviour, issues describe scope, order and acceptance criteria. Only
build what an issue covers, even if the spec describes more.

An epic starts by detailing its section of the spec with the owner. Its stories are
written after the owner has approved that section. Acceptance criteria live on as tests.

The spec says what the app promises and why, not how it looks. For each sentence, ask:
would a change break a promise, or just be a different design? Only the first belongs in the
spec: rules that are not obvious from the app, promises such as "colour is never the only
signal", and scope. Layout, controls and wording without special meaning stay in the
acceptance criteria and tests, and choices that apply across pages in `docs/design.md`. The
owner still decides about them, see below. A PR that changes a promise, or makes a new one,
updates the spec in the same PR.

There is no project board: labels and milestones hold the state, and a board would be a
second copy to maintain.

A story or bug is ready, and gets `status:ready`, when it has testable acceptance
criteria and no open question. For a bug, "What should happen" is the criterion. A story
that needs a mockup is ready once the owner has chosen one, see "Mockups".

Labels show the kind (`type:*`) and state (`status:*`) of an issue, and what a PR needs
from the owner (`needs:*`, see below). They are defined in `.github/labels.tsv` and
applied with `scripts/sync-labels.sh <owner>/<repo>`.

## Writing stories

A story describes what a user gains, not which technical part is built:
`As a <role>, I want <capability>, so that <benefit>.`
It uses `.github/ISSUE_TEMPLATE/story.md`.

- **Usable on its own.** Each story goes through all technical layers it needs and ends
  with something the user can try. Data model, collection and display of one feature
  belong to the same story, not to three.
- **As thin as possible.** The first story of an epic is the smallest version that works
  from end to end. Further stories extend it and depend on each other as little as possible.
- **Acceptance criteria are observable** and understandable without opening the spec.
- **The spec is linked** for the rules behind the story.
- **Technical details** go into the notes, not into the criteria.

Work without a direct effect for the user, such as setup or tooling, is the exception. It
states a goal and its reason instead of a user story.

## Branches and pull requests

Work happens on branches, never directly on `main`. Branches are named
`<type>/<issue>-<short-title>`, for example `feature/10-app-frame`. Types are `feature`,
`fix`, `chore` and `docs`. The number is left out if there is no issue. Tool-generated
names such as `claude/...` are not used.

A PR covers one topic of at most one story, ideally in less than 400 changed lines. Tests
count, `package-lock.json` does not. Above 400 lines CI warns, and the description says
under "Decisions" why the PR was not split. Above 1,000 lines CI fails, and exceptions
need the owner.

Split larger stories into PRs that each make sense alone and keep `main` working, for
example first the data, then its display. A PR may build on the branch of the previous
one. The last one says `Closes #`, the others say `Part of #`.

Commits made with the help of an AI tool name it in an `Assisted-by:` trailer, for example
`Assisted-by: Claude <noreply@anthropic.com>`. `Co-Authored-By:` is reserved for people.
A link to the chat session may follow as a `Claude-Session:` trailer.

PRs are squash-merged, so `main` gets one commit per PR that is easy to read and to
revert. A PR may contain any number of commits, and review fixes are added as new ones.
The merged commit has the PR title, a short summary of the reason and the trailers. A PR
that seems to need several commits on `main` should be split.

A PR title says what the change does, in the imperative: "Add the app frame".

The description is written for a human reviewer. It explains the goal, the solution at
a conceptual level and the decisions made, so that the reviewer can judge the direction
before reading code. It does not repeat what is found elsewhere:

- lists of changed files: the diff
- test results: the checks
- acceptance criteria: the issue
- review findings: PR comments; only remaining limits go into the description
- AI tool notes and links to chat sessions: the commit trailers

## From story to production

1. Take the `status:ready` issue with the lowest number whose dependencies are closed. If
   a criterion cannot be tested or contradicts the spec, replace the label with
   `status:blocked` and ask the owner.
2. Branch from the latest `main` and replace `status:ready` with `status:in-progress`.
3. Implement with tests. Every acceptance criterion has at least one test. Keep the
   documentation in line with the behaviour.
4. Run `npm run check` until it passes, and check visible changes as described below.
5. Open a PR using `.github/pull_request_template.md`. Add `needs:*` labels where the
   rules below apply.
6. Get an independent review and weigh its findings, see "Independent review".
7. Merge when all checks pass and the owner gate allows it.
8. After deployment, check production. If it is broken, revert first, then fix.
9. Look back: did anything go wrong that better rules or checks would have prevented? If
   so, see "Learning from mistakes".

Never weaken, skip or delete a test, lint rule or threshold to make a check pass. If one
is wrong, say so and ask the owner.

Prefer widely used tools, actions and defaults over own scripts and workflows. If something
common is built by hand nevertheless, give the reason under "Decisions" in the PR. New
runtime dependencies still need the owner.

## Releases

A release brings a version from staging into production. There is no schedule: release when
something useful, or an urgent fix, has been tested in staging.

- **Version:** `v0.<minor>.<patch>`, starting with `v0.1.0`. A release with something new
  raises the minor version, one with only fixes the patch version. The owner decides when
  the app is ready for `v1.0.0`.
- **Commit:** a release names the exact commit that was tested in staging, not `main`,
  which may have moved on.
- **Notes** are written for users, in plain words, and describe what they notice instead of
  repeating PR titles. Sections without content are left out:
  - *What's new* and *Fixed*
  - *Before you update:* what has to be done on the server, such as a new setting
  - *All changes:* the list of PRs that GitHub generates. Internal work appears only here.
- **Publishing:** the notes are prepared as a draft release on GitHub, which starts with the
  short hash of its commit. The owner tests staging and publishes the draft if staging shows
  the same version. Otherwise the draft is updated first. Publishing is the approval, and
  nobody else does it.
- **Afterwards,** the owner checks production. If it is broken, go back to the previous
  release first, as reverting on `main` only changes staging. Then fix it in a new release.

The notes exist only on GitHub's releases page, and there is no changelog file to maintain.
How a release reaches the server and how to go back is in `deploy/server/README.md`.

## Independent review

Before the merge, someone who did not write the PR looks for reasons not to merge it. The
owner's approval does not replace this. Only changes that cannot affect behaviour or the
meaning of a rule need no review, such as typos or formatting. Refactoring does need one.

Agents start the `pr-reviewer` agent. They give it only the number of the PR, and for a
repeated review the commit reviewed before, as anything else could influence it.

The author checks suspected problems and fixes bugs, security problems, unmet criteria and
broken promises or rules, unless the owner decides otherwise. Other findings are fixed if
that is worth the added complexity. Problems that already exist on `main` become issues, but security
problems among them go only to the owner in chat, never to GitHub.

Later changes need another review, except small, direct fixes of findings and what needs none
as above. A PR comment names the reviewed commit, how each finding was resolved, and what
was not reviewed and why.

## Learning from mistakes

Every correction is a chance to need fewer of them. This applies when the owner corrects
or redirects something, a review finds a bug, security problem or unmet criterion, a check
has to be repaired, or production breaks. Ask why the existing rules and checks did not prevent it, and choose
the first option that fits:

1. **Automate it:** a lint rule, test or CI check that catches it next time.
2. **Improve the instructions** where they are read at the right moment: the matching
   document, template or skill. Rather correct, shorten or delete a rule than add one.
3. **Do nothing,** unless it is likely to happen again and the change would have prevented
   it. One-offs and matters of taste need no rule.

A test for the mistake itself goes into the PR that fixes it. Changes to rules or general
checks go into their own small PR, which names the mistake they prevent. Removing or
loosening a rule or check always needs the owner's approval; say so clearly in the PR.

## Mockups

A story that brings a new page or a clearly different layout needs a mockup, so that the
owner can choose a direction before it costs code. Smaller changes need none. If a story is
marked as ready without the mockup it needs, replace the label with `status:blocked` until
the owner has chosen.

- Show one or two options as pictures at phone size, and at desktop size if that differs.
  Use invented data, and give a recommendation.
- Describe the choice in words in the issue and adjust the acceptance criteria to it, so
  that nobody needs the picture later.
- The choice is about the direction. The finished PR still needs the owner's approval.
- A mockup is a throwaway. It is not added to the repository or kept up to date: after the
  merge, the app and its tests show the design.

## Checking visible changes

Use the app in a real browser with the test snapshot, never with private data:

- at 360x800 and 1440x900, in light and dark
- as a person would, including by keyboard, and with the special states in the spec
- there are no console errors, no sideways page scrolling and no axe violations; text is
  readable and no state is shown by colour alone

## When the spec is silent

Choose the simplest option that is easy to reverse, and list it under "Decisions" in the
PR. This does not block the PR. If a wrong guess would be costly or visible, ask the owner
and use `needs:assumption`.

## When the owner decides

A PR may be merged without the owner **unless** it:

- affects architecture: ADRs, stack, a new runtime dependency, data model, stored
  data, permissions, hosting (`needs:architecture`)
- needs a person to judge it: new or clearly changed interaction or layout
  (`needs:manual-test`)
- relies on an assumption that would be costly or visible if wrong (`needs:assumption`)
- changes the guardrails themselves. `scripts/owner-gate.sh` lists these files, among
  them workflows, check configuration, skills and `docs/`

The question to the owner comes with the preview link, screenshots and a recommendation.
Only after the owner's explicit approval in chat, quote it in a PR comment and add
`owner-approved`. New commits remove the approval.

For PRs with a `needs:*` label or a change to a guardrail file, the `owner-gate` check
fails until `owner-approved` is set. It only blocks merging once repository rules make the
checks required and forbid direct pushes to `main`, which is issue #5. Until then,
following it is a matter of discipline.

One limit remains: agents act through the owner's GitHub account, so GitHub cannot tell
an agent setting `owner-approved` from the owner doing so. The gate prevents oversights,
not deliberate violations.

## Architecture decisions

1. Check `docs/adr/` for an existing decision. Replace an accepted one with a new record
   instead of rewriting it.
2. Create `docs/adr/NNNN-short-title.md` with Status, Context, Decision, Consequences
   and Rejected. Keep it under one page.
3. Update `docs/architecture.md` in the same PR and label it `needs:architecture`.
4. The PR already sets the status to accepted, as merging it is the acceptance. Do not
   build on the decision before that.
