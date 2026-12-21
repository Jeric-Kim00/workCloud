// 딜 기능 네 가지(2026-12-10 넣음)
//  직판 겹침: 딜을 승인하려면 영업팀 직판 기록을 확인해야 하고, 딜 등록일 기준 최근 90일 안의 기록이 있으면 승인하지 못한다.
//  재판매 예외: 파트너가 사유를 적어 요청하고 본사가 판단한다. 승인한 딜은 영업 이관 수수료가 없다.
//  대학교 특별 조건: 대학 고객의 딜에 요청하고, 승인하면 Timely AI 수수료율이 8%를 넘지 않는다(2026-12-21 구간 변경 뒤).
//  KT 별도 트랙: 파트너 관리에서 표시하면 수수료율 표를 적용하지 않는다.
//  정산과 만나는 곳: 수수료 지급액 기본값(대학교 8%), 재판매·KT 고객사는 자동으로 계산하지 않고 0원으로 정산을 마칠 수 있다.
import { open, suite, check } from './lib.mjs';

const at = '2026-11-01T00:00:00.000Z';
const REG = '2026-11-01', FROM = '2026-08-03';   // 딜 등록일과 그 90일 전
const deal = (o) => Object.assign({ segment: '일반기업 · 중견기업', ai: 0, router: 0, close: '2027-01', stage: '제안', memo: '', createdAt: at, updatedAt: at }, o);
const ok = (o) => Object.assign({ status: '승인', approvedAt: '2026-11-20' }, o);
const cust = (o) => Object.assign({ segment: '기타 · 사립대학', createdAt: at, dealLinkedAt: at }, o);
const paid = (amount, o) => Object.assign({ partnerContract: { date: '2026-11-25', amount, at, by: 'u_me' }, spaceDelivered: { date: '2026-11-26', credits: 100, at, by: 'u_me' },
  collections: [{ id: 'k1', date: '2026-12-01', amount, at, by: 'u_me' }] }, o);
const seed = {
  // 직판 겹침을 볼 승인 대기 딜 셋
  'deals/u_me/items/d1': deal({ customer: '[검사] 가람전자', bizno: '101-01-00001', ai: 40000000 }),
  'deals/u_me/items/d2': deal({ customer: '[검사] 나래상사', bizno: '101-01-00002', ai: 100000000 }),
  'deals/u_me/items/d3': deal({ customer: '[검사] 다온물산', bizno: '101-01-00003', ai: 100000000 }),
  // 대학교 특별 조건이 이미 승인된 딜(3억 원, 표로도 8%)을 연결했고 잔금까지 받은 고객사
  'deals/u_me/items/d5': deal({ customer: '[검사] 마루대학교', bizno: '101-01-00005', segment: '기타 · 사립대학', ai: 300000000, univAsk: { request: '교육용 3년 약정 할인', at } }),
  'partners/u_me/dealReviews/d5': ok({ univ: { status: '승인', at, by: 'u_me' } }),
  'deals/u_me/customers/c5': cust({ name: '[검사] 마루대학교', domain: 'maru', dealId: 'd5', contracted: { date: '2026-11-22', domain: 'maru', amount: 300000000, at } }),
  'partners/u_me/customerReviews/c5': paid(300000000),
  // 재판매 예외가 이미 승인된 딜을 연결했고 잔금까지 받은 고객사
  'deals/u_me/items/d6': deal({ customer: '[검사] 바다시청', bizno: '101-01-00006', segment: '공공기관 · 지방자치단체', ai: 300000000, resaleAsk: { reason: '조달청 제3자단가계약', at } }),
  'partners/u_me/dealReviews/d6': ok({ resale: { status: '승인', at, by: 'u_me' } }),
  'deals/u_me/customers/c6': cust({ name: '[검사] 바다시청', segment: '공공기관 · 지방자치단체', domain: 'bada', dealId: 'd6', contracted: { date: '2026-11-22', domain: 'bada', amount: 300000000, at } }),
  'partners/u_me/customerReviews/c6': paid(300000000),
  // Timely Router 고객사: 정책이 바뀌기 전에 첫 달 수금만 기록해 둔 고객사(읽기 전용으로 보인다)
  'deals/u_me/items/d7': deal({ customer: '[검사] 사랑라우터', bizno: '101-01-00007', router: 6000000 }),
  'partners/u_me/dealReviews/d7': ok({}),
  'deals/u_me/customers/c7': cust({ name: '[검사] 사랑라우터', segment: '일반기업 · 중견기업', domain: 'sarang', dealId: 'd7', contracted: { date: '2026-11-22', domain: 'sarang', amount: 6000000, at } }),
  'partners/u_me/customerReviews/c7': { partnerContract: { date: '2026-11-25', amount: 6000000, product: 'Timely Router (후불 · 월별 청구)', at, by: 'u_me' }, spaceDelivered: { date: '2026-11-26', credits: 100, at, by: 'u_me' },
    collections: [{ id: 'k1', date: '2026-12-01', amount: 1000000, billMonth: '2026-11', first: '2026-11', at, by: 'u_me' }] },
};

