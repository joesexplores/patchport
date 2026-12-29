# PatchPort

**Switch AI coding agents without re-explaining the task.** Turn your uncommitted Git changes, goal and next step into a Markdown brief for Claude Code, Codex, Cursor or any chat. Run `patchport check` before resuming to see what changed since you wrote it.

Runs locally with Git and Node.js 20+. No API key, server or runtime packages.

[Try the live demo](https://joesexplores.github.io/patchport/) · [Download the offline demo](https://github.com/joesexplores/patchport/releases/download/v0.1.0/demo.html) · [Releases](https://github.com/joesexplores/patchport/releases) · [Roadmap](ROADMAP.md)

[![Try the interactive walkthrough of a shopping cart bug in Claude and Codex](docs/walkthrough.png)](https://joesexplores.github.io/patchport/)

[Try the guided walkthrough](https://joesexplores.github.io/patchport/) to see why two $40 hoodies still cost $40. Compare the simulated replies with and without the handoff. The downloadable demo below shows the full code viewer with a separate sample project.

## Try it on sample code

```sh
npm install -g github:joesexplores/patchport#v0.1.0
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

## What gets captured

- **Scope.** The current branch, HEAD, working edits against HEAD and eligible untracked files. Staged and unstaged changes are combined. Chat history and previously committed diffs stay out.
- **Size.** The default budget is 12,000 Markdown characters. Set `--budget` from 1,000 to 200,000. Large diffs can be shortened and files omitted. Collection stops above 200 eligible paths. Binary content and working files over 1 MiB are skipped.
- **Privacy.** PatchPort skips symlinks and [common sensitive and generated paths](src/privacy.js), then masks likely secrets. Redaction can miss values. Treat both exports as private source code and review them before sharing.
- **Change detection.** Each handoff replaces a local `patchport.json` in the worktree's Git directory. It stores branch, HEAD, paths, statuses and fingerprints for collected changes, including files outside the text budget. Use `--no-save` to keep your last baseline. Check exits with `0` for unchanged, `1` for changes and `2` for an error.

## Contribute

Run `npm test` from a clone. Pick a [roadmap item](ROADMAP.md) or [report a handoff that went wrong](https://github.com/joesexplores/patchport/issues/new) with a small synthetic example.

[MIT license](LICENSE)
