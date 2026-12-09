// 정산: 분할 수금, 수금마다 수수료 지급 한 건(지급 예정일 = 수금한 달의 다음 달 말일), 환불·감액과 수수료 회수
import { open, suite, check } from './lib.mjs';

const at = '2026-11-01T00:00:00.000Z';
const seed = {
  // A: 승인된 Timely AI 딜(1,000만 원)을 연결한 고객사. 계약까지 기록됨.
  'deals/u_me/items/d1': { customer: '[검사] 정산시청', segment: '공공기관', ai: 10000000, router: 0, close: '2026-11-30', stage: '협상', memo: '', createdAt: at, updatedAt: at },
  'partners/u_me/dealReviews/d1': { status: '승인', approvedAt: '2026-11-01', protectUntil: '2027-02-01' },
  'deals/u_me/customers/c1': { name: '[검사] 정산시청', segment: '공공기관', domain: 'settle', dealId: 'd1', dealLinkedAt: at, createdAt: at, contracted: { date: '2026-11-02', domain: 'settle', wishDate: '2026-11-10', amount: 10000000, at } },
  'partners/u_me/customerReviews/c1': { partnerContract: { date: '2026-11-05', amount: 10000000, at, by: 'u_me' }, spaceDelivered: { date: '2026-11-06', credits: 100, at, by: 'u_me' } },
  // B: 예전 방식으로 수금과 지급을 한 번씩 기록해 끝낸 고객사(계약금액보다 적게 수금)
  'deals/u_me/customers/c2': { name: '[검사] 예전상사', segment: '일반기업', domain: 'legacy', createdAt: '2026-10-01T00:00:00.000Z', contracted: { date: '2026-10-02', domain: 'legacy', wishDate: '2026-10-10', at } },
  'partners/u_me/customerReviews/c2': { partnerContract: { date: '2026-10-05', amount: 5000000, at, by: 'u_me' }, spaceDelivered: { date: '2026-10-06', credits: 50, at, by: 'u_me' },
    collected: { date: '2026-10-20', amount: 3000000, at, by: 'u_me' }, feePaid: { date: '2026-10-25', amount: 150000, at, by: 'u_me' } },
};

