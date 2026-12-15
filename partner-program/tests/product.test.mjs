// 두 제품을 함께 계약한 고객사의 정산과 정산 기록 무효
//  Timely Router는 영업 이관 수수료를 지급하지 않는다(2026-12-14 정함). 두 제품을 함께 계약한 고객사는 Timely AI 계약금액만 정산한다.
//  2026-12-10~14에는 Router 정산을 문서의 router 아래에 따로 적었다. 그 기록이 있는 고객사는 읽기 전용으로 보여 준다.
//  잘못 적은 정산 기록은 관리자가 사유를 적어 무효로 하고 다시 기록한다. 무효 기록은 지우지 않고 voided 에 남긴다.
//  등급 보너스 대상 금액에는 예전에 적은 Timely Router 수금을 넣지 않는다.
//  본사가 분기마다 적은 Timely Router 실 이용금액은 그 분기가 든 해의 등급 보너스 대상에 들어간다(2026-12-15 정함). 잘못 적은 기록은 무효로 한다.
//  그해 등급 보너스를 이미 기안했으면 그해의 이용금액 기록은 무효로 할 수 없다(기안이 철회·반려되면 다시 할 수 있다).
import { open, suite, check } from './lib.mjs';

const at = '2026-11-01T00:00:00.000Z';
const deal = (o) => Object.assign({ segment: '공공기관', ai: 0, router: 0, close: '2026-11-30', stage: '협상', memo: '', createdAt: at, updatedAt: at }, o);
const ok = { status: '승인', approvedAt: '2026-11-01', protectUntil: '2027-02-01' };
const cust = (o) => Object.assign({ segment: '공공기관', createdAt: at, dealLinkedAt: at }, o);
const BOTH = 'Timely AI + Timely Router (제품별로 따로 정산)';   // 정책이 바뀌기 전에 저장된 이름. 앞머리가 같아 같은 뜻으로 읽는다.
const BOTH_NOW = 'Timely AI + Timely Router (Timely AI만 정산)';
const seed = {
  // G: Timely AI와 Router가 함께 있는 딜을 연결했고 아직 타임리–고객 계약 전
  'deals/u_me/items/d7': deal({ customer: '[검사] 둘다예정', bizno: '777-77-77770', ai: 10000000, router: 3000000 }),
  'partners/u_me/dealReviews/d7': ok,
  'deals/u_me/customers/c7': cust({ name: '[검사] 둘다예정', domain: 'bothpre', dealId: 'd7', contracted: { date: '2026-11-02', domain: 'bothpre', amount: 13000000, at } }),
  // H: 두 제품을 따로 정산하는 고객사(Timely AI 계약금액 1,000만 원)
  'deals/u_me/items/d8': deal({ customer: '[검사] 둘다시청', bizno: '888-88-88887', ai: 10000000, router: 3000000 }),
  'partners/u_me/dealReviews/d8': ok,
  'deals/u_me/customers/c8': cust({ name: '[검사] 둘다시청', domain: 'bothcity', dealId: 'd8', contracted: { date: '2026-11-02', domain: 'bothcity', amount: 13000000, at } }),
  'partners/u_me/customerReviews/c8': { spaceDelivered: { date: '2026-11-06', credits: 100, at, by: 'u_me' }, partnerContract: { date: '2026-11-05', amount: 10000000, product: BOTH, at, by: 'u_me' } },
  // I: 정책이 바뀌기 전에 Timely Router 정산을 따로 적어 둔 고객사(수금 한 건과 그 수수료 지급). 2026년 3분기에 계약해서 3분기 이용금액을 적을 수 있다.
  'deals/u_me/items/d9': deal({ customer: '[검사] 예전둘다', bizno: '666-66-66661', ai: 10000000, router: 3000000 }),
  'partners/u_me/dealReviews/d9': ok,
  'deals/u_me/customers/c9': cust({ name: '[검사] 예전둘다', domain: 'bothold', dealId: 'd9', contracted: { date: '2026-11-02', domain: 'bothold', amount: 13000000, at } }),
  'partners/u_me/customerReviews/c9': { spaceDelivered: { date: '2026-11-06', credits: 100, at, by: 'u_me' }, partnerContract: { date: '2026-08-05', amount: 10000000, product: BOTH, at, by: 'u_me' },
    collections: [{ id: 'a1', date: '2026-11-20', amount: 10000000, at, by: 'u_me' }],
    router: { collections: [{ id: 'r1', billMonth: '2026-11', first: '2026-11', date: '2026-12-05', amount: 1000000, at, by: 'u_me', fee: { date: '2026-12-20', amount: 50000, at, by: 'u_me' } }] } },
};

