# Where PatchPort goes next

Try a handoff in your own repo. [Tell us where you got stuck](https://github.com/joesexplores/patchport/issues/new). Include your OS, Git version and a small synthetic example. Please keep private code and real credentials out of issues.

## Shipped in v0.5.0

- [Named checkpoints](README.md#track-multiple-handoffs) track separate handoffs and exclusions in one worktree. List or delete them with `patchport checkpoints`.

## Shipped in v0.4.0

- [Path exclusions](README.md#exclude-files-from-a-handoff) support multiple files and folders, a preview and matching drift checks.

## Shipped in v0.3.0

- [Structured drift checks](README.md#check-a-handoff-from-a-script) let agents detect stale handoffs with `patchport check --json`.

## First milestones

- **Capture failing tests.** Accept an explicit text file with a test summary. Redact it, strip terminal escapes and reserve a configurable space for it. Never execute a pasted command.
- **Hand off committed work.** Support comparison to a specific base commit, including merge-base and detached HEAD tests.
- **Review before copying.** Select and deselect files in the offline viewer and rebuild the copied brief from the selection.

## Contributing

Use Node 20 or newer and Git. Run `npm test`, then `node bin/patchport.js demo`. For a CLI change, include a regression test in a temporary Git repository. For a viewer change, check a narrow screen, keyboard input and offline use.

Keep the default path local and dependency-free. Describe what data leaves the machine if you propose an optional integration. Releases should have a tested improvement and short notes showing how to use it. Automated work should be labeled in the release notes.
