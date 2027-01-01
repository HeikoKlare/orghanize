# How work is done

GitHub issues are the only task list. The owner decides direction; contributors, mostly
AI agents, deliver. The rules are the same for both people and agents.

## Structure

- **Milestone:** a usable version, made of one or more epics.
- **Epic:** an issue labelled `type:epic`, with its stories as sub-issues. It starts by
  detailing its section of the spec with the owner. Its stories are written once the owner
  has approved that section.
- **Story:** an issue labelled `type:story` that delivers something usable, in one or more
  small PRs.

What stays true lives in the repository; what gets finished lives in issues. Only build
what an issue covers, even if the spec describes more.

The spec holds promises and their reasons, such as "colour is never the only signal", rules
that are not obvious from the app, and scope. If a change would just be a different design,
it does not belong there: layout, controls and wording without special meaning stay in the
acceptance criteria and tests, choices that apply across pages in `docs/design.md`. A PR
that changes or adds a promise updates the spec.

A story or bug is ready, and gets `status:ready`, when it has testable acceptance
criteria, no open question and, if it needs one, a chosen mockup. For a bug, "What should
happen" is the criterion.

Labels and milestones hold the state, so there is no project board. Labels are explained in
`.github/labels.tsv` and applied with `scripts/sync-labels.sh <owner>/<repo>`.

## Writing stories

A story follows `.github/ISSUE_TEMPLATE/story.md` and describes what a user gains, not
which technical part is built. Only work without a direct effect for the user, such as
setup or tooling, states a goal and its reason instead.

- **Usable on its own.** Data model, collection and display of one feature belong to the
  same story, which ends with something the user can try.
- **As thin as possible.** The first story of an epic is the smallest version that works
  from end to end. Further stories extend it and depend on each other as little as possible.

## Branches and pull requests

Branches are named `<type>/<issue>-<short-title>`, for example `feature/10-app-frame`, or
without the number if there is no issue. Types are `feature`, `fix`, `chore` and `docs`.

A PR covers one topic of at most one story, ideally in less than 400 changed lines. Tests
count, `package-lock.json` does not. Above that, the description says under "Decisions" why
it was not split. Above 1,000 lines CI fails, and exceptions need the owner.

Each PR of a story makes sense alone and keeps `main` working. It may build on the branch of
the previous one. The last one says `Closes #`, the others say `Part of #`.

PRs are squash-merged, and review fixes are added as new commits. The merged commit has
the PR title, which says in the imperative what the change does ("Add the app frame"), a
short summary of the reason and the trailers.

Commits made with the help of an AI tool name it in an `Assisted-by:` trailer, for example
`Assisted-by: Claude <noreply@anthropic.com>`. `Co-Authored-By:` is reserved for people.
A link to the chat session may follow as a `Claude-Session:` trailer.

The description follows the template, so that a human can judge the direction before reading
code. It does not repeat the diff, the results of checks or the acceptance criteria. Review
findings go into PR comments, and only remaining limits into the description. AI tool notes
and links to chat sessions belong in the commit trailers.

## From story to production

1. Take the `status:ready` issue with the lowest number whose dependencies are closed. If
   it is not ready after all or contradicts the spec, replace the label with
   `status:blocked` and ask the owner.
2. Branch from the latest `main` and replace `status:ready` with `status:in-progress`.
3. Implement with tests, at least one for every acceptance criterion. Keep the documentation
   in line with the behaviour. Where the spec is silent, choose the simplest option that is
   easy to reverse, and list it under "Decisions" in the PR. If a wrong guess would be
   costly or visible, ask the owner.
4. Run `npm run check` until it passes, and see "Checking visible changes".
5. Open a PR with the template. Add `needs:*` labels, see "When the owner decides".
6. Get an independent review and weigh its findings, see "Independent review".
7. Merge when all checks pass and the owner gate allows it.
8. After the merge, check the deployed app. If it is broken, revert first, then fix. For
   production, see "Releases".
9. Look back: if anything went wrong that better rules or checks would have prevented, see
   "Learning from mistakes".

Never weaken, skip or delete a test, lint rule or threshold to make a check pass. If one
is wrong, say so and ask the owner.

