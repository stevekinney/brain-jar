# Vault operations

## Confirm the target and the tools

The official CLI talks to the desktop app. Obsidian documents that the first CLI command can launch it. Check the installed CLI and its per-command help since capabilities depend on the installer and app versions. Official docs describe target resolution and minimum installer requirements. [Obsidian CLI](https://obsidian.md/help/cli)

```sh
command -v obsidian
obsidian version
obsidian help move
obsidian vaults verbose
obsidian 'vault=My Vault' vault info=path
obsidian 'vault=My Vault' file 'path=Projects/Planning.md'
obsidian 'vault=My Vault' search:context 'query=release checklist' 'path=Projects' limit=10 format=json
```

Compare the reported vault root to the intended canonical local path. A verified registered ID can disambiguate a display name where supported. Quote each full argument. Use structured output where supported and validate its shape. Some installers print startup diagnostics to stdout before the JSON payload or return exit status zero for a missing note. Inspect diagnostics before consuming the payload, and establish file existence or compare expected content independently. After an ambiguous result, inspect the vault before retrying, especially for an append that may already have landed.

If the CLI is missing or unusable, scoped file reads and searches still work once the root is verified. Avoid following links out of the vault, and exclude app state, trash, and Git internals from note searches. Read a known configuration or instruction file directly if needed. Explain when a finding needs Obsidian's link resolver to verify.

## Pick the operation that matches the task

| Intent | Tool and verification |
| --- | --- |
| Read or locate | Use `search`, `search:context`, `read`, or `outline`. Use `links` and `backlinks` for relationships. Inspect the relevant content and verify title, path, and anchor. |
| Create a note | Use `create path=…` without `overwrite`, or exclusive file creation when working directly. Check destination and parent first. Read back the complete note and check intended links. |
| Add or revise content | Use `append` for a deliberate addition, `property:set` for a supported single-property change, or a targeted file edit for prose and structured changes. Preserve unknown properties, comments, links, anchors, and unrelated content. Read back the changed section and inspect the diff. |
| Move or rename | Use `move path=… to=…` or `rename path=… name=…` with Obsidian's automatic internal link updates enabled. Preflight destination and capture backlinks for the target. Check that the old path disappeared, the expected destination exists, and affected references still resolve. Test a representative change before applying an authorized batch. |
| Retire or delete | Follow local archive and retention rules. Inspect backlinks and address the ones in scope before deleting. For an authorized deletion verify the vault's trash/recovery setting, use `delete path=…` without `permanent`, and verify both removal and recoverability. Deleting a target does not supply a replacement for its links. |
| Inspect vault health | Use `unresolved verbose format=json`, `orphans`, `deadends`, `properties`, or `base:query` as applicable. Filter results to the user’s scope and inspect examples before calling them defects. |

Keep `vault=` and exact `path=` in commands that take both. Verify paths are confined to the canonical vault, including any symlink traversal, and confirm the destination folder. Check `obsidian help <command>` for the argument shape. Use shell argument boundaries for paths and content, and account for CLI newline escaping. For arbitrary multiline content or private text, prefer a targeted local edit over putting it in a shell command line.

## Preserve links, content, and recovery

- Obsidian supports both wikilinks and Markdown links. Follow the local format, qualify ambiguous titles, and inspect headings, block IDs, embeds, aliases, and links in properties. Apply the same care to linked attachments. Obsidian can rewrite recognized internal links when automatic updates are enabled. External references, code literals, and other apps' links need their own checks. Filesystem moves lack Obsidian's coordinated rewrite. If an app-aware move is unavailable, report the move as pending unless a deliberate rewrite and verification plan is authorized. [Internal links](https://obsidian.md/help/links)
- For a direct in-place edit, re-read the affected file and compare the current content to the version you read. Stop and reconcile intervening edits. Use a targeted patch and verify the diff. Coordinate with other writers for sensitive or batched edits. A re-read reduces accidental overwrites and still leaves a race between the check and the write.
- Keep properties small and typed. Obsidian applies one type per property name across the vault. Keep existing keys unless the user requests a migration and you have checked queries, templates, scripts, and Bases that depend on them. [Properties](https://obsidian.md/help/properties)
- Keep a restorable backup independent of synchronization. Sync can propagate a mistaken edit or deletion. Git can recover content it actually tracked and retained, and Obsidian File Recovery has limited local snapshots. For a batch touching multiple notes, establish a usable recovery point and identify pre-existing changes before starting. Keep one sync method per vault where possible and avoid bulk edits while sync or conflict resolution is in progress. [Back up your Obsidian files](https://obsidian.md/help/backup) · [Sync your notes across devices](https://obsidian.md/help/sync-notes) · [File Recovery](https://obsidian.md/help/plugins/file-recovery)
- CLI access provides app-aware operations and also permits overwrites and permanent deletion. It does not provide approval, compare-and-swap, batch transactions, or a backup. Skill instructions are guidance. Shell hooks that examine command text can catch common mistakes and have coverage limited to their matched commands and host.
- Use a scoped diff or read-back plus a link check to verify changes. If reporting an `obsidian://open` link, percent-encode the verified vault name and vault-relative file parameter separately. Use the local path if the client cannot open Obsidian URIs. [Obsidian URI](https://obsidian.md/help/uri)
