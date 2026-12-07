#!/usr/bin/env node
// PreToolUse hook for Claude Code and Codex: stop a shell command that would delete, move away,
// or overwrite files inside an Obsidian vault. A vault is any folder that holds .obsidian.
// Requires Node.js 20 or newer. Uses no packages outside the standard library.
//
// Reads the hook's JSON payload on standard input.
// Exit codes: 0 allow, 2 deny (the reason is on standard error), 1 the guard could not read
// its input. Both hosts treat 1 as a non-blocking error, so the command still runs.
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadVaultConfiguration, realPath as real, vaultContaining } from '../scripts/configuration.mjs';

const destructive = /\b(rm|rmdir|unlink|shred|mv|cp|find|rsync)\b/u;

/**
 * Split a command line into simple commands, each a list of words. Quotes group; they do not nest.
 * An unquoted parenthesis becomes a one-word command, so the caller can tell where a subshell ends.
 */
export function splitCommands(line) {
  const commands = [];
  let words = [];
  let word = '';
  let inWord = false;
  let quote = null;
  const endWord = () => {
    if (inWord) words.push(word);
    word = '';
    inWord = false;
  };
  const endCommand = () => {
    endWord();
    if (words.length) commands.push(words);
    words = [];
  };
  for (let index = 0; index < line.length; index++) {
    const character = line[index];
    if (quote) {
      if (character === quote) quote = null;
      else if (character === '\\' && quote === '"' && index + 1 < line.length) word += line[++index];
      else word += character;
    } else if (character === '\'' || character === '"') {
      quote = character;
      inWord = true;
    } else if (character === '\\' && index + 1 < line.length) {
      if (line[index + 1] === '\n') index++;
      else {
        word += line[++index];
        inWord = true;
      }
    } else if (character === '(' || character === ')') {
      endCommand();
      commands.push([character]);
    } else if ('\n;|&`'.includes(character)) endCommand();
    else if (character === ' ' || character === '\t') endWord();
    else {
      word += character;
      inWord = true;
    }
  }
  endCommand();
  return commands;
}

function expand(word) {
  const home = homedir();
  if (word === '~' || word.startsWith('~/')) return home + word.slice(1);
  return word.replace(/^\$\{?HOME\}?(?=\/|$)/u, home);
}

const isOption = (word) => word.startsWith('-') && word !== '-';

/**
 * Where a command's path argument really points. The entry itself is the last name inside its real
 * parent folder, so removing a symbolic link is judged by where the link sits, and removing a file
 * through a linked folder is judged by where the file sits. A folder that is entered is followed fully.
 */
const entryAt = (path) => join(real(dirname(path)), basename(path));
const prefixes = ['sudo', 'command', 'env', 'exec', 'nohup', 'time', 'xargs', 'if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{'];

/**
 * The operands of a cp or mv, as written. The destination is the last operand unless a target-directory
 * option names it: -t DIR, -tDIR, --target-directory DIR or --target-directory=DIR. With -T or
 * --no-target-directory the destination is the target itself, never a folder to copy into.
 */
function copyOperands(rest) {
  const operands = [];
  let target = null;
  let literal = false;
  let exact = false;
  let parents = false;
  for (let index = 0; index < rest.length; index++) {
    const word = rest[index];
    if (literal || !isOption(word)) operands.push(word);
    else if (word === '--') literal = true;
    else if (word === '--no-target-directory') exact = true;
    else if (word === '--parents') parents = true;
    else if (word.startsWith('--target-directory=')) target = word.slice('--target-directory='.length);
    else if (word === '--target-directory') target = rest[++index] ?? null;
    else if (!word.startsWith('--')) {
      const at = word.indexOf('t');
      if (word.slice(1, at === -1 ? undefined : at).includes('T')) exact = true;
      if (at !== -1) target = word.slice(at + 1) || (rest[++index] ?? null);
    }
  }
  if (target !== null) return { sources: operands, destination: target, intoFolder: true, exact: false, parents };
  return { sources: operands.slice(0, -1), destination: operands[operands.length - 1], intoFolder: false, exact, parents };
}

/**
 * The paths a source operand stands for. A word that names something on disk is that path. Otherwise a
 * star or question mark in the last name is matched against its folder, the way a shell would. Returns null
 * when the word holds a bracket pattern, a brace list, a variable or a wildcard in a folder name, none of
 * which this guard resolves.
 */
