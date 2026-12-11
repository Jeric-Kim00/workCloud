// 제품별 정산과 정산 기록 무효(2026-12-10 정함)
//  두 제품을 함께 계약한 고객사는 정산이 둘이다. Timely AI 정산은 문서 맨 위 칸에, Timely Router 정산은 router 아래에 따로 쌓인다.
//  잘못 적은 정산 기록은 관리자가 사유를 적어 무효로 하고 다시 기록한다. 무효 기록은 지우지 않고 voided 에 남긴다.
//  등급 보너스 대상 수금액에는 Timely Router 수금을 넣지 않는다.
import { open, suite, check } from './lib.mjs';

const at = '2026-11-01T00:00:00.000Z';
const deal = (o) => Object.assign({ segment: '공공기관', ai: 0, router: 0, close: '2026-11-30', stage: '협상', memo: '', createdAt: at, updatedAt: at }, o);
const ok = { status: '승인', approvedAt: '2026-11-01', protectUntil: '2027-02-01' };
const cust = (o) => Object.assign({ segment: '공공기관', createdAt: at, dealLinkedAt: at }, o);
const BOTH = 'Timely AI + Timely Router (제품별로 따로 정산)';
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
};

export default async function () {
  const s = await open('admin', { seed });
  const card = (name) => s.p.locator('.box').filter({ hasText: name }).first();
  const G = () => card('[검사] 둘다예정'), H = () => card('[검사] 둘다시청');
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

  suite('제품별 정산 · 정산이 둘');
  await press(G, /^5\./);
  await record(); await confirm();
  let r = await rev('c7');
  check('두 제품이 함께 있는 딜을 연결하면 정산 방식 기본값이 "제품별로 따로"', r.partnerContract.product === BOTH, JSON.stringify(r.partnerContract));
  let t = await cardText(H);
  check('카드에 정산 상자가 둘(Timely AI, Timely Router)', t.includes('정산 · Timely AI') && t.includes('정산 · Timely Router') && t.includes('남은 수금액 10,000,000원') && t.includes('아직 수금 기록이 없어요'), t);
  await press(H, '7. 고객 대금 수금 기록', 0);
  check('첫 번째 상자는 Timely AI 정산 창', (await s.dialogText()).includes('Timely AI 정산') && (await s.p.locator('#st-billMonth').count()) === 0, await s.dialogText());
  await fill({ date: '2026-12-01', amount: '10000000' }); await record(); await confirm();
  r = await rev('c8');
  check('Timely AI 수금은 맨 위 칸에만 쌓인다', r.collections.length === 1 && !r.router, JSON.stringify(r));
  await press(H, '7. 고객 대금 수금 기록', 0);   // Timely AI 상자의 버튼은 "수금 추가 기록"으로 바뀌었으니 남은 것은 Router 상자
  check('두 번째 상자는 Timely Router 정산 창(청구월을 적는다)', (await s.dialogText()).includes('Timely Router 정산') && (await s.p.locator('#st-billMonth').count()) === 1, await s.dialogText());
  await fill({ billMonth: '2026-11', date: '2026-12-05', amount: '1000000' }); await record(); await confirm();
  r = await rev('c8');
  check('Timely Router 수금은 router 아래에 따로 쌓인다', r.collections.length === 1 && r.router && r.router.collections.length === 1 && r.router.collections[0].billMonth === '2026-11', JSON.stringify(r));
  t = await cardText(H);
  check('수수료도 따로: AI는 잔금 뒤 한 번, Router는 수금마다(5%)', t.includes('잔금 수금 완료 · 수수료 지급 예정일 2027-01-31') && t.includes('2026-11 (1번째 달)') && t.includes('예상 50,000원'), t);
  let lg = await logs();
  check('결정 기록 대상에 어느 제품 정산인지 남는다', lg.some((x) => x.type === 'collected' && /· Timely Router$/.test(x.target)) && lg.some((x) => x.type === 'collected' && /· Timely AI$/.test(x.target)), JSON.stringify(lg.map((x) => x.target)));

  suite('등급 보너스 · Router 수금 제외');
  await s.side('등급 보너스');
  const brow = (await s.rows()).join(' | ');
  check('대상 수금액에 Timely AI 수금 1,000만 원만 들어간다(Router 100만 원 제외)', brow.includes('10,000,000원') && !brow.includes('11,000,000원'), brow);
  check('안내에 Router 수금을 넣지 않는다고 적혀 있다', (await s.txt('#app')).includes('Timely Router 수금은 넣지 않아요'));

  suite('정산 기록 무효 · 사유 적고 다시 기록');
  await s.side('고객사 진행'); await s.p.getByText(/^전체 \d+$/).first().click(); await s.t(500);
  await press(H, '수금 무효', 1);   // Router 상자의 수금
  check('무효 창에 대상 기록이 보인다', (await s.dialogText()).includes('2026-11 청구분 수금 2026-12-05 · 1,000,000원'), await s.dialogText());
  await record();
  check('사유 없이는 무효로 할 수 없다', (await s.p.locator('#st-memo').count()) === 1 && (await rev('c8')).router.collections.length === 1);
  await fill({ memo: '청구월을 잘못 적음' }); await record(); await confirm();
  r = await rev('c8');
  check('무효로 하면 수금에서 빠지고 voided 에 사유와 함께 남는다', r.router.collections.length === 0 && r.router.voided.length === 1 && r.router.voided[0].note === '청구월을 잘못 적음' && r.router.voided[0].kind === 'collection' && r.collections.length === 1, JSON.stringify(r));
  t = await cardText(H);
  check('카드에 무효로 한 기록이 남는다', t.includes('무효로 한 기록 1건') && t.includes('청구월을 잘못 적음'), t);
  lg = await logs();
  check('결정 기록에 "정산 기록 무효"가 사유와 함께 남는다', lg.some((x) => x.type === 'void' && x.reason === '청구월을 잘못 적음' && x.result.includes('정산 기록 무효 · 2026-11 청구분')), JSON.stringify(lg.filter((x) => x.type === 'void')));
  await press(H, '7. 고객 대금 수금 기록', 0);
  await fill({ billMonth: '2026-10', date: '2026-12-05', amount: '1000000' }); await record(); await confirm();
  r = await rev('c8');
  check('무효 뒤 올바른 내용으로 다시 기록할 수 있다', r.router.collections.length === 1 && r.router.collections[0].billMonth === '2026-10', JSON.stringify(r.router));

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
  check('수수료 지급을 무효로 하면 다시 지급 대기', !r.fee && r.voided.length === 1 && (await cardText(H)).includes('8. 수수료 지급 기록'), JSON.stringify(r));
  await press(H, '수금 무효', 0);
  await fill({ memo: '금액 오기' }); await record(); await confirm();
  r = await rev('c8');
  check('그다음에는 수금을 무효로 할 수 있다', r.collections.length === 0 && r.voided.length === 2 && r.router.collections.length === 1, JSON.stringify(r));
  await s.nav('파트너 포털'); await s.tab('고객사 진행');
  t = await cardText(H);
  check('파트너 카드: 무효 기록은 보이고 무효 버튼은 없다', t.includes('무효로 한 기록 2건') && !t.includes('수금 무효') && !t.includes('지급 무효'), t);
  if (process.env.SHOT) await s.p.screenshot({ path: process.env.SHOT, fullPage: true });
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' | '));
  await s.close();
}
