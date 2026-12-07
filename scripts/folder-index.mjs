// Check or repair one folder's index note: a flat list of the folder's own Markdown notes.
// Requires Node.js 20 or newer. Uses no packages outside the standard library.
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

import { UnavailableError, isInside } from './configuration.mjs';

/** A repair was attempted and the index is still wrong, or it would discard lines the script does not own. */
export class RepairError extends Error {}

const byName = (left, right) => {
  const [a, b] = [left.toLowerCase(), right.toLowerCase()];
  return a < b ? -1 : a > b ? 1 : left < right ? -1 : left > right ? 1 : 0;
};

function folderInVault(vault, folder) {
  const path = resolve(vault, folder);
  let real;
  try {
    real = realpathSync(path);
  } catch {
    throw new UnavailableError('The folder does not exist: ' + path);
  }
  if (!statSync(real).isDirectory()) throw new UnavailableError('Not a folder: ' + path);
  if (!isInside(vault, real)) throw new UnavailableError('The folder is outside the vault: ' + path);
  return real;
}

/** The folder's own notes: regular .md files directly inside it, without the index itself. */
function expectedTargets(folder, indexFileName) {
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && entry.name !== indexFileName)
    .map((entry) => entry.name.slice(0, -'.md'.length))
    .sort(byName);
}

function entryLine(target, linkStyle) {
  // A name holding a wikilink delimiter cannot be written as a wikilink: [[Issue #4]] means a heading in Issue.
  if (linkStyle !== 'markdown' && !/[#|^[\]]/u.test(target)) return '- [[' + target + ']]';
  const destination = encodeURIComponent(target + '.md').replace(/[()]/gu, (character) => '%' + character.charCodeAt(0).toString(16).toUpperCase());
  return '- [' + target.replace(/[[\]]/gu, '\\$&') + '](' + destination + ')';
}

/**
 * The note a list entry points at, or null when the line is not a single-link list entry.
 * `local` is false when the link names a folder other than the one being indexed, so a link
 * to a same-named note elsewhere is never mistaken for this folder's note.
 */
function entryTarget(line, folderPath, vault) {
  const wikilink = /^\s*[-*+]\s+!?\[\[([^\]]+)\]\]\s*$/u.exec(line);
  const markdown = /^\s*[-*+]\s+\[(?:\\.|[^\]\\])*\]\(<?([^)>]+)>?\)\s*$/u.exec(line);
  let target;
  if (wikilink) target = wikilink[1].split('|')[0].split('#')[0];
  else if (markdown) {
    try {
      target = decodeURIComponent(markdown[1].split('#')[0]);
    } catch {
      return null;
    }
  } else return null;
  target = target.trim().replace(/\.md$/u, '');
  const name = target.split('/').pop();
  if (!name) return null;
  if (!target.includes('/')) return { name, local: true, label: name };
  let local;
  if (wikilink) {
    const named = target.replace(/^\/+/u, '').split('/').slice(0, -1).join('/');
    const actual = relative(vault, folderPath).split(sep).join('/');
    local = actual === named || actual.endsWith('/' + named);
  } else {
    const file = target.startsWith('/') ? resolve(vault, '.' + target) : resolve(folderPath, target);
    local = dirname(file) === folderPath;
  }
  return { name, local, label: local ? name : target };
}

/** For each line, whether it sits inside a fenced code block, fence lines included. */
function fencedLines(lines) {
  let fence = null;
  return lines.map((line) => {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/u.exec(line);
    if (fence === null) {
      if (marker) fence = marker[1];
      return marker !== null;
    }
    if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
    return true;
  });
}

/** Where the index's list section starts and ends, as line numbers. Headings inside fenced code are not headings. */
function findSection(lines, heading) {
  const fenced = fencedLines(lines);
  const start = lines.findIndex((line, index) => !fenced[index] && /^##\s/u.test(line) && line.replace(/^##\s+/u, '').replace(/\s+#*\s*$/u, '').trim() === heading);
  if (start === -1) return null;
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index++) {
    if (!fenced[index] && /^#{1,2}\s/u.test(lines[index])) {
      end = index;
      break;
    }
  }
  return { start, end };
}

