// PreToolUse hook: blocks token-expensive reads and noisy commands, naming the cheap alternative.
// Anything unexpected is allowed through, so a bug here never blocks work.
import fs from 'node:fs';
import path from 'node:path';

const LIMIT = 200;
const SPEC = 'Use: node scripts/spec.mjs toc <doc>, then get <doc> <key>, or find <text>.';
const DOC = /(^|\/)docs\/[^/]+\.md$/i;
const BULKY = /(^|\/)(node_modules|\.next|dist|coverage)\/|(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/i;
const DUMP = /^(cat|type|gc|get-content|less|more|nl|bat)\s/i;
const NOISY = /^(\w+=\S+\s+)*(npm(\s+(--prefix|-C)[= ]\S+)*\s+(test|t|ci|i|install|run(-script)?\s+(test|build|lint)\S*)|npx\s+(jest|vitest|eslint|tsc|playwright\s+test|next\s+build|nest\s+build))(\s|$)/;

export function decide({ tool_name, tool_input = {}, cwd = '' } = {}) {
  if (tool_name === 'Read') {
    const f = String(tool_input.file_path ?? '').replace(/\\/g, '/');
    if (Number(tool_input.limit) > 0 && Number(tool_input.limit) <= LIMIT) return null;
    if (DOC.test(f)) return `Whole spec docs are too large to read. ${SPEC}`;
    if (BULKY.test(f)) return `Generated or vendored file. Grep it, or Read with limit <= ${LIMIT}.`;
    return null;
  }
  if (tool_name !== 'Bash' && tool_name !== 'PowerShell') return null;
  // Heredoc and here-string bodies are data, not commands.
  const cmd = String(tool_input.command ?? '')
    .replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2(?=\s|$)/g, '<<HEREDOC$3\n')
    .replace(/@(['"])\r?\n[\s\S]*?\n\1@/g, '""');
  const split = (s) => s.split(/&&|\|\||[;\n|]/).map((x) => x.trim());

  const inDocs = /(^|\/)docs$/i.test(cwd.replace(/\\/g, '/')) || /\bcd\s+\S*docs\b/i.test(cmd);
  const bounded = /\|\s*(head|tail|select|select-object|grep|wc)\b|-(TotalCount|Tail|First|Last)\b/i.test(cmd);
  for (const s of split(cmd)) {
    if (!DUMP.test(s) || s.includes('>') || s.includes('<<') || bounded) continue;
    const p = s.replace(/\\/g, '/');
    if (/docs\/\S*\.md/i.test(p) || (inDocs && /\.md\b/i.test(p))) return `Do not dump spec docs. ${SPEC}`;
    if (s.split(/\s+/).slice(1).some((a) => BULKY.test(a.replace(/\\/g, '/').replace(/['"]/g, '')))) return 'Generated or vendored file. Grep it instead.';
  }
  const noisy = split(cmd.replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, '""')).find((s) => NOISY.test(s));
  if (noisy) return `Noisy command. Run it through scripts/q.mjs (../scripts/q.mjs inside an app): node scripts/q.mjs ${noisy}`;
  return null;
}

if (path.basename(process.argv[1] ?? '') === 'guard.mjs') {
  try {
    const reason = decide(JSON.parse(fs.readFileSync(0, 'utf8')));
    if (reason) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } }));
  } catch { /* fail open */ }
}
