// 고객사 식별번호(2026-12-10 정함): 딜 등록과 고객사 추가에 사업자등록번호(또는 고유번호)를 적고, 같은 번호의 딜을 한 고객사로 묶어 본다.
// 이 기능을 넣기 전에 만든 기록은 번호가 비어 있어도 그대로 쓰고, 승인된 딜도 비어 있는 번호는 채울 수 있다.
import { open, suite, check } from './lib.mjs';

const at = '2026-11-01T00:00:00.000Z';
const deal = (o) => Object.assign({ segment: '공공기관', ai: 0, router: 0, close: '2026-11-30', stage: '협상', memo: '', createdAt: at, updatedAt: at }, o);
const seed = {
  'deals/u_me/items/d1': deal({ customer: '[검사] 묶음시청', bizno: '444-44-44444', ai: 30000000 }),
  'deals/u_me/items/d2': deal({ customer: '[검사] 묶음시청 정보통신과', bizno: '4444444444', router: 5000000, createdAt: '2026-11-02T00:00:00.000Z' }),
  'deals/u_me/items/d3': deal({ customer: '[검사] 번호없는상사', ai: 8000000, createdAt: '2026-10-01T00:00:00.000Z' }),   // 이 기능 전에 등록해 승인된 딜
  'partners/u_me/dealReviews/d3': { status: '승인', approvedAt: '2026-10-02', protectUntil: '2027-01-01' },
};

