// Find the Obsidian vault a session means and read its Brain Jar configuration.
// Requires Node.js 20 or newer. Uses no packages outside the standard library.
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';

/** The one file a vault or a project uses to tell Brain Jar about itself. Every key is optional. */
export const configurationFile = '.brain-jar.json';

/** Defaults name nothing about any one vault. */
export const defaultConfiguration = Object.freeze({
  index: Object.freeze({ fileName: 'Index.md', heading: 'Contents', linkStyle: 'wikilink' }),
  research: Object.freeze({ folder: 'Research', fileNameStyle: 'title' }),
  guard: 'deny',
});

/** The configuration exists and is wrong: an unknown key, a wrong type, or a value outside its set. */
export class ConfigurationError extends Error {}

/** The question could not be answered: no vault was found, or a file could not be read. */
export class UnavailableError extends Error {}

function invalid(file, message) {
  throw new ConfigurationError(file + ': ' + message);
}

function object(value, label, file) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(file, label + ' must be an object');
  return value;
}

function text(value, label, file) {
  if (typeof value !== 'string' || !value.trim() || /[\r\n]/u.test(value)) invalid(file, label + ' must be a nonempty single-line string');
  return value;
}

function choice(value, label, choices, file) {
  if (!choices.includes(value)) invalid(file, label + ' must be one of: ' + choices.join(', '));
  return value;
}

function known(value, label, keys, file) {
  for (const key of Object.keys(value)) if (!keys.includes(key)) invalid(file, 'unknown key ' + label + key);
}

const conventionKeys = ['index', 'research', 'guard'];

/** Validate a vault's parsed configuration and fill in defaults. Unknown keys are refused so a typo cannot silently drop a setting. */
export function parseVaultConfiguration(value, file = configurationFile) {
  const root = object(value, 'the document', file);
  if ('vault' in root) invalid(file, 'vault belongs in a project\'s ' + configurationFile + ', not in the vault\'s own');
  known(root, '', conventionKeys, file);

  const index = root.index === undefined ? {} : object(root.index, 'index', file);
  known(index, 'index.', ['fileName', 'heading', 'linkStyle'], file);
  const fileName = index.fileName === undefined ? defaultConfiguration.index.fileName : text(index.fileName, 'index.fileName', file);
  if (/[\\/]/u.test(fileName) || !fileName.endsWith('.md') || fileName === '.md') invalid(file, 'index.fileName must be a Markdown file name with no folder, such as Index.md');
  const heading = index.heading === undefined ? defaultConfiguration.index.heading : text(index.heading, 'index.heading', file);
  if (heading.trim().startsWith('#')) invalid(file, 'index.heading is the heading text without the # marks');

  const research = root.research === undefined ? {} : object(root.research, 'research', file);
  known(research, 'research.', ['folder', 'fileNameStyle'], file);
  const folder = research.folder === undefined ? defaultConfiguration.research.folder : text(research.folder, 'research.folder', file);
  if (isAbsolute(folder) || folder.startsWith('~') || folder.split(/[\\/]/u).includes('..')) invalid(file, 'research.folder must be a relative folder with no .. segment');

  return {
    index: {
      fileName,
      heading: heading.trim(),
      linkStyle: index.linkStyle === undefined ? defaultConfiguration.index.linkStyle : choice(index.linkStyle, 'index.linkStyle', ['wikilink', 'markdown'], file),
    },
    research: {
      folder,
      fileNameStyle: research.fileNameStyle === undefined ? defaultConfiguration.research.fileNameStyle : choice(research.fileNameStyle, 'research.fileNameStyle', ['title', 'kebab-case'], file),
    },
    guard: root.guard === undefined ? defaultConfiguration.guard : choice(root.guard, 'guard', ['deny', 'off'], file),
  };
}

