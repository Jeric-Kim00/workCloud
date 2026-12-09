// 정산(2026-12-10 정함)
//  Timely AI: 나눠 받아도 수수료는 잔금까지 받은 뒤 한 번 지급(지급 예정일 = 잔금 수금한 달의 다음 달 말일). 최종 금액(계약 − 감액 − 환불)과 그 구간으로 계산.
//             지급한 뒤 환불하면 줄어든 만큼, 전액 환불이면 전액 돌려받는다.
//  Timely Router: 청구월을 적어 월별로 수금하고, 첫 유료 청구월부터 6개월 안의 수금마다 5% 지급. 첫 유료 청구월은 같은 식별번호 고객사를 통틀어 본다.
import { open, suite, check } from './lib.mjs';

const at = '2026-11-01T00:00:00.000Z';
const deal = (o) => Object.assign({ segment: '공공기관', ai: 0, router: 0, close: '2026-11-30', stage: '협상', memo: '', createdAt: at, updatedAt: at }, o);
const ok = { status: '승인', approvedAt: '2026-11-01', protectUntil: '2027-02-01' };
const cust = (o) => Object.assign({ segment: '공공기관', createdAt: at, dealLinkedAt: at }, o);
const base = (o) => Object.assign({ spaceDelivered: { date: '2026-11-06', credits: 100, at, by: 'u_me' } }, o);
const seed = {
  // A: 승인된 Timely AI 딜(1,000만 원)을 연결한 고객사
  'deals/u_me/items/d1': deal({ customer: '[검사] 정산시청', bizno: '111-11-11111', ai: 10000000 }),
  'partners/u_me/dealReviews/d1': ok,
  'deals/u_me/customers/c1': cust({ name: '[검사] 정산시청', domain: 'settle', dealId: 'd1', contracted: { date: '2026-11-02', domain: 'settle', amount: 10000000, at } }),
  'partners/u_me/customerReviews/c1': base({ partnerContract: { date: '2026-11-05', amount: 10000000, at, by: 'u_me' } }),
  // B: 예전 방식으로 수금과 지급을 한 번씩 기록해 끝낸 고객사
  'deals/u_me/customers/c2': cust({ name: '[검사] 예전상사', domain: 'legacy', createdAt: '2026-10-01T00:00:00.000Z', contracted: { date: '2026-10-02', domain: 'legacy', at } }),
  'partners/u_me/customerReviews/c2': base({ partnerContract: { date: '2026-10-05', amount: 5000000, at, by: 'u_me' },
    collected: { date: '2026-10-20', amount: 3000000, at, by: 'u_me' }, feePaid: { date: '2026-10-25', amount: 150000, at, by: 'u_me' } }),
  // C: 6,000만 원 딜(8% 구간). 2,000만 원을 감액하면 최종 금액 4,000만 원(5% 구간)
  'deals/u_me/items/d3': deal({ customer: '[검사] 구간공사', bizno: '333-33-33333', ai: 60000000 }),
  'partners/u_me/dealReviews/d3': ok,
  'deals/u_me/customers/c3': cust({ name: '[검사] 구간공사', domain: 'band', dealId: 'd3', contracted: { date: '2026-11-02', domain: 'band', amount: 60000000, at } }),
  'partners/u_me/customerReviews/c3': base({ partnerContract: { date: '2026-11-05', amount: 60000000, product: 'Timely AI (계약금액 기준)', at, by: 'u_me' } }),
  // D, E: 같은 식별번호(222-22-22222)의 Timely Router 고객사 둘
  'deals/u_me/items/d4': deal({ customer: '[검사] 라우터대학', bizno: '222-22-22222', router: 6000000 }),
  'partners/u_me/dealReviews/d4': ok,
  'deals/u_me/customers/c4': cust({ name: '[검사] 라우터대학', domain: 'router', dealId: 'd4', contracted: { date: '2026-06-02', domain: 'router', amount: 6000000, at } }),
  'partners/u_me/customerReviews/c4': base({ partnerContract: { date: '2026-06-05', amount: 6000000, product: 'Timely Router (후불 · 월별 청구)', at, by: 'u_me' } }),
  'deals/u_me/customers/c5': cust({ name: '[검사] 라우터대학 산학협력단', bizno: '2222222222', domain: 'routerb', contracted: { date: '2026-11-02', domain: 'routerb', amount: 3000000, at } }),
  'partners/u_me/customerReviews/c5': base({ partnerContract: { date: '2026-11-05', amount: 3000000, product: 'Timely Router (후불 · 월별 청구)', at, by: 'u_me' } }),
  // F: Router만 있는 딜을 연결했고 아직 타임리–고객 계약 전
  'deals/u_me/items/d6': deal({ customer: '[검사] 계약전기업', bizno: '222-22-22222', router: 2000000 }),
  'partners/u_me/dealReviews/d6': ok,
  'deals/u_me/customers/c6': cust({ name: '[검사] 계약전기업', domain: 'pre', dealId: 'd6', contracted: { date: '2026-11-02', domain: 'pre', amount: 2000000, at } }),
};