/**
 * Compare a folder's notes with its index. Staleness is a set difference in both directions;
 * modification times play no part.
 */
export function inspectIndex({ vault, configuration, folder }) {
  const folderPath = folderInVault(vault, folder);
  const { fileName, heading, linkStyle } = configuration.index;
  const indexPath = join(folderPath, fileName);
  const expected = expectedTargets(folderPath, fileName);
  const report = {
    vault,
    folder: relative(vault, folderPath) || '.',
    index: relative(vault, indexPath),
    status: 'current',
    added: [],
    removed: [],
    duplicates: [],
    unrecognized: [],
  };
  let symbolicLink = false;
  try {
    symbolicLink = lstatSync(indexPath).isSymbolicLink();
  } catch {
    // No index yet.
  }
  if (symbolicLink) throw new UnavailableError('The index is a symbolic link, which Brain Jar does not read or write through: ' + indexPath);
  const fresh = (targets, existing = new Map()) => targets.map((target) => existing.get(target) ?? entryLine(target, linkStyle));

  if (!existsSync(indexPath)) {
    const title = basename(folderPath);
    return { ...report, status: 'missing', added: expected, plan: { indexPath, source: null, content: ['# ' + title, '', '## ' + heading, '', ...fresh(expected), ''].join('\n') } };
  }

  const source = readFileSync(indexPath, 'utf8');
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const lines = source.split(/\r?\n/u);
  const section = findSection(lines, heading);
  const body = section ? lines.slice(section.start + 1, section.end) : [];
  const existing = new Map();
  const listed = [];
  const elsewhere = [];
  const duplicates = new Set();
  for (const line of body) {
    if (!line.trim()) continue;
    const entry = entryTarget(line, folderPath, vault);
    const target = entry?.name;
    if (!entry) report.unrecognized.push(line);
    else if (!entry.local) elsewhere.push(entry.label);
    else {
      if (existing.has(target)) duplicates.add(target);
      else existing.set(target, line);
      listed.push(target);
    }
  }

  const wanted = new Set(expected);
  report.added = expected.filter((target) => !existing.has(target));
  report.duplicates = [...duplicates].sort(byName);
  report.removed = [...new Set([...listed.filter((target) => !wanted.has(target)), ...elsewhere])].sort(byName);
  const block = fresh(expected, existing);
  const current = body.filter((line) => line.trim());
  const sameBlock = current.length === block.length && current.every((line, index) => line === block[index]);
  if (section && sameBlock && !duplicates.size && !report.added.length && !report.removed.length) return report;

  let rebuilt;
  if (section) {
    const after = lines.slice(section.end);
    rebuilt = [...lines.slice(0, section.start + 1), '', ...block, ...(after.length ? ['', ...after] : [''])];
  } else {
    const head = [...lines];
    while (head.length && !head[head.length - 1].trim()) head.pop();
    rebuilt = [...head, ...(head.length ? [''] : []), '## ' + heading, '', ...block, ''];
  }
  return { ...report, status: 'stale', plan: { indexPath, source, content: rebuilt.join(eol) } };
}

/** Bring a folder's index in line with its notes. Writes nothing when the index is already current. */
export function repairIndex(options) {
  const { plan, ...report } = inspectIndex(options);
  if (!plan) return report;
  if (report.unrecognized.length) {
    throw new RepairError('The ' + options.configuration.index.heading + ' section of ' + report.index + ' has lines that are not single-link list entries. Move them out of the section, then repair:\n' + report.unrecognized.join('\n'));
  }
  if (plan.source === null) {
    try {
      writeFileSync(plan.indexPath, plan.content, { encoding: 'utf8', flag: 'wx' });
    } catch (error) {
      throw new UnavailableError('Could not create ' + plan.indexPath + ': ' + error.message);
    }
  } else {
    if (readFileSync(plan.indexPath, 'utf8') !== plan.source) throw new UnavailableError(report.index + ' changed while it was being checked. Run the repair again.');
    writeFileSync(plan.indexPath, plan.content, 'utf8');
  }
  const after = inspectIndex(options);
  if (after.status !== 'current') throw new RepairError('The index is still ' + after.status + ' after the write: ' + report.index);
  return { ...report, status: plan.source === null ? 'created' : 'repaired' };
}
