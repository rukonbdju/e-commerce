#!/usr/bin/env node
// Quiet runner: full output goes to .logs/, only a summary is printed.
// Usage: node scripts/q.mjs <command> [args...]   (not for long-running dev servers)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TAIL = 60, WIDTH = 300;
const argv = process.argv.slice(2);
if (!argv.length) { console.error('Usage: node scripts/q.mjs <command> [args...]'); process.exit(2); }

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.logs');
fs.mkdirSync(dir, { recursive: true });
const log = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}.log`);
// npm is a .cmd on Windows, so a shell is required; quote anything it would interpret.
const win = process.platform === 'win32';
const quote = (a) => (/^[\w./:=@,\\+-]+$/.test(a) ? a : win ? `"${a.replace(/"/g, '\\"')}"` : `'${a.replace(/'/g, `'\\''`)}'`);
const cmd = argv.map(quote).join(' ');

const fd = fs.openSync(log, 'w');
const t0 = Date.now();
const r = spawnSync(cmd, { shell: true, stdio: ['ignore', fd, fd], env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
fs.closeSync(fd);

const secs = ((Date.now() - t0) / 1000).toFixed(1);
const rel = path.relative(process.cwd(), log).replace(/\\/g, '/');
const code = r.status ?? 1;
if (code === 0) console.log(`OK ${argv.join(' ')} (${secs}s) log: ${rel}`);
else {
  const lines = fs.readFileSync(log, 'utf8').replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').trimEnd().split(/\r?\n/);
  if (lines.length > TAIL) console.log(`[${lines.length - TAIL} earlier lines in log]`);
  console.log(lines.slice(-TAIL).map((l) => l.slice(0, WIDTH)).join('\n'));
  console.log(`FAILED exit ${code}${r.error ? ` (${r.error.message})` : ''}: ${argv.join(' ')} (${secs}s) log: ${rel}`);
}
process.exitCode = code;
