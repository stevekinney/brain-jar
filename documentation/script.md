# The script

`scripts/brain-jar.mjs` does the two jobs that shouldn't be left to a language model's judgment: deciding whether a configuration file is valid, and working out exactly which entries a folder index needs.

It needs [Node.js](https://nodejs.org/) 20 or newer and nothing else. It runs on macOS and Linux.

## Find the script

The script is in the `scripts` folder of the installed plugin.

- **Claude Code**: `${CLAUDE_PLUGIN_ROOT}/scripts/brain-jar.mjs` inside a skill or hook.
- **Codex**: `${CODEX_HOME:-$HOME/.codex}/plugins/cache/stevekinney/brain-jar/<version>/scripts/brain-jar.mjs`. `codex plugin list --marketplace stevekinney --json` reports the version.
- **A checkout**: `scripts/brain-jar.mjs` at the repository root.

## Exit codes

Every command uses the same three.

| Code | Meaning |
| --- | --- |
| 0 | Pass |
| 1 | Failure: the thing checked is wrong |
| 2 | Could not run: no vault, an unreadable file, bad arguments, or a Node.js older than 20 |

Results go to standard output as JSON. Messages for exit 1 and 2 go to standard error.

## Which vault

Each command takes `--vault <path>`. Without it, the script walks up from the working directory and uses the first folder that either holds `.obsidian` or holds a `.brain-jar.json` naming a vault.

## `configuration`

```sh
node scripts/brain-jar.mjs configuration --vault ~/Documents/Notes
```

Prints the vault, how it was found, and the settings in force with defaults filled in.

```json
{
  "vault": "/path/to/Notes",
  "source": "argument",
  "configurationFile": null,
  "configuration": {
    "index": { "fileName": "Index.md", "heading": "Contents", "linkStyle": "wikilink" },
    "research": { "folder": "Research", "fileNameStyle": "title" },
    "guard": "deny"
  }
}
```

`source` is `argument`, `project-configuration` or `working-directory`. `configurationFile` is `null` when the vault has no file. Exit 1 means a file exists and is wrong; the message names the file and the key.

## `index check`

```sh
node scripts/brain-jar.mjs index check Projects/Website --vault ~/Documents/Notes
```

Compares a folder with its index note and writes nothing. The folder is relative to the vault root.

A folder's index lists every Markdown file directly inside that folder, as one list entry each, under one level-two heading. Subfolders aren't descended into, and the index doesn't list itself. The check is a set difference in both directions: notes missing from the list, and entries whose note is gone. File modification times play no part, because sync tools touch them for reasons that have nothing to do with content.

```json
{
  "vault": "/path/to/Notes",
  "folder": "Projects/Website",
  "index": "Projects/Website/Index.md",
  "status": "stale",
  "added": ["Launch Plan"],
  "removed": ["Old Roadmap"],
  "duplicates": [],
  "unrecognized": []
}
```

An entry that links into a different folder, such as `[[Other/Launch Plan]]`, doesn't count as this folder's note even when the names match. It's reported under `removed` with its path.

`status` is `current`, `stale` or `missing`. `duplicates` names any note the section lists more than once; a repair keeps the first entry and drops the rest. `unrecognized` holds lines inside the section that aren't single-link list entries. Exit 0 means `current`; exit 1 means `stale` or `missing`.

## `index repair`

```sh
node scripts/brain-jar.mjs index repair Projects/Website --vault ~/Documents/Notes
```

Brings the index in line with the folder. `status` in the output is `created`, `repaired` or `current`.

- A missing index is created with the folder's name as its title, then the section.
- An existing index has only its section rewritten. Front matter, the title, an introduction and later sections are left as they were.
- An index with no such section gets one appended.
- Entries are sorted by name, ignoring case.
- A note whose name holds `#`, `|`, `^`, `[` or `]` gets a Markdown link even in a wikilink vault, because `[[Issue #4]]` would mean a heading in a note called `Issue`.
- An entry that already exists keeps its exact text, so `[[Launch Plan|The plan]]` keeps its alias.
- A current index isn't written at all. The file keeps its bytes and its modification time.
- The file's line endings are kept.

Exit 1 means the repair was refused or didn't hold. It refuses when the section holds lines that aren't list entries, such as a sentence of introduction, because rewriting the section would delete them. Move those lines above the heading and run it again.

Exit 2 covers a folder that doesn't exist or resolves outside the vault, including through a symbolic link. It also covers an index note that is itself a symbolic link, which the script won't read or write through, and an index that changed between the check and the write.
