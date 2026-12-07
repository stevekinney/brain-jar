# Brain Jar

<img src="./assets/icon.png" width="96" height="96" alt="Brain Jar icon">

If you keep your notes in [Obsidian](https://obsidian.md/), you've probably asked a coding agent to "check my vault" and watched it grep the wrong folder, invent a naming scheme, and append the same line twice. Brain Jar is a plugin for [Claude Code](https://code.claude.com/docs/en/overview) and [Codex](https://developers.openai.com/codex/) that teaches the agent to work in the vault you already have: find what your notes say, research a question, capture a decision, and keep links and indexes honest.

It doesn't impose a folder layout or a note-taking method. It reads your vault's conventions and follows them, and the few things it can't infer come from one small configuration file.

## What you get

| Part | What it does | Who can start it |
| --- | --- | --- |
| `obsidian-vault` skill | Reads, researches, captures and edits single notes, and audits without changing anything | You or the agent |
| `vault-repair` skill | Rewrites a folder's index note, or applies one change across several notes | Only you, by name |
| `vault-setup` skill | Writes and validates your vault's `.brain-jar.json` | Only you, by name |
| `vault-researcher` agent | Researches one question in its own context and writes one note (Claude Code only) | You or the agent |
| Vault guard hook | Refuses shell commands that delete, move or overwrite files in a vault | Runs on its own |
| `brain-jar.mjs` script | Validates configuration and checks or repairs folder indexes | The skills, or you |

## Requirements

- Claude Code or Codex.
- [Node.js](https://nodejs.org/) 20 or newer on your `PATH`, for the script and the guard. The scripts use nothing outside Node's standard library.
- macOS or Linux.
- Optional: the [Obsidian CLI](https://obsidian.md/help/cli), which you enable in Obsidian under Settings → General. With it, the agent can move and rename notes with their links rewritten and send deleted notes to the trash. Without it, Brain Jar reads and edits Markdown files directly and reports link-sensitive changes as pending.

## Install

Register the [Steve Kinney marketplace](https://github.com/stevekinney/agent-plugins) once for each host, then install the plugin.

### Claude Code

```sh
claude plugin marketplace add 'stevekinney/agent-plugins#main'
claude plugin install brain-jar@stevekinney --scope user
```

### Codex

```sh
codex plugin marketplace add stevekinney/agent-plugins --ref main
codex plugin add brain-jar@stevekinney
```

Open a fresh session afterwards. Codex asks you to review and trust the guard hook before it runs.

## Tell it which vault

Brain Jar picks the vault in this order:

- The vault you name in your request, by name or by path.
- The vault a project points at, when the project's root holds a `.brain-jar.json` with a `vault` key.
- The vault that holds the working directory. A vault is any folder that holds an `.obsidian` folder.

If more than one vault is plausible, the agent asks. The [configuration reference](documentation/configuration.md) covers both files.

## Work in a vault with `obsidian-vault`

This is the skill you'll use most, and the agent loads it on its own when you mention your vault. In Claude Code you can also start it as `/brain-jar:obsidian-vault`; in Codex, pick it from the skill list or mention `$obsidian-vault`.

It handles five kinds of request:

- **Find an answer**: "What did I conclude about offline sync, and what was the evidence?" The agent searches titles and headings first, reads the passages that matter, follows links to the underlying evidence, and cites the note path and section. When notes disagree, it reports the conflict.
- **Capture**: "Capture this decision in my vault." It looks for a note that already covers the topic and updates it, and creates a new note only when the topic needs its own home. It reads the note back afterwards and tells you the path.
- **Research**: "Research how our retry logic works and leave a note." It writes one note with the question, the findings with their sources, and the open questions. In Claude Code it can hand long research to the `vault-researcher` agent.
- **Carry work forward**: checkpoints another session can resume, architecture notes, and briefs built from a research note. Ticket and delivery status stay with whatever already owns them, and the note links there.
- **Audit**: "Which notes in this folder have broken links?" It reports candidates with paths and evidence, and changes nothing.

An ordinary request covers the one note it names. When a request would rewrite an index or change several notes, the skill finishes its read-only report and asks you to start `vault-repair`.

## Repair with `vault-repair`

`vault-repair` only runs when you start it: `/brain-jar:vault-repair` in Claude Code, or `$vault-repair` in Codex. The agent can't decide to run a bulk change on a hunch.

```text
/brain-jar:vault-repair index Projects/Website
/brain-jar:vault-repair fix the links broken by renaming Roadmap to Plan
```

For a folder index, it runs the bundled script: a check that shows what would change, then the repair. The repair adds notes missing from the list, removes entries whose note is gone, keeps your aliases, and leaves everything outside the list section alone. Running it twice changes nothing the second time.

For a change across several notes, it audits first and shows you the list. After your go-ahead it records a recovery point, makes one change and verifies it, and then applies the rest. It stops when a result is ambiguous.

## Configure with `vault-setup`

`vault-setup` also only runs when you start it. It looks at what your vault already does, proposes a `.brain-jar.json` with only the settings that differ from the defaults, writes it after you approve, and validates it.

```text
/brain-jar:vault-setup ~/Documents/Notes
```

You never need this file if the defaults suit you. The [configuration reference](documentation/configuration.md) lists every key.

## The vault guard

Deleting a note with `rm` skips Obsidian's trash, and moving one with `mv` breaks every link that points at it. So, Brain Jar installs a hook that checks each shell command before it runs and refuses the ones that would delete, move away or overwrite files inside a vault. The agent is told to use the Obsidian CLI instead.

The guard reads command text, which makes it a seatbelt and not a sandbox. The [guard reference](documentation/vault-guard.md) lists exactly what it catches, what it misses, and how to turn it off for a vault.

## The script

The skills run this for you, and you can run it yourself. It lives in the installed plugin's `scripts` folder.

```sh
node scripts/brain-jar.mjs configuration --vault ~/Documents/Notes
node scripts/brain-jar.mjs index check Projects/Website --vault ~/Documents/Notes
node scripts/brain-jar.mjs index repair Projects/Website --vault ~/Documents/Notes
```

Every command prints JSON and exits 0 for a pass, 1 for a failure, and 2 when it could not run. The [script reference](documentation/script.md) has the details.

## What it won't do

- It doesn't reorganize your vault or pick a method for you. The second-brain guidance describes trade-offs between approaches and leaves the choice with you.
- It doesn't back up your vault. Sync isn't a backup: it faithfully propagates a mistaken edit to every device.
- It doesn't send your notes anywhere. The skills tell the agent to keep vault content out of web searches and uploads unless you say otherwise.

## Development

The [development guide](documentation/development.md) covers the repository layout, the tests, the routing evals, and how to try a change in a disposable profile.

```sh
node --test tests/*.test.mjs
node verify-package.mjs
claude plugin validate --strict .
```

Brain Jar is released under the [MIT License](LICENSE).
