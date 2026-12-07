#!/usr/bin/env node
// Brain Jar's command-line entry point.
// Requires Node.js 20 or newer. Uses no packages outside the standard library.
// Exit codes: 0 pass, 1 failure (the thing checked is wrong), 2 could not run.

const usage = `Usage:
  node brain-jar.mjs configuration [--vault <path>]
      Print the vault in use and its validated configuration as JSON.
      0: valid.  1: the configuration file is wrong.  2: no vault found or unreadable.

  node brain-jar.mjs index check <folder> [--vault <path>]
      Compare a folder's notes with its index note. Writes nothing.
      0: the index is current.  1: it is stale or missing.  2: could not run.

  node brain-jar.mjs index repair <folder> [--vault <path>]
      Create or rewrite the folder's index so it lists exactly the folder's notes.
      0: created, repaired, or already current.  1: the repair was refused or did not hold.  2: could not run.

<folder> is relative to the vault root. Without --vault, the vault is the nearest
folder above the working directory that holds .obsidian, or the one a project's
.brain-jar.json names. Requires Node.js 20 or newer.`;

if (Number(process.versions.node.split('.')[0]) < 20) {
  console.error('Brain Jar needs Node.js 20 or newer; this is ' + process.versions.node + '.');
  process.exit(2);
}

const { parseArgs } = await import('node:util');
const { ConfigurationError, UnavailableError, loadVaultConfiguration, resolveVault } = await import('./configuration.mjs');
const { RepairError, inspectIndex, repairIndex } = await import('./folder-index.mjs');

function stop(code, message) {
  console.error(message);
  process.exit(code);
}

let parsed;
try {
  parsed = parseArgs({ allowPositionals: true, options: { vault: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
} catch (error) {
  stop(2, error.message + '\n\n' + usage);
}
const { values, positionals } = parsed;
if (values.help) {
  console.log(usage);
  process.exit(0);
}

try {
  const [command, action, folder, ...extra] = positionals;
  if (command === 'configuration' && action === undefined) {
    const found = resolveVault({ vault: values.vault });
    console.log(JSON.stringify({ ...found, ...loadVaultConfiguration(found.vault) }, null, 2));
  } else if (command === 'index' && (action === 'check' || action === 'repair') && folder !== undefined && !extra.length) {
    const { vault } = resolveVault({ vault: values.vault });
    const { configuration } = loadVaultConfiguration(vault);
    const { plan, ...report } = action === 'check' ? inspectIndex({ vault, configuration, folder }) : repairIndex({ vault, configuration, folder });
    console.log(JSON.stringify(report, null, 2));
    if (action === 'check' && report.status !== 'current') process.exitCode = 1;
  } else {
    stop(2, usage);
  }
} catch (error) {
  if (error instanceof ConfigurationError || error instanceof RepairError) stop(1, error.message);
  if (error instanceof UnavailableError) stop(2, error.message);
  stop(2, 'Brain Jar could not run: ' + (error?.stack ?? error));
}
