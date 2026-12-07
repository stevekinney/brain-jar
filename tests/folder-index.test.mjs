import assert from 'node:assert/strict';
import { readFileSync, statSync, symlinkSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { run, scratch, vault, write } from './helpers.mjs';

const cli = (action, folder, root) => {
  const result = run('scripts/brain-jar.mjs', ['index', action, folder, '--vault', root]);
  return { ...result, report: result.stdout ? JSON.parse(result.stdout) : null };
};
const read = (root, path) => readFileSync(join(root, path), 'utf8');

test('check reports a missing index, exits 1, and writes nothing', (t) => {
  const root = vault(t, { 'Project/Beta.md': '', 'Project/alpha.md': '' });
  const { status, report } = cli('check', 'Project', root);
  assert.equal(status, 1);
  assert.equal(report.status, 'missing');
  assert.deepEqual(report.added, ['alpha', 'Beta']);
  assert.throws(() => statSync(join(root, 'Project/Index.md')));
});

test('repair creates the index with a title and a sorted list', (t) => {
  const root = vault(t, { 'Project/Beta.md': '', 'Project/alpha.md': '', 'Project/Zed Notes.md': '' });
  const { status, report } = cli('repair', 'Project', root);
  assert.equal(status, 0);
  assert.equal(report.status, 'created');
  assert.equal(read(root, 'Project/Index.md'), '# Project\n\n## Contents\n\n- [[alpha]]\n- [[Beta]]\n- [[Zed Notes]]\n');
  assert.equal(cli('check', 'Project', root).status, 0);
});

test('only the folder\'s own Markdown files count: no subfolders, other file types, or the index itself', (t) => {
  const root = vault(t, { 'Project/Note.md': '', 'Project/Sub/Deep.md': '', 'Project/image.png': '', 'Project/notes.txt': '' });
  cli('repair', 'Project', root);
  assert.equal(read(root, 'Project/Index.md'), '# Project\n\n## Contents\n\n- [[Note]]\n');
});

test('repair adds missing notes and removes entries whose note is gone, leaving the rest of the file alone', (t) => {
  const before = '---\ntags: [hub]\n---\n# My Project\n\nAn introduction.\n\n## Contents\n\n- [[Gone]]\n- [[Kept]]\n\n## Later\n\nUntouched.\n';
  const root = vault(t, { 'Project/Kept.md': '', 'Project/New.md': '', 'Project/Index.md': before });
  const check = cli('check', 'Project', root);
  assert.equal(check.status, 1);
  assert.deepEqual([check.report.status, check.report.added, check.report.removed], ['stale', ['New'], ['Gone']]);
  assert.equal(read(root, 'Project/Index.md'), before);

  const repair = cli('repair', 'Project', root);
  assert.equal(repair.status, 0);
  assert.equal(repair.report.status, 'repaired');
  assert.equal(read(root, 'Project/Index.md'), before.replace('- [[Gone]]\n- [[Kept]]', '- [[Kept]]\n- [[New]]'));
});

test('a current index is a true no-op: same bytes and same modification time', (t) => {
  const root = vault(t, { 'Project/A.md': '', 'Project/Index.md': '# Project\n## Contents\n- [[A]]\n' });
  const file = join(root, 'Project/Index.md');
  const past = new Date('2020-01-01T00:00:00Z');
  utimesSync(file, past, past);
  const { status, report } = cli('repair', 'Project', root);
  assert.equal(status, 0);
  assert.equal(report.status, 'current');
  assert.equal(read(root, 'Project/Index.md'), '# Project\n## Contents\n- [[A]]\n');
  assert.equal(statSync(file).mtimeMs, past.getTime());
});

test('an existing entry keeps its alias, heading link, or folder-qualified form', (t) => {
  const root = vault(t, {
    'Project/A.md': '',
    'Project/B.md': '',
    'Project/C.md': '',
    'Project/Index.md': '# Project\n\n## Contents\n\n- [[A|The first one]]\n- [[Project/B#Summary]]\n',
  });
  assert.equal(cli('repair', 'Project', root).status, 0);
  assert.equal(read(root, 'Project/Index.md'), '# Project\n\n## Contents\n\n- [[A|The first one]]\n- [[Project/B#Summary]]\n- [[C]]\n');
});

test('a link to a same-named note in another folder does not count as this folder\'s note', (t) => {
  const root = vault(t, { 'Project/A.md': '', 'Other/A.md': '', 'Project/Index.md': '# Project\n\n## Contents\n\n- [[Other/A]]\n' });
  const check = cli('check', 'Project', root);
  assert.equal(check.status, 1);
  assert.deepEqual([check.report.added, check.report.removed], [['A'], ['Other/A']]);
  assert.equal(cli('repair', 'Project', root).status, 0);
  assert.equal(read(root, 'Project/Index.md'), '# Project\n\n## Contents\n\n- [[A]]\n');
});

test('a Markdown link that leaves the folder does not count either', (t) => {
  const root = vault(t, {
    '.brain-jar.json': JSON.stringify({ index: { linkStyle: 'markdown' } }),
    'Project/A.md': '',
    'Project/B.md': '',
    'Other/A.md': '',
    'Project/Index.md': '# Project\n\n## Contents\n\n- [A](../Other/A.md)\n- [B](./B.md)\n',
  });
  const check = cli('check', 'Project', root);
  assert.deepEqual([check.status, check.report.added, check.report.removed], [1, ['A'], ['../Other/A']]);
  assert.equal(cli('repair', 'Project', root).status, 0);
  assert.equal(read(root, 'Project/Index.md'), '# Project\n\n## Contents\n\n- [A](A.md)\n- [B](./B.md)\n');
});

test('an index that is a symbolic link is refused, and its target is left alone', (t) => {
  const root = vault(t, { 'Project/A.md': '' });
  const outside = scratch(t);
  write(outside, { 'unrelated.md': '# Unrelated\n\n## Contents\n\n- [[Something]]\n' });
  symlinkSync(join(outside, 'unrelated.md'), join(root, 'Project/Index.md'));
  for (const action of ['check', 'repair']) {
    const result = cli(action, 'Project', root);
    assert.equal(result.status, 2, action);
    assert.match(result.stderr, /symbolic link/u);
  }
  assert.equal(readFileSync(join(outside, 'unrelated.md'), 'utf8'), '# Unrelated\n\n## Contents\n\n- [[Something]]\n');
});

test('a note listed twice is reported as a duplicate, and repair keeps its first entry', (t) => {
  const root = vault(t, { 'Project/A.md': '', 'Project/Index.md': '# Project\n\n## Contents\n\n- [[A|First]]\n- [[A]]\n' });
  const check = cli('check', 'Project', root);
  assert.deepEqual([check.status, check.report.status, check.report.duplicates, check.report.added, check.report.removed], [1, 'stale', ['A'], [], []]);
  const repair = cli('repair', 'Project', root);
  assert.deepEqual([repair.status, repair.report.duplicates], [0, ['A']]);
  assert.equal(read(root, 'Project/Index.md'), '# Project\n\n## Contents\n\n- [[A|First]]\n');
  assert.deepEqual(cli('check', 'Project', root).report.duplicates, []);
});

test('a heading inside fenced code is not the index section', (t) => {
  const example = '# Project\n\n```markdown\n## Contents\n\n- [[Example]]\n\n## Details\n```\n\n';
  const root = vault(t, { 'Project/A.md': '', 'Project/Index.md': example + '## Contents\n\n- [[Old]]\n\n~~~\n## Not A Heading\n~~~\n' });
  const check = cli('check', 'Project', root);
  assert.deepEqual([check.report.status, check.report.added, check.report.removed], ['stale', ['A'], ['Old']]);
  assert.equal(check.report.unrecognized.length, 3, 'the fenced block inside the section is not a list');
  const bare = vault(t, { 'Project/A.md': '', 'Project/Index.md': example });
  assert.equal(cli('repair', 'Project', bare).status, 0);
  assert.equal(read(bare, 'Project/Index.md'), example + '## Contents\n\n- [[A]]\n');
});

test('an index without the section gets one appended', (t) => {
  const root = vault(t, { 'Project/A.md': '', 'Project/Index.md': '# Project\n\nNotes about the project.\n' });
  assert.equal(cli('repair', 'Project', root).status, 0);
  assert.equal(read(root, 'Project/Index.md'), '# Project\n\nNotes about the project.\n\n## Contents\n\n- [[A]]\n');
});

test('the vault\'s configuration sets the file name, heading, and link style', (t) => {
  const root = vault(t, {
    '.brain-jar.json': JSON.stringify({ index: { fileName: '+Index.md', heading: 'Notes', linkStyle: 'markdown' } }),
    'Project/Release Plan.md': '',
    'Project/Index.md': '',
  });
  const { status, report } = cli('repair', 'Project', root);
  assert.equal(status, 0);
  assert.equal(report.index, join('Project', '+Index.md'));
  assert.equal(read(root, 'Project/+Index.md'), '# Project\n\n## Notes\n\n- [Index](Index.md)\n- [Release Plan](Release%20Plan.md)\n');
  assert.equal(cli('check', 'Project', root).status, 0);
});

test('Markdown-link entries survive names with parentheses, brackets, and number signs', (t) => {
  const root = vault(t, {
    '.brain-jar.json': JSON.stringify({ index: { linkStyle: 'markdown' } }),
    'Project/Plan (v2).md': '',
    'Project/Issue #4 [draft].md': '',
  });
  const { status, report } = cli('repair', 'Project', root);
  assert.equal(status, 0, JSON.stringify(report));
  assert.equal(read(root, 'Project/Index.md'), '# Project\n\n## Contents\n\n- [Issue #4 \\[draft\\]](Issue%20%234%20%5Bdraft%5D.md)\n- [Plan (v2)](Plan%20%28v2%29.md)\n');
  assert.equal(cli('check', 'Project', root).status, 0);
  assert.equal(cli('repair', 'Project', root).report.status, 'current');
});

test('a note whose name holds a wikilink delimiter gets a Markdown link instead of a broken wikilink', (t) => {
  const root = vault(t, { 'Project/Issue #4.md': '', 'Project/Issue.md': '', 'Project/A|B.md': '' });
  const repair = cli('repair', 'Project', root);
  assert.equal(repair.status, 0, repair.stderr);
  assert.equal(read(root, 'Project/Index.md'), '# Project\n\n## Contents\n\n- [A|B](A%7CB.md)\n- [[Issue]]\n- [Issue #4](Issue%20%234.md)\n');
  const check = cli('check', 'Project', root);
  assert.deepEqual([check.status, check.report.status, check.report.added, check.report.removed], [0, 'current', [], []]);
});

test('an index is never reported current while entries are still missing', (t) => {
  const root = vault(t, { 'Project/Issue #4.md': '', 'Project/Index.md': '# Project\n\n## Contents\n\n- [[Issue #4]]\n' });
  const check = cli('check', 'Project', root);
  assert.deepEqual([check.status, check.report.status, check.report.added, check.report.removed], [1, 'stale', ['Issue #4'], ['Issue']]);
  assert.equal(cli('repair', 'Project', root).status, 0);
  assert.equal(read(root, 'Project/Index.md'), '# Project\n\n## Contents\n\n- [Issue #4](Issue%20%234.md)\n');
});

test('Windows line endings are kept', (t) => {
  const root = vault(t, { 'Project/A.md': '', 'Project/B.md': '', 'Project/Index.md': '# Project\r\n\r\n## Contents\r\n\r\n- [[A]]\r\n' });
  assert.equal(cli('repair', 'Project', root).status, 0);
  assert.equal(read(root, 'Project/Index.md'), '# Project\r\n\r\n## Contents\r\n\r\n- [[A]]\r\n- [[B]]\r\n');
});

test('repair refuses, with exit 1, to discard lines in the section that are not list entries', (t) => {
  const before = '# Project\n\n## Contents\n\nStart with [[A]], then read the rest.\n\n- [[A]]\n';
  const root = vault(t, { 'Project/A.md': '', 'Project/B.md': '', 'Project/Index.md': before });
  const check = cli('check', 'Project', root);
  assert.deepEqual(check.report.unrecognized, ['Start with [[A]], then read the rest.']);
  const repair = cli('repair', 'Project', root);
  assert.equal(repair.status, 1);
  assert.match(repair.stderr, /not single-link list entries/u);
  assert.equal(read(root, 'Project/Index.md'), before);
});

test('a folder that is missing or outside the vault cannot run: exit 2', (t) => {
  const root = vault(t, { 'Project/A.md': '' });
  const outside = scratch(t);
  write(outside, { 'Elsewhere/A.md': '' });
  symlinkSync(join(outside, 'Elsewhere'), join(root, 'Linked'));
  assert.equal(cli('check', 'Missing', root).status, 2);
  assert.equal(cli('check', '../', root).status, 2);
  assert.equal(cli('repair', 'Linked', root).status, 2);
  assert.throws(() => statSync(join(outside, 'Elsewhere/Index.md')));
  assert.equal(run('scripts/brain-jar.mjs', ['index', 'check']).status, 2);
});
