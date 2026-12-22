# How work is done

GitHub issues are the only task list. The owner decides direction; agents deliver.

## Structure

- **Epic:** an issue labelled `type:epic`, with its stories as sub-issues.
- **Story:** an issue labelled `type:story` that fits into one PR.
- **Milestone:** a usable version, made of one or more epics. The first is `MVP`.

What stays true lives in the repository; what gets finished lives in issues. The spec
describes lasting behaviour, issues describe scope, order and acceptance criteria.

An epic starts by detailing its section of the spec with the owner. Its stories are
written after the owner has approved that section. A PR that changes behaviour beyond
the spec updates the spec in the same PR. Acceptance criteria live on as tests.
- **No project board.** Labels and milestones hold the state and can be read and
  changed by agents. A board would be a second copy to maintain.

A story is ready when it has testable acceptance criteria and no open question.
Agents take the ready story with the lowest number whose dependencies are closed.

## Labels

| Label | Meaning |
|---|---|
| `type:epic`, `type:story`, `type:bug`, `type:chore` | Kind of work |
| `status:ready`, `status:in-progress`, `status:blocked` | State |
| `needs:architecture` | The owner must decide on an architecture question |
| `needs:manual-test` | The owner must try it out |
| `needs:assumption` | The owner must confirm an assumption |
| `owner-approved` | The owner has approved this version of the PR |

## Branches and pull requests

Branches are named `<type>/<issue>-<short-title>`, for example
`feature/10-app-frame`. Types are `feature`, `fix`, `chore` and `docs`. The number is
left out if there is no issue. Tool-generated names such as `claude/...` are not used.

A PR title says what the change does, in the imperative: "Add the app frame".

The description is written for a human reviewer. It explains the goal, the solution at
a conceptual level and the decisions made, so that the reviewer can judge the direction
before reading code. It does not repeat what is found elsewhere:

- lists of changed files: the diff
- test results: the checks
- acceptance criteria: the issue
- review findings: PR comments; only remaining limits go into the description

## From story to production

1. Create a branch and set `status:in-progress`.
2. Implement with tests. Every acceptance criterion has at least one test.
3. Run all checks locally and look at the result in a browser.
4. Open a PR using the template. Add `needs:*` labels where the rules below apply.
5. A separate agent that did not write the code reviews the PR against the story,
   the spec and the security rules. Resolve every finding.
6. Merge when all checks pass and the owner gate allows it.
7. After deployment, check production. If it is broken, revert first, then fix.

## When the owner decides

Agents merge on their own **unless** the PR:

- affects architecture: ADRs, stack, a new runtime dependency, data model, stored
  data, permissions, hosting (`needs:architecture`)
- needs a person to judge it: new or clearly changed interaction or layout
  (`needs:manual-test`)
- relies on an assumption the spec does not cover and that would be costly or
  visible if wrong (`needs:assumption`)
- changes the guardrails themselves: workflows, scripts, skills, `CLAUDE.md`,
  process or spec

In these cases the agent asks in chat, with the preview link, screenshots, a
recommendation and one clear question. Meanwhile it continues with other stories.
Small, reversible assumptions are listed under "Decisions" in the PR and do not block it.

After the owner's explicit approval in chat, the agent quotes it in a PR comment and
adds `owner-approved`. New commits remove the approval.

## How firmly this is enforced

The `owner-gate` check blocks a PR with a `needs:*` label or a change to a protected
file until `owner-approved` is set. Required checks and the ban on direct pushes to
`main` are set as repository rules.

One limit: agents act through the owner's GitHub account, so GitHub cannot tell an
agent setting `owner-approved` from the owner doing so. The gate prevents oversights,
not deliberate violations. Setting the label without approval is forbidden.

## Definition of done

- acceptance criteria met and tested; all checks pass
- no test, rule or threshold removed or weakened to get there
- independent review done, findings resolved
- checked on phone and desktop size, light and dark
- documentation matches the behaviour
