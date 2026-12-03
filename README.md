# Brain Jar

<img src="./assets/icon.png" width="96" height="96" alt="Brain Jar icon">

Brain Jar helps you use your existing Obsidian vault to research questions, capture ideas, and trace decisions to their sources.

## Install

Register the [Steve Kinney marketplace](https://github.com/stevekinney/agent-plugins) once for each host. If you installed from the local Brain Jar catalog, install from the public catalog and verify the skill in a fresh session before retiring the local copy. If you already installed `brain-jar@lostgradient`, follow the [migration guide](https://github.com/stevekinney/agent-plugins#move-an-existing-installation).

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

## Use Brain Jar

Open a fresh session and choose the `obsidian-vault` skill from Brain Jar. Name your vault or give its path, then ask a question or request a specific edit. Enable the optional Obsidian CLI for app-aware operations such as link resolution. [Obsidian CLI](https://obsidian.md/help/cli)

The same skill provides a fallback for reading local Markdown when Obsidian CLI access is unavailable. Review the [skill and its references](skills/obsidian-vault/SKILL.md) for the workflows and their write boundaries.

## Development

The source uses one shared skill tree and native manifests for Claude Code and Codex. The package check uses Python 3.9 or newer.

```sh
python3 verify-package.py
claude plugin validate --strict .
```

The separately named local catalogs are available for testing edits in disposable host profiles.
