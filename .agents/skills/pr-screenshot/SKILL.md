---
name: pr-screenshot
description: >
  Capture screenshots of this app and post them to the current GitHub pull
  request. Invoke whenever opening or updating a PR that changes frontend
  source, including behaviour-only edits and nonvisual refactors;
  developer-tooling-only changes are exempt. Also use for requested PR evidence.
---

# pr-screenshot

Captures screenshots of the production build with `agent-browser` and posts
them to the active pull request using GitHub's native attachment storage
(`github.com/user-attachments/…`) via `gh pr comment --attach` (`gh` ≥ 2.99.0).

## When to run

- Post screenshots whenever opening or updating a PR that changes frontend
  source (`index.html`, `src/`, or `public/`), even when no visual difference
  is intended. Changes limited to developer tooling, tests, CI, or docs are
  exempt.

- Refresh screenshots after any subsequent frontend edit.

## Rules

- Store captures in a temporary directory only; never commit screenshots or push
  them to a branch, gist, release, or external image host.

- Synthetic data only: capture only the sample post or invented text, never
  real drafts.

- Capture every affected state at desktop (`1280×720`) and phone (`390×844`)
  widths, and in dark mode too (click `"Switch to dark theme"`) when colours
  or new elements are involved. For existing UI, capture before (from `main`
  in a separate worktree) and after side by side; when appearance is meant to
  be unchanged, say so.

- Verify the posted comment shows uploaded images pointing to
  `github.com/user-attachments/`. A local PNG or unverified upload is not
  completion: fix the upload or report the blocker.

## Workflow

1. **Ensure a PR exists:** open the PR first if the current branch does not
   have one.

2. **Build and serve under the Pages base path:** ensure the wheels exist
   (`vp run wheels` once), export `PAGES_BASE=/linkedin-post-formatter/`, build
   with `vp build`, and start `vp preview` (opening
   `http://localhost:<port>/linkedin-post-formatter/`). Without `PAGES_BASE` on
   both commands, the preview URL 404s or loads unstyled.

3. **Capture states with `agent-browser`:** set the viewport (`1280 720` and
   `390 844`), open the preview URL, and wait for the LinkedIn text pane to
   populate (wait for text `"/ 3,000"`, since Pyodide loads asynchronously).
   Drive interactive states via `agent-browser snapshot -i` before capturing,
   and pass `--full` for full-page screenshots.

4. **Upload and verify:** post with `gh pr comment <pr> --attach '<path>#<alt text>'`,
   referencing the exact same `<path>` in `--body` Markdown so `gh` rewrites
   each reference to the uploaded attachment URL. Start snapshot comments with
   `## Snapshots` so earlier runs can be collapsed. Then check
   `gh pr view <pr> --comments` to confirm every image URL uses
   `github.com/user-attachments/`.

5. **Clean up:** minimise superseded `## Snapshots` comments via GitHub's
   GraphQL `minimizeComment` (`OUTDATED`) mutation so only the newest stays
   visible, and stop the preview server.

## Troubleshooting

| Symptom                                         | Fix                                                                                          |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `unknown flag: --attach`                        | Upgrade GitHub CLI to 2.99.0 or later.                                                       |
| Image missing from the table                    | The body path did not match the `--attach` path; unreferenced files are appended at the end. |
| Page unstyled or blank                          | Build and preview with `PAGES_BASE` set, and open the URL with the base path.                |
| LinkedIn text stuck on "Loading the formatter…" | Run `vp run wheels`, then rebuild.                                                           |
| Preview port already in use                     | Stop the earlier `vp preview` or `vp run e2e` server and retry.                              |