/** Validate a project's parsed configuration. A project file only points at a vault; conventions live in the vault. */
export function parseProjectConfiguration(value, file = configurationFile) {
  const root = object(value, 'the document', file);
  for (const key of conventionKeys) if (key in root) invalid(file, key + ' belongs in the vault\'s own ' + configurationFile + '; a project file may only set vault');
  known(root, '', ['vault'], file);
  if (root.vault === undefined) invalid(file, 'this folder is not a vault, so the file must set vault to the vault\'s path');
  return { vault: text(root.vault, 'vault', file) };
}

function readJson(file) {
  let source;
  try {
    source = readFileSync(file, 'utf8');
  } catch (error) {
    throw new UnavailableError('Could not read ' + file + ': ' + error.message);
  }
  try {
    return JSON.parse(source);
  } catch (error) {
    throw new ConfigurationError(file + ': not valid JSON (' + error.message + ')');
  }
}

function isDirectory(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function expandHome(path) {
  if (path === '~') return homedir();
  return path.startsWith('~/') ? join(homedir(), path.slice(2)) : path;
}

function existingVault(path, saidBy) {
  if (!isDirectory(path)) throw new UnavailableError('The vault ' + saidBy + ' is not a folder: ' + path);
  return realpathSync(path);
}

/** True when a folder is the root of an Obsidian vault. */
export function isVaultRoot(folder) {
  return isDirectory(join(folder, '.obsidian'));
}

/**
 * Decide which vault is meant: a path given outright, then the nearest project or vault found
 * by walking up from the working directory.
 */
export function resolveVault({ vault, cwd = process.cwd() } = {}) {
  if (vault) return { vault: existingVault(resolve(cwd, expandHome(vault)), 'given'), source: 'argument' };
  for (let folder = resolve(cwd); ; folder = dirname(folder)) {
    if (isVaultRoot(folder)) return { vault: realpathSync(folder), source: 'working-directory' };
    const file = join(folder, configurationFile);
    if (existsSync(file)) {
      const project = parseProjectConfiguration(readJson(file), file);
      return { vault: existingVault(resolve(folder, expandHome(project.vault)), 'named in ' + file), source: 'project-configuration', projectConfigurationFile: file };
    }
    if (dirname(folder) === folder) break;
  }
  throw new UnavailableError('No vault found. Name one with --vault, run from inside a vault, or add ' + configurationFile + ' with a vault path to the project.');
}

/** Read a vault's conventions, falling back to the defaults when it has no configuration file. */
export function loadVaultConfiguration(vault) {
  const file = join(vault, configurationFile);
  if (!existsSync(file)) return { configurationFile: null, configuration: parseVaultConfiguration({}) };
  return { configurationFile: file, configuration: parseVaultConfiguration(readJson(file), file) };
}

/** A path with every symbolic link in its existing part resolved. The missing tail, if any, is kept as written. */
export function realPath(path) {
  const tail = [];
  for (let current = path; ; current = dirname(current)) {
    try {
      return join(realpathSync(current), ...tail);
    } catch {
      if (dirname(current) === current) return path;
      tail.unshift(basename(current));
    }
  }
}

function nearestVault(path) {
  for (let folder = path; ; folder = dirname(folder)) {
    if (isVaultRoot(folder)) return folder;
    if (dirname(folder) === folder) return null;
  }
}

/**
 * The vault that holds the entry at a path, or null: the nearest ancestor folder with an .obsidian folder.
 * The path is tried as written, then with the symbolic links in its parent folders resolved, so an entry
 * reached through a linked folder belongs to the vault it really sits in. The last name is never followed:
 * a link that sits outside a vault and points into one is not in the vault.
 */
export function vaultContaining(path) {
  const written = resolve(path);
  return nearestVault(written) ?? nearestVault(join(realPath(dirname(written)), basename(written)));
}

/** True when a real path is the vault root or sits beneath it. */
export function isInside(vault, path) {
  return path === vault || path.startsWith(vault.endsWith(sep) ? vault : vault + sep);
}
