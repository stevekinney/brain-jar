# Configuration

Brain Jar works without any configuration. When your vault does something the defaults don't match, such as naming its index notes `Home.md`, you say so in one file: `.brain-jar.json`.

There are two places the file can live, and each holds different keys.

## In the vault

A `.brain-jar.json` at the vault's root sets that vault's conventions. Every key is optional.

```json
{
  "index": {
    "fileName": "Index.md",
    "heading": "Contents",
    "linkStyle": "wikilink"
  },
  "research": {
    "folder": "Research",
    "fileNameStyle": "title"
  },
  "guard": "deny"
}
```

That example spells out the defaults. A real file only needs the keys you want to change.

| Key | Meaning | Values | Default |
| --- | --- | --- | --- |
| `index.fileName` | The name of a folder's index note | A Markdown file name with no folder part | `Index.md` |
| `index.heading` | The level-two heading the list sits under | Heading text, without the `#` marks | `Contents` |
| `index.linkStyle` | How index entries link to notes | `wikilink` writes `[[Note]]`; `markdown` writes `[Note](Note.md)` | `wikilink` |
| `research.folder` | The folder that delivered research notes go in | A relative folder with no `..` segment | `Research` |
| `research.fileNameStyle` | How a research note's file is named | `title` gives `Offline Sync Options.md`; `kebab-case` gives `offline-sync-options.md` | `title` |
| `guard` | Whether the [vault guard](vault-guard.md) refuses destructive shell commands in this vault | `deny`, `off` | `deny` |

`research.folder` is used beneath the folder for the project or topic the research belongs to. In a vault that isn't organized by project, it sits at the vault root.

## In a project

When you work in a code repository and want the agent to use a particular vault, put a `.brain-jar.json` at the project's root with one key.

```json
{
  "vault": "~/Documents/Notes"
}
```

The path can be absolute, start with `~/`, or be relative to the file. The file holds only `vault`: conventions belong to the vault, so every project that points at it gets the same ones.

## Unknown keys are refused

A misspelled key would otherwise be ignored, and you'd spend an afternoon wondering why your setting did nothing. So, the validator rejects any key it doesn't know, at every level, and names it:

```text
/path/to/Notes/.brain-jar.json: unknown key index.fileNam
```

It also rejects a `vault` key in a vault's own file, and convention keys in a project's file.

## Check a file

The `vault-setup` skill writes and validates the file for you. To check one yourself, run the bundled script with [Node.js](https://nodejs.org/) 20 or newer.

```sh
node scripts/brain-jar.mjs configuration --vault ~/Documents/Notes
```

It prints the vault it resolved, where that answer came from, and the settings in force. Exit 0 means the configuration is valid, 1 means the file is wrong, and 2 means no vault was found or a file couldn't be read. The [script reference](script.md) describes the output.

## What isn't configurable

Everything else comes from the vault itself. The agent reads your instruction files, your templates, your existing notes and Obsidian's own settings, and follows what it finds for tags, properties, attachments and folder names. If you want a rule followed that the vault doesn't already show, write it in an instruction file at the vault root, such as `AGENTS.md` or `CLAUDE.md`.
