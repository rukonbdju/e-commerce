#!/usr/bin/env node
// Print only the spec sections you need. Usage: node scripts/spec.mjs toc|get|find
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOCS = path.join(ROOT, 'docs');
const MAX_LINES = 200, MAX_HITS = 20, MAX_WIDTH = 240;
const USAGE = `Usage:
  node scripts/spec.mjs toc [doc]            list docs, or one doc's section keys
  node scripts/spec.mjs get <doc> <key>...   print sections, e.g. get 06 B.5 A.4
  node scripts/spec.mjs find <text>          search all docs, e.g. find SRS-FR-008`;

export function loadDocs() {
  const docs = new Map();
  for (const f of fs.readdirSync(DOCS).filter((f) => f.endsWith('.md'))) {
    const lines = fs.readFileSync(path.join(DOCS, f), 'utf8').split(/\r?\n/);
    const id = lines.slice(0, 15).join('\n').match(/VEL-DOC-(\d+)/)?.[1];
    if (id) docs.set(id, { id, file: `docs/${f}`, lines });
  }
  return new Map([...docs].sort());
}

// Sections run to the next heading of the same or higher level; end is exclusive.
export function sections(lines) {
  const out = [];
  let fence = null, part = null;
  lines.forEach((l, i) => {
    const f = l.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (f) {
      if (!fence) fence = f;
      else if (f[0] === fence[0] && f.length >= fence.length) fence = null;
      return;
    }
    const m = !fence && l.match(/^(#{1,6})\s+(.*)/);
    if (!m) return;
    const level = m[1].length, title = m[2].trim();
    if (part && level <= part.level) part = null;
    const p = title.match(/^PART ([A-Z])\b/)?.[1];
    if (p) part = { key: p, level };
    const num = title.match(/^(\d+(?:\.\d+)*)\.?\s/)?.[1];
    const key = p ?? (num && part ? `${part.key}.${num}` : num) ?? title.match(/^SRS-FR-\d+/)?.[0] ?? '';
    out.push({ key, title, level, start: i });
  });
  out.forEach((s, i) => { s.end = out.slice(i + 1).find((n) => n.level <= s.level)?.start ?? lines.length; });
  return out;
}

export function match(secs, query) {
  const q = query.toLowerCase();
  const exact = secs.filter((s) => s.key.toLowerCase() === q);
  return exact.length ? exact : secs.filter((s) => s.title.toLowerCase().includes(q));
}

const row = (s) => `${'  '.repeat(Math.max(0, s.level - 1))}${s.key ? `[${s.key}] ` : ''}${s.title.slice(0, 80)}  L${s.start + 1} (${s.end - s.start} lines)`;

export function run([cmd, ...args]) {
  const docs = loadDocs();
  const getDoc = (n) => {
    const d = docs.get(String(n ?? '').padStart(2, '0'));
    if (!d) throw new Error(`No doc "${n}". Docs: ${[...docs.keys()].join(' ')}`);
    return d;
  };
  if (cmd === 'toc') {
    if (!args.length) return [...docs.values()].map((d) => `${d.id} ${path.basename(d.file)} (${d.lines.length} lines)`).join('\n');
    return sections(getDoc(args[0]).lines).map(row).join('\n');
  }
  if (cmd === 'get' && args.length >= 2) {
    const d = getDoc(args[0]), secs = sections(d.lines);
    return args.slice(1).map((q) => {
      const hits = match(secs, q);
      if (!hits.length) throw new Error(`No section "${q}" in doc ${d.id}. Try: node scripts/spec.mjs toc ${d.id}`);
      if (hits.length > 1) throw new Error(`"${q}" matches several sections:\n${hits.map(row).join('\n')}`);
      const s = hits[0], stop = Math.min(s.end, s.start + MAX_LINES);
      const more = stop < s.end ? `\n[truncated: ${s.end - stop} more lines; read ${d.file} from line ${stop + 1}]` : '';
      return `--- ${d.file}:${s.start + 1}-${stop}\n${d.lines.slice(s.start, stop).join('\n').trimEnd()}${more}`;
    }).join('\n\n');
  }
  if (cmd === 'find' && args.length) {
    const q = args.join(' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?<![A-Za-z0-9])${q}(?![A-Za-z0-9])`, 'i');
    const hits = [...docs.values()].flatMap((d) => d.lines.flatMap((l, i) => (re.test(l) ? [`${d.id}:${i + 1}: ${l.trim().slice(0, MAX_WIDTH)}`] : [])));
    if (!hits.length) throw new Error(`No match for "${args.join(' ')}" (whole words only).`);
    return hits.slice(0, MAX_HITS).join('\n') + (hits.length > MAX_HITS ? `\n[${hits.length - MAX_HITS} more matches; narrow the search]` : '');
  }
  throw new Error(USAGE);
}

if (path.basename(process.argv[1] ?? '') === 'spec.mjs') {
  try { console.log(run(process.argv.slice(2))); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
