// 정산(2026-12-10 정함)
//  Timely AI: 나눠 받아도 수수료는 잔금까지 받은 뒤 한 번 지급(지급 예정일 = 잔금 수금한 달의 다음 달 말일). 최종 금액(계약 − 감액 − 환불)과 그 구간으로 계산.
//             지급한 뒤 환불하면 줄어든 만큼, 전액 환불이면 전액 돌려받는다.
//  Timely Router: 영업 이관 수수료를 지급하지 않는다(2026-12-14 정함). 수금도 지급도 기록하지 않고, 그 전에 적은 기록은 읽기만 한다.
//                 본사가 분기마다 그 분기의 실 이용금액을 적고, 그 금액이 분기 마지막 날 기준으로 판매 실적에 들어간다(2026-12-15 정함).
//                 분기는 타임리–고객 계약일이 든 분기부터, 이미 끝난 분기만 적을 수 있다.
import { open, suite, check } from './lib.mjs';

const at = '2026-11-01T00:00:00.000Z';
const deal = (o) => Object.assign({ segment: '공공기관', ai: 0, router: 0, close: '2026-11-30', stage: '협상', memo: '', createdAt: at, updatedAt: at }, o);
const ok = { status: '승인', approvedAt: '2026-11-01', protectUntil: '2027-02-01' };
const cust = (o) => Object.assign({ segment: '공공기관', createdAt: at, dealLinkedAt: at }, o);
const base = (o) => Object.assign({ spaceDelivered: { date: '2026-11-06', credits: 100, at, by: 'u_me' } }, o);
const seed = {
  // A: 승인된 Timely AI 딜(1,000만 원)을 연결한 고객사
  'deals/u_me/items/d1': deal({ customer: '[검사] 정산시청', bizno: '111-11-11119', ai: 10000000 }),
  'partners/u_me/dealReviews/d1': ok,
  'deals/u_me/customers/c1': cust({ name: '[검사] 정산시청', domain: 'settle', dealId: 'd1', contracted: { date: '2026-11-02', domain: 'settle', amount: 10000000, at } }),
  'partners/u_me/customerReviews/c1': base({ partnerContract: { date: '2026-11-05', amount: 10000000, at, by: 'u_me' } }),
  // B: 예전 방식으로 수금과 지급을 한 번씩 기록해 끝낸 고객사
  'deals/u_me/customers/c2': cust({ name: '[검사] 예전상사', domain: 'legacy', createdAt: '2026-10-01T00:00:00.000Z', contracted: { date: '2026-10-02', domain: 'legacy', at } }),
  'partners/u_me/customerReviews/c2': base({ partnerContract: { date: '2026-10-05', amount: 5000000, at, by: 'u_me' },
    collected: { date: '2026-10-20', amount: 3000000, at, by: 'u_me' }, feePaid: { date: '2026-10-25', amount: 150000, at, by: 'u_me' } }),
  // C: 6,000만 원 딜(8% 구간). 2,000만 원을 감액하면 최종 금액 4,000만 원(5% 구간)
  'deals/u_me/items/d3': deal({ customer: '[검사] 구간공사', bizno: '333-33-33336', ai: 60000000 }),
  'partners/u_me/dealReviews/d3': ok,
  'deals/u_me/customers/c3': cust({ name: '[검사] 구간공사', domain: 'band', dealId: 'd3', contracted: { date: '2026-11-02', domain: 'band', amount: 60000000, at } }),
  'partners/u_me/customerReviews/c3': base({ partnerContract: { date: '2026-11-05', amount: 60000000, product: 'Timely AI (계약금액 기준)', at, by: 'u_me' } }),
  // D: Timely Router만 계약한 고객사(정산 기록 없음). E: 정책이 바뀌기 전에 Router 수금 두 건과 지급 한 건을 적어 둔 고객사
  'deals/u_me/items/d4': deal({ customer: '[검사] 라우터대학', bizno: '222-22-22227', router: 6000000 }),
  'partners/u_me/dealReviews/d4': ok,
  'deals/u_me/customers/c4': cust({ name: '[검사] 라우터대학', domain: 'router', dealId: 'd4', contracted: { date: '2026-06-02', domain: 'router', amount: 6000000, at } }),
  'partners/u_me/customerReviews/c4': base({ partnerContract: { date: '2026-06-05', amount: 6000000, product: 'Timely Router (후불 · 월별 청구)', at, by: 'u_me' } }),
  'deals/u_me/customers/c5': cust({ name: '[검사] 라우터대학 산학협력단', bizno: '2222222227', domain: 'routerb', contracted: { date: '2026-11-02', domain: 'routerb', amount: 3000000, at } }),
  'partners/u_me/customerReviews/c5': base({ partnerContract: { date: '2026-11-05', amount: 3000000, product: 'Timely Router (후불 · 월별 청구)', at, by: 'u_me' },
    collections: [{ id: 'k1', billMonth: '2026-11', first: '2026-11', date: '2026-12-08', amount: 500000, at, by: 'u_me', fee: { date: '2026-12-28', amount: 25000, at, by: 'u_me' } },
      { id: 'k2', billMonth: '2026-12', first: '2026-11', date: '2026-12-10', amount: 500000, at, by: 'u_me' }] }),
  // F: Router만 있는 딜을 연결했고 아직 타임리–고객 계약 전
  'deals/u_me/items/d6': deal({ customer: '[검사] 계약전기업', bizno: '222-22-22227', router: 2000000 }),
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
  check('수금 전: 남은 수금액 = 계약금액, 식별번호는 연결한 딜에서', t.includes('본사 처리 대기 · 고객 대금 수금') && t.includes('남은 수금액 10,000,000원') && t.includes('식별번호 111-11-11119'), t);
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

  suite('Timely Router · 수수료 없음, 정산 없음');
  await press(F, /^5\./);
  check('정산 방식 창에 Timely Router는 수수료가 없다고 적혀 있다', (await s.dialogText()).includes('Timely Router는 영업 이관 수수료를 지급하지 않아서 정산을 기록하지 않아요'), await s.dialogText());
  await record(); await confirm();
  r = await rev('c6');
  check('Router만 있는 딜을 연결한 고객사는 정산 방식 기본값이 "정산 안 함"', r.partnerContract.product === 'Timely Router (수수료 없음 · 정산 안 함)', JSON.stringify(r.partnerContract));
  t = await cardText(F);
  check('계약을 기록한 Router 고객사: 수금 기록 버튼이 생기지 않는다', t.includes('정산 없음') && !t.includes('고객 대금 수금 기록'), t);
  t = await cardText(D);
  check('Router만 계약한 고객사: 정산 단계는 없고 이용금액 기록 전', t.includes('Router 이용금액 기록 전') && !t.includes('완료 · 정산 없음') && t.includes('Timely Router는 영업 이관 수수료를 지급하지 않아서 수금과 수수료를 기록하지 않아요') && !t.includes('남은 수금액') && !t.includes('본사 처리 대기'), t);
  check('Router만 계약한 고객사: 수금·환불·지급 버튼이 없다', (await D().getByRole('button', { name: /수금|환불|수수료 지급|무효/ }).count()) === 0);
  t = await cardText(E);
  check('예전에 적은 Router 수금과 지급은 그대로 보인다', t.includes('정책이 바뀌기 전에 적은 기록') && t.includes('Timely Router · 수수료 없음') && t.includes('지급 2026-12-28 · 25,000원') && t.includes('지급한 수수료 25,000원'), t);
  check('예전 Router 기록: 지급 대기로 세지 않는다', t.includes('Router 이용금액 기록 전') && !t.includes('본사 처리 대기') && !t.includes('지급 예정') && !t.includes('예상 25,000원'), t);
  check('예전 Router 기록: 기록·무효 버튼이 없다', (await E().getByRole('button', { name: /수금|환불|수수료 지급|무효/ }).count()) === 0);

  suite('Timely Router · 분기별 실 이용금액 기록');
  const kst = new Date(Date.now() + 9 * 3600000), nowQ = kst.getUTCFullYear() + '년 ' + Math.ceil((kst.getUTCMonth() + 1) / 3) + '분기';   // 아직 끝나지 않은 이번 분기
  const pick = async (label) => { await s.dialog().getByText(label, { exact: true }).click(); await s.t(200); };
  t = await cardText(D);
  check('Router 고객사 카드에 이용금액 상자와 분기 기록 버튼이 있다', t.includes('Timely Router 이용금액') && t.includes('분기가 끝나면 그 분기의 실 이용금액을 기록해 주세요') && (await D().getByRole('button', { name: '분기 이용금액 기록' }).count()) === 1, t);
  check('계약 전인 고객사에는 이용금액 상자가 없다', !(await cardText(A)).includes('Timely Router 이용금액'));
  t = await cardText(F);
  check('이번 분기에 계약한 고객사: 끝난 분기가 없어 기록 버튼이 없고 언제부터 되는지 알려 준다', t.includes('지금 기록할 수 있는 분기가 없어요. ' + nowQ + ' 이용금액은 분기가 끝난 뒤') && (await F().getByRole('button', { name: '분기 이용금액 기록' }).count()) === 0, t);
  await press(D, '분기 이용금액 기록');
  dt = await s.dialogText();
  check('기록 창: 수수료가 없고 실적·보너스에 들어간다고 알린다, 딜의 예상 이용금액이 보인다', dt.includes('영업 이관 수수료는 지급하지 않고') && dt.includes('등급 판매 실적과 등급 보너스 대상') && dt.includes('예상 이용금액은 6,000,000원'), dt);
  check('고를 수 있는 분기: 계약일(2026-06-05)이 든 2분기부터 끝난 분기까지', dt.includes('2026년 2분기 (4~6월)') && dt.includes('2026년 3분기 (7~9월)') && !dt.includes('2026년 1분기') && !dt.includes(nowQ + ' ('), dt);
  await pick('2026년 3분기 (7~9월)');
  await fill({ amount: '9000000' }); await record();
  check('산정 근거 없이는 기록할 수 없다', (await notice()).includes('산정 근거') && !(await rev('c4')).routerUsages, await notice());
  await fill({ memo: '2026년 3분기 청구서 합계' }); await record();
  dt = await s.dialogText();
  check('확인 팝업: 수수료 없음, 분기 마지막 날부터 판매 실적과 2026년 등급 보너스 대상', dt.includes('9,000,000원') && dt.includes('영업 이관 수수료 없음') && dt.includes('2026-09-30부터 12개월 동안 판매 실적 · 2026년 등급 보너스 대상'), dt);
  await confirm();
  r = await rev('c4');
  check('분기 금액이 routerUsages 에 쌓인다(기준일은 분기 마지막 날, 수금·지급 기록은 생기지 않는다)', r.routerUsages.length === 1 && r.routerUsages[0].amount === 9000000 && r.routerUsages[0].year === 2026 && r.routerUsages[0].q === 3 && r.routerUsages[0].date === '2026-09-30' && !r.routerUsage && !r.collections && !r.fee, JSON.stringify(r));
  t = await cardText(D);
  check('카드: 1개 분기 기록, 분기와 금액과 기준일이 보이고 무효 버튼이 생긴다', t.includes('Router 이용금액 1개 분기 기록') && t.includes('실 이용금액 합계 9,000,000원 (1개 분기)') && t.includes('2026년 3분기') && t.includes('2026-09-30') && t.includes('영업 이관 수수료 없음')
    && (await D().getByRole('button', { name: '기록 무효' }).count()) === 1, t);
  await press(D, '분기 이용금액 기록');
  dt = await s.dialogText();
  check('이미 적은 분기는 다시 고를 수 없다', !dt.includes('2026년 3분기 (7~9월)') && dt.includes('2026년 2분기 (4~6월)'), dt);
  await pick('2026년 2분기 (4~6월)');
  await fill({ amount: '1000000', memo: '2026년 2분기 청구서 합계' }); await record(); await confirm();
  r = await rev('c4');
  t = await cardText(D);
  check('분기를 더 적으면 합계가 늘어난다(2개 분기, 1,000만 원)', r.routerUsages.length === 2 && t.includes('Router 이용금액 2개 분기 기록') && t.includes('실 이용금액 합계 10,000,000원 (2개 분기)') && (await D().getByRole('button', { name: '기록 무효' }).count()) === 2, t);

  suite('결정 기록과 다른 화면');
  const lg = await logs();
  check('결정 기록에 Router 분기 이용금액 기록이 근거와 함께 남는다', lg.some((x) => x.type === 'routerUsage' && x.result === 'Router 이용금액 기록 · 2026년 3분기 · 9,000,000원 · 영업 이관 수수료 없음' && x.reason.includes('청구서')), JSON.stringify(lg.filter((x) => x.type === 'routerUsage')));
  check('수금 결정 기록에 잔금 여부가 남는다', lg.some((x) => x.type === 'collected' && x.result.includes('잔금 수금 완료 · 수수료 지급 예정일 2027-02-28')), lg.filter((x) => x.type === 'collected').map((x) => x.result).join(' | '));
  check('Router 수금·지급 기록은 새로 생기지 않는다', !lg.some((x) => /청구분/.test(x.result || '') || / · Timely Router$/.test(x.target || '')), lg.map((x) => x.result).join(' | '));
  await s.side('딜 검토'); await s.p.getByText('전체', { exact: true }).first().click(); await s.t(400);
  await s.p.locator('tbody tr').filter({ hasText: '[검사] 계약전기업' }).first().click(); await s.t(600);
  dt = await s.dialogText();
  check('딜 검토: Router 금액 옆에 수수료 없음, 신규 고객 안내는 없다', dt.includes('식별번호 222-22-22227') && dt.includes('수수료 없음') && !dt.includes('이미 Timely Router 수금이 있는 고객사예요') && !dt.includes('5%'), dt);
  check('딜 검토: 분기 기록 전인 Router 금액은 예상 이용금액이라고 적혀 있다', dt.includes('200만 원 · 수수료 없음 · 예상 이용금액'), dt);
  await s.p.keyboard.press('Escape'); await s.t(300);
  const drow = (await s.rows()).filter((x) => x.includes('[검사] 라우터대학') && !x.includes('산학협력단')).join(' | ');
  check('딜 표: 분기 금액을 적은 딜의 Router 금액은 지금까지의 실 이용금액 1,000만 원으로 보인다', drow.includes('1,000만 원') && drow.includes('실 이용금액 · 2개 분기'), drow);
  await s.p.locator('tbody tr').filter({ hasText: '[검사] 라우터대학' }).first().click(); await s.t(600);
  dt = await s.dialogText();
  check('딜 검토: 분기 금액을 적은 딜에는 기록한 분기와 딜 등록 예상 금액이 함께 보인다', dt.includes('1,000만 원 · 수수료 없음 · 실 이용금액 (2개 분기 기록 · 2026년 3분기까지 · 딜 등록 예상 600만 원)'), dt);
  await s.p.keyboard.press('Escape'); await s.t(300);
  await s.nav('파트너 포털'); await s.t(400);
  const dash = (await s.txt('#app')).replace(/\s+/g, ' ');
  check('판매 실적 = Timely AI 계약금액 7,000만 원 + 분기별 Router 실 이용금액 1,000만 원(기록 전인 Router 딜 200만 원은 제외)', dash.includes('8,000만 원') && !dash.includes('8,200만 원') && !dash.includes('7,600만 원'), dash.slice(0, 700));
  check('대시보드에 Router 실 이용금액이 얼마 들어갔는지 보인다', dash.includes('Router 실 이용금액 1,000만 원 포함'), dash.slice(0, 700));
  await s.tab('고객사 진행');
  t = await cardText(A);
  check('파트너 카드: 정산 내역이 보이고 기록 버튼은 없다', t.includes('고객 요청으로 일부 환불') && t.includes('돌려줘야 하는 금액') && !t.includes('수금 추가 기록') && !t.includes('환불·감액 기록'), t);
  t = await cardText(D);
  check('파트너 카드: 분기별 Router 이용금액은 보이고 기록·무효 버튼은 없다', t.includes('2026년 3분기') && t.includes('9,000,000원') && t.includes('2026년 3분기 청구서 합계') && (await D().getByRole('button', { name: /분기 이용금액 기록|기록 무효/ }).count()) === 0, t);
  t = await cardText(E);
  check('파트너 카드: 기록 전에는 본사가 분기마다 적는다고 안내한다', t.includes('본사가 분기마다 실 이용금액을 집계해 여기에 적어요') && !t.includes('분기 이용금액 기록'), t);
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' | '));
  await s.close();
}
