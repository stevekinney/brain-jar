# Development

Brain Jar is one source tree that both hosts load. There's no build step.

## Layout

| Path | What it holds |
| --- | --- |
| `plugin.json` | The portable manifest [Codex](https://developers.openai.com/codex/plugins/build) reads, with its interface settings |
| `.claude-plugin/plugin.json` | The [Claude Code](https://code.claude.com/docs/en/plugins) manifest |
| `skills/` | The three skills. A skill that needs an explicit start carries `disable-model-invocation` for Claude Code and `agents/openai.yaml` for Codex |
| `agents/vault-researcher.md` | The Claude Code research agent |
| `hooks/` | The vault guard and its registration |
| `scripts/` | The command-line script and the modules behind it |
| `evals/` | Routing cases for `claude plugin eval` |
| `tests/` | Tests for every script |
| `documentation/` | These pages |
| `.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json` | Local catalogs, named `brain-jar-local`, for trying a change in a disposable profile |

## Checks

All of these need [Node.js](https://nodejs.org/) 20 or newer. The last needs Claude Code.

```sh
node --test tests/*.test.mjs
node verify-package.mjs
claude plugin validate --strict .
```

`node --test` runs the script tests against scratch vaults in the system's temporary folder. Nothing touches a real vault.

`verify-package.mjs` checks what the hosts' own validators don't. Files that Git ignores aren't part of the package, so it skips them. It exits 0 when the package agrees, 1 when a check fails, and 2 when it couldn't run. It checks that:

- The two manifests agree on name, version, description, author and licence.
- The licence file exists.
- Each skill's name matches its folder, and its description fits the [Agent Skills](https://agentskills.io/specification) limit.
- A skill needs an explicit start on both hosts or on neither.
- Every relative link in a shipped Markdown file resolves inside the package.
- No shipped file contains a home-folder path or other text from one person's setup.

## Routing evals

The cases in `evals/` check that `obsidian-vault` loads for vault requests and stays out of the way for everything else. Each run starts a real model session on your account, so they aren't part of the quick checks.

```sh
claude plugin eval . --runs 1
```

## Try a change

Load the working tree for one Claude Code session:

```sh
claude --plugin-dir .
```

For Codex, register the checkout as a local marketplace in a disposable profile and install from `brain-jar-local`:

```sh
codex plugin marketplace add .
codex plugin add brain-jar@brain-jar-local
```

Test against a scratch vault: any folder with an empty `.obsidian` folder inside it.

## Change a prompt

Skills and the agent carry instructions only. Leave out research notes, evaluation results and workarounds for one machine. Anything a vault owner would reasonably vary belongs in `.brain-jar.json` with a generic default, validated in `scripts/configuration.mjs`, and covered by a test.