Prefer widely used tools, actions and defaults over own scripts and workflows. If something
common is built by hand nevertheless, give the reason under "Decisions" in the PR.

## Releases

A release brings a version from staging into production, whenever something useful or an
urgent fix is ready.

- **Version:** `v0.<minor>.<patch>`, starting with `v0.1.0`. Fixes alone raise the patch
  version, anything new the minor one. The owner decides about `v1.0.0`.
- **Notes** tell users in plain words what they notice. Empty sections are left out:
  - *What's new* and *Fixed*
  - *Before you update:* steps needed on the server
  - *All changes:* GitHub's generated list of PRs, the only place for internal work
- **Draft:** a release is prepared as a draft on GitHub, for one exact commit. The notes
  start with the version that the app shows for it.
- **Publishing** is the approval, and only the owner does it, after testing this version in
  staging. If staging already shows a newer one when testing, the draft is updated first.
- **If production is broken** afterwards, [go back](../deploy/server/README.md#daily-use) to
  the previous release first. Reverting on `main` only changes staging.

## Independent review

Before the merge, someone who did not write the PR looks for reasons not to merge it, even
if the owner has approved it. Only changes that cannot affect behaviour or the meaning of a
rule need no review, such as typos or formatting. Refactoring does need one.

The author checks suspected problems and fixes bugs, security problems, unmet criteria and
broken promises or rules, unless the owner decides otherwise, and other findings if that is
worth the added complexity. Problems that already exist on `main` become issues, but
security problems among them go only to the owner in chat, never to GitHub.

Later changes need another review, except small, direct fixes of findings and what needs none
as above. A PR comment names the reviewed commit, how each finding was resolved, and what
was not reviewed and why.

## Learning from mistakes

This applies when the owner corrects or redirects something, a review finds a bug, security
problem or unmet criterion, a check has to be repaired, or production breaks. Ask why the
existing rules and checks did not prevent it, and choose the first option that fits:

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
owner can choose a direction before it costs code.

- Show one or two options as pictures at phone size, and at desktop size if that differs.
  Use invented data, and give a recommendation.
- Describe the choice in words in the issue and adjust the acceptance criteria to it, so
  that nobody needs the picture later. Do not add the mockup to the repository.
- The choice is about the direction. The finished PR still needs the owner's approval.

## Checking visible changes

Use the app in a real browser with the test snapshot, never with private data:

- at 360x800 and 1440x900, in light and dark
- as a person would, including by keyboard, and with the special states in the spec
- there are no console errors, no sideways page scrolling and no axe violations; text is
  readable and no state is shown by colour alone

## When the owner decides

A PR may be merged without the owner **unless** it:

- affects architecture: ADRs, stack, a new runtime dependency, data model, stored
  data, permissions, hosting (`needs:architecture`)
- needs a person to judge it: new or clearly changed interaction or layout
  (`needs:manual-test`)
- relies on an assumption that would be costly or visible if wrong (`needs:assumption`)
- changes the guardrails themselves. `scripts/owner-gate.sh` lists these files, among
  them workflows, check configuration, skills, `deploy/` and `docs/`

If the author or the review doubts whether one of these applies, it does: add the label and
ask. Only the owner can decide otherwise.

The question to the owner comes with the preview link, screenshots and a recommendation.
Only after the owner's explicit approval in chat, quote it in a PR comment and add
`owner-approved`. New commits remove the approval.

For PRs with a `needs:*` label or a change to a guardrail file, the `owner-gate` check
fails until `owner-approved` is set. The repository rules protect `main`: it changes only
through PRs, and these merge only when the checks `check`, `security` and `owner-gate` pass.
No one is exempt from this, but an admin could change the rules themselves.

One limit remains: agents act through the owner's GitHub account, so GitHub cannot tell
an agent setting `owner-approved` from the owner doing so. The gate prevents oversights,
not deliberate violations.

## Architecture decisions

1. Check `docs/adr/` for an existing decision. Replace an accepted one with a new record
   instead of rewriting it.
2. Create `docs/adr/NNNN-short-title.md` with Status, Context, Decision, Consequences
   and Rejected. Keep it under one page.
3. Update `docs/architecture.md` in the same PR and label it `needs:architecture`.
4. The PR already sets the status to accepted. Do not build on the decision before the merge.