export default async function () {
  const s = await open('admin', { seed });
  const card = (name) => s.p.locator('.box').filter({ hasText: name }).first();
  const G = () => card('[검사] 둘다예정'), H = () => card('[검사] 둘다시청'), I = () => card('[검사] 예전둘다');
  const cardText = async (c) => (await c().innerText()).replace(/\s+/g, ' ');
  const rev = (id) => s.store((i) => JSON.parse(JSON.stringify(window.__store['partners/u_me/customerReviews/' + i])), id);
  const logs = () => s.store(() => Object.keys(window.__store).filter((k) => k.startsWith('log/')).map((k) => window.__store[k]));
  const fill = async (o) => { for (const k of Object.keys(o)) await s.p.fill('#st-' + k, o[k]); };
  const record = async () => { await s.dialog().locator('button').last().click(); await s.t(400); };
  const confirm = async () => { await s.dialog().locator('button').last().click(); await s.t(900); };
  const notice = async () => (await s.dialog().locator('.notice').allInnerTexts()).join(' ');
  const press = async (c, name, n) => { await c().getByRole('button', { name }).nth(n || 0).click(); await s.t(500); };
  const esc = async () => { for (let i = 0; i < 2 && await s.p.locator('[role=dialog]').count(); i++) { await s.p.keyboard.press('Escape'); await s.t(300); } };
  await s.side('고객사 진행'); await s.p.getByText(/^전체 \d+$/).first().click(); await s.t(500);

  suite('두 제품을 함께 계약한 고객사 · Timely AI만 정산');
  await press(G, /^5\./);
  await record(); await confirm();
  let r = await rev('c7');
  check('두 제품이 함께 있는 딜을 연결하면 정산 방식 기본값이 "Timely AI만 정산"', r.partnerContract.product === BOTH_NOW, JSON.stringify(r.partnerContract));
  let t = await cardText(H);
  check('정산 상자는 Timely AI 하나뿐이다', t.includes('정산 · Timely AI') && !t.includes('정산 · Timely Router') && t.includes('남은 수금액 10,000,000원'), t);
  await press(H, '7. 고객 대금 수금 기록', 0);
  check('수금 창은 Timely AI 정산 창(청구월 칸이 없다)', (await s.dialogText()).includes('Timely AI 정산') && (await s.p.locator('#st-billMonth').count()) === 0, await s.dialogText());
  await fill({ date: '2026-12-01', amount: '10000000' }); await record(); await confirm();
  r = await rev('c8');
  check('수금은 문서 맨 위 칸에 쌓이고 router 칸은 생기지 않는다', r.collections.length === 1 && !r.router, JSON.stringify(r));
  t = await cardText(H);
  check('잔금까지 받으면 Timely AI 수수료 지급 대기(1,000만 원 × 5%)', t.includes('잔금 수금 완료 · 수수료 지급 예정일 2027-01-31') && t.includes('예상 500,000원'), t);
  check('Router 수금을 기록하는 버튼은 없다', (await H().getByRole('button', { name: '7. 고객 대금 수금 기록' }).count()) === 0 && (await H().getByRole('button', { name: '수금 추가 기록' }).count()) === 1);
  let lg = await logs();
  check('결정 기록 대상에 Timely AI 정산이라고 남는다', lg.some((x) => x.type === 'collected' && /· Timely AI$/.test(x.target)) && !lg.some((x) => /· Timely Router$/.test(x.target)), JSON.stringify(lg.map((x) => x.target)));

  suite('예전 Router 정산 기록 · 읽기 전용');
  t = await cardText(I);
  check('정책이 바뀌기 전에 적은 Router 수금과 지급이 보인다', t.includes('정산 · Timely Router') && t.includes('정책이 바뀌기 전에 적은 기록') && t.includes('Timely Router · 수수료 없음') && t.includes('2026-11') && t.includes('지급 2026-12-20 · 50,000원'), t);
  check('예전 Router 기록에는 기록·무효 버튼이 없다(Timely AI 정산의 버튼만 있다)', (await I().getByRole('button', { name: '수금 무효' }).count()) === 1 && (await I().getByRole('button', { name: '수금 추가 기록' }).count()) === 1 && (await I().getByRole('button', { name: '환불·감액 기록' }).count()) === 1);
  check('예전 Router 기록 때문에 지급 대기가 늘지 않는다', t.includes('본사 처리 대기 · 수수료 지급') && !t.includes('수수료 지급 2건'), t);

  suite('등급 보너스 · 예전 Router 수금 제외');
  await s.side('등급 보너스');
  const brow = (await s.rows()).join(' | ');
  check('대상 금액에 Timely AI 수금 2,000만 원만 들어간다(예전 Router 수금 100만 원 제외)', brow.includes('20,000,000원') && !brow.includes('21,000,000원'), brow);
  check('안내에 분기별 Router 실 이용금액을 같은 보너스율로 넣는다고 적혀 있다', (await s.txt('#app')).includes('그해 분기별로 적은 Timely Router 실 이용금액') && (await s.txt('#app')).includes('보너스율은 두 제품이 같아요'));

  suite('Timely Router 분기 이용금액 · 등급 보너스 대상');
  await s.side('고객사 진행'); await s.p.getByText(/^전체 \d+$/).first().click(); await s.t(500);
  t = await cardText(H);
  check('두 제품을 함께 계약한 고객사에도 Router 이용금액 상자가 있다', t.includes('Timely Router 이용금액') && t.includes('분기가 끝나면 그 분기의 실 이용금액을 기록해 주세요'), t);
  await press(I, '분기 이용금액 기록');
  await s.dialog().getByText('2026년 3분기 (7~9월)', { exact: true }).click(); await s.t(200);
  await fill({ amount: '4000000', memo: '2026년 3분기 청구서' }); await record(); await confirm();
  r = await rev('c9');
  check('분기 금액은 문서 맨 위 routerUsages 에 저장되고 예전 router 칸은 그대로다', r.routerUsages.length === 1 && r.routerUsages[0].amount === 4000000 && r.routerUsages[0].date === '2026-09-30' && r.router.collections.length === 1 && !r.router.routerUsages, JSON.stringify(r));
  t = await cardText(I);
  check('Timely AI 정산 상태는 그대로이고 분기 금액이 카드에 보인다', t.includes('본사 처리 대기 · 수수료 지급') && t.includes('2026년 3분기') && t.includes('실 이용금액 합계 4,000,000원 (1개 분기)'), t);
  await s.side('등급 보너스');
  const brow2 = (await s.rows()).join(' | ');
  check('2026년 대상 금액에 3분기 Router 실 이용금액 400만 원이 더해진다(2,400만 원)', brow2.includes('24,000,000원') && !brow2.includes('25,000,000원'), brow2);

  suite('정산 기록 무효 · 사유 적고 다시 기록');
  await s.side('고객사 진행'); await s.p.getByText(/^전체 \d+$/).first().click(); await s.t(500);
  await press(H, '수금 무효', 0);
  check('무효 창에 대상 기록이 보인다', (await s.dialogText()).includes('1회차 수금 2026-12-01 · 10,000,000원'), await s.dialogText());
  await record();
  check('사유 없이는 무효로 할 수 없다', (await s.p.locator('#st-memo').count()) === 1 && (await rev('c8')).collections.length === 1);
  await fill({ memo: '수금일을 잘못 적음' }); await record(); await confirm();
  r = await rev('c8');
  check('무효로 하면 수금에서 빠지고 voided 에 사유와 함께 남는다', r.collections.length === 0 && r.voided.length === 1 && r.voided[0].note === '수금일을 잘못 적음' && r.voided[0].kind === 'collection', JSON.stringify(r));
  t = await cardText(H);
  check('카드에 무효로 한 기록이 남는다', t.includes('무효로 한 기록 1건') && t.includes('수금일을 잘못 적음'), t);
  lg = await logs();
  check('결정 기록에 "정산 기록 무효"가 사유와 함께 남는다', lg.some((x) => x.type === 'void' && x.reason === '수금일을 잘못 적음' && x.result.includes('정산 기록 무효 · 1회차 수금')), JSON.stringify(lg.filter((x) => x.type === 'void')));
  await press(H, '7. 고객 대금 수금 기록', 0);
  await fill({ date: '2026-12-03', amount: '10000000' }); await record(); await confirm();
  r = await rev('c8');
  check('무효 뒤 올바른 내용으로 다시 기록할 수 있다', r.collections.length === 1 && r.collections[0].date === '2026-12-03', JSON.stringify(r.collections));

  suite('정산 기록 무효 · 순서 지키기');
  await press(H, '8. 수수료 지급 기록');
  await record(); await confirm();
  r = await rev('c8');
  check('Timely AI 수수료 지급 500,000원(1,000만 원 × 5%)', r.fee && r.fee.amount === 500000, JSON.stringify(r.fee));
  await press(H, '수금 무효', 0);
  await fill({ memo: '금액 오기' }); await record();
  check('수수료를 지급한 뒤에는 수금을 바로 무효로 할 수 없다(지급부터)', (await notice()).includes('수수료 지급을 먼저 무효로 해 주세요') && (await rev('c8')).collections.length === 1, await notice());
  await esc();
  await press(H, '지급 무효', 0);
  await fill({ memo: '금액 오기' }); await record(); await confirm();
  r = await rev('c8');
  check('수수료 지급을 무효로 하면 다시 지급 대기', !r.fee && r.voided.length === 2 && (await cardText(H)).includes('8. 수수료 지급 기록'), JSON.stringify(r));
  await press(H, '수금 무효', 0);
  await fill({ memo: '금액 오기' }); await record(); await confirm();
  r = await rev('c8');
  check('그다음에는 수금을 무효로 할 수 있다', r.collections.length === 0 && r.voided.length === 3, JSON.stringify(r));
  suite('Router 분기 이용금액 기록 무효');
  const bonus = (o) => s.store(async (d) => { const db = await window.claude.use('db'); const ref = db.doc('rebateRequests/tb2026_u_me'); if (d.status === 'pending') await ref.set(d); else await ref.update(d); }, o);
  await bonus({ kind: 'tierBonus', year: 2026, partnerId: 'u_me', company: '한빛아이티', period: '2026년 등급 보너스', decision: '지급', amount: 240000, required: [], proposedAt: '2026-12-15T00:00:00.000Z', status: 'pending' }); await s.t(500);
  await press(I, '기록 무효');
  check('무효 창에 대상 기록이 보인다', (await s.dialogText()).includes('Router 이용금액 2026년 3분기 · 4,000,000원'), await s.dialogText());
  await fill({ memo: '금액을 잘못 적음' }); await record();
  check('2026년 등급 보너스를 기안한 뒤에는 2026년 기록을 무효로 할 수 없다', (await notice()).includes('2026년 등급 보너스를 이미 기안해서 이 기록은 무효로 할 수 없어요') && (await rev('c9')).routerUsages.length === 1, await notice());
  await esc();
  await bonus({ status: 'withdrawn' }); await s.t(500);
  await press(I, '기록 무효');
  await record();
  check('사유 없이는 무효로 할 수 없다', (await rev('c9')).routerUsages.length === 1);
  await fill({ memo: '금액을 잘못 적음' }); await record(); await confirm();
  r = await rev('c9');
  check('보너스 기안이 철회되면 무효로 할 수 있고 voided 에 사유와 함께 남는다', r.routerUsages.length === 0 && r.voided.length === 1 && r.voided[0].kind === 'routerUsage' && r.voided[0].note === '금액을 잘못 적음', JSON.stringify(r));
  t = await cardText(I);
  check('카드: 무효로 한 기록이 남고 그 분기를 다시 기록할 수 있다', t.includes('무효로 한 이용금액 기록 1건') && t.includes('금액을 잘못 적음') && !t.includes('무효로 한 기록 1건') && (await I().getByRole('button', { name: '분기 이용금액 기록' }).count()) === 1, t);
  await s.side('등급 보너스');
  const brow3 = (await s.rows()).join(' | ');
  check('무효로 하면 등급 보너스 대상 금액에서도 빠진다(Timely AI 수금 1,000만 원만 남는다)', brow3.includes('10,000,000원') && !brow3.includes('14,000,000원'), brow3);
  await s.nav('파트너 포털'); await s.tab('고객사 진행');
  t = await cardText(H);
  check('파트너 카드: 무효 기록은 보이고 무효 버튼은 없다', t.includes('무효로 한 기록 3건') && !t.includes('수금 무효') && !t.includes('지급 무효'), t);
  t = await cardText(I);
  check('파트너 카드: 예전 Router 정산 기록도 읽을 수 있다', t.includes('정산 · Timely Router') && t.includes('지급 2026-12-20 · 50,000원'), t);
  check('파트너 카드: 무효로 한 이용금액 기록은 보이고 기록·무효 버튼은 없다', t.includes('무효로 한 이용금액 기록 1건') && (await I().getByRole('button', { name: /분기 이용금액 기록|기록 무효/ }).count()) === 0, t.slice(-420));
  if (process.env.SHOT) await s.p.screenshot({ path: process.env.SHOT, fullPage: true });
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' | '));
  await s.close();
}
