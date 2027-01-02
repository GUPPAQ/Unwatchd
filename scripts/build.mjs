// Builds the generated files:
//   app.js     – all of src/js/*.js concatenated in filename order (one classic script,
//                so every function and variable stays global exactly like before the split)
//   styles.css – Tailwind CSS generated from the classes used in index.html and src/js
//   api/_services.js – the services the app knows, by normalised name, so api/event.js only counts real ones
// Run with: npm run build:assets
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath (not URL.pathname) so this also works on Windows.
const root = fileURLToPath(new URL('..', import.meta.url));
const srcDir = join(root, 'src/js');
const files = readdirSync(srcDir).filter(f => f.endsWith('.js')).sort();

const header = '// GENERATED FILE – do not edit. Edit src/js/*.js and run `npm run build:assets`.\n';
const body = files.map(f => readFileSync(join(srcDir, f), 'utf8')).join('');
// Minified for download size: whitespace, syntax, and local names only. Top-level names stay as
// they are, so the shared globals and the inline onclick= handlers keep working.
const { transformSync } = await import('esbuild');
const { code } = transformSync(body, { minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: true, target: 'es2020', legalComments: 'none' });
writeFileSync(join(root, 'app.js'), header + code);
console.log(`app.js: ${files.length} files, ${body.length} bytes -> ${code.length} minified`);

// The list and the normaliser come from the app's own source, so the two can't drift apart.
const providersSrc = readFileSync(join(srcDir, '02-providers-regions.js'), 'utf8');
const names = new Function(providersSrc.slice(0, providersSrc.indexOf('const LOCAL_ICON_OVERRIDES')) + '; return NORMALIZED_WHITELIST;')();
writeFileSync(join(root, 'api/_services.js'), header + `export const SERVICES = ${JSON.stringify([...new Set(names)].sort())};\n`);

// Run Tailwind's CLI with this same node binary: node_modules/.bin/tailwindcss is a shell
// script that Windows can't execute directly.
execFileSync(
  process.execPath,
  [join(root, 'node_modules/tailwindcss/lib/cli.js'), '-c', join(root, 'tailwind.config.cjs'), '-i', join(root, 'src/css/tailwind.css'), '-o', join(root, 'styles.css'), '--minify'],
  { stdio: 'inherit' }
);
