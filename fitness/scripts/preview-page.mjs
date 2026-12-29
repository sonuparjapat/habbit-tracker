// Builds one web page with the moving trainer: node scripts/preview-page.mjs out.html
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const code = ['body', 'moves', 'shape'].map((f) => stripTypeScriptTypes(readFileSync(new URL(`../src/trainer/${f}.ts`, import.meta.url), 'utf8')).replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n').replace(/[ \t]+$/gm, '');
writeFileSync(process.argv[2], readFileSync(new URL('./preview-page.html', import.meta.url), 'utf8').replace('/*TRAINER*/', () => code));
