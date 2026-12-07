---
name: vault-setup
description: Set up Brain Jar for an Obsidian vault. Inspects the vault's existing conventions, writes or updates its .brain-jar.json after showing the proposed contents, can point a project at the vault, and validates the result. Starts only when the user asks for it by name.
disable-model-invocation: true
argument-hint: "[vault path]"
---

# Set up Brain Jar for a vault

Use the vault path in the request. Without one, use the vault that holds the working directory, and ask when there is none. Verify the root: a vault holds an `.obsidian` folder.

## The settings

`.brain-jar.json` at the vault root sets the vault's conventions. Every key is optional, and a vault with no file uses the defaults. Unknown keys are refused.

| Key | Meaning | Values | Default |
| --- | --- | --- | --- |
| `index.fileName` | The name of a folder's index note | A Markdown file name with no folder | `Index.md` |
| `index.heading` | The level-two heading the list sits under | Heading text without `#` | `Contents` |
| `index.linkStyle` | How index entries link to notes | `wikilink`, `markdown` | `wikilink` |
| `research.folder` | The folder for delivered research notes | A relative folder | `Research` |
| `research.fileNameStyle` | How a research note's file is named | `title`, `kebab-case` | `title` |
| `guard` | Whether shell commands that delete, move, or overwrite vault files are refused | `deny`, `off` | `deny` |

A `.brain-jar.json` in a project folder that is not a vault holds one key, `vault`: the vault's path, absolute, relative to that file, or starting with `~/`. Convention keys are refused there.

## Inspect before proposing

Read the vault's instruction files and its existing `.brain-jar.json`, if any. Then look for what the vault already does:

- **Index notes**: look in a few folders for a note that lists its siblings. Note its file name, the heading above the list, and whether entries are `[[wikilinks]]` or `[text](file.md)` links.
- **Link style**: read `useMarkdownLinks` in `.obsidian/app.json`. `true` means Markdown links.
- **Research notes**: look for a folder that holds research notes and how its files are named.
- **Recovery**: check whether Git tracks the vault. Recommend keeping `guard` at `deny` either way, and say that `off` is the owner's choice.

## Propose, then write

Show the proposed file in full, with only the keys that differ from the defaults, and say what each one was inferred from. Ask about anything the vault does not settle. Write the file only after the user approves the contents. Preserve existing keys the user did not ask to change.

If the user wants a project to use this vault, show the one-key project file and write it to that project's root after approval.

## Validate

Run Brain Jar's script, which needs Node.js 20 or newer:

```sh
node <plugin root>/scripts/brain-jar.mjs configuration --vault "<vault root>"
```

The plugin root is two folders above this skill's folder. In Claude Code the script is `${CLAUDE_SKILL_DIR}/../../scripts/brain-jar.mjs`. Exit 0 prints the settings now in force; show them. Exit 1 names the wrong key; correct the file and run it again. Exit 2 means the script could not run; report why, and say the file is unvalidated. For a project file, run the script from the project folder without `--vault` and confirm it reports the intended vault.

Report each file written, its path, and the validation result.
