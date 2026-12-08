#!/usr/bin/env node
// Check Brain Jar's package layout and that both hosts are told the same thing.
// Requires Node.js 20 or newer. Uses no packages outside the standard library.
// Exit codes: 0 the package agrees, 1 a check failed, 2 the check could not run.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** A check ran and the package is wrong. */
export class PackageError extends Error {}

const shippedFolders = ['skills', 'agents', 'hooks', 'scripts', 'documentation', 'evals'];
const generated = [join('evals', 'results')];
const setupSpecific = [/\/Users\/[A-Za-z]/u, /\/home\/[a-z]/u, /~\/Vaults/u, /Lost Gradient/u];

function read(file) {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error('Could not read ' + file + ': ' + error.message);
  }
}

function json(file) {
  const source = read(file);
  try {
    return JSON.parse(source);
  } catch (error) {
    throw new PackageError(file + ' is not valid JSON: ' + error.message);
  }
}

/**
 * Files under a folder that Git ignores there, as absolute paths. Empty when the folder is not in a Git
 * work tree or Git is not installed, so every file is checked.
 */
function ignoredFiles(root) {
  const result = spawnSync('git', ['-C', root, 'ls-files', '--others', '--ignored', '--exclude-standard', '-z'], { encoding: 'utf8' });
  if (result.status !== 0 || !result.stdout) return new Set();
  return new Set(result.stdout.split('\0').filter(Boolean).map((path) => join(root, path)));
}

function files(folder) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (generated.some((ignored) => path.endsWith(ignored))) return [];
    return entry.isDirectory() ? files(path) : [path];
  });
}

function frontmatter(source) {
  const match = /^---\n([\s\S]*?)\n---\n/u.exec(source);
  if (!match) return null;
  return Object.fromEntries(match[1].split('\n').filter((line) => /^[A-Za-z-]+:/u.test(line)).map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]));
}

/** Run every check against the package at root. Returns the problems found. */
export function verify(root) {
  if (!existsSync(join(root, 'plugin.json'))) throw new Error('No plugin.json in ' + root);
  const problems = [];
  const name = (file) => relative(root, file);

  const portable = json(join(root, 'plugin.json'));
  const claude = json(join(root, '.claude-plugin/plugin.json'));
  for (const field of ['name', 'version', 'description', 'author', 'license']) {
    if (JSON.stringify(portable[field]) !== JSON.stringify(claude[field])) problems.push('Manifest field differs between plugin.json and .claude-plugin/plugin.json: ' + field);
  }
  if (!portable.license || !existsSync(join(root, 'LICENSE'))) problems.push('The package needs a LICENSE file and a license field in both manifests.');

  const marketplace = json(join(root, '.agents/plugins/marketplace.json'));
  const entries = (marketplace.plugins ?? []).filter((entry) => entry.name === portable.name);
  if (entries.length !== 1) problems.push('The Codex marketplace must list this package exactly once.');
  else if (entries[0].source?.source !== 'local' || resolve(root, entries[0].source.path ?? '') !== root) problems.push('The Codex marketplace must point to this package root.');

  const skillsRoot = join(root, 'skills');
  const skills = existsSync(skillsRoot) ? readdirSync(skillsRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name) : [];
  if (!skills.length) problems.push('The package ships no skills.');
  for (const skill of skills) {
    const file = join(skillsRoot, skill, 'SKILL.md');
    if (!existsSync(file)) {
      problems.push('Missing ' + name(file));
      continue;
    }
    const source = read(file);
    const fields = frontmatter(source);
    if (!fields || fields.name !== skill) problems.push(name(file) + ' must begin with frontmatter whose name is ' + skill + '.');
    if (!fields?.description) problems.push(name(file) + ' needs a description.');
    else if (fields.description.length > 1024) problems.push(name(file) + ' has a description longer than 1,024 characters.');
    if (source.split('\n').length > 500) problems.push(name(file) + ' is longer than 500 lines.');
    const policy = join(skillsRoot, skill, 'agents/openai.yaml');
    const explicitOnCodex = existsSync(policy) && /^\s*allow_implicit_invocation:\s*false\s*$/mu.test(read(policy));
    const explicitOnClaude = fields?.['disable-model-invocation'] === 'true';
    if (explicitOnClaude !== explicitOnCodex) problems.push('The ' + skill + ' skill must need an explicit start on both hosts or on neither: disable-model-invocation in SKILL.md and allow_implicit_invocation: false in agents/openai.yaml.');
  }

  // A file Git ignores is never committed, so it is not part of the package.
  const ignored = ignoredFiles(root);
  const shipped = [join(root, 'README.md'), ...shippedFolders.flatMap((folder) => files(join(root, folder)))].filter((file) => existsSync(file) && !ignored.has(file) && statSync(file).size < 1_000_000);
  for (const file of shipped) {
    const source = read(file);
    for (const pattern of setupSpecific) {
      if (pattern.test(source)) problems.push(name(file) + ' contains setup-specific text matching ' + pattern + '.');
    }
    if (!file.endsWith('.md')) continue;
    const prose = source.replace(/^```[\s\S]*?^```/gmu, '').replace(/`[^`\n]*`/gu, '');
    for (const [, link] of prose.matchAll(/\]\(<?([^)>\s]+)>?(?:\s+"[^"]*")?\)/gu)) {
      if (/^[a-z][a-z0-9+.-]*:/iu.test(link) || link.startsWith('#')) continue;
      let target;
      try {
        target = resolve(dirname(file), decodeURI(link.split('#')[0]));
      } catch {
        target = null;
      }
      if (!target || !(target + sep).startsWith(root + sep) || !existsSync(target)) problems.push('Broken package link in ' + name(file) + ': ' + link);
    }
  }
  return problems;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const root = resolve(process.argv[2] ?? dirname(fileURLToPath(import.meta.url)));
  try {
    const problems = verify(root);
    if (problems.length) {
      console.error(problems.join('\n'));
      process.exitCode = 1;
    } else console.log('Brain Jar manifests, marketplace, skills, and links agree.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = error instanceof PackageError ? 1 : 2;
  }
}