export default async function () {
  const s = await open('admin', { seed });
  const card = (name) => s.p.locator('.box').filter({ hasText: name }).first();
  const A = () => card('[검사] 정산시청'), B = () => card('[검사] 예전상사'), C = () => card('[검사] 구간공사'), D = () => card('router'), E = () => card('routerb'), F = () => card('[검사] 계약전기업');
  const cardText = async (c) => (await c().innerText()).replace(/\s+/g, ' ');
  const rev = (id) => s.store((i) => JSON.parse(JSON.stringify(window.__store['partners/u_me/customerReviews/' + i])), id);
  const logs = () => s.store(() => Object.keys(window.__store).filter((k) => k.startsWith('log/')).map((k) => window.__store[k]));
  const fill = async (o) => { for (const k of Object.keys(o)) await s.p.fill('#st-' + k, o[k]); };
  const val = async (k) => (await s.p.inputValue('#st-' + k)).replace(/,/g, '');
  const record = async () => { await s.dialog().locator('button').last().click(); await s.t(400); };   // 기록하기 → 확인 팝업
  const confirm = async () => { await s.dialog().locator('button').last().click(); await s.t(900); };
  const notice = async () => (await s.dialog().locator('.notice').allInnerTexts()).join(' ');
  const press = async (c, name) => { await c().getByRole('button', { name }).first().click(); await s.t(500); };
  await s.side('고객사 진행'); await s.p.getByText(/^전체 \d+$/).first().click(); await s.t(500);

  suite('Timely AI · 분할 수금, 수수료는 잔금 뒤 한 번');
  let t = await cardText(A);
  check('수금 전: 남은 수금액 = 계약금액, 식별번호는 연결한 딜에서', t.includes('본사 처리 대기 · 고객 대금 수금') && t.includes('남은 수금액 10,000,000원') && t.includes('식별번호 111-11-11111'), t);
  await press(A, '7. 고객 대금 수금 기록');
  check('수금액 기본값은 남은 수금액', (await val('amount')) === '10000000');
  await fill({ date: '2026-11-20', amount: '4000000' }); await record();
  let dt = await s.dialogText();
  check('확인 팝업: 잔금 전이라 수수료는 아직', dt.includes('남는 수금액 6,000,000원') && dt.includes('잔금이 들어온 뒤 지급해요'), dt);
  await confirm();
  t = await cardText(A);
  check('1회차 뒤: 수금 진행 중, 수수료 지급 버튼 없음', t.includes('수금 진행 중 · 남은 금액 600만 원') && t.includes('수수료는 잔금까지 들어온 뒤 한 번에 지급해요') && !t.includes('수수료 지급 기록'), t);

  await press(A, '환불·감액 기록');
  await s.dialog().getByText('감액', { exact: true }).click(); await s.t(200);
  await fill({ date: '2026-12-01', amount: '7000000', memo: '계약 범위 축소' }); await record();
  check('감액은 남은 수금액을 넘을 수 없다', (await notice()).includes('감액은 남은 수금액 6,000,000원보다 클 수 없어요'), await notice());
  await fill({ amount: '1000000' }); await record();
  dt = await s.dialogText();
  check('감액: 돌려받을 수수료 0원, 최종 금액 9,000,000원', dt.includes('돌려받을 수수료 0원') && dt.includes('최종 금액 9,000,000원'), dt);
  await confirm();

  await press(A, '수금 추가 기록');
  check('2회차 창: 기본값은 남은 500만 원', (await s.dialogText()).includes('2회차') && (await val('amount')) === '5000000');
  await fill({ date: '2027-01-15' }); await record();
  check('잔금 수금 → 지급 예정일은 다음 달 말일(2027-02-28)', (await s.dialogText()).includes('잔금 수금 완료 · 지급 예정일 2027-02-28'), await s.dialogText());
  await confirm();
  t = await cardText(A);
  check('잔금 뒤: 수수료 지급 한 건 대기, 최종 금액 900만 원 × 5% = 450,000원', t.includes('본사 처리 대기 · 수수료 지급') && t.includes('수수료 지급 예정일 2027-02-28') && t.includes('예상 450,000원') && t.includes('최종 금액 9,000,000원'), t);
  await press(A, '8. 수수료 지급 기록');
  dt = await s.dialogText();
  check('지급 창: 최종 금액, 지급액 기본값 450,000원, 산정 근거', dt.includes('최종 금액 9,000,000원') && dt.includes('지급 예정일 2027-02-28') && (await val('amount')) === '450000' && (await s.p.inputValue('#st-memo')).includes('최종 금액 900만 원 구간'), dt + ' / ' + await s.p.inputValue('#st-memo'));
  await fill({ date: '2027-02-26' }); await record(); await confirm();
  let r = await rev('c1');
  check('수금 두 건, 지급은 fee 한 건', r.collections.length === 2 && !r.collections[0].fee && !r.collections[1].fee && r.fee.amount === 450000, JSON.stringify(r));
  t = await cardText(A);
  check('지급까지 끝나면 정산 완료', t.includes('정산 완료') && t.includes('수수료 지급 2027-02-26 · 450,000원'), t);

  suite('Timely AI · 지급 뒤 환불과 수수료 회수');
  await press(A, '환불·감액 기록');
  await fill({ date: '2027-03-02', amount: '20000000' }); await record();
  check('사유 없이는 기록할 수 없다', (await notice()).includes('사유'), await notice());
  await fill({ memo: '고객 요청으로 일부 환불' }); await record();
  check('받은 금액보다 큰 환불은 막는다', (await notice()).includes('환불액은 지금까지 받은 금액 9,000,000원보다 클 수 없어요'), await notice());
  await fill({ amount: '3000000' }); await record();
  dt = await s.dialogText();
  check('일부 환불: 줄어든 만큼 회수(450,000 − 600만 원 × 5% = 150,000원)', dt.includes('돌려받을 수수료 150,000원 (자동 계산)') && dt.includes('최종 금액 6,000,000원'), dt);
  await confirm();
  r = await rev('c1');
  t = await cardText(A);
  check('환불이 남고 "회수 필요"', r.refunds[1].kind === '환불' && r.refunds[1].clawback === 150000 && t.includes('회수 필요 150,000원') && t.includes('본사 처리 대기 · 수수료 회수 15만 원'), t);
  if (process.env.SHOT) await A().screenshot({ path: process.env.SHOT });   // 눈으로 볼 때: SHOT=/경로/파일.png
  await press(A, '수수료 회수 기록');
  await fill({ amount: '200000' }); await record();
  check('회수액은 돌려받을 금액을 넘을 수 없다', (await notice()).includes('회수액은 돌려받을 금액 150,000원보다 클 수 없어요'), await notice());
  await fill({ amount: '150000', date: '2027-03-10' }); await record(); await confirm();
  check('회수를 기록하면 다시 정산 완료', (await cardText(A)).includes('정산 완료'));
  await press(A, '환불·감액 기록');
  await fill({ date: '2027-04-01', amount: '6000000', memo: '계약 해지로 전액 환불' }); await record();
  dt = await s.dialogText();
  check('전액 환불: 남은 수수료 전액(300,000원) 회수', dt.includes('환불 (전액 환불)') && dt.includes('돌려받을 수수료 300,000원 (자동 계산)'), dt);
  await confirm();
  t = await cardText(A);
  check('전액 환불 뒤: 회수 필요 300,000원, 돌려받을 수수료 합계 = 지급한 수수료 전액', t.includes('회수 필요 300,000원') && t.includes('돌려받을 수수료 450,000원'), t);

  suite('Timely AI · 수수료율 구간은 최종 금액으로');
  await press(C, '환불·감액 기록');
  await s.dialog().getByText('감액', { exact: true }).click(); await s.t(200);
  await fill({ date: '2026-11-10', amount: '20000000', memo: '사용자 수 축소' }); await record(); await confirm();
  await press(C, '7. 고객 대금 수금 기록');
  check('감액 뒤 남은 수금액 4,000만 원', (await val('amount')) === '40000000');
  await fill({ date: '2026-11-25' }); await record(); await confirm();
  t = await cardText(C);
  check('6,000만 원(8%) → 최종 4,000만 원은 5% 구간: 예상 2,000,000원, 지급 예정일 2026-12-31', t.includes('예상 2,000,000원') && t.includes('수수료 지급 예정일 2026-12-31'), t);

  suite('예전 기록');
  t = await cardText(B);
  check('예전 방식으로 끝낸 고객사는 그대로 정산 완료', t.includes('정산 완료') && t.includes('1회 2026-10-20 3,000,000원') && t.includes('수수료 지급 2026-10-25 · 150,000원'), t);
  await press(B, '수금 추가 기록');
  await fill({ date: '2026-12-01', amount: '2000000' }); await record(); await confirm();
  t = await cardText(B);
  check('수금을 더하면 새 기준: 잔금까지 받아 지급 대기, 연결한 딜이 없어 금액 미정', t.includes('남은 수금액 0원') && t.includes('금액 미정') && t.includes('본사 처리 대기 · 수수료 지급'), t);
  await press(B, '8. 수수료 지급 기록');
  check('수수료율을 모르면 지급액이 비어 있다', (await val('amount')) === '');
  await record();
  check('지급액 없이는 기록할 수 없다', (await notice()).includes('수수료 지급액'), await notice());
  await fill({ amount: '100000' }); await record(); await confirm();
  check('지급하면 정산 완료, 지급한 수수료 250,000원', (await cardText(B)).includes('정산 완료') && (await cardText(B)).includes('지급한 수수료 250,000원'), await cardText(B));

  suite('Timely Router · 월별 수금, 첫 6개월');
  await press(F, /^5\./);
  await record(); await confirm();
  r = await rev('c6');
  check('Router만 있는 딜을 연결한 고객사는 정산 방식 기본값이 Router', /^Timely Router/.test(r.partnerContract.product), JSON.stringify(r.partnerContract));
  t = await cardText(D);
  check('Router 정산 상자: 계약금액·남은 수금액 대신 첫 유료 청구월', t.includes('Timely Router · 후불 · 월별 청구') && t.includes('아직 수금 기록이 없어요') && !t.includes('남은 수금액'), t);
  await press(D, '7. 고객 대금 수금 기록');
  await fill({ billMonth: '2026-07', date: '2026-08-10', amount: '1000000' }); await record();
  dt = await s.dialogText();
  check('첫 청구월: 수수료 대상 1번째 달, 지급 예정일 2026-09-30, 예상 50,000원', dt.includes('첫 유료 청구월 2026-07부터 1번째 달') && dt.includes('2026-09-30 · 예상 50,000원'), dt);
  await confirm();
  r = await rev('c4');
  check('수금에 청구월과 첫 유료 청구월이 남는다', r.collections[0].billMonth === '2026-07' && r.collections[0].first === '2026-07', JSON.stringify(r.collections));
  t = await cardText(D);
  check('수금 한 건마다 수수료 지급 대기', t.includes('본사 처리 대기 · 수수료 지급 1건') && t.includes('2026-07 (1번째 달)') && t.includes('예상 50,000원'), t);
  await press(D, '수수료 지급 기록');
  check('Router 지급 창: 5% 기본값과 근거', (await val('amount')) === '50000' && (await s.p.inputValue('#st-memo')).includes('× 5%'), await s.p.inputValue('#st-memo'));
  await fill({ date: '2026-09-28' }); await record(); await confirm();
  r = await rev('c4');
  check('지급은 그 수금에 붙는다', r.collections[0].fee.amount === 50000 && !r.fee, JSON.stringify(r));
  await press(D, '수금 추가 기록');
  await fill({ billMonth: '2027-01', date: '2027-02-10', amount: '1000000' }); await record();
  check('7번째 달 청구분은 수수료 대상이 아니다', (await s.dialogText()).includes('대상 아님 · 첫 유료 청구월 2026-07부터 6개월이 지났어요'), await s.dialogText());
  await confirm();
  t = await cardText(D);
  check('대상 아닌 수금은 지급 대기에 넣지 않는다', t.includes('대상 아님 (첫 6개월이 지남)') && !t.includes('본사 처리 대기 · 수수료 지급'), t);
  await press(E, '7. 고객 대금 수금 기록');
  check('같은 식별번호의 다른 고객사: 첫 유료 청구월을 이어받는다', (await s.dialogText()).includes('이 고객사의 첫 유료 청구월은 2026-07이에요'), await s.dialogText());
  await fill({ billMonth: '2026-12', date: '2027-01-08', amount: '500000' }); await record();
  check('2026-12 청구분은 6번째 달이라 대상', (await s.dialogText()).includes('첫 유료 청구월 2026-07부터 6번째 달'), await s.dialogText());
  await confirm();
  r = await rev('c5');
  check('다른 고객사 수금에도 첫 유료 청구월 2026-07', r.collections[0].first === '2026-07', JSON.stringify(r.collections));
  await press(E, '환불 기록');
  await fill({ date: '2027-01-20', amount: '200000', memo: '과다 청구 정정' }); await record();
  check('Router 환불: 환불액의 5%(10,000원), 감액은 고를 수 없다', (await s.dialogText()).includes('돌려받을 수수료 10,000원 (자동 계산)'), await s.dialogText());
  await confirm();
  t = await cardText(E);
  check('지급 전 수수료가 있으면 다음 지급에서 뺀다', t.includes('다음 수수료 지급에서 뺄 금액 10,000원'), t);
  await press(E, '수수료 지급 기록');
  check('지급 창: 25,000원에서 10,000원을 뺀 15,000원', (await val('amount')) === '15000' && (await val('offset')) === '10000');
  await record(); await confirm();
  check('차감 뒤 회수 필요 없음', !(await cardText(E)).includes('회수 필요') && (await cardText(E)).includes('(회수분 10,000원 차감)'), await cardText(E));

  suite('결정 기록과 다른 화면');
  const lg = await logs();
  check('수금 결정 기록: AI는 잔금 여부, Router는 청구월', lg.some((x) => x.type === 'collected' && x.result.includes('잔금 수금 완료 · 수수료 지급 예정일 2027-02-28')) && lg.some((x) => x.type === 'collected' && x.result.includes('2026-07 청구분')), lg.filter((x) => x.type === 'collected').map((x) => x.result).join(' | '));
  await s.side('딜 검토'); await s.p.getByText('전체', { exact: true }).first().click(); await s.t(400);
  await s.p.locator('tbody tr').filter({ hasText: '[검사] 계약전기업' }).first().click(); await s.t(600);
  dt = await s.dialogText();
  check('딜 검토: 같은 식별번호에 Router 수금이 있으면 신규가 아니라고 알린다', dt.includes('식별번호 222-22-22222') && dt.includes('이미 Timely Router 수금이 있는 고객사예요') && dt.includes('2026-07 청구분부터'), dt);
  await s.p.keyboard.press('Escape'); await s.t(300);
  await s.nav('파트너 포털'); await s.tab('고객사 진행');
  t = await cardText(A);
  check('파트너 카드: 정산 내역이 보이고 기록 버튼은 없다', t.includes('고객 요청으로 일부 환불') && t.includes('돌려줘야 하는 금액') && !t.includes('수금 추가 기록') && !t.includes('환불·감액 기록'), t);
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' | '));
  await s.close();
}