function sourcePaths(word, at) {
  const path = at(word);
  if (existsSync(path)) return [path];
  const written = expand(word);
  if (/[{$[]/u.test(written)) return null;
  if (!/[*?]/u.test(written)) return [path];
  const folder = dirname(path);
  if (/[*?]/u.test(folder)) return null;
  const name = basename(path);
  const pattern = new RegExp('^' + name.replace(/[.+^${}()|\\\]]/gu, '\\$&').replace(/\*/gu, '.*').replace(/\?/gu, '.') + '$', 'u');
  try {
    return readdirSync(folder).filter((entry) => pattern.test(entry) && (name.startsWith('.') || !entry.startsWith('.'))).map((entry) => join(folder, entry));
  } catch {
    return [];
  }
}

const kindOf = (path) => {
  try {
    return statSync(path).isDirectory() ? 'folder' : 'file';
  } catch {
    return null;
  }
};

/**
 * The guarded vault in which copying or moving a source to a target would replace a file, or null.
 * A folder source is walked alongside the target, through every name the two share, so the vault is
 * found wherever the files land, including when the destination is a folder that holds a vault. A copy
 * writes through a landing file that is a symbolic link, so that file counts as wherever it points;
 * a move replaces the link itself. Linked folders inside the source are followed, as cp -L would, and
 * each real folder pair is visited once so a loop of links ends.
 */
function replacedIn(source, target, vaultOf, throughLinks, seen = new Set()) {
  const existing = kindOf(target);
  if (existing === null) return null;
  if (existing === 'file') return vaultOf(target) ?? (throughLinks ? vaultOf(real(target)) : null);
  if (kindOf(source) !== 'folder') return null;
  const pair = real(source) + '\0' + real(target);
  if (seen.has(pair)) return null;
  seen.add(pair);
  let shared;
  try {
    const landing = new Set(readdirSync(target));
    shared = readdirSync(source).filter((entry) => landing.has(entry));
  } catch {
    return vaultOf(target);
  }
  for (const entry of shared) {
    const vault = replacedIn(join(source, entry), join(target, entry), vaultOf, throughLinks, seen);
    if (vault) return vault;
  }
  return null;
}

/** Decide whether one shell command line may run. Returns null to allow, or the reason to deny. */
export function reasonToDeny(commandLine, startingDirectory) {
  if (!destructive.test(commandLine)) return null;
  const guarded = new Map();
  const vaultOf = (path) => {
    const vault = vaultContaining(path);
    if (!vault) return null;
    if (!guarded.has(vault)) {
      let mode = 'deny';
      try {
        mode = loadVaultConfiguration(vault).configuration.guard;
      } catch {
        // An unreadable or invalid configuration leaves the guard on.
      }
      guarded.set(vault, mode !== 'off');
    }
    return guarded.get(vault) ? vault : null;
  };
  const deny = (vault, what) => what + ' inside the Obsidian vault at ' + vault + '. Use the Obsidian command-line interface (move, rename, delete) so links are updated and deleted notes go to the trash, or make the change in Obsidian. The vault owner can turn this guard off by setting "guard": "off" in the vault\'s .brain-jar.json.';

  let directory = startingDirectory;
  const outer = [];
  for (const words of splitCommands(commandLine)) {
    if (words.length === 1 && words[0] === '(') {
      outer.push(directory);
      continue;
    }
    if (words.length === 1 && words[0] === ')') {
      directory = outer.pop() ?? directory;
      continue;
    }
    let first = 0;
    while (first < words.length && (/^[A-Za-z_][A-Za-z0-9_]*=/u.test(words[first]) || prefixes.includes(words[first]) || (first > 0 && words[first - 1] === 'xargs' && isOption(words[first])) || (first > 1 && words[first - 2] === 'xargs' && isOption(words[first - 1]) && isOption(words[first])))) first++;
    if (first >= words.length) continue;
    const name = basename(words[first]);
    const rest = words.slice(first + 1);
    const at = (word) => resolve(directory, expand(word));
    const literalFrom = rest.indexOf('--');
    const paths = rest.filter((word, index) => (literalFrom !== -1 && index > literalFrom) || !isOption(word)).map(at);

    if (['sh', 'bash', 'zsh', 'dash'].includes(name)) {
      const flag = rest.findIndex((word) => /^-[a-z]*c$/u.test(word));
      const reason = flag !== -1 && rest[flag + 1] ? reasonToDeny(rest[flag + 1], directory) : null;
      if (reason) return reason;
      continue;
    }
    if (name === 'cd') {
      if (paths.length) directory = real(paths[0]);
      continue;
    }
    if (['rm', 'rmdir', 'unlink', 'shred'].includes(name)) {
      for (const path of paths.length ? paths : [directory]) {
        const vault = vaultOf(path);
        if (vault) return deny(vault, 'This command deletes files');
      }
    } else if (name === 'find') {
      const removes = rest.some((word, index) => word === '-delete' || (['-exec', '-execdir', '-ok', '-okdir'].includes(word) && ['rm', 'rmdir', 'unlink', 'shred', 'mv'].includes(basename(rest[index + 1] ?? ''))));
      if (!removes) continue;
      const firstExpression = rest.findIndex((word) => isOption(word) || word === '(' || word === '!');
      const roots = (firstExpression === -1 ? rest : rest.slice(0, firstExpression)).map((word) => real(resolve(directory, expand(word))));
      for (const path of roots.length ? roots : [directory]) {
        const vault = vaultOf(path);
        if (vault) return deny(vault, 'This find command deletes or runs a command on files');
      }
    } else if (name === 'rsync') {
      if (!rest.some((word) => word.startsWith('--del') || word === '--remove-source-files')) continue;
      for (const path of paths) {
        const vault = vaultOf(real(path));
        if (vault) return deny(vault, 'This rsync command deletes files');
      }
    } else if (name === 'mv' || name === 'cp') {
      const operands = copyOperands(rest);
      if (!operands.sources.length || operands.destination === undefined) continue;
      const destination = real(at(operands.destination));
      if (name === 'mv') {
        for (const word of operands.sources) {
          for (const source of sourcePaths(word, at) ?? [at(word)]) {
            const vault = vaultOf(source);
            if (vault) return deny(vault, 'This mv command moves files without updating the links that point at them');
          }
        }
      }
      const overwrites = 'This ' + name + ' command would overwrite an existing file';
      const intoFolder = !operands.exact && (operands.intoFolder || kindOf(destination) === 'folder');
      for (const word of operands.sources) {
        const sources = sourcePaths(word, at);
        if (sources === null) {
          const vault = vaultOf(destination);
          if (vault) return deny(vault, 'This ' + name + ' command names its sources with a pattern or variable the guard cannot resolve, so it may overwrite an existing file');
          continue;
        }
        for (const source of sources) {
          const targets = [intoFolder ? join(destination, basename(source)) : destination];
          // A source written as a folder's contents (., .., or on BSD a trailing slash) merges into the destination itself.
          if (intoFolder && /(^|\/)\.{1,2}\/*$|\/$/u.test(word)) targets.push(destination);
          // GNU cp --parents rebuilds the source path, as written, beneath the destination.
          if (operands.parents) targets.push(join(destination, dirname(expand(word)), basename(source)));
          for (const target of targets) {
            const vault = replacedIn(source, target, vaultOf, name === 'cp');
            if (vault) return deny(vault, overwrites);
          }
        }
      }
    }
  }
  return null;
}

async function main() {
  let payload;
  try {
    payload = JSON.parse(readFileSync(0, 'utf8'));
  } catch (error) {
    console.error('Brain Jar vault guard could not read the hook payload: ' + error.message);
    return 1;
  }
  const input = payload?.tool_input ?? {};
  const command = typeof input.command === 'string' ? input.command : typeof input.cmd === 'string' ? input.cmd : '';
  if (payload?.tool_name !== 'Bash' || !command) return 0;
  const directory = typeof payload.cwd === 'string' && payload.cwd ? payload.cwd : process.cwd();
  let reason;
  try {
    reason = reasonToDeny(command, directory);
  } catch (error) {
    reason = 'Brain Jar vault guard failed while checking a command that deletes, moves, or copies files (' + error.message + '), so it is refusing the command.';
  }
  if (!reason) return 0;
  console.error(reason);
  return 2;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) process.exitCode = await main();
