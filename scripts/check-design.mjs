// Control del sistema de diseño: falla si el código de la web usa colores fuera de los tokens
// o clases de un prefijo antiguo. Se ejecuta en cada build y en GitHub Actions.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const roots = ['web', 'academia'].map((a) => new URL(`../apps/${a}/src`, import.meta.url).pathname);
const base = new URL('../apps/', import.meta.url).pathname;
const exts = new Set(['.astro', '.css', '.ts', '.js', '.mjs']);
const rules = [
  { re: /#[0-9a-fA-F]{3,8}\b(?![^<]*<\/title>)/g, msg: 'color hexadecimal: usa un token var(--…)' },
  { re: /\brgba?\(\s*\d/g, msg: 'color rgb(): usa un token var(--…)' },
  { re: /\bhsla?\(/g, msg: 'color hsl(): usa un token var(--…)' },
  { re: /\brs-[a-z]/g, msg: 'prefijo antiguo rs-: el sistema usa jlv-' },
  { re: /font-family:\s*(?!var\()/g, msg: 'fuente fuera de tokens: usa var(--font-…)' },
];
const allow = [/theme-color/, /data-step=/, /aria-/, /href="#/, /href=\{?['"`]#/, /#pendiente/, /'#'/];
const errs = [];
const walk = (d) => readdirSync(d).forEach((f) => {
  const p = join(d, f);
  if (statSync(p).isDirectory()) return walk(p);
  if (!exts.has(extname(p))) return;
  readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
    for (const r of rules) {
      for (const m of line.matchAll(r.re)) {
        if (r.re.source.startsWith('#') && allow.some((a) => a.test(line.slice(Math.max(0, m.index - 30), m.index + 30)))) continue;
        if (r.re.source.startsWith('#') && /href|id=|#\w+-/.test(line.slice(Math.max(0, m.index - 12), m.index))) continue;
        errs.push(`${p.replace(base, '')}:${i + 1}  ${r.msg}  →  ${m[0]}`);
      }
    }
  });
});
roots.forEach(walk);
if (errs.length) { console.error(`Sistema de diseño: ${errs.length} problema(s)\n` + errs.join('\n')); process.exit(1); }
console.log('Sistema de diseño: OK, todo sale de los tokens.');
