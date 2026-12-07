# Notes and capture

Read the vault and folder instructions before writing. Reuse an existing folder that matches the project or topic by case-insensitive name. If the work needs a new folder, name it the way the vault names its existing folders. Honor the vault's current conventions for tags, links, properties, and attachments.

## Capture

Inspect the notes and relevant subfolders where the topic belongs. Update an existing note that already covers the topic. Create a note when the topic has a distinct home, and use the vault root only for vault-wide material. Use scoped filesystem edits when Obsidian CLI is unavailable. Put a supplied image where the vault keeps attachments and link it in the vault's existing style. Read back the result and report the path and whether it was created or updated. A capture leaves folder indexes alone.

## Deliver a research note

Use this when the user asks for research delivered as a note in the vault.

Read the vault's settings as the skill describes. `research.folder` names the folder for research notes, `Research` by default. Use that folder beneath the folder for the project or topic the research belongs to, or beneath the vault root when the vault is not organized that way. `research.fileNameStyle` sets the file name: `title` writes the research question as a readable title such as `Offline Sync Options.md`, and `kebab-case` writes `offline-sync-options.md`.

Write one note per research request. Update an earlier research note only when the user identifies it by path or title. For a new note, create the file exclusively. Stop on an occupied file name and settle the intended title with the user before writing. Give the note these parts, under the vault's own heading conventions where it has them:

- The question, in the user's words.
- The findings, each with its source: a file and line, a document title, or a URL.
- The open questions, including anything that could not be reached or verified.

Keep code and configuration read-only while researching, and report the exact note path.

In Claude Code the `brain-jar:vault-researcher` agent does this work in its own context. Dispatch it when the research is long enough to crowd the conversation. Give it the question, the vault's absolute root, the folder for the note, and the file name style. On hosts without that agent, do the work directly.
