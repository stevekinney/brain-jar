---
name: vault-repair
description: Repair an Obsidian vault on request. Rewrites one folder's index note to match the folder, or applies one change across several notes, such as fixing broken links, renaming or moving a set of notes, or migrating a property. Starts only when the user asks for it by name.
disable-model-invocation: true
argument-hint: "index <folder> | <the repair to make>"
---

# Repair an Obsidian vault

The request names the repair. If it does not say which vault, which folder, or which notes, ask before reading further.

## Confirm the vault

Verify the vault root and read its settings with Brain Jar's script, which needs Node.js 20 or newer:

```sh
node <plugin root>/scripts/brain-jar.mjs configuration --vault "<vault root>"
```

The plugin root is two folders above this skill's folder. In Claude Code the script is `${CLAUDE_SKILL_DIR}/../../scripts/brain-jar.mjs`. Exit 1 means the vault's `.brain-jar.json` is wrong; report the message and stop. Exit 2 means the script could not run; report why and stop.

## Repair a folder index

A folder index is one note that lists every Markdown note directly inside its folder, under one heading. Subfolders and the index itself are not listed. The vault's settings name the file, the heading, and the link style.

First check, which writes nothing, and show the user what would change:

```sh
node <plugin root>/scripts/brain-jar.mjs index check "<folder>" --vault "<vault root>"
```

Exit 0 means the index is current, and there is nothing to repair. Exit 1 prints the entries to add and remove and any lines in the section that are not list entries. Then repair:

```sh
node <plugin root>/scripts/brain-jar.mjs index repair "<folder>" --vault "<vault root>"
```

The repair creates a missing index, adds missing notes, and removes entries whose note is gone. It keeps an existing entry's alias or heading link, keeps everything outside the section, and writes nothing when the index is already current. Exit 0 prints the result. Exit 1 means it refused, because the section holds lines that are not single-link list entries; show those lines and ask the user to move them or to approve removing them by hand. Exit 2 means it could not run. Repair one named folder per run, and do not edit the index by hand to work around a refusal.

## Repair several notes

Use this for any other change that touches more than one note. Read the vault operations reference in the `obsidian-vault` skill, `../obsidian-vault/references/vault-operations.md`, before changing anything.

Start with a read-only audit inside the requested scope. List each note the repair would change, with its path, the exact change, and the evidence that it is a defect. An unresolved link may be intentional, an orphan may be an entry point, and an old note may still be correct. Leave those out unless the user included them.

Show the list and wait for the user's go-ahead. A go-ahead covers that list only.

Before the first write, establish a recovery point: a commit in a vault that Git tracks, or a copy of the affected notes outside the vault. Record where it is. Do not start while sync or conflict resolution is in progress, and note any changes that were already pending.

Make one representative change and verify it, including the links that point at the note. Then apply the rest. Use the Obsidian CLI's `move`, `rename`, and `delete` for notes, so links are rewritten and deleted notes go to the trash. Use targeted edits for content. Re-read each file immediately before editing it, and stop if it changed.

Stop and report when a change fails verification, when a note outside the approved list would be affected, or when a command's result is ambiguous. Inspect the vault before retrying anything.

## Report

Give the recovery point, each note changed with its old and new path or a summary of the edit, each note skipped with the reason, the checks run with their exit codes, and anything that could not be verified.
