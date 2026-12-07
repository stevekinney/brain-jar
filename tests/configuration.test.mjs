import assert from 'node:assert/strict';
import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { ConfigurationError, defaultConfiguration, parseProjectConfiguration, parseVaultConfiguration, vaultContaining } from '../scripts/configuration.mjs';
import { run, scratch, vault, write } from './helpers.mjs';

const cli = (args, cwd) => run('scripts/brain-jar.mjs', ['configuration', ...args], { cwd });

test('an empty vault configuration yields the generic defaults', () => {
  assert.deepEqual(parseVaultConfiguration({}), { index: { ...defaultConfiguration.index }, research: { ...defaultConfiguration.research }, guard: 'deny' });
});

test('a vault configuration overrides only the keys it sets', () => {
  const parsed = parseVaultConfiguration({ index: { fileName: '+Index.md' }, research: { fileNameStyle: 'kebab-case' }, guard: 'off' });
  assert.equal(parsed.index.fileName, '+Index.md');
  assert.equal(parsed.index.heading, 'Contents');
  assert.equal(parsed.research.folder, 'Research');
  assert.equal(parsed.research.fileNameStyle, 'kebab-case');
  assert.equal(parsed.guard, 'off');
});

test('unknown keys are refused at every level', () => {
  assert.throws(() => parseVaultConfiguration({ indexes: {} }), /unknown key indexes/u);
  assert.throws(() => parseVaultConfiguration({ index: { filename: 'Index.md' } }), /unknown key index\.filename/u);
  assert.throws(() => parseVaultConfiguration({ research: { directory: 'Notes' } }), /unknown key research\.directory/u);
  assert.throws(() => parseProjectConfiguration({ vault: '../vault', extra: true }), /unknown key extra/u);
});

test('values outside their type or set are refused', () => {
  for (const value of [
    [],
    { index: [] },
    { index: { fileName: 'notes/Index.md' } },
    { index: { fileName: 'Index.txt' } },
    { index: { heading: '## Contents' } },
    { index: { heading: '' } },
    { index: { linkStyle: 'html' } },
    { research: { folder: '/absolute' } },
    { research: { folder: '../outside' } },
    { research: { fileNameStyle: 'snake_case' } },
    { guard: true },
  ]) {
    assert.throws(() => parseVaultConfiguration(value), ConfigurationError, JSON.stringify(value));
  }
});

test('conventions and the vault pointer each belong to one kind of file', () => {
  assert.throws(() => parseVaultConfiguration({ vault: '.' }), /belongs in a project/u);
  assert.throws(() => parseProjectConfiguration({ vault: '../vault', guard: 'off' }), /guard belongs in the vault/u);
  assert.throws(() => parseProjectConfiguration({}), /must set vault/u);
});

test('the command finds a vault from a folder inside it and prints defaults', (t) => {
  const root = vault(t, { 'Projects/Plan.md': 'plan\n' });
  const result = cli([], root + '/Projects');
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.vault, root);
  assert.equal(report.source, 'working-directory');
  assert.equal(report.configurationFile, null);
  assert.equal(report.configuration.index.fileName, 'Index.md');
});

test('the command follows a project configuration to its vault and reads the vault\'s conventions', (t) => {
  const root = vault(t, { '.brain-jar.json': JSON.stringify({ index: { fileName: 'Home.md', linkStyle: 'markdown' } }) });
  const project = scratch(t);
  write(project, { '.brain-jar.json': JSON.stringify({ vault: root }), 'source/app.txt': '' });
  const result = cli([], project + '/source');
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.vault, root);
  assert.equal(report.source, 'project-configuration');
  assert.equal(report.configuration.index.fileName, 'Home.md');
  assert.equal(report.configuration.index.linkStyle, 'markdown');
});

test('the command exits 1 for a wrong configuration and names the key', (t) => {
  const root = vault(t, { '.brain-jar.json': JSON.stringify({ index: { fileNam: 'Home.md' } }) });
  const result = cli(['--vault', root]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unknown key index\.fileNam/u);
  assert.equal(result.stdout, '');
});

test('the command exits 1 for a configuration file that is not JSON', (t) => {
  const root = vault(t, { '.brain-jar.json': '{ index: ' });
  const result = cli(['--vault', root]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /not valid JSON/u);
});

test('the command exits 2 when no vault can be found or the arguments are wrong', (t) => {
  const outside = scratch(t);
  assert.equal(cli([], outside).status, 2);
  assert.equal(cli(['--vault', outside + '/missing']).status, 2);
  assert.equal(cli(['--unknown-flag'], outside).status, 2);
  assert.equal(run('scripts/brain-jar.mjs', ['nonsense']).status, 2);
});

test('a path through a linked folder belongs to the vault it really sits in', (t) => {
  const root = vault(t, { 'Folder/Note.md': '' });
  const outside = scratch(t);
  symlinkSync(join(root, 'Folder'), join(outside, 'alias'));
  symlinkSync(join(root, 'Folder/Note.md'), join(outside, 'note-link.md'));
  assert.equal(vaultContaining(join(root, 'Folder/Note.md')), root);
  assert.equal(vaultContaining(join(outside, 'alias/Note.md')), root);
  assert.equal(vaultContaining(join(outside, 'alias/Not Written Yet.md')), root);
  assert.equal(vaultContaining(join(outside, 'note-link.md')), null, 'a link outside the vault is not in it');
  assert.equal(vaultContaining(join(outside, 'plain.md')), null);
});
