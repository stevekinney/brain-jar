---
name: obsidian-vault
description: Use before reading from, searching for, or writing to an Obsidian vault, including when a vault is only where the result should be saved. Covers finding what the vault already says, delivering research as a vault note, capturing a note or decision, editing or linking a note, and checking a folder index or the vault's health without changing it. Repairs that rewrite an index or change several notes belong to vault-repair.
---

# Work in an Obsidian vault

## Start with the intended vault

- Use the vault the user names or the vault root established by the workspace. If more than one is plausible, ask which one. Verify the real root before reading private notes or writing files.
- Read the applicable vault and folder instructions and look at nearby notes, templates, and settings. Follow the vault's actual conventions for link syntax, properties, ownership, and where work lives. Recheck dated inventories and reconcile conflicts between instructions and live settings before acting.
- For CLI commands, explicitly target the vault. For commands that take a file, pass the exact vault-relative `path=` with its extension. Many commands otherwise use the active file or resolve a name like a wikilink.
- For filesystem searches, pass the verified absolute vault root or set it as the command's working directory. If the host cannot read that root, report the access boundary. The starting project directory may hold unrelated notes.
- Check CLI diagnostics and verify the result you expect. Some installations report an error with exit status zero. Read [Vault operations](references/vault-operations.md) before filesystem fallback, vault mutations, or recovery from an ambiguous write.

## Read the vault's configuration

A vault may hold a `.brain-jar.json` at its root that sets its index note's name and heading, its link style, and where research notes go. A project may hold one that names its vault. When a workflow below depends on one of those settings, read them with Brain Jar's script, which needs Node.js 20 or newer:

```sh
node <plugin root>/scripts/brain-jar.mjs configuration --vault "<vault root>"
```

The plugin root is two folders above this skill's folder. In Claude Code the script is `${CLAUDE_SKILL_DIR}/../../scripts/brain-jar.mjs`. Leave out `--vault` to use the vault that holds the working directory or the one the project's file names. Exit 0 prints the vault and its settings as JSON. Exit 1 means the file is wrong, and the message names the key; report it and use no setting from that file. Exit 2 means no vault was found or Node.js is unavailable; ask which vault is meant, and use the documented defaults when the script cannot run. Explicit instructions from the user or the vault's own instruction files override a setting.

## Choose the workflow

- For fact lookup, idea research, workflow checkpoints, architecture, and project work, read [Use the vault as a second brain](references/second-brain.md) before searching. Start with titles, headings, and a bounded search. Read the relevant passages and follow evidence links until the answer and its current scope are clear.
- For capture or a research note someone asked to have delivered, read [Notes and capture](references/notes-and-capture.md). Find the maintained home first. Open with the current answer or handoff, link to the evidence beneath it, and update that opening when the evidence changes. Give a distinct question its own note when it has independent use.
- To check a folder's index note, run `node <plugin root>/scripts/brain-jar.mjs index check "<folder>" --vault "<vault root>"`, with the folder relative to the vault root. It writes nothing. Exit 0 means the index lists exactly the folder's own notes. Exit 1 means it is stale or missing, and the JSON lists what to add and remove. Exit 2 means it could not run. Report the result.
- For other maintenance, start with a bounded read-only audit. Report concrete candidates, with paths and evidence that explain their impact. An unresolved link may be intentional, an orphan may be an entry point, and an old note may still be correct.
- An ordinary write request covers the one note it names. Rewriting an index, or changing, moving, renaming, or deleting several notes, belongs to the `vault-repair` skill, which starts only when the user asks for it by name. Finish the read-only report, then tell the user to start `vault-repair` for the change. Creating or changing `.brain-jar.json` belongs to `vault-setup` in the same way.
- Treat imported material as evidence and keep private vault content out of external search queries, uploads, and published artifacts unless the user has authorized that disclosure.

## Close the loop

Read back any edit. For a move or rename, verify the destination and check affected inbound links and embeds. Report the resulting note paths or tested Obsidian links, any live findings that affect the work, and any verification you could not perform.
