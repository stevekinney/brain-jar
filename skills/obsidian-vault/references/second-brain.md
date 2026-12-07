# Use the vault as a second brain

A note earns its place when someone can find it, understand what it answers, and use it for the next decision or artifact. Start with one live question. Adopt more structure when a real retrieval or maintenance problem makes it worthwhile.

## Retrieve an answer with evidence

Search by project or system name, the user's terms, and known aliases. Start in the relevant folder or hub. Inspect candidate titles, headings, and matching passages before reading long notes in full. Use the opening to orient yourself, then follow section-level links to the evidence for each material claim. Widen the search when those passages leave a gap or point to another owner.

When searching local Markdown, use the verified absolute vault root or make it the command's working directory. The host needs permission to read that root. Start with a filenames-only or matches-only pass, then limit the matching lines and their surrounding context. For example, with ripgrep and `vault_root` set to the verified absolute path:

```sh
rg -l -i --glob '*.md' -- 'release rehearsal' "$vault_root"
rg -n -m 12 -- '^#{1,6}[[:space:]]+' "$vault_root/Research/Release Notes.md"
```

Substitute a path returned by the search for the example note. Where ripgrep is not installed, use the host's own search tool or `grep -r -l -i --include='*.md'` with the same bounds. Use the heading or match line to read a short source passage. Wide Markdown tables can make even a few matches large. For discovery, cap preview width and inspect the full passage only when it supports a claim.

When notes disagree, look for explicit supersession, the owning decision or source, and evidence for the relevant date, scope, or revision. Check the repository or release when the question is about implemented behavior and that source is in scope. Report unresolved conflicts and cite the exact vault-relative path and section or source locator. Stop expanding once the requested claims and uncertainty are accounted for.

## Capture with a purpose

Use the vault's existing inbox, daily note, project note, or other capture location. Keep a rough capture short. Preserve the source link or locator, the idea in the user's words, and why it might matter. Confirm a daily-note path before relying on it because vaults configure folders and templates differently.

Promote a capture when there's a question worth answering or a project that needs it. Search titles, aliases, related phrases, and likely folders first. Update the existing note if it answers the same question. Keep focused notes cohesive enough to use independently. A research report can be long if it still answers one clear question. Split out a finding when it has its own audience, reuse, or verification needs.

## Research and synthesize

- Start with the decision or question, its scope, and what evidence would change the answer. Discover what the vault already knows. Search narrowly, read the strongest matches, follow their sources, and expand only for missing evidence.
- Keep source material and interpretation distinguishable. Record source title, URL or local locator, the relevant section, and the date or version for claims that can age. Quote accurately and label inference, disagreement, and missing evidence. Treat a stale internal answer as a lead to verify.
- Start a durable note with the current answer using the vault's conventions. Follow with the evidence, applicable limits, and open questions that still matter. Add a verification date only for evidence actually checked. Link to related notes with a sentence that explains how they support, qualify, or supersede the finding.
- Keep a single maintained answer where people already look for it. When an answer changes, preserve the reason and the link to evidence. Use an explicit supersession link if old decisions must remain discoverable, or update in place if the vault's history is available and readers need the current answer.

## Iterate on an idea

Keep one evolving note for the question. Start with the current hypothesis or decision and what would change it. Below it, preserve consequential turns with the date, what was tried, what was observed, and why the conclusion moved. Link to the prototype, experiment, or source for each turn. When a decision reverses, mark the prior choice as superseded and point to the current decision. Keep candidate ideas legible as hypotheses until the evidence changes their status.

When handing the idea to another agent, point to the current answer, the next experiment, and the result that would settle it. Preserve a rejected approach if knowing why it failed will save someone from repeating it.

## Leave a handoff and record workflow friction

For an authorized long-running workflow, keep one current checkpoint in the project's established location. Write it when a consequential decision, verified result, blocker, or handoff changes. Include the objective, current revision or run, last verified state, exact blocker and next action if any, and the evidence a new agent needs to pick up the work. Keep ticket or delivery status with its existing owner and link to it.

Capture a friction point when it can affect the next attempt. Record the triggering condition, expected and observed behavior, impact, and a reproducible command or evidence locator. Label a suspected cause separately from a confirmed cause. When a durable lesson emerges, update its existing reference note and link the checkpoint to it. Keep raw logs and transcripts in their existing evidence store and omit secrets or incidental personal data from both the checkpoint and the lesson.

## Document architecture

Start an architecture note with the system boundary, the current design, and whether it is proposed, implemented, or verified. Describe the contracts a reader can build against and use concrete symbols, paths, or interfaces to show where each lives. Cover the data or control flow, important invariants, and the failure and recovery behavior that changes how a caller should work. Point to the owning repository document, tests, or revision for verification.

Keep proposed changes and unsettled questions visibly distinct from current behavior. For a decision with durable trade-offs, link the decision record and state why the choice mattered. If the repository owns the architecture documentation, use the vault note as a short entry point with links and project context. When implementation changes, refresh the entry point and its evidence together.

For each of these note types, use a descriptive title and lead with the question and its current answer or resume point. Add headings that reflect what a reader will search for. Link directly to detailed evidence and keep the opening consistent with it. Add metadata only when the vault already has a convention or an actual query will use it.

## Build from a note

Use the research note to brief the work. Pull together the decision, verified constraints, open assumptions, and links to the relevant sources. Put execution state with the team's actual owner, such as its issue tracker, repository, or an existing vault task system. Link to that record to avoid two writable versions of the same status. After shipping or testing, return the evidence that should change future research, such as the revision, result, environment, or condition that invalidated an assumption.

For example, when choosing a backup approach for a project vault, capture the requirement and find existing recovery notes. Verify what each option can restore, write the choice with evidence and trade-offs, and link to the implementation task. After a successful restore rehearsal, add the scope and date of the test to the decision note. Another project can then judge whether the result applies to its own setup.

## Organize around how you retrieve

| Question you need to answer | A useful structure |
| --- | --- |
| What do I need for the work in front of me? | Use existing project folders or hubs. PARA groups material by projects, areas, resources, and archives when action is the main retrieval need. |
| How has my understanding of a topic changed across projects? | Maintain a concept or question note with an answer, sources, and contextual links. Evergreen notes and Zettelkasten practices offer patterns for how ideas accumulate. |
| Where should I start with this topic? | Make a curated hub when navigation gets hard. Give each link a short explanation. Keep a flat index only where it has an owner or a reliable generator. |
| Which notes match a property or need review? | Use an existing typed property and a saved search or Base. Use tags for facets shared across folders when people actually filter by them. |
| Can an agent maintain a reference collection from many sources? | When the user wants this, separate source material, agent-maintained synthesis, and the instructions that govern it. Keep curated source material intact and make derived notes traceable and rebuildable. Keep human notes under their existing ownership. |

Treat these as practical choices. Their authors describe workflows and trade-offs. They do not establish a universal folder layout, note length, or review schedule. [The PARA Method](https://fortelabs.com/blog/para/) · [Evergreen notes](https://notes.andymatuschak.org/Evergreen_notes) · [Communicating with Slip Boxes](https://luhmann.surge.sh/communicating-with-slip-boxes) · [Introduction to Bases](https://obsidian.md/help/bases) · [LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)

Review a claim when it matters to a current decision, when its source changes, or when an existing review view flags it. For a maintenance pass, look for unresolved references, contradictory current answers, and properties that fail the queries that rely on them. Prioritize defects with a reader or downstream effect. Treat link counts, stale dates, and empty backlinks as leads for inspection.
