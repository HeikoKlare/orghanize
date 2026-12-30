---
name: draft-release
description: Prepare a draft release of this project with notes for users. Use when asked to release, to prepare a version for production, or to write release notes.
---

Follow "Releases" in `docs/process.md`. In addition, as an agent:

1. Find the latest published release. If there is already a draft, update it instead of
   adding a second one.
2. Take the commit that the owner tested, otherwise the latest on `main`. Its `image`
   workflow run must have succeeded, or staging never got it.
3. Read the PRs merged since the last release up to that commit, and the issues they close.
   Releases do not update the files in `deploy/server/` on the server, so changes there
   usually belong under "Before you update".
4. Get "All changes" from `POST repos/{owner}/{repo}/releases/generate-notes`, with the
   commit as `target_commitish` and the last release as `previous_tag_name`. The first
   release describes what the app can do and leaves this list out.
5. Start the notes with "Shown in staging as `<first seven characters of the commit>`".
   Write each paragraph and list item on one line, as GitHub shows every line break.
6. Create the draft with `-F draft=true` and the full hash as `target_commitish`. Read it
   back to check both.
7. Send the owner the link, the notes and the version to compare with staging.

Never publish the draft or create its tag, even if asked to "release". The notes are
public: no private data, and no details of security problems.
