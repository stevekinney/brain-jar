import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)));

/** A scratch folder removed when the test ends. */
export function scratch(t) {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'brain-jar-test-')));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

/** Write files beneath a folder, creating parent folders. Keys are relative paths. */
export function write(folder, files) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), content);
  }
}

/** A scratch Obsidian vault: a folder that holds .obsidian. */
export function vault(t, files = {}) {
  const folder = join(scratch(t), 'Vault With Spaces');
  mkdirSync(join(folder, '.obsidian'), { recursive: true });
  write(folder, files);
  return folder;
}

/** Run a Node script and return its exit status and output. */
export function run(script, args = [], options = {}) {
  const result = spawnSync(process.execPath, [join(packageRoot, script), ...args], { encoding: 'utf8', ...options });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}
