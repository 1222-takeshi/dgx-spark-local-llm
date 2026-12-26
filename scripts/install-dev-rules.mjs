// Hash-verified installer for the development rules (Issue #5).
// Copies dev-rules.md from this repository to a destination file or directory.
// Refuses to overwrite a destination with a different SHA-256 unless --force
// is given; verifies the destination hash again after copying.
// Usage: node scripts/install-dev-rules.mjs [--check] [--force] [destination]
import {createHash} from 'node:crypto';
import {
  copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync,
} from 'node:fs';
import {homedir} from 'node:os';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const defaultSource = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dev-rules.md');
const defaultDestination = join(homedir(), '.claude', 'CLAUDE.md');

const USAGE = `Usage: node scripts/install-dev-rules.mjs [--check] [--force] [destination]

Copies dev-rules.md from this repository and verifies its SHA-256 hash.
  destination  file path, or an existing directory to copy dev-rules.md into
               (default: ~/.claude/CLAUDE.md)
  --check      report match, mismatch or missing without writing
  --force      overwrite a destination that has a different hash
`;

export function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

export function resolveTarget(argument) {
  let raw = argument ?? defaultDestination;
  if (raw === '~') raw = homedir();
  else if (raw.startsWith('~/')) raw = join(homedir(), raw.slice(2));
  const target = resolve(raw);
  const isDirectory = existsSync(target) && statSync(target).isDirectory();
  if (isDirectory || /[\\/]$/.test(raw)) return join(target, 'dev-rules.md');
  return target;
}

function parseArgs(argv) {
  const options = {check: false, force: false, help: false, destination: undefined};
  for (const arg of argv) {
    if (arg === '--check') options.check = true;
    else if (arg === '--force') options.force = true;
    else if (arg === '-h' || arg === '--help') options.help = true;
    else if (arg.startsWith('-')) throw new Error(`unknown option: ${arg}`);
    else if (options.destination !== undefined) throw new Error(`unexpected argument: ${arg}`);
    else options.destination = arg;
  }
  return options;
}

export function main(argv) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (err) {
    console.error('install-dev-rules: ' + err.message);
    console.error(USAGE.trimEnd());
    return 2;
  }
  if (options.help) {
    console.log(USAGE.trimEnd());
    return 0;
  }

  let sourceOk = false;
  try {
    sourceOk = statSync(defaultSource).isFile();
  } catch {
    sourceOk = false;
  }
  if (!sourceOk) {
    console.error(`install-dev-rules: missing source: ${defaultSource}`);
    return 1;
  }

  const sourceHash = sha256File(defaultSource);
  const target = resolveTarget(options.destination);
  let destinationHash = null;
  if (existsSync(target)) {
    let isFile = false;
    try {
      isFile = statSync(target).isFile();
    } catch {
      isFile = false;
    }
    if (!isFile) {
      console.error(`install-dev-rules: destination is not a file: ${target}`);
      return 1;
    }
    destinationHash = sha256File(target);
  }
  const state = destinationHash === null
    ? 'missing'
    : destinationHash === sourceHash ? 'match' : 'mismatch';

  if (options.check) {
    console.log(`${state}: ${target}`);
    return state === 'match' ? 0 : 1;
  }
  if (state === 'match') {
    console.log(`unchanged (match): ${target}`);
    return 0;
  }
  if (state === 'mismatch' && !options.force) {
    console.error(`install-dev-rules: refusing to overwrite ${target}: SHA-256 mismatch`);
    console.error(`  source:      ${sourceHash}`);
    console.error(`  destination: ${destinationHash}`);
    console.error('re-run with --force to overwrite');
    return 1;
  }

  const targetDir = dirname(target);
  const temp = join(targetDir, `.${basename(target)}.${process.pid}.tmp`);
  try {
    mkdirSync(targetDir, {recursive: true});
    copyFileSync(defaultSource, temp);
    const copiedHash = sha256File(temp);
    if (copiedHash !== sourceHash) {
      throw new Error(`hash mismatch after copy: expected ${sourceHash}, got ${copiedHash}`);
    }
    renameSync(temp, target);
  } catch (err) {
    rmSync(temp, {force: true});
    console.error(`install-dev-rules: copy failed: ${err.message}`);
    return 1;
  }

  const installedHash = sha256File(target);
  if (installedHash !== sourceHash) {
    console.error(`install-dev-rules: hash verification failed for ${target}`);
    console.error(`  expected: ${sourceHash}`);
    console.error(`  actual:   ${installedHash}`);
    return 1;
  }
  console.log(`installed: ${target} (sha256 ${sourceHash})`);
  return 0;
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMainModule()) {
  process.exitCode = main(process.argv.slice(2));
}
