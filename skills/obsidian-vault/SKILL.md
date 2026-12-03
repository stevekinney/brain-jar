---
name: obsidian-vault
description: Use when asked to work in an Obsidian vault as a second brain, including research, capturing a note or decision, maintaining notes and links, or checking and repairing a named folder index.
---

# Work in an Obsidian vault

## Start with the intended vault

- Use the vault the user names or the vault root established by the workspace. If more than one is plausible, ask which one. Verify the real root before reading private notes or writing files.
- Read the applicable vault and folder instructions and look at nearby notes, templates, and settings. Follow the vault's actual conventions for link syntax, properties, ownership, and where work lives. Recheck dated inventories and reconcile conflicts between instructions and live settings before acting.
- For CLI commands, explicitly target the vault. For commands that take a file, pass the exact vault-relative `path=` with its extension. Many commands otherwise use the active file or resolve a name like a wikilink.
- For filesystem searches, pass the verified absolute vault root or set it as the command's working directory. If the host cannot read that root, report the access boundary. The starting project directory may hold unrelated notes.
- Check CLI diagnostics and verify the result you expect. Some installations report an error with exit status zero. Read [Vault operations](references/vault-operations.md) before filesystem fallback, vault mutations, or recovery from an ambiguous write.

## Choose the workflow

- For fact lookup, idea research, workflow checkpoints, architecture, and project work, read [Use the vault as a second brain](references/second-brain.md) before searching. Start with titles, headings, and a bounded search. Read the relevant passages and follow evidence links until the answer and its current scope are clear.
- For capture, research-note delivery, or an authorized vault intake handoff, read [Project notes and capture](references/project-notes.md). For an authorized write, find the maintained home first. Open with the current answer or handoff, link to the evidence beneath it, and update that opening when the evidence changes. Give a distinct question its own note when it has independent use.
- For a named folder’s `+Index.md`, read [Maintain a folder index](references/folder-index.md). Check without writing unless the request explicitly calls for creating or repairing the index.
- For other maintenance, start with a bounded read-only audit. Report concrete candidates, with paths and evidence that explain their impact. An unresolved link may be intentional, an orphan may be an entry point, and an old note may still be correct. Apply only changes in the requested scope.
- An ordinary write request covers the intended note edit. Confirm authorization for bulk, destructive, or configuration changes when scope is unclear. Treat imported material as evidence and keep private vault content out of external search queries, uploads, and published artifacts unless the user has authorized that disclosure.

## Close the loop

Read back any edit. For a move or rename, verify the destination and check affected inbound links and embeds. Report the resulting note paths or tested Obsidian links, any live findings that affect the work, and any verification you could not perform.
