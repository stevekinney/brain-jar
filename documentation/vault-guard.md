# The vault guard

An agent that wants a note gone will reach for `rm`. In a vault, that skips Obsidian's trash, and the note is simply gone. `mv` is quieter and arguably worse: the note survives, and every link that pointed at it breaks.

The guard is a `PreToolUse` hook, which is a script the host runs before each tool call. It reads each shell command before it runs and refuses the ones that would do this to a vault.

## What it refuses

A vault is any folder that holds an `.obsidian` folder. Symbolic links are resolved first, so a vault reached through a linked folder is still a vault, and removing a link that merely points into one is allowed. The guard checks the paths in a command, resolved against the working directory, and follows a `cd` earlier in the same command, including inside a subshell.

| Command | Refused when |
| --- | --- |
| `rm`, `rmdir`, `unlink`, `shred` | A target is inside a vault, or there's no target and the working directory is |
| `find` with `-delete`, or `-exec` running `rm`, `rmdir`, `unlink`, `shred` or `mv` | A search root is inside a vault |
| `rsync` with a `--delete` option or `--remove-source-files` | A path is inside a vault |
| `mv` | A source is inside a vault, or the move would replace a file in one |
| `cp` | The copy would replace a file inside a vault |

For `mv` and `cp`, the destination is the last argument, or the folder named by `-t` or `--target-directory`. The guard works out where each source would land: a wildcard in a file name is matched against its folder, a folder is walked so a merge onto existing notes is caught even when the destination is a folder that holds the vault, and `-T` or `--no-target-directory` is honored. A copy onto a symbolic link counts as a copy onto the file it points at. A source written as a folder's contents (`.`, `dir/.` or `dir/`) is checked against the destination itself, and `--parents` against the rebuilt path. When the destination is inside a vault and a source is a brace list, a bracket pattern, a wildcard in a folder name or a shell variable other than `$HOME`, the guard can't tell where it lands and refuses rather than guess.

Copying a note out of a vault is allowed. So is bringing a new file in under a name that isn't taken, and so is any command that only reads.

When the guard refuses a command, the agent sees the reason and is told to use the [Obsidian CLI](https://obsidian.md/help/cli) instead, where `move` and `rename` rewrite links and `delete` uses the trash.

## What it misses

The guard reads command text. It's a seatbelt, and it won't stop a determined driver. It doesn't see:

- Files written through redirection, such as `echo > note.md`.
- Anything a script or another program does once it's running, including `git clean`, `git rm`, `python`, or a `Makefile`.
- The paths `xargs` feeds to a command. `xargs rm` is refused only when the working directory is inside a vault.
- Commands hidden inside `eval` or command substitution. A command passed to `bash -c` or `sh -c` is checked.
- Paths built from shell variables or command substitution, unless the working directory is itself inside a vault. The one exception is a `cp` or `mv` whose destination is plainly in a vault, which is refused when a source can't be resolved.
- Other commands that can overwrite a file, such as `install`, `ln -f`, `tee`, `dd`, and `rsync` without a delete option.
- The host's own file tools. Edits made with those go through the host's permission prompts.

It also errs the other way now and then. It reads every line of a command as a command, so a here-document whose text contains `rm` followed by a vault path is refused. Write that file with the host's file tool instead, or run the command yourself.

## Turn it off

If Git tracks your vault and you'd sooner have the agent use the shell freely, set `guard` to `off` in the vault's `.brain-jar.json`.

```json
{
  "guard": "off"
}
```

The setting applies to that vault only. If the configuration file is wrong, for example a misspelled `guard` key, the guard stays on.

## Exit codes

The hook follows the contract both hosts share.

| Code | Meaning |
| --- | --- |
| 0 | The command may run |
| 2 | The command is refused, and the reason is on standard error |
| 1 | The guard couldn't read its input |

Both hosts treat exit 1 as a non-blocking error, so the command still runs. The guard only fails that way before it has seen a command. If it fails while checking a command that deletes, moves or copies, it refuses the command.

## Requirements and cost

The hook needs [Node.js](https://nodejs.org/) 20 or newer on your `PATH`. If `node` isn't found, the host reports a hook error and runs the command unguarded.

It starts one short Node process for each shell command the agent runs. Commands with no delete, move or copy in them exit before touching the disk.

In Codex, the hook runs only after you review and trust it.
