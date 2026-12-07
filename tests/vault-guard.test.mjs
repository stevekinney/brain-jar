import assert from 'node:assert/strict';
import { test } from 'node:test';

import { splitCommands } from '../hooks/vault-guard.mjs';
import { run, scratch, vault, write } from './helpers.mjs';

function guard(command, cwd, payload) {
  return run('hooks/vault-guard.mjs', [], { input: JSON.stringify(payload ?? { tool_name: 'Bash', cwd, tool_input: { command } }) });
}

function fixture(t, configuration) {
  const root = vault(t, { 'existing.md': 'existing note\n', 'Folder/inside.md': '' });
  if (configuration) write(root, { '.brain-jar.json': JSON.stringify(configuration) });
  const external = scratch(t);
  write(external, { 'incoming.md': 'incoming\n' });
  return { root, external, quoted: '"' + root + '"' };
}

const denied = (result, description) => {
  assert.equal(result.status, 2, description + ': expected a deny, got ' + result.status + ' ' + result.stderr);
  assert.match(result.stderr, /Obsidian vault at/u);
};
const allowed = (result, description) => assert.equal(result.status, 0, description + ': expected allow, got ' + result.status + ' ' + result.stderr);

test('commands are split on separators, and quotes keep a path with spaces together', () => {
  assert.deepEqual(splitCommands('cd "/a b/c" && rm -rf notes.md; echo \'x;y\' | wc -l'), [['cd', '/a b/c'], ['rm', '-rf', 'notes.md'], ['echo', 'x;y'], ['wc', '-l']]);
  assert.deepEqual(splitCommands('(cd /a && ls); echo "(not a subshell)"'), [['('], ['cd', '/a'], ['ls'], [')'], ['echo', '(not a subshell)']]);
  assert.deepEqual(splitCommands('gh pr create \\\n  --title "notes"\nrm a\\ b'), [['gh', 'pr', 'create', '--title', 'notes'], ['rm', 'a b']]);
});

test('deleting inside a vault is denied, by path and by working directory', (t) => {
  const { root, external, quoted } = fixture(t);
  denied(guard('rm -rf ' + quoted + '/existing.md', external), 'rm on a vault path');
  denied(guard('rm -rf ./existing.md', root), 'bare rm with the vault as working directory');
  denied(guard('cd ' + quoted + ' && rm -rf existing.md', external), 'cd into the vault, then rm');
  denied(guard('(cd ' + quoted + ' && rm -rf existing.md)', external), 'cd and rm inside a subshell');
  denied(guard('bash -c \'rm -rf "' + root + '/existing.md"\'', external), 'rm inside bash -c');
  denied(guard('(cd ' + external + '); rm existing.md', root), 'rm after a subshell that changed directory');
  denied(guard('(cd ' + external + ' && (cd ..)); rm -rf Folder', root), 'rm after nested subshells');
  denied(guard('sudo FOO=1 /bin/rm ' + quoted + '/existing.md', external), 'rm behind sudo, an assignment, and a full path');
  denied(guard('rmdir ' + quoted + '/Folder', external), 'rmdir on a vault folder');
  denied(guard('find ' + quoted + ' -name "*.md" -delete', external), 'find -delete');
  denied(guard('find ' + quoted + ' -name "*.md" -exec rm {} +', external), 'find -exec rm');
  denied(guard('rsync -a --delete ' + external + '/ ' + quoted + '/', external), 'rsync --delete into the vault');
});

test('deleting outside a vault is allowed', (t) => {
  const { external, quoted } = fixture(t);
  allowed(guard('rm -rf ' + external + '/foo', external), 'rm on a path outside any vault');
  allowed(guard('rm -rf ./foo', external), 'bare rm outside any vault');
  allowed(guard('bash -c "rm -rf ./foo"', external), 'rm inside bash -c outside any vault');
  allowed(guard('(cd ' + quoted + '); rm -rf ./foo', external), 'rm outside a vault after a subshell that entered one');
  allowed(guard('find ' + quoted + ' -name "*.md" -exec grep -l release {} +', external), 'find that only reads the vault');
  allowed(guard('rsync -a ' + quoted + '/ ' + external + '/backup/', external), 'rsync that copies the vault out');
});

test('moving a note out of place is denied; bringing a new file in is allowed', (t) => {
  const { root, external, quoted } = fixture(t);
  denied(guard('mv ' + quoted + '/existing.md ' + quoted + '/renamed.md', external), 'mv within the vault');
  denied(guard('mv existing.md ' + external + '/', root), 'mv out of the vault');
  denied(guard('mv ' + external + '/incoming.md ' + quoted + '/existing.md', external), 'mv onto an existing note');
  allowed(guard('mv ' + external + '/incoming.md ' + quoted + '/brand-new.md', external), 'mv of a new file into the vault');
});

test('copying is denied only when it would overwrite a file in the vault', (t) => {
  const { external, quoted } = fixture(t);
  write(external, { 'existing.md': 'other\n' });
  denied(guard('cp ' + external + '/incoming.md ' + quoted + '/existing.md', external), 'cp onto an existing note');
  denied(guard('cp ' + external + '/existing.md ' + quoted, external), 'cp into a vault folder that already holds the name');
  allowed(guard('cp ' + external + '/incoming.md ' + quoted + '/brand-new.md', external), 'cp to a new name');
  allowed(guard('cp ' + quoted + '/existing.md ' + external + '/copy.md', external), 'cp out of the vault');
});

test('the vault owner can turn the guard off for that vault', (t) => {
  const { root, external, quoted } = fixture(t, { guard: 'off' });
  allowed(guard('rm -rf ' + quoted + '/existing.md', external), 'rm with the guard off');
  allowed(guard('mv existing.md renamed.md', root), 'mv with the guard off');
});

test('a wrong configuration leaves the guard on', (t) => {
  const { external, quoted } = fixture(t, { gaurd: 'off' });
  denied(guard('rm ' + quoted + '/existing.md', external), 'rm with a misspelled guard key');
});

test('text that only looks like a command does not crash the guard', (t) => {
  const { external, quoted } = fixture(t);
  allowed(guard('cat > ' + external + "/notes.md <<'EOF'\n- first bullet\n--flag line\nEOF", external), 'heredoc with a bullet and a flag-only line');
  denied(guard('gh pr create \\\n  --title "notes"\nrm -rf ' + quoted + '/existing.md', external), 'vault rm after a continued flag line');
  allowed(guard('git status && echo "rm is not run here"', external), 'the word rm inside an echoed string outside a vault');
});

test('other tools and empty commands are allowed', (t) => {
  const { root } = fixture(t);
  allowed(guard('', root, { tool_name: 'Write', cwd: root, tool_input: { file_path: root + '/existing.md' } }), 'a tool other than Bash');
  allowed(guard('', root, { tool_name: 'Bash', cwd: root, tool_input: {} }), 'a Bash call with no command');
  denied(guard('', root, { tool_name: 'Bash', cwd: root, tool_input: { cmd: 'rm existing.md' } }), 'a command given as cmd');
});

test('a payload that is not JSON exits 1, which both hosts treat as a non-blocking error', () => {
  const result = run('hooks/vault-guard.mjs', [], { input: 'not json' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /could not read the hook payload/u);
});