export default async function () {
  const s = await open('portal', { seed });
  const go = async (view) => { await s.p.evaluate((v) => { location.hash = v; }, view); await s.t(1200); };
  const body = () => s.txt('#app');
  const store = () => s.store(() => JSON.parse(JSON.stringify(window.__store)));
  const logs = async () => { const st = await store(); return Object.keys(st).filter((k) => k.startsWith('log/')).map((k) => st[k]).sort((a, b) => String(a.at).localeCompare(String(b.at))); };
  const lastLog = async () => (await logs()).pop();
  const dealOf = async (name) => { const st = await store(); const k = Object.keys(st).find((x) => x.startsWith('deals/u_me/items/') && st[x].customer === name); return k ? Object.assign({ id: k.split('/').pop() }, st[k]) : null; };
  const review = async (id) => (await store())['partners/u_me/dealReviews/' + id] || {};
  const row = async (name) => (await s.p.locator('tbody tr').filter({ hasText: name }).first().innerText()).replace(/\s+/g, ' ');
  const lineTab = async (name) => { await s.p.locator('.tabs-line').getByText(name, { exact: true }).first().click(); await s.t(500); };
  const openDeal = async (name) => { await s.p.locator('tbody tr').filter({ hasText: name }).first().click(); await s.p.waitForSelector('#dm-reason'); await s.t(300); };
  const pick = async (label) => { await s.dialog().getByText(label, { exact: true }).first().click(); await s.t(250); };
  const press = async () => { await s.dialog().getByRole('button', { name: '처리하고 기록하기' }).click(); await s.t(350); };
  const decide = async (label = '처리하기') => { await press(); const b = s.p.getByRole('button', { name: label, exact: true }); if (await b.count()) { await b.click(); await s.t(900); } };
  const closeDialog = async () => { await s.dialog().getByRole('button', { name: /^(취소|닫기)$/ }).first().click(); await s.t(400); };
  const form = () => s.p.locator('form').filter({ hasText: '새 딜 등록' });
  const formMsg = async () => (await form().locator('.notice').allInnerTexts()).join(' ');
  const submit = async () => { await form().locator('button[type=submit]').click(); await s.t(400); };
  const segment = async (label) => { await form().getByText('고객 유형 고르기').click(); await s.t(300); await s.p.getByText(label, { exact: true }).last().click(); await s.t(300); };
  const card = (name) => s.p.locator('.box').filter({ hasText: name }).first();
  const cardText = async (name) => (await card(name).innerText()).replace(/\s+/g, ' ');
  const feeForm = async (name, button = '8. 수수료 지급 기록') => { await card(name).getByRole('button', { name: button }).first().click(); await s.p.waitForSelector('#st-amount'); await s.t(300);
    return { amount: (await s.p.inputValue('#st-amount')).replace(/,/g, ''), memo: await s.p.inputValue('#st-memo') }; };

  // ───── 파트너: 요청을 달아 딜 등록 ─────
  suite('딜 기능 · 파트너의 재판매 예외·대학교 특별 조건 요청');
  await s.tab('딜 등록·관리');
  let r = await row('[검사] 마루대학교');
  check('딜 표: 대학교 특별 조건 승인 딜은 8% 상한', r.includes('3억 원 · 8%') && r.includes('대학교 특별 조건 승인'), r);
  r = await row('[검사] 바다시청');
  check('딜 표: 재판매 예외 승인 딜은 수수료율 대신 "재판매"', r.includes('3억 원 · 재판매') && r.includes('재판매 예외 승인') && r.includes('승인 · 재판매'), r);
  check('딜 폼: 대학이 아니면 특별 조건 요청 칸이 없다', (await form().getByText('대학교 특별 조건 요청', { exact: true }).count()) === 0 && (await form().getByText('재판매 예외 요청', { exact: false }).count()) === 1);
  await s.p.fill('#d-customer', '[검사] 새솔시청'); await s.p.fill('#d-bizno', '202-02-00008');
  await segment('지방자치단체');
  await s.p.fill('#d-ai', '300000000'); await s.p.fill('#d-close', '2027-03');
  await form().getByText('재판매 예외 요청', { exact: false }).first().click(); await s.t(250);
  await submit();
  check('재판매 예외: 사유를 꼭 적어야 한다', (await formMsg()).includes('재판매 예외를 요청하는 사유를 적어 주세요.'), await formMsg());
  await s.p.fill('#d-resale', '조달청 나라장터 입찰이라 입찰 참가 업체가 계약 주체');
  await submit();
  let dt = await s.dialogText();
  check('등록 확인 팝업에 재판매 예외 요청이 보인다', dt.includes('딜을 등록할까요?') && dt.includes('재판매 예외 요청') && dt.includes('나라장터'), dt);
  await s.p.getByRole('button', { name: '등록하기', exact: true }).click(); await s.t(900);
  let d = await dealOf('[검사] 새솔시청');
  check('딜에 재판매 예외 요청과 사유가 저장된다', d && d.resaleAsk && d.resaleAsk.reason.startsWith('조달청 나라장터') && d.univAsk === null && d.bizno === '202-02-00008', JSON.stringify(d));
  r = await row('[검사] 새솔시청');
  check('딜 표: 판단 전에는 표의 수수료율(8%) 그대로', r.includes('재판매 예외 요청 · 본사 판단 전') && r.includes('3억 원 · 8%'), r);

  await s.p.fill('#d-customer', '[검사] 한울대학교'); await s.p.fill('#d-bizno', '202-02-00013');
  await segment('사립대학');
  check('딜 폼: 대학을 고르면 특별 조건 요청 칸이 나온다', (await form().getByText('대학교 특별 조건 요청', { exact: true }).count()) === 1);
  await s.p.fill('#d-close', '2027-03');
  await form().getByText('대학교 특별 조건 요청', { exact: true }).click(); await s.t(250);
  await s.p.fill('#d-router', '1000000');
  await s.p.fill('#d-univ', '신입생 전원 1년 무상 후 유상 전환');
  await submit();
  check('대학교 특별 조건: Timely AI 금액이 있어야 요청할 수 있다', (await formMsg()).includes('Timely AI 계약금액이 있는 딜만'), await formMsg());
  await s.p.fill('#d-router', ''); await s.p.fill('#d-ai', '600000000'); await s.p.fill('#d-univ', '');   // 6억 원: 표로는 12%, 대학교 상한 8%
  await submit();
  check('대학교 특별 조건: 요청 내용을 꼭 적어야 한다', (await formMsg()).includes('요청하는 특별 조건을 적어 주세요.'), await formMsg());
  await s.p.fill('#d-univ', '신입생 전원 1년 무상 후 유상 전환');
  if (process.env.SHOT) await form().screenshot({ path: process.env.SHOT.replace(/\.png$/, '-form.png') });
  await submit();
  await s.p.getByRole('button', { name: '등록하기', exact: true }).click(); await s.t(900);
  d = await dealOf('[검사] 한울대학교');
  check('딜에 대학교 특별 조건 요청이 저장된다', d && d.univAsk && d.univAsk.request === '신입생 전원 1년 무상 후 유상 전환' && d.resaleAsk === null, JSON.stringify(d));
  await s.p.locator('tbody tr').filter({ hasText: '[검사] 한울대학교' }).first().getByRole('button', { name: '관리' }).click(); await s.t(500);
  dt = await s.dialogText();
  check('딜 관리 창에 요청 상태와 내용이 보인다', dt.includes('대학교 특별 조건 요청 · 본사 판단 전') && dt.includes('요청: 신입생 전원 1년 무상 후 유상 전환'), dt);
  await closeDialog();

  // ───── 본사: 직판 겹침 90일 기준 ─────
  suite('딜 기능 · 직판 겹침 90일 기준');
  await go('admin'); await s.side('딜 검토');
  let t = await body();
  check('딜 검토: 판단을 기다리는 요청 2건을 알려 준다', t.includes('재판매 예외·대학교 특별 조건 판단 대기 2건') && t.includes('[검사] 새솔시청 (재판매 예외)') && t.includes('[검사] 한울대학교 (대학교 특별 조건)'), t.slice(0, 700));
  await openDeal('[검사] 가람전자');
  dt = await s.dialogText();
  check('딜 창: 직판 기록 확인 칸과 90일 구간', dt.includes('영업팀 직판 기록') && dt.includes('딜 등록일 ' + REG + ' 기준 최근 90일(' + FROM + ' ~ ' + REG + ')') && dt.includes('직판 겹침 확인 확인 전'), dt);
  await s.p.fill('#dm-reason', '영업팀 CRM 확인');
  await press();
  check('승인하려면 직판 기록을 확인했는지 골라야 한다', (await s.dialogText()).includes('영업팀 직판 기록을 확인했는지 골라 주세요.'));
  await pick('영업팀 기록 있음'); await press();
  check('기록이 있으면 기록일을 넣어야 한다', (await s.dialogText()).includes('영업팀의 최근 미팅·견적 기록일을 입력해 주세요.'));
  await s.p.fill('#dm-direct-date', '2026-10-15'); await s.t(250);
  dt = await s.dialogText();
  check('90일 안의 기록이면 직판 우선이라고 알린다', dt.includes('직판이 우선이에요') && dt.includes('등록 반려로 처리하고 근거를 남겨 주세요'), dt);
  if (process.env.SHOT) await s.dialog().screenshot({ path: process.env.SHOT.replace(/\.png$/, '-direct.png') });
  await press();
  check('90일 안의 기록이 있으면 승인하지 못한다', (await s.dialogText()).includes('직판이 우선이에요. 등록 반려로 처리해 주세요.') && !(await review('d1')).status, JSON.stringify(await review('d1')));
  await pick('등록 반려');
  check('반려로 바꿔도 적어 둔 직판 기록이 남아 있다', (await s.p.inputValue('#dm-direct-date')) === '2026-10-15');
  await decide('반려하기');
  let rv = await review('d1'), lg = await lastLog();
  check('직판 우선 반려가 저장된다', rv.status === '반려' && rv.direct && rv.direct.within === true && rv.direct.date === '2026-10-15' && rv.direct.reg === REG && rv.direct.from === FROM, JSON.stringify(rv));
  check('결정 기록: 반려 · 직판 우선과 근거', lg.type === 'reject' && lg.result.startsWith('반려 · 직판 우선 · 직판 겹침 확인: 영업팀 기록 2026-10-15') && lg.result.includes('최근 90일 안이라 직판 우선') && lg.reason === '영업팀 CRM 확인', JSON.stringify(lg));
  await lineTab('반려');
  r = await row('[검사] 가람전자');
  check('딜 목록: 등록 상태가 "반려 · 직판 우선"', r.includes('반려 · 직판 우선'), r);

  await lineTab('승인 대기');
  await openDeal('[검사] 나래상사');
  await pick('영업팀 기록 있음'); await s.p.fill('#dm-direct-date', '2026-07-01'); await s.t(250);
  dt = await s.dialogText();
  check('90일 밖의 기록이면 파트너 딜로 처리할 수 있다고 알린다', dt.includes('파트너 딜로 처리할 수 있어요') && !dt.includes('직판이 우선이에요'), dt);
  await s.p.fill('#dm-reason', '영업팀 마지막 미팅이 7월'); await decide();
  rv = await review('d2'); lg = await lastLog();
  check('90일 밖의 기록이면 승인된다', rv.status === '승인' && !!rv.approvedAt && rv.direct.has === true && rv.direct.within === false && lg.result.startsWith('보호 만료 ') && lg.result.includes('밖이라 파트너 딜로 처리'), JSON.stringify(rv) + ' / ' + lg.result);
  await openDeal('[검사] 다온물산');
  await pick('영업팀 기록 없음'); await s.p.fill('#dm-reason', '영업팀 기록 없음 확인'); await decide();
  rv = await review('d3'); lg = await lastLog();
  check('기록이 없으면 승인된다', rv.status === '승인' && rv.direct.has === false && rv.direct.date === null && lg.result.includes('직판 겹침 확인: 영업팀 기록 없음 (' + FROM + ' ~ ' + REG + ' 확인)'), JSON.stringify(rv) + ' / ' + lg.result);
  await lineTab('승인');
  await openDeal('[검사] 다온물산');
  dt = await s.dialogText();
  check('승인한 딜 창에 직판 겹침 확인 결과가 남는다', dt.includes('직판 겹침 확인 영업팀 기록 없음 (' + FROM + ' ~ ' + REG + ' 확인)'), dt);
  await closeDialog();
  await openDeal('[검사] 마루대학교');
  check('이 기준 전에 승인한 딜은 확인 기록이 없다고 보여 준다', (await s.dialogText()).includes('직판 겹침 확인 기록 없음'), await s.dialogText());
  await closeDialog();

  // ───── 본사: 재판매 예외 판단 ─────
  suite('딜 기능 · 재판매 예외 판단');
  await lineTab('승인 대기');
  await openDeal('[검사] 새솔시청');
  dt = await s.dialogText();
  check('딜 창: 요청 사유와 판단 선택지', dt.includes('재판매 예외 재판매 예외 요청 · 본사 판단 전 사유: 조달청 나라장터') && dt.includes('재판매 예외 판단') && !dt.includes('대학교 특별 조건 판단'), dt);
  await pick('재판매 예외 판단');
  dt = await s.dialogText();
  check('판단 칸: 적용 조건과 공급단가 메모', dt.includes('파트너가 계약 주체여야만 하는 건에 한해 승인해요') && dt.includes('공급단가는 사업팀이 정해요') && (await s.p.locator('#dm-resale-note').count()) === 1, dt);
  await s.p.fill('#dm-resale-note', '사업팀 확인 중'); await s.p.fill('#dm-reason', '입찰 공고문 확인, 입찰 참가 업체만 계약 가능');
  await press();
  dt = await s.dialogText();
  check('확인 팝업: 재판매 승인과 공급단가 메모', dt.includes('재판매 예외 판단 · 재판매 승인') && dt.includes('공급단가·조건 사업팀 확인 중'), dt);
  await s.p.getByRole('button', { name: '처리하기', exact: true }).click(); await s.t(900);
  d = await dealOf('[검사] 새솔시청'); rv = await review(d.id); lg = await lastLog();
  check('등록 승인 전에도 미리 판단할 수 있고, 공급단가는 결정 기록에만 남는다', rv.resale && rv.resale.status === '승인' && !rv.approvedAt && !('note' in rv.resale) && lg.type === 'resale' && lg.result === '재판매 예외 승인 · 영업 이관 수수료 없음 · 공급단가·조건: 사업팀 확인 중', JSON.stringify(rv) + ' / ' + JSON.stringify(lg));
  r = await row('[검사] 새솔시청');
  check('딜 목록: 수수료율 대신 "재판매"', r.includes('3억 원 · 재판매') && r.includes('재판매 예외 승인'), r);
  await openDeal('[검사] 새솔시청');
  dt = await s.dialogText();
  check('이미 판단한 재판매는 다시 고를 수 없다', !dt.includes('재판매 예외 판단') && dt.includes('재판매 예외 재판매 예외 승인'), dt);
  await closeDialog();

  // ───── 본사: 대학교 특별 조건 판단 ─────
  suite('딜 기능 · 대학교 특별 조건 판단');
  await openDeal('[검사] 한울대학교');
  await pick('대학교 특별 조건 판단');
  dt = await s.dialogText();
  check('판단 칸: 승인하면 바뀌는 수수료율(12% → 8%)', dt.includes('Timely AI 수수료율은 8%를 넘지 않아요. 지금 12% → 승인하면 8%.') && dt.includes('요청: 신입생 전원 1년 무상 후 유상 전환'), dt);
  await s.p.fill('#dm-reason', '대학 본부 공문 확인'); await press();
  dt = await s.dialogText();
  check('확인 팝업: 특별 조건 승인과 수수료율', dt.includes('대학교 특별 조건 판단 · 특별 조건 승인') && dt.includes('Timely AI 수수료율 12% → 8%'), dt);
  await s.p.getByRole('button', { name: '처리하기', exact: true }).click(); await s.t(900);
  d = await dealOf('[검사] 한울대학교'); rv = await review(d.id); lg = await lastLog();
  check('대학교 특별 조건 승인이 저장된다', rv.univ && rv.univ.status === '승인' && lg.type === 'univ' && lg.result === '대학교 특별 조건 승인 · Timely AI 수수료율 8% (기본 12%)', JSON.stringify(rv) + ' / ' + JSON.stringify(lg));
  r = await row('[검사] 한울대학교');
  check('딜 목록: 승인 뒤 8%', r.includes('6억 원 · 8%') && r.includes('대학교 특별 조건 승인'), r);
  check('판단을 마치면 대기 안내가 사라진다', !(await body()).includes('판단 대기'));
  await s.side('결정 기록');
  t = await body();
  check('결정 기록에 재판매 예외·대학교 특별 조건 판단이 보인다', t.includes('재판매 예외 판단') && t.includes('대학교 특별 조건 판단') && t.includes('딜 반려'), t.slice(0, 500));

  // ───── 정산과 만나는 곳 ─────
  suite('딜 기능 · 수수료 지급액 기본값');
  await s.side('고객사 진행'); await s.p.getByText(/^전체 \d+$/).first().click(); await s.t(500);
  let f = await feeForm('[검사] 마루대학교');
  check('대학교 특별 조건 딜: 받아 둔 금액 × 8%', f.amount === '24000000' && f.memo.includes('× 8%') && f.memo.includes('대학교 특별 조건'), JSON.stringify(f));
  await closeDialog();
  t = await cardText('[검사] 바다시청');
  check('재판매 고객사: 정산 상자에 수수료가 없다고 알리고 예상 금액은 미정', t.includes('재판매 예외로 승인된 딜이라 영업 이관 수수료가 없어요') && t.includes('금액 미정') && t.includes('0원으로 기록해 정산을 마쳐요'), t);
  f = await feeForm('[검사] 바다시청');
  check('재판매 고객사: 지급액을 미리 채우지 않는다', f.amount === '' && f.memo.includes('재판매 예외로 승인된 딜이라 영업 이관 수수료가 없어요'), JSON.stringify(f));
  await s.p.fill('#st-date', '2026-12-10'); await s.p.fill('#st-amount', '0');
  await s.dialog().locator('button').last().click(); await s.t(400);
  dt = await s.dialogText();
  check('재판매 고객사: 0원으로 기록할 수 있다', dt.includes('수수료 지급액 0원'), dt);
  await s.dialog().locator('button').last().click(); await s.t(900);
  t = await cardText('[검사] 바다시청');
  check('0원으로 기록하면 정산 완료가 된다', t.includes('정산 완료') && (await store())['partners/u_me/customerReviews/c6'].fee.amount === 0, t);
  t = await cardText('[검사] 사랑라우터');
  check('Router 고객사: 예전 수금은 보이지만 예상 수수료와 지급 버튼이 없다', t.includes('Timely Router · 수수료 없음') && t.includes('1,000,000원') && !t.includes('예상 50,000원') && !t.includes('수수료 지급 기록'), t);
  if (process.env.SHOT) await card('[검사] 바다시청').screenshot({ path: process.env.SHOT.replace(/\.png$/, '-settle.png') });

  // ───── KT 별도 트랙 ─────
  suite('딜 기능 · KT 별도 트랙');
  await s.side('파트너 관리');
  await s.p.getByRole('button', { name: '한빛아이티 트랙 변경' }).click(); await s.t(500);
  dt = await s.dialogText();
  check('트랙 변경 창', dt.includes('한빛아이티 트랙 변경') && dt.includes('지금 일반 프로그램') && dt.includes('KT는 별도 트랙으로 운영해요'), dt);
  const saveTrack = async () => { await s.dialog().getByRole('button', { name: '바꾸고 기록하기' }).click(); await s.t(300); };
  await saveTrack();
  check('바뀐 내용이 없으면 저장하지 않는다', (await s.dialogText()).includes('바뀐 내용이 없어요.'));
  await pick('KT 별도 트랙'); await saveTrack();
  check('변경 근거를 꼭 적어야 한다', (await s.dialogText()).includes('변경 근거를 적어 주세요.'));
  await s.p.fill('#tk-reason', 'KT 별도 계약 체결'); await saveTrack();
  dt = await s.dialogText();
  check('확인 팝업', dt.includes('한빛아이티의 트랙을 바꿀까요?') && dt.includes('일반 프로그램 → KT 별도 트랙') && dt.includes('수수료율 표를 적용하지 않아요'), dt);
  await s.p.getByRole('button', { name: '바꾸기', exact: true }).click(); await s.t(900);
  let pr = (await store())['partners/u_me']; lg = await lastLog();
  check('트랙이 저장되고 결정 기록에 남는다(등급과 승인 상태는 그대로)', pr.track === 'kt' && pr.tier === 'Registered' && pr.status === 'approved' && lg.type === 'track' && lg.result === '일반 프로그램 → KT 별도 트랙' && lg.reason === 'KT 별도 계약 체결', JSON.stringify(pr) + ' / ' + JSON.stringify(lg));
  r = await row('한빛아이티');
  check('파트너 관리: KT 별도 트랙 표시', r.includes('KT 별도 트랙') && (await body()).includes('한빛아이티의 프로그램 트랙을 KT 별도 트랙으로 바꿨어요.'), r);
  await s.side('딜 검토'); await lineTab('승인');
  r = await row('[검사] 다온물산');
  check('KT 파트너의 딜: 수수료율 대신 "KT 별도"', r.includes('1억 원 · KT 별도') && !r.includes('승인 · 별도 협의'), r);
  r = await row('[검사] 사랑라우터');
  check('Router 딜은 금액만 보인다(수수료율 칸이 없다)', r.includes('600만 원') && !r.includes('600만 원 · '), r);
  await s.side('고객사 진행'); await s.p.getByText(/^전체 \d+$/).first().click(); await s.t(500);
  f = await feeForm('[검사] 마루대학교');
  check('KT 파트너: Timely AI 수수료를 자동으로 계산하지 않는다', f.amount === '' && f.memo.includes('KT 별도 트랙 파트너라 수수료율 표를 적용하지 않아요'), JSON.stringify(f));
  await closeDialog();
  t = await cardText('[검사] 사랑라우터');
  check('KT 파트너: Router 고객사에는 지급할 수수료가 없다', !t.includes('수수료 지급 기록') && !t.includes('예상 50,000원') && !t.includes('본사 처리 대기'), t);
  await s.side('결정 기록');
  t = await body();
  check('결정 기록: 프로그램 트랙 변경', t.includes('프로그램 트랙 변경') && t.includes('일반 프로그램 → KT 별도 트랙'), t.slice(0, 500));

  // ───── 파트너가 다시 보면 ─────
  suite('딜 기능 · 파트너 포털에서 다시 보기');
  await go('portal'); await s.tab('딜 등록·관리');
  r = await row('[검사] 가람전자');
  check('직판 우선으로 반려된 딜이 그렇게 보인다', r.includes('반려 · 직판 우선'), r);
  r = await row('[검사] 새솔시청');
  check('재판매 예외 승인 표시', r.includes('재판매 예외 승인') && r.includes('3억 원 · 재판매'), r);
  await s.p.fill('#d-ai', '100000000'); await s.p.fill('#d-router', '10000000'); await s.t(300);
  t = (await form().innerText()).replace(/\s+/g, ' ');
  check('KT 파트너 딜 폼: 수수료율 표를 적용하지 않는다고 안내한다', t.split('KT 별도 트랙이라 수수료율 표를 적용하지 않아요.').length === 2 && t.includes('Timely Router는 영업 이관 수수료를 지급하지 않아요') && !t.includes('예상 Timely AI 수수료율') && !t.includes('null') && !t.includes('NaN'), t);
  await s.tab('고객사 진행');
  t = await cardText('[검사] 마루대학교');
  check('KT 파트너 포털의 정산 상자도 금액 미정', t.includes('금액 미정') && t.includes('KT 별도 트랙 파트너라') && !t.includes('0원으로 기록해'), t);
  await s.tab('파트너 정보');
  t = await body();
  check('파트너 정보: 수수료율 표 대신 KT 안내', t.includes('KT 별도 트랙 파트너예요') && t.includes('프로그램 트랙 KT 별도 트랙') && !t.includes('2억 원 이상 ~ 5억 원 미만') && t.includes('KT는 별도 트랙으로 운영해서'), t.slice(-900));
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' | '));
  await s.close();
}
