// 검사 전부 돌리기: node partner-program/tests/run.mjs [파일 이름 일부]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { closeBrowser, summary } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const only = process.argv[2];
const files = fs.readdirSync(here).filter((f) => f.endsWith('.test.mjs') && (!only || f.includes(only))).sort();
let crashed = 0;
for (const f of files) {
  try { await (await import(pathToFileURL(path.join(here, f)).href)).default(); }
  catch (e) { crashed++; console.log('\n✗ ' + f + ' 가 중간에 멈췄어요: ' + String(e && e.message || e).split('\n')[0]); }
}
await closeBrowser();
const failed = summary();
process.exit(failed || crashed ? 1 : 0);
