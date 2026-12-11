import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run, sections, match } from './spec.mjs';
import { decide } from '../.claude/hooks/guard.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const node = (args, input) => spawnSync(process.execPath, args, { cwd: root, input, encoding: 'utf8' });

test('spec: nested sections, PART keys, fenced # ignored', () => {
  const s = sections(['## PART B: X', '### 1. One', '```bash', '# no', '```', '#### deep', '### 2. Two', '## 3. End']);
  assert.deepEqual(s.map((x) => x.key), ['B', 'B.1', '', 'B.2', '3']);
  assert.deepEqual([s[1].start, s[1].end], [1, 6]);
  assert.equal(match(s, 'b.2')[0].title, '2. Two');
});
test('spec: get, find, errors, output cap', () => {
  assert.match(run(['get', '6', 'B.5']), /Coupons, COD Checkout/);
  assert.match(run(['find', 'SRS-FR-008']), /^\d\d:\d+: /);
  assert.throws(() => run(['get', '06', 'zzz']), /No section/);
  assert.throws(() => run(['get', '99', '1']), /No doc/);
  assert.throws(() => run(['get', '06', 'Order']), /several/);
  const big = run(['get', '02', '9']);
  assert.ok(big.split('\n').length <= 203);
  assert.match(big, /truncated/);
});
test('every section listed in TASKS.md exists', () => {
  const rows = [...fs.readFileSync(path.join(root, 'TASKS.md'), 'utf8').matchAll(/^\| (T-\d+) \| (.+) \|$/gm)];
  assert.equal(rows.length, 20);
  for (const [, , cell] of rows) for (const g of cell.split(';')) run(['get', ...g.trim().split(/\s+/)]);
});
test('q: quiet on success, tail and exit code on failure, keeps quoting', () => {
  const ok = node(['scripts/q.mjs', 'node', '-e', 'for(let i=0;i<500;i++)console.log(i)']);
  assert.equal(ok.status, 0);
  assert.equal(ok.stdout.trim().split('\n').length, 1);
  const bad = node(['scripts/q.mjs', 'node', '-e', 'for(let i=0;i<500;i++)console.log(i);process.exit(3)']);
  assert.equal(bad.status, 3);
  assert.ok(bad.stdout.split('\n').length <= 64);
  assert.match(bad.stdout, /499/);
});

const bash = (command, cwd = 'D:\\e-commerce') => decide({ tool_name: 'Bash', tool_input: { command }, cwd });
const read = (file_path, limit) => decide({ tool_name: 'Read', tool_input: { file_path, limit } });
test('guard: denies', () => {
  for (const r of [
    read('d:\\e-commerce\\docs\\a.md'), read('/d/e-commerce/docs/a.md', 500),
    read('D:/x/velora-api/node_modules/a/i.js'), read('velora-api\\package-lock.json'),
    bash('cat docs/a.md'), bash('cd docs && cat a.md b.md'), bash('cat *.md', 'D:\\e-commerce\\docs'),
    decide({ tool_name: 'PowerShell', tool_input: { command: 'Get-Content docs\\a.md' } }),
    bash('cat velora-api/package-lock.json'), bash('npm test'), bash('cd velora-api && npm run test:e2e'),
    bash('npm --prefix velora-web run build'), bash('npx vitest run'), bash('npm install'),
  ]) assert.ok(r);
});
test('guard: allows', () => {
  for (const r of [
    read('d:\\e-commerce\\docs\\a.md', 100), read('AGENTS.md'), read('velora-api/src/main.ts'),
    bash('node scripts/q.mjs npm test'), bash('node scripts/q.mjs npm --prefix velora-api run build'),
    bash('npm run dev'), bash('head -20 docs/a.md'), bash('cat docs/a.md | head -20'),
    bash("cat > x.sh <<'EOF'\nnpm test\ncat docs/a.md\nEOF\nls"), bash('git commit -m "x; npm test"'), bash('cat PROGRESS.md'),
    decide({}), decide(undefined),
  ]) assert.equal(r, null);
});
test('guard: hook process', () => {
  const call = (i) => node(['.claude/hooks/guard.mjs'], i);
  const deny = call(JSON.stringify({ tool_name: 'Read', tool_input: { file_path: 'd:\\e-commerce\\docs\\a.md' } }));
  assert.equal(JSON.parse(deny.stdout).hookSpecificOutput.permissionDecision, 'deny');
  const bad = call('not json');
  assert.deepEqual([bad.status, bad.stdout], [0, '']);
});
test('always-loaded files stay small; settings parse', () => {
  const size = ['AGENTS.md', 'CLAUDE.md', 'PROGRESS.md'].reduce((n, f) => n + fs.statSync(path.join(root, f)).size, 0);
  assert.ok(size <= 8192, `${size} bytes`);
  JSON.parse(fs.readFileSync(path.join(root, '.claude/settings.json'), 'utf8'));
});