export default async function () {
  const s = await open('admin', { seed });
  const card = (name) => s.p.locator('.box').filter({ hasText: name }).first();
  const A = () => card('[검사] 정산시청'), B = () => card('[검사] 예전상사');
  const cardText = async (c) => (await c().innerText()).replace(/\s+/g, ' ');
  const rev = (id) => s.store((i) => JSON.parse(JSON.stringify(window.__store['partners/u_me/customerReviews/' + i])), id);
  const logs = () => s.store(() => Object.keys(window.__store).filter((k) => k.startsWith('log/')).map((k) => window.__store[k]));
  const fill = async (o) => { for (const k of Object.keys(o)) await s.p.fill('#st-' + k, o[k]); };
  const record = async () => { await s.dialog().locator('button').last().click(); await s.t(400); };   // 기록하기 → 확인 팝업
  const confirm = async () => { await s.dialog().locator('button').last().click(); await s.t(900); };
  const notice = async () => (await s.dialog().locator('.notice').allInnerTexts()).join(' ');
  await s.side('고객사 진행'); await s.p.getByText(/^전체 \d+$/).first().click(); await s.t(500);

  suite('정산 · 분할 수금');
  let t = await cardText(A);
  check('수금 전: 본사 처리 대기 · 고객 대금 수금, 남은 수금액 = 계약금액', t.includes('본사 처리 대기 · 고객 대금 수금') && t.includes('남은 수금액 10,000,000원') && t.includes('7. 고객 대금 수금 기록'), t);
  await A().getByRole('button', { name: '7. 고객 대금 수금 기록' }).click(); await s.t(500);
  check('수금액 기본값은 남은 수금액', (await s.p.inputValue('#st-amount')).replace(/,/g, '') === '10000000', await s.p.inputValue('#st-amount'));
  await fill({ date: '2026-11-20', amount: '4000000' }); await record();
  let dt = await s.dialogText();
  check('확인 팝업: 수수료 지급 예정일은 다음 달 말일(2026-12-31), 남는 수금액', dt.includes('수수료 지급 예정일 2026-12-31') && dt.includes('남는 수금액 6,000,000원'), dt);
  await confirm();
  t = await cardText(A);
  check('1회차 수금 뒤: 수수료 지급 1건 대기, 예상 수수료 5%(200,000원)', t.includes('본사 처리 대기 · 수수료 지급 1건') && t.includes('1회 2026-11-20 4,000,000원 2026-12-31') && t.includes('예상 200,000원') && t.includes('남은 수금액 6,000,000원'), t);
  await A().getByRole('button', { name: '수금 추가 기록' }).click(); await s.t(500);
  check('2회차 창: 제목과 기본값(남은 600만 원)', (await s.dialogText()).includes('2회차') && (await s.p.inputValue('#st-amount')).replace(/,/g, '') === '6000000');
  await fill({ date: '2027-01-15', amount: '6000000' }); await record();
  check('1월 수금 → 지급 예정일 2027-02-28', (await s.dialogText()).includes('수수료 지급 예정일 2027-02-28'), await s.dialogText());
  await confirm();
  let r = await rev('c1');
  check('수금 두 건이 collections에 쌓인다', r.collections.length === 2 && r.collections[0].amount === 4000000 && r.collections[1].amount === 6000000 && !r.collected, JSON.stringify(r.collections));
  t = await cardText(A);
  check('다 받았지만 수수료 지급 2건이 남아 정산 완료가 아니다', t.includes('본사 처리 대기 · 수수료 지급 2건') && t.includes('남은 수금액 0원') && !t.includes('정산 완료'), t);

  suite('정산 · 수금마다 수수료 지급');
  await A().getByRole('button', { name: '수수료 지급 기록' }).first().click(); await s.t(500);
  dt = await s.dialogText();
  check('1회차 지급 창: 대상 수금, 지급액 기본값 200,000원, 산정 근거', dt.includes('1회차 수금분') && dt.includes('지급 예정일 2026-12-31') && (await s.p.inputValue('#st-amount')).replace(/,/g, '') === '200000' && (await s.p.inputValue('#st-memo')).includes('수금액'), dt);
  await fill({ date: '2026-12-28' }); await record(); await confirm();
  r = await rev('c1');
  check('1회차 수금에 지급이 붙는다', r.collections[0].fee && r.collections[0].fee.amount === 200000 && !r.collections[1].fee, JSON.stringify(r.collections));
  t = await cardText(A);
  check('지급 1건 완료, 1건 대기', t.includes('지급 2026-12-28 · 200,000원') && t.includes('본사 처리 대기 · 수수료 지급 1건') && t.includes('지급한 수수료 200,000원'), t);

  suite('정산 · 환불과 수수료 회수 (지급 전 차감)');
  await A().getByRole('button', { name: '환불·감액 기록' }).click(); await s.t(500);
  await fill({ date: '2027-01-20', amount: '20000000' }); await record();
  check('사유 없이는 기록할 수 없다', (await notice()).includes('사유'), await notice());
  await fill({ memo: '고객 요청으로 일부 환불' }); await record();
  check('받은 금액보다 큰 환불은 막는다', (await notice()).includes('환불액은 지금까지 받은 금액 10,000,000원보다 클 수 없어요'), await notice());
  await fill({ amount: '2000000' }); await record();
  dt = await s.dialogText();
  check('확인 팝업: 회수 대상 수수료 자동 계산(100,000원)', dt.includes('구분 환불') && dt.includes('회수 대상 수수료 100,000원 (자동 계산)'), dt);
  await confirm();
  r = await rev('c1');
  check('환불이 refunds에 남는다', r.refunds.length === 1 && r.refunds[0].kind === '환불' && r.refunds[0].amount === 2000000 && r.refunds[0].clawback === 100000, JSON.stringify(r.refunds));
  t = await cardText(A);
  check('지급 전 수수료가 있으면 "다음 수수료 지급에서 뺄 금액"', t.includes('다음 수수료 지급에서 뺄 금액 100,000원') && t.includes('환불 2,000,000원') && t.includes('고객 요청으로 일부 환불'), t);
  await A().getByRole('button', { name: '수수료 지급 기록' }).first().click(); await s.t(500);
  check('2회차 지급 창: 300,000원에서 회수분 100,000원을 뺀 200,000원', (await s.p.inputValue('#st-amount')).replace(/,/g, '') === '200000' && (await s.p.inputValue('#st-offset')).replace(/,/g, '') === '100000', await s.p.inputValue('#st-amount'));
  await fill({ offset: '150000' }); await record();
  check('회수분 차감액은 회수할 금액을 넘을 수 없다', (await notice()).includes('회수분 차감액은 회수할 수수료 100,000원보다 클 수 없어요'), await notice());
  await fill({ offset: '100000', date: '2027-02-26' }); await record(); await confirm();
  t = await cardText(A);
  check('모두 지급하고 회수분도 정리되면 정산 완료', t.includes('정산 완료') && t.includes('지급 2027-02-26 · 200,000원 (회수분 100,000원 차감)') && t.includes('지급한 수수료 400,000원') && !t.includes('회수 필요'), t);

  suite('정산 · 환불과 수수료 회수 (지급 뒤 회수 필요)');
  await A().getByRole('button', { name: '환불·감액 기록' }).click(); await s.t(500);
  await fill({ date: '2027-03-02', amount: '1000000', clawback: '70000', memo: '추가 환불' }); await record();
  check('회수 대상 수수료를 직접 적으면 그 금액을 쓴다', (await s.dialogText()).includes('회수 대상 수수료 70,000원') && !(await s.dialogText()).includes('자동 계산'), await s.dialogText());
  await confirm();
  t = await cardText(A);
  check('지급이 끝난 뒤의 환불은 "회수 필요"', t.includes('회수 필요 70,000원') && t.includes('본사 처리 대기 · 수수료 회수 7만 원'), t);
  if (process.env.SHOT) await A().screenshot({ path: process.env.SHOT });   // 눈으로 볼 때: SHOT=/경로/파일.png
  await A().getByRole('button', { name: '수수료 회수 기록' }).click(); await s.t(500);
  await fill({ amount: '80000' }); await record();
  check('회수액은 회수할 금액을 넘을 수 없다', (await notice()).includes('회수액은 회수할 금액 70,000원보다 클 수 없어요'), await notice());
  await fill({ amount: '70000', date: '2027-03-10' }); await record(); await confirm();
  r = await rev('c1');
  t = await cardText(A);
  check('회수를 기록하면 다시 정산 완료', r.recoveries.length === 1 && r.recoveries[0].amount === 70000 && t.includes('정산 완료') && t.includes('수수료 회수'), t);
  const lg = (await logs()).map((x) => x.type);
  check('결정 기록: 수금 2, 지급 2, 환불 2, 회수 1', ['collected', 'feePaid', 'refund'].every((k) => lg.filter((x) => x === k).length === 2) && lg.filter((x) => x === 'recover').length === 1, lg.join());
  const lr = (await logs()).find((x) => x.type === 'collected');
  check('수금 결정 기록에 지급 예정일', lr.result.includes('수수료 지급 예정일'), lr.result);

  suite('정산 · 감액');
  r = await rev('c2');
  t = await cardText(B);
  check('예전 방식으로 끝낸 고객사는 그대로 정산 완료', t.includes('정산 완료') && t.includes('1회 2026-10-20 3,000,000원 2026-11-30') && t.includes('지급 2026-10-25 · 150,000원'), t);
  await B().getByRole('button', { name: '수금 추가 기록' }).click(); await s.t(500);
  await fill({ date: '2026-12-01', amount: '1000000' }); await record(); await confirm();
  t = await cardText(B);
  check('수금을 더하면 새 기준: 남은 수금액 1,000,000원, 연결한 딜이 없어 금액 미정', t.includes('남은 수금액 1,000,000원') && t.includes('금액 미정') && t.includes('본사 처리 대기 · 수수료 지급 1건'), t);
  await B().getByRole('button', { name: '환불·감액 기록' }).click(); await s.t(500);
  await s.dialog().getByText('감액', { exact: true }).click(); await s.t(200);
  await fill({ amount: '2000000', memo: '계약 범위 축소' }); await record();
  check('감액은 남은 수금액을 넘을 수 없다', (await notice()).includes('감액은 남은 수금액 1,000,000원보다 클 수 없어요'), await notice());
  await fill({ amount: '1000000' }); await record();
  check('감액의 회수 대상 수수료는 0원', (await s.dialogText()).includes('회수 대상 수수료 0원'), await s.dialogText());
  await confirm();
  await B().getByRole('button', { name: '수수료 지급 기록' }).click(); await s.t(500);
  check('수수료율을 모르면 지급액이 비어 있다', (await s.p.inputValue('#st-amount')) === '');
  await record();
  check('지급액 없이는 기록할 수 없다', (await notice()).includes('수수료 지급액'), await notice());
  await fill({ amount: '50000' }); await record(); await confirm();
  t = await cardText(B);
  check('감액으로 남은 수금액이 0이 되고 지급까지 끝나면 정산 완료', t.includes('정산 완료') && t.includes('감액 1,000,000원') && t.includes('남은 수금액 0원'), t);

  suite('정산 · 합계와 파트너 화면');
  await s.side('개요');
  check('관리자 개요: 지급한 수수료 = 400,000 − 70,000 + 150,000 + 50,000 = 53만 원', (await s.txt('.kpis')).includes('지급한 수수료 53만 원'), await s.txt('.kpis'));
  await s.nav('파트너 포털');
  check('파트너 대시보드: 지급받은 수수료 53만 원', (await s.txt('#app')).includes('지급받은 수수료 53만 원'), (await s.txt('.kpis')));
  await s.tab('고객사 진행');
  t = await cardText(A);
  check('파트너 카드에 정산 내역이 보이고 기록 버튼은 없다', t.includes('정산 완료') && t.includes('2회 2027-01-15 6,000,000원 2027-02-28') && t.includes('고객 요청으로 일부 환불') && !t.includes('수금 추가 기록') && !t.includes('환불·감액 기록'), t);
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' | '));
  await s.close();
}
