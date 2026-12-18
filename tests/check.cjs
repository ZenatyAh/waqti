const { readFileSync, copyFileSync, mkdirSync } = require('node:fs');
const { Linter } = require('eslint');
const html = readFileSync('index.html', 'utf8');
const read = (f) => readFileSync(f, 'utf8');
const scripts = [...html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)];
const js = scripts
  .map(([, src, inline]) => (src ? (src === 'config.js' ? '' : read(src)) : inline))
  .join('\n');
const linter = new Linter();
const globals =
  'window Response document navigator location console URL Blob FileReader Notification localStorage alert confirm setTimeout clearTimeout setInterval clearInterval fetch module Intl self caches structuredClone AudioContext'.split(
    ' ',
  );
for (const [file, code] of [
  ['app', js],
  ['worker', read('sw.js')],
]) {
  const problems = linter.verify(code, {
    languageOptions: {
      sourceType: 'script',
      ecmaVersion: 2024,
      globals: Object.fromEntries(globals.map((x) => [x, 'readonly'])),
    },
    rules: {
      'no-undef': 'error',
      'no-unreachable': 'error',
      'no-duplicate-case': 'error',
      'no-dupe-keys': 'error',
      'no-func-assign': 'error',
      'no-const-assign': 'error',
      'no-redeclare': 'error',
    },
  });
  for (const p of problems)
    console.error(file, p.line, p.message, code.split('\n')[p.line - 1]?.slice(0, 100));
  if (problems.length) process.exitCode = 1;
}
if (process.argv.includes('--build') && !process.exitCode) {
  const assets = [
    ...read('sw.js')
      .match(/const SHELL = \[(.*?)\]/)[1]
      .matchAll(/'\.\/([^']+)'/g),
  ].map((m) => m[1]);
  mkdirSync('dist/fonts', { recursive: true });
  for (const [, src] of scripts) if (src && !assets.includes(src)) throw Error('Missing shell asset ' + src);
  JSON.parse(read('manifest.webmanifest'));
  for (const f of [...assets, 'sw.js']) copyFileSync(f, 'dist/' + f);
  console.log('Packaged', assets.length + 1, 'static files');
}
