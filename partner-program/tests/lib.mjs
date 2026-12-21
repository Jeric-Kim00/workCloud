// 파트너 데모 화면 검사 공용 도구.
// demo/index.html 을 가짜 저장소(mock.js)와 함께 띄우고, 화면을 직접 눌러 본다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SITE = path.join(here, '.site');
const DEMO = path.join(here, '..', 'demo', 'index.html');
const NEED = ['components/bundle.css', 'components/bundle.js', 'cdn/react.production.min.js', 'cdn/react-dom.production.min.js'];

async function loadPlaywright() {
  try { return await import('playwright'); } catch (e) {}
  const root = execSync('npm root -g').toString().trim();
  return await import(pathToFileURL(path.join(root, 'playwright', 'index.mjs')).href);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
let server = null, port = 0;
async function serve() {
  if (server) return port;
  const missing = NEED.filter((f) => !fs.existsSync(path.join(SITE, f)));
  if (missing.length) throw new Error('검사에 필요한 파일이 없어요: ' + missing.join(', ') + '\n tests/README.md 의 "준비"를 따라 tests/.site 에 넣어 주세요.');
  server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (url === '/' || url === '/index.html') {   // 게시할 때 붙는 문서 머리 대신 charset 만 붙인다
      res.writeHead(200, { 'content-type': TYPES['.html'] });
      return res.end('<meta charset="utf-8">' + fs.readFileSync(DEMO, 'utf8'));
    }
    const file = path.join(SITE, path.normalize(url).replace(/^([/\\]|\.\.)+/, ''));
    if (!file.startsWith(SITE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  port = server.address().port;
  return port;
}
export async function stop() { if (server) await new Promise((r) => server.close(r)); server = null; }

let browser = null;
// 새 브라우저 화면을 연다. 화면마다 가짜 저장소가 새로 만들어진다(승인된 파트너이자 관리자인 계정 하나).
export async function open(hash = 'portal', opts = {}) {
  const { chromium } = await loadPlaywright();
  const p0 = await serve();
  browser = browser || await chromium.launch();
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1440, height: 1000 } });
  await ctx.route('https://cdnjs.cloudflare.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(SITE, 'cdn', r.request().url().split('/').pop())) }));
  await ctx.addInitScript(fs.readFileSync(path.join(here, 'mock.js'), 'utf8'));
  // opts.seed: 화면이 뜨기 전에 가짜 저장소에 넣어 둘 문서 { '경로': 내용 }
  if (opts.seed) await ctx.addInitScript((seed) => { Object.assign(window.__store, seed); }, opts.seed);
  // 새 요율표는 2027-01-01에 계약한 딜부터 쓰고, 그 전 계약은 협력사 계약서 기준이라 수수료를 계산하지 않는다.
  // 수수료 계산을 보는 검사는 2026년 날짜로 계약을 적으므로, 검사에서는 요율표 시작일을 2026-01-01로 앞당긴다.
  // 시작일 동작 자체를 보는 검사(ratetable)는 opts.rateFrom: false 로 실제 시작일을 쓴다.
  if (opts.rateFrom !== false) await ctx.addInitScript((d) => { window.__demoRateFrom = d; }, opts.rateFrom || '2026-01-01');
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto('http://127.0.0.1:' + p0 + '/index.html#' + hash);
  try { await p.waitForFunction(() => document.querySelector('#app') && document.querySelector('#app').innerText.length > 50, null, { timeout: 20000 }); }
  catch (e) { throw new Error('화면이 뜨지 않았어요. ' + (errs.join(' | ') || e.message)); }   // 화면 오류가 있으면 그 내용을 보여 준다
  await p.waitForTimeout(1200);
  const t = (ms) => p.waitForTimeout(ms);
  const txt = async (sel) => (await p.locator(sel).first().innerText()).replace(/\s+/g, ' ');
  return {
    p, ctx, errs, t, txt,
    btn: (name) => p.getByRole('button', { name, exact: true }),
    dialog: () => p.locator('[role=dialog]').last(),
    dialogText: async () => (await p.locator('[role=dialog]').last().innerText()).replace(/\s+/g, ' '),
    nav: async (name) => { await p.locator('nav').getByText(name, { exact: true }).click(); await t(700); },
    tab: async (name) => { await p.getByText(name, { exact: true }).first().click(); await t(500); },
    side: async (name) => { await p.locator('.admin-side').getByText(name, { exact: true }).click(); await t(600); },
    rows: async () => (await p.locator('tbody tr').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')),
    store: (fn, arg) => p.evaluate(fn, arg),
    close: () => ctx.close(),
  };
}
export async function closeBrowser() { if (browser) await browser.close(); browser = null; await stop(); }

// 검사 결과 모으기
const results = [];
let group = '';
export function suite(name) { group = name; console.log('\n■ ' + name); }
export function check(name, ok, detail) {
  results.push({ group, name, ok: !!ok });
  console.log((ok ? '  ✓ ' : '  ✗ ') + name + (!ok && detail !== undefined ? '\n      → ' + String(detail).slice(0, 400) : ''));
}
export function summary() {
  const bad = results.filter((r) => !r.ok);
  console.log('\n' + results.length + '개 중 ' + (results.length - bad.length) + '개 통과' + (bad.length ? ', ' + bad.length + '개 실패' : ''));
  bad.forEach((r) => console.log('  ✗ [' + r.group + '] ' + r.name));
  return bad.length;
}
