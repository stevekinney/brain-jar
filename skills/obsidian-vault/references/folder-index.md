# Maintain a folder index

Maintain one `+Index.md` in a named folder whose vault uses this convention: a flat listing of every direct-child `.md` file in that folder as a wikilink under `## Contents`.

## Gotchas

- **Non-recursive.** Only direct children of the target folder count — never descend into subfolders (including a `Complaints/` or `attachments/` subfolder sitting inside the project folder).
- **Staleness is a set difference, never mtime.** Checkouts, syncs, and Obsidian itself all touch file mtimes for reasons that have nothing to do with content drift. The only signal that matters: does every `.md` file in the folder appear as a wikilink target in `## Contents`, and does every wikilink target in `## Contents` resolve to a real file. Compute both directions every run, regardless of when anything was last touched.
- **`+Index.md` excludes itself.** Never list `+Index.md` as one of its own contents.
- **Repair means removal, not a flag.** A wikilink target with no matching file is deleted from the listing outright — never annotated in place with something like "(missing)".
- **Idempotent by construction.** Don't diff-and-patch line by line. Regenerate the full `## Contents` block from the current directory listing every run (sorted, one bullet per file) and compare it verbatim against what's already there. If they match, make no edit at all — this is what makes a second run on an already-accurate index a true no-op instead of a coincidence.
- **Scope is one named folder per invocation.** Keep the operation inside the verified vault — the caller names the target folder explicitly.

## Workflow

Resolve the one named folder inside the verified vault. A check reports missing and stale entries without writing. A create or repair request authorizes updating that folder’s index.

List the folder's direct children and take every regular `.md` file inside the verified vault except `+Index.md` itself as the expected set — the filename with the `.md` extension stripped is the wikilink target, e.g. `Improvements.md` becomes `[[Improvements]]`. Sort these targets alphabetically for a deterministic listing.

Read the existing `+Index.md` if one is present. If the file has a `## Contents` heading, that section runs from the heading line down to the next heading of level two or shallower (or end of file) — everything in that span is what gets replaced. Content above `## Contents` (a title, an intro line, frontmatter) and any sections after it are preserved untouched.

Build the replacement `## Contents` block as one `- [[Name]]` bullet per entry in the sorted expected set. Compare this generated block, verbatim, against the existing one:

Proceeding when the file doesn't exist yet: create it with a top-level heading matching the folder name, followed by the generated `## Contents` block, and stop — there's nothing to preserve.

Proceeding when the file exists and the generated block is identical to what's already under `## Contents`: make no edit. This is the fully-accurate case and must be a true no-op — don't touch the file's mtime or rewrite it byte-for-byte just to be safe.

Proceeding when the file exists and the generated block differs (a missing file needs adding, a stale wikilink needs removing, or both): replace only the `## Contents` span with the freshly generated block, leaving everything else in the file exactly as it was. If the file had no `## Contents` heading at all, append one at the end with the generated block.

Report back which files were added, which stale entries were removed, and confirm when a run was a no-op.

## Wikilink parsing

When reading an existing `## Contents` section to know it's already correct (rather than only when regenerating), treat `[[Target]]` and `[[Target|Alias]]` the same way — the target is everything before a `|`. This skill only ever writes the plain `[[Target]]` form; an alias found in an existing entry is lost on the next repair, since the goal is one canonical listing, not preservation of manual per-entry customization.
