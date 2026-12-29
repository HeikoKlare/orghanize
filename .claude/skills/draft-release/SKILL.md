---
name: draft-release
description: Prepare a draft release of this project with notes for users. Use when asked to release, to prepare a version for production, or to write release notes.
---

Follow "Releases" in `docs/process.md`. In addition, as an agent:

1. Find the latest published release, and check for an existing draft. Update that draft
   instead of adding a second one.
2. Choose the commit: the one the owner says was tested, otherwise the latest on `main`.
   Its `image` workflow run for the push to `main` must have succeeded, as staging never got
   it otherwise.
3. Read the PRs merged since the last release up to that commit, and the issues they close.
   Check the changes in `deploy/server/` for steps needed on the server: its files are not
   updated by a release.
4. Get the list for "All changes" from
   `gh api repos/{owner}/{repo}/releases/generate-notes`, with `tag_name`,
   `target_commitish` and `previous_tag_name`. The first release has no previous one: say
   what the app can do, and leave out this list.
5. Create the draft through `gh api repos/{owner}/{repo}/releases` with `draft=true` and the
   full hash of the commit as `target_commitish` (`-F draft=true`, as `-f` sends text). The
   notes start with "Version in staging: `<first seven characters of the commit>`". Read the
   draft back to check that it is a draft with the right commit.
6. Send the owner the link, the notes, and the first seven characters of the commit to
   compare with the version that staging shows.

Never publish the draft or create its tag, even if asked to "release": publishing changes
production and is up to the owner. The releases page is public, so the notes contain no
private data and no details of a security problem.