export default async function () {
  const s = await open('portal', { seed });
  const items = () => s.store(() => Object.keys(window.__store).filter((k) => k.startsWith('deals/u_me/items/')).map((k) => Object.assign({ id: k.split('/').pop() }, window.__store[k])));
  const custs = () => s.store(() => Object.keys(window.__store).filter((k) => k.startsWith('deals/u_me/customers/')).map((k) => window.__store[k]));
  const formMsg = async () => (await s.p.locator('form .notice').allInnerTexts()).join(' ');
  await s.tab('딜 등록·관리');

  suite('식별번호 · 딜 등록');
  await s.p.fill('#d-customer', '[검사] 새고객');
  await s.p.locator('form button[type=submit]').click(); await s.t(300);
  check('번호 없이는 등록할 수 없다', (await formMsg()).includes('번호 검증식에 맞지 않아요'), await formMsg());
  await s.p.fill('#d-bizno', '123-45-678'); await s.p.locator('form button[type=submit]').click(); await s.t(300);
  check('자릿수가 틀리면 막는다', (await formMsg()).includes('번호 검증식에 맞지 않아요'), await formMsg());
  await s.p.fill('#d-bizno', '5555555555'); await s.p.locator('form button[type=submit]').click(); await s.t(300);
  check('10자리여도 검증식에 맞지 않으면 막는다', (await formMsg()).includes('번호 검증식에 맞지 않아요') && !(await items()).some((x) => x.customer === '[검사] 새고객'), await formMsg());
  await s.p.fill('#d-bizno', '5555555553');
  await s.p.locator('form').getByText('고객 유형 고르기').click(); await s.t(300);
  await s.p.getByText('중앙행정기관', { exact: false }).first().click().catch(() => {}); await s.t(300);
  await s.p.fill('#d-ai', '20000000'); await s.p.fill('#d-close', '2027-01');
  await s.p.locator('form button[type=submit]').click(); await s.t(400);
  let dt = await s.dialogText().catch(() => '');
  check('확인 팝업에 식별번호가 000-00-00000 꼴로 보인다', dt.includes('식별번호 555-55-55553'), dt + ' / ' + await formMsg());
  await s.dialog().locator('button').last().click(); await s.t(900);
  let saved = (await items()).find((x) => x.customer === '[검사] 새고객');
  check('딜에 번호가 저장된다', saved && saved.bizno === '555-55-55553', JSON.stringify(saved));

  suite('식별번호 · 고객사별로 묶어 보기');
  let rows = await s.rows();
  check('목록 보기: 고객사 칸에 번호가 보인다', rows.some((r) => r.includes('[검사] 묶음시청') && r.includes('444-44-44444')), rows.join(' | '));
  await s.p.locator('#deal-view').getByText('고객사별', { exact: true }).click(); await s.t(500);
  const groups = (await s.p.locator('tr.group-row').allInnerTexts()).map((x) => x.replace(/\s+/g, ' '));
  check('같은 번호의 딜 두 건이 한 고객사로 묶인다(이름이 달라도)', groups.some((g) => g.includes('식별번호 444-44-44444') && g.includes('딜 2건') && g.includes('Timely AI 3,000만 원') && g.includes('Timely Router 500만 원')), groups.join(' | '));
  check('번호가 없는 예전 딜은 고객사명으로 묶는다', groups.some((g) => g.includes('[검사] 번호없는상사') && g.includes('식별번호 없음')), groups.join(' | '));
  check('묶음 수 = 고객사 수(3)', groups.length === 3, String(groups.length));
  // 묶음 줄의 글자가 밝은 화면과 어두운 화면 모두에서 읽히는지(명암비 4.5 이상) 본다.
  const groupContrast = (theme) => s.p.evaluate((th) => {
    const root = document.documentElement, was = root.getAttribute('data-theme');
    if (th) root.setAttribute('data-theme', th); else root.removeAttribute('data-theme');
    const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
    const lum = (c) => { const [r, g, b] = rgb(c).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const td = document.querySelector('tr.group-row td'), bg = getComputedStyle(td).backgroundColor;
    const out = [...td.querySelectorAll('span')].map((el) => { const a = lum(getComputedStyle(el).color), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); });
    if (was === null) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', was);
    return { bg, min: Math.min(...out) };
  }, theme);
  const gLight = await groupContrast(''), gDark = await groupContrast('dark');
  check('묶음 줄 글자가 밝은 화면에서 읽힌다', gLight.min >= 4.5, JSON.stringify(gLight));
  check('묶음 줄 글자가 어두운 화면에서 읽힌다(배경이 화면 모드를 따라간다)', gDark.min >= 4.5 && gDark.bg !== gLight.bg, JSON.stringify(gDark));
  if (process.env.SHOT) await s.p.screenshot({ path: process.env.SHOT, fullPage: true });

  suite('식별번호 · 예전 딜에 번호 채우기');
  await s.p.locator('tbody tr').filter({ hasText: '[검사] 번호없는상사' }).last().getByRole('button', { name: '관리' }).click(); await s.t(500);
  check('승인된 딜도 번호가 비어 있으면 채울 수 있다(고객사명은 잠김)', (await s.p.locator('#de-bizno').count()) === 1 && (await s.p.locator('#de-customer').count()) === 0);
  await s.p.fill('#de-bizno', '666-66-66661');
  await s.dialog().getByRole('button', { name: '고치기' }).click().catch(async () => { await s.dialog().locator('button').last().click(); }); await s.t(400);
  await s.dialog().locator('button').last().click(); await s.t(900);
  saved = (await items()).find((x) => x.id === 'd3');
  check('번호가 저장되고 수정 이력에 남는다', saved.bizno === '666-66-66661' && (saved.edits || []).some((e) => e.changes.some((c) => c.k === '식별번호')), JSON.stringify(saved));

  suite('식별번호 · 고객사 추가');
  await s.tab('고객사 진행');
  await s.p.getByRole('button', { name: '고객사 추가' }).click(); await s.t(500);
  await s.p.selectOption('#cu-deal', 'd1'); await s.t(300);
  check('딜을 고르면 번호를 가져온다', (await s.p.inputValue('#cu-bizno')) === '444-44-44444' && (await s.p.inputValue('#cu-name')) === '[검사] 묶음시청');
  await s.p.fill('#cu-bizno', '');
  await s.dialog().locator('button').last().click(); await s.t(300);
  check('번호 없이는 추가할 수 없다', (await s.dialog().locator('.notice').allInnerTexts()).join(' ').includes('번호 검증식에 맞지 않아요'));
  await s.p.fill('#cu-bizno', '4444444444');
  await s.dialog().locator('button').last().click(); await s.t(400);
  await s.dialog().locator('button').last().click(); await s.t(900);
  const c = (await custs()).find((x) => x.name === '[검사] 묶음시청');
  check('고객사 진행에 번호가 저장된다', c && c.bizno === '444-44-44444' && c.dealId === 'd1', JSON.stringify(c));
  check('고객사 카드에 식별번호가 보인다', (await s.txt('#app')).includes('식별번호 444-44-44444'));
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' | '));
  await s.close();
}
