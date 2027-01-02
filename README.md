# PatchPort

**“Finish the project using PatchPort.”** Say it in a fresh Codex or Claude Code chat in the same Git project. The agent reads your current edits and any saved notes, then works on the unfinished task. No manual handoff to paste.

## Set up once

Install with Git and Node.js 20+ on your PATH.

```sh
npm install -g github:joesexplores/patchport#v0.6.0
patchport setup
```

1. **Optional before switching** — Tell your first agent “Save progress using PatchPort.” It records a short goal and next step locally.
2. **In your new chat** — Open the same folder and branch on the same machine. Say “Finish the project using PatchPort.” Without notes, the agent uses current changes and tests. It may ask what you intended.
3. **If the skill doesn't activate** — Say “Run `patchport resume` and use the result to finish the task.” The agent needs terminal access. If it uses another checkout or a cloud machine, use the manual handoff below.

Setup adds [a personal skill](src/patchport/SKILL.md) in both `~/.agents/skills/patchport` and `~/.claude/skills/patchport`. It leaves different existing skills untouched. To uninstall, remove only the PatchPort skill folders you installed and run `npm uninstall -g patchport`.

`patchport save --goal "..." --next "..."` replaces notes for the current branch inside the worktree’s Git directory. `patchport resume` reads them alongside fresh edits without replacing your drift baseline. Saved notes can become stale. PatchPort cannot read earlier chats. The CLI runs locally without an API key. Your coding agent can send the context it reads to its model provider. Use trusted projects and keep private information out of notes.

[Try the live demo](https://joesexplores.github.io/patchport/) · [Download the offline demo](https://github.com/joesexplores/patchport/releases/download/v0.6.0/demo.html) · [Releases](https://github.com/joesexplores/patchport/releases) · [Roadmap](ROADMAP.md)

[![Try the interactive walkthrough of a shopping cart bug in Claude and Codex](docs/walkthrough.png)](https://joesexplores.github.io/patchport/)

[Try the guided walkthrough](https://joesexplores.github.io/patchport/) to see why two $40 hoodies still cost $40. Compare the simulated replies with and without the handoff. The downloadable demo below shows the full code viewer with a separate sample project.

## Try it on sample code

```sh
patchport demo --html demo.html
```

Open `demo.html` in your browser. The demo uses a built-in example and leaves your Git repository alone.

## Hand off your own work

From anywhere in a trusted Git working tree, describe what you're trying to do and what the next agent should try first.

```sh
patchport --goal "Stop chat replies from jumping while I read older messages" \
  --next "Reproduce on mobile Safari and check scroll recovery" \
  --budget 8000 --html "$HOME/handoff.html" --out "$HOME/handoff.md"
```

1. Open `handoff.html`. Search by path and expand the diffs. **View Markdown** shows the full brief, including files hidden by the search filter.
2. Review the text for sensitive data, then **Copy Markdown** and paste it into the next agent's chat. The agent still needs access to your working tree to edit it.
3. Before reusing that brief, run `patchport check` in the same worktree. If it reports changes, regenerate the brief with new output paths or add `--force` to replace the files.

For a terminal-only handoff, run `patchport` with no arguments. Markdown goes to stdout. Keep exported files outside the repository so they don't turn up in your next diff.

## Include a test failure

Give the next agent a short log from a test you already ran. Save the relevant output as UTF-8 text, then run this from your project.

```sh
patchport --test-output "$HOME/cart-test.log" --test-budget 1200 --html "$HOME/cart-review.html"
```

PatchPort reads the file locally and never runs commands from it. It strips terminal formatting, masks likely secrets and shows the same excerpt in the Markdown and offline viewer. Review logs for private data before sharing. Use a regular file up to 1 MiB. Symlinks, binary data and sensitive paths are rejected.

The Markdown block defaults to at most 2,000 characters, capped at half the overall budget. Choose a limit from 100 to half of `--budget`. Longer logs keep the beginning and show a truncation notice. An in-project log is automatically excluded from the file list and subsequent drift check for this handoff. Log contents are not saved to the baseline. Supply the flag again for each export.

## Exclude files from a handoff

Preview which changed paths match your exclusions, then create the handoff with the same flags.

```sh
patchport --exclude "team notes" --exclude local.txt --list-skipped
patchport --exclude "team notes" --exclude local.txt --html "$HOME/review.html"
```

Use literal paths from the repository root with forward slashes. Matching ignores case and includes all descendants of a directory. Use one flag per path. Globs and parent paths are rejected. Preview lists matching paths after built-in privacy filters, with best-effort redaction. It prints no diffs and leaves your baseline alone.

`patchport check` reuses the exclusions stored in the local baseline. Repeat the flags for each new export or `patchport resume`. Exclusions filter file entries only. Notes, other files and agents with direct project access can still reveal information about those paths. Review before sharing.

## Track multiple handoffs

Give each handoff a name to check it independently. For example, send the first brief to a reviewer, edit your code, then generate a second brief for a coding agent.

```sh
patchport --checkpoint review --exclude drafts
patchport --checkpoint implementation
patchport checkpoints
patchport check --checkpoint review --json
patchport checkpoints --delete review
```

Each name stores its own comparison metadata and exclusions in the current worktree’s Git directory. Reusing a name replaces that checkpoint. The default baseline and `patchport save` notes stay separate. A checkpoint cannot restore code or reproduce the original brief. Keep an export if you need the text later.

Use 1–48 lowercase letters, digits, hyphens or underscores, starting with a letter or digit. Choose non-sensitive names because they appear in local filenames. Deleting a checkpoint removes only its comparison metadata.

## Check a handoff from a script

Run `patchport check --json` in the same worktree after creating a handoff. For example, editing a file that was already in the handoff produces this result.

```json
{"drift":true,"changes":[{"type":"changed","path":"src/cart.js"}]}
```

- Exit 0 returns `{"drift":false,"changes":[]}`. Exit 1 means the checkout changed. Exit 2 indicates an error, such as a missing baseline, with a diagnostic on stderr and no JSON.
- File events include a repository-relative path with best-effort redaction. `new` means the path entered the change list, `changed` means its contents or status changed, and `cleared` means it left the list (for example, after committing).
- `branch` and `head` events have no path. The report omits diffs, hashes and notes. Checking never updates the baseline.

## What gets captured

- **Scope.** The current branch, HEAD, working edits against HEAD and eligible untracked files. Staged and unstaged changes are combined. Chat history and previously committed diffs stay out.
- **Size.** The default budget is 12,000 Markdown characters. Set `--budget` from 1,000 to 200,000. Large diffs can be shortened and files omitted. Collection stops above 200 eligible paths. Binary content and working files over 1 MiB are skipped.
- **Privacy.** PatchPort skips symlinks and [common sensitive and generated paths](src/privacy.js), then masks likely secrets. Redaction can miss values. Treat both exports as private source code and review them before sharing.
- **Change detection.** By default, each handoff replaces a local `patchport.json` in the worktree's Git directory. It stores branch, HEAD, paths, statuses and fingerprints for collected changes, including files outside the text budget. Use `--no-save` to keep your last baseline. Check exits with `0` for unchanged, `1` for changes and `2` for an error.

## Contribute

Run `npm test` from a clone. Pick a [roadmap item](ROADMAP.md) or [report a handoff that went wrong](https://github.com/joesexplores/patchport/issues/new) with a small synthetic example.

[MIT license](LICENSE)
