import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { packageRoot, run, scratch, write } from './helpers.mjs';

/** A copy of the package that a test can break. */
function copy(t) {
  const folder = join(scratch(t), 'package');
  cpSync(packageRoot, folder, { recursive: true, filter: (source) => !source.includes('/.git') || source.includes('/.gitignore') });
  return folder;
}

const verify = (folder) => run('verify-package.mjs', [folder]);
const edit = (folder, path, change) => writeFileSync(join(folder, path), change(readFileSync(join(folder, path), 'utf8')));

test('the package as committed passes', () => {
  const result = run('verify-package.mjs');
  assert.equal(result.status, 0, result.stderr);
});

test('a manifest that disagrees with the other fails with exit 1', (t) => {
  const folder = copy(t);
  edit(folder, '.claude-plugin/plugin.json', (source) => source.replace(/"version": "[^"]+"/u, '"version": "9.9.9"'));
  const result = verify(folder);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Manifest field differs.*version/u);
});

test('a missing licence fails', (t) => {
  const folder = copy(t);
  rmSync(join(folder, 'LICENSE'));
  assert.match(verify(folder).stderr, /LICENSE/u);
});

test('a broken link in a shipped Markdown file fails', (t) => {
  const folder = copy(t);
  rmSync(join(folder, 'skills/obsidian-vault/references/vault-operations.md'));
  const result = verify(folder);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Broken package link/u);
});

test('a skill that needs an explicit start on one host only fails', (t) => {
  const folder = copy(t);
  rmSync(join(folder, 'skills/vault-repair/agents/openai.yaml'));
  const result = verify(folder);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /vault-repair skill must need an explicit start on both hosts/u);
});

test('a skill whose name differs from its folder fails', (t) => {
  const folder = copy(t);
  edit(folder, 'skills/vault-setup/SKILL.md', (source) => source.replace('name: vault-setup', 'name: setup'));
  assert.match(verify(folder).stderr, /name is vault-setup/u);
});

test('setup-specific text in a shipped file fails', (t) => {
  const folder = copy(t);
  write(folder, { 'skills/obsidian-vault/references/extra.md': 'Notes live in ' + ['', 'Users', 'someone', 'Vaults'].join('/') + '.\n' });
  const result = verify(folder);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /setup-specific text/u);
});

test('a file Git ignores is not checked, and an untracked file that is not ignored still is', (t) => {
  const folder = copy(t);
  if (spawnSync('git', ['-C', folder, 'init', '-q']).status !== 0) return t.skip('Git is not available');
  const personal = 'Notes live in ' + ['', 'Users', 'someone', 'Vaults'].join('/') + '.\n';
  appendFileSync(join(folder, '.gitignore'), '\n/scripts/personal-guard.sh\n');
  write(folder, { 'scripts/personal-guard.sh': personal });
  const ignored = verify(folder);
  assert.equal(ignored.status, 0, ignored.stderr);
  write(folder, { 'scripts/not-ignored.sh': personal });
  const untracked = verify(folder);
  assert.equal(untracked.status, 1);
  assert.match(untracked.stderr, /not-ignored\.sh contains setup-specific text/u);
  assert.doesNotMatch(untracked.stderr, /personal-guard/u);
});

test('a folder that is not the package cannot run: exit 2', (t) => {
  const result = verify(scratch(t));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /No plugin\.json/u);
});
