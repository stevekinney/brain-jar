"""Check Brain Jar's local package layout and cross-host consistency."""

import argparse
import json
from pathlib import Path
import re


def verify(root: Path) -> None:
    portable = json.loads((root / "plugin.json").read_text())
    claude = json.loads((root / ".claude-plugin/plugin.json").read_text())
    for field in ("name", "version", "description", "author"):
        if portable[field] != claude[field]:
            raise ValueError(f"Manifest field differs: {field}")

    marketplace = json.loads((root / ".agents/plugins/marketplace.json").read_text())
    entries = [entry for entry in marketplace["plugins"] if entry["name"] == portable["name"]]
    if len(entries) != 1:
        raise ValueError("The Codex marketplace must list this package exactly once.")
    source = entries[0]["source"]
    if source["source"] != "local" or (root / source["path"]).resolve() != root:
        raise ValueError("The Codex marketplace must point to this local package root.")

    skill_root = root / "skills/obsidian-vault"
    skill = skill_root / "SKILL.md"
    if not re.match(r"^---\nname: obsidian-vault\n", skill.read_text()):
        raise ValueError("The shared skill must be named obsidian-vault.")
    for markdown in (root / "README.md", *skill_root.rglob("*.md")):
        for link in re.findall(r"\]\(([^)]+)\)", markdown.read_text()):
            if "://" in link or link.startswith("#"):
                continue
            target = (markdown.parent / link.split("#", 1)[0]).resolve()
            if not target.is_relative_to(root) or not target.is_file():
                raise ValueError(f"Invalid package link in {markdown.relative_to(root)}: {link}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", nargs="?", type=Path, default=Path(__file__).resolve().parent)
    arguments = parser.parse_args()
    try:
        verify(arguments.root.resolve())
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f"{error}\n")
    print("Brain Jar manifests, marketplace, and skill references agree.")
