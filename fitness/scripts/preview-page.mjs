// Builds one web page with the moving trainer: node scripts/preview-page.mjs out.html
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const read = (f) => stripTypeScriptTypes(readFileSync(new URL(`../src/trainer/${f}.ts`, import.meta.url), 'utf8')).replace(/^import .*$/gm, '').replace(/^export /gm, '');
// the library has some short names of its own, so it gets its own scope
const code = `${['body', 'moves', 'shape'].map(read).join('\n')}\nconst MOVES = (() => {\n${read('library')}\nreturn MOVES;\n})();`.replace(/[ \t]+$/gm, '');
writeFileSync(process.argv[2], readFileSync(new URL('./preview-page.html', import.meta.url), 'utf8').replace('/*TRAINER*/', () => code));
