// 견적서: 할인율 직접 입력, 발행 요청 → 승인 → 재발행 → 반려 → 철회, 본사 승인 항목, 관리자 발행본 최신 버전 집계
import { open, suite, check } from './lib.mjs';

async function newQuote(s, type, name) {
  await s.tab('견적서'); await s.btn('새 견적').click(); await s.t(700);
  await s.p.selectOption('#q-type', type); await s.p.fill('#q-name', name);
}
async function toStep2(s) { await s.btn('다음 · 추가 옵션').click(); await s.t(400); }
async function openTerms(s) { await s.p.locator('summary').filter({ hasText: '문서 정보' }).click(); await s.t(200); }
async function toStep3(s) { await s.btn('다음 · 견적 확인').click(); await s.t(400); }
async function requestIssue(s, note) {
  if (note) await s.p.fill('#q-req-note', note);
  await s.btn('발행 요청').first().click(); await s.t(400);
  const text = await s.dialogText();
  await s.btn('발행 요청').last().click(); await s.t(900);
  return text;
}
async function openPending(s) { await s.nav('관리자'); await s.side('견적서 승인·발행'); await s.p.getByText(/^승인 대기 \d+$/).first().click(); await s.t(400); }
async function decide(s, reason, note) {   // 검토 창에서 지금 고른 처리로 기록
  if (reason) await s.p.fill('#qr-reason', reason);
  if (note) await s.p.fill('#qr-note', note);
  await s.dialog().locator('button').last().click(); await s.t(400);
}
const askLine = async (s) => ((await s.txt('#app')).match(/본사 승인 항목: .*?(?= 본사에 전할 말)/) || [''])[0];

export default async function () {
  // ───────── 할인율 직접 입력
  suite('견적서 · 선불 PoC 할인율 직접 입력');
  let s = await open('portal');
  await newQuote(s, 'poc', '[검사] PoC'); await s.p.fill('#q-amount', '1000000'); await toStep2(s); await openTerms(s);
  check('할인율이 입력 칸이다', await s.p.locator('#q-discount').evaluate((e) => e.tagName === 'INPUT'));
  await s.p.locator('#q-discount').pressSequentially('ab150'); await s.t(300);
  check('숫자가 아닌 글자는 들어가지 않는다', await s.p.inputValue('#q-discount') === '150');
  check('100을 넘으면 안내가 나온다', await s.p.getByText('할인율은 0~100 사이 숫자로').count() > 0);
  check('100을 넘으면 견적서에 입력 확인 필요가 나온다', (await s.txt('.qpaper')).includes('입력 확인 필요'));
  await s.p.fill('#q-discount', '7.5'); await s.t(300);
  let paper = await s.txt('.qpaper');
  check('7.5% → 총액 1,017,500원', await s.txt('#q-total') === '1,017,500원', await s.txt('#q-total'));
  check('7.5% → 선납 할인 75,000원, 부가세 92,500원', paper.includes('선납 할인 금액 (7.5%) −75,000원') && paper.includes('부가세 (할인 후 기준) 92,500원'));
  await s.p.fill('#q-discount', ''); await s.t(300);
  check('빈칸 → 할인 없이 1,100,000원', await s.txt('#q-total') === '1,100,000원' && !(await s.txt('.qpaper')).includes('선납 할인 금액'));
  await toStep3(s);
  check('빈칸 → 승인 항목 "할인율 별도 협의"', (await askLine(s)).includes('할인율 별도 협의'), await askLine(s));
  await s.close();

  suite('견적서 · 일반 라우터 할인율 직접 입력');
  s = await open('portal');
  await newQuote(s, 'router', '[검사] 라우터'); await s.p.fill('#q-amount', '1000000'); await toStep2(s); await openTerms(s);
  await s.p.fill('#q-discount', '150'); await s.t(300);
  check('100을 넘으면 안내가 나온다', await s.p.getByText('할인율은 0~100 사이 숫자로').count() > 0);
  await s.p.fill('#q-discount', '6.25'); await s.t(300);
  paper = await s.txt('.qpaper');
  check('견적금액은 바뀌지 않는다', await s.txt('#q-total') === '1,100,000원' && !paper.includes('할인 금액 ('));
  check('기타사항에 사용단가 할인율이 들어간다', paper.includes('사용단가 할인율 : 6.25%'));
  await toStep3(s);
  check('승인 항목 "사용단가 할인율 6.25%"', (await askLine(s)).includes('사용단가 할인율 6.25%'), await askLine(s));
  await s.close();

  // ───────── 후불 라우터 승인 항목
  suite('견적서 · 후불 라우터 청구 조건과 본사 승인 항목');
  s = await open('portal');
  await newQuote(s, 'post', '[검사] 후불');
  await toStep2(s);
  check('청구할인율을 비우면 다음으로 못 간다', await s.p.locator('#q-billdisc').count() === 1 && await s.p.getByText(/청구할인율은 0~100/).count() > 0);
  await s.p.fill('#q-billdisc', '120'); await toStep2(s);
  check('청구할인율 120은 막힌다', await s.p.locator('#q-billdisc').count() === 1);
  await s.p.fill('#q-billdisc', '0'); await toStep2(s); await toStep3(s);
  check('0% → "청구 주기 월 1회, 납부 기한 미정"', (await askLine(s)) === '본사 승인 항목: 청구 주기 월 1회, 납부 기한 미정.', await askLine(s));
  await s.btn('기본 정보 수정').click(); await s.t(300);
  await s.p.fill('#q-billdisc', '12.5'); await s.p.selectOption('#q-cycle', '분기 1회');
  await toStep2(s); await openTerms(s); await s.p.selectOption('#q-t-payDue', '청구일로부터 30일 이내'); await toStep3(s);
  const want = '청구할인율 12.5%, 청구 주기 분기 1회, 납부 기한 청구일로부터 30일 이내';
  check('바꾼 값이 승인 항목에 모두 나온다', (await askLine(s)).includes(want), await askLine(s));
  paper = await s.txt('.qpaper');
  check('견적서에 청구할인율과 산식(87.5%)이 들어간다', paper.includes('12.5%') && paper.includes('87.5%'));
  check('요청 확인 팝업에 같은 승인 항목', (await requestIssue(s)).includes('본사 승인 항목 ' + want));
  await openPending(s);
  check('관리자 승인 대기 목록에 같은 승인 항목', ((await s.rows())[0] || '').includes(want), (await s.rows())[0]);
  await s.btn('검토').first().click(); await s.t(600);
  check('검토 창에 같은 승인 항목', (await s.dialogText()).includes('본사 승인 항목 ' + want));
  await decide(s, '분기 청구 · 30일 납부 승인'); await s.dialog().locator('button').last().click(); await s.t(900);
  await s.side('결정 기록');
  check('결정 기록에 승인 항목이 남는다', ((await s.rows())[0] || '').includes('승인 항목: ' + want), (await s.rows())[0]);
  await s.close();

  suite('견적서 · 후불 라우터 금액 추산');
  s = await open('portal');
  await newQuote(s, 'post', '[검사] 후불 추산');
  await s.p.fill('#q-billdisc', '10'); await s.p.fill('#q-usd', '1000'); await s.p.fill('#q-months', '12'); await s.t(200);
  await s.p.fill('#q-fx-rate', '1400'); await toStep2(s);
  check('월 1,000달러 × 1,400원 × 12개월 × 10% → 16,632,000원', await s.txt('#q-total') === '16,632,000원', await s.txt('#q-total'));
  check('청구할인 금액 1,680,000원', (await s.txt('.qpaper')).includes('청구할인 금액 (10%) −1,680,000원'));
  await s.close();

  suite('견적서 · Timely AI 승인 항목');
  s = await open('portal');
  await newQuote(s, 'ai', '[검사] AI'); await toStep2(s); await s.p.fill('#q-i-name-0', '크레딧'); await s.p.fill('#q-i-price-0', '1000'); await toStep3(s);
  check('할인이 없으면 "할인·무상 조건 없음"', (await askLine(s)).includes('할인·무상 조건 없음'), await askLine(s));
  await s.close();

  // ───────── 발행 요청 → 승인 → 재발행 → 반려 → 철회
  suite('견적서 · 발행 요청과 승인');
  s = await open('portal');
  const snap = () => s.store(() => { const S = window.__store, q = Object.keys(S).filter((k) => k.includes('/quotes/')), r = Object.keys(S).filter((k) => k.includes('quoteReviews'));
    return { quotes: q.map((k) => ({ status: S[k].status, own: (S[k].issues || []).length, req: !!S[k].request, name: S[k].customerName })),
      issues: r.flatMap((k) => (S[k].issues || []).map((i) => ({ v: i.v, total: i.total, supplier: i.snapshot.settings.supplier, number: i.number }))),
      log: Object.keys(S).filter((k) => k.startsWith('log/')).map((k) => S[k].type) }; });
  await newQuote(s, 'poc', '[검사] 서울시청'); await s.p.fill('#q-amount', '1000000'); await toStep2(s); await openTerms(s); await s.p.fill('#q-discount', '7.5'); await toStep3(s);
  let confirm = await requestIssue(s, '조기 결정 조건으로 할인 요청');
  check('요청 확인 팝업에 금액·승인 항목·전할 말', confirm.includes('1,017,500원') && confirm.includes('선납 공급가액 할인율 7.5%') && confirm.includes('조기 결정 조건으로 할인 요청'), confirm);
  check('견적 목록에 승인 대기', ((await s.rows())[0] || '').includes('승인 대기'), (await s.rows())[0]);
  let st = await snap();
  check('요청은 파트너 문서에 저장되고 발행본은 아직 없다', st.quotes.length === 1 && st.quotes[0].req && st.issues.length === 0, JSON.stringify(st));
  await s.btn('열기').first().click(); await s.t(500);
  let dt = await s.dialogText();
  check('승인 대기 중에는 초안을 열 수 없고 요청 철회만 있다', dt.includes('본사 승인을 기다리고 있어요') && dt.includes('요청 철회') && !dt.includes('초안 열기'), dt);
  await s.p.getByText('닫기', { exact: true }).last().click(); await s.t(300);

  await openPending(s);
  check('관리자 승인 대기에 한 줄', (await s.rows()).length === 1 && (await s.rows())[0].includes('[검사] 서울시청'));
  await s.btn('검토').first().click(); await s.t(600);
  await decide(s);
  check('판단 근거 없이는 승인할 수 없다', (await s.dialog().locator('.notice').allInnerTexts()).some((x) => x.includes('판단 근거를 적어 주세요')));
  await decide(s, '조기 결정 조건 확인, 7.5% 승인');
  check('발행 확인 팝업', (await s.dialogText()).includes('타임리 명의로 발행할까요?'));
  await s.dialog().locator('button').last().click(); await s.t(900);
  st = await snap();
  check('타임리 명의 발행본 v1이 quoteReviews에 생긴다', st.issues.length === 1 && st.issues[0].v === 1 && st.issues[0].total === 1017500 && st.issues[0].supplier === '타임리', JSON.stringify(st.issues));
  check('파트너 문서에는 발행본이 붙지 않는다', st.quotes[0].own === 0);
  check('결정 기록에 견적 발행 승인', st.log.includes('quoteApprove'), st.log.join());

  await s.nav('파트너 포털'); await s.tab('견적서');
  check('파트너 목록에 발행 완료', ((await s.rows())[0] || '').includes('발행 완료'), (await s.rows())[0]);
  await s.btn('열기').first().click(); await s.t(500); await s.btn('발행본 조회').first().click(); await s.t(700);
  paper = await s.txt('.qpaper');
  check('발행본: 공급자 타임리, 영업 파트너 줄, 금액', paper.includes('타임리') && paper.includes('영업 파트너') && paper.includes('한빛아이티') && paper.includes('1,017,500원'));
  check('발행본에는 입력 확인 필요가 없다', !paper.includes('입력 확인 필요'));
  await s.btn('견적서 파일 저장').click(); await s.t(500);
  check('견적서 파일 저장', await s.store((n) => !!window.__saved && window.__saved.filename === '견적서-' + n + '.html' && String(window.__saved.data).startsWith('<!doctype html>'), st.issues[0].number));

  suite('견적서 · 재발행과 관리자 최신 버전 집계');
  await s.p.getByRole('button', { name: /내역으로/ }).first().click(); await s.t(500);
  await s.btn('열기').first().click(); await s.t(500); await s.btn('초안 열기').click(); await s.t(700);
  await toStep2(s); await openTerms(s); await s.p.fill('#q-discount', '10'); await toStep3(s); await requestIssue(s);
  await openPending(s); await s.btn('검토').first().click(); await s.t(600);
  await decide(s, '10%로 조정 승인'); await s.dialog().locator('button').last().click(); await s.t(900);
  st = await snap();
  check('같은 견적에 v2가 쌓인다', st.issues.length === 2 && st.issues[1].v === 2 && st.issues[1].total === 990000, JSON.stringify(st.issues));
  await s.p.getByText(/^발행본 \d+$/).first().click(); await s.t(500);
  check('발행본 탭 건수는 최신 버전 기준 1건', await s.p.getByText(/^발행본 \d+$/).first().innerText() === '발행본 1');
  let rs = await s.rows(), kp = await s.txt('.kpis');
  check('목록에는 최신 v2 한 줄만', rs.length === 1 && rs[0].includes('v2') && rs[0].includes('최신 · 전체 2개'), rs.join(' // '));
  check('금액 합계는 v2만 (990,000원)', kp.includes('조회 결과 금액 합계 990,000원') && kp.includes('이전 버전 1건'), kp);
  await s.p.getByText(/이전 버전도 보기/).click(); await s.t(400);
  rs = await s.rows();
  check('이전 버전도 보기 → 두 줄, 합계는 그대로', rs.length === 2 && rs[1].includes('이전 버전') && (await s.txt('.kpis')).includes('조회 결과 금액 합계 990,000원'), rs.join(' // '));
  await s.btn('열기').first().click(); await s.t(500);
  await s.dialog().locator('button').filter({ hasText: /^v1/ }).click(); await s.t(400);
  check('발행본 창에서 v1로 바꿔 볼 수 있다', (await s.txt('.qpaper')).includes('(7.5%)') && (await s.dialogText()).includes('· v1 ·'));
  await s.p.getByText('닫기', { exact: true }).last().click(); await s.t(300);

  suite('견적서 · 반려, 다시 요청, 요청 철회');
  await s.nav('파트너 포털');
  await newQuote(s, 'poc', '[검사] 부산시청'); await s.p.fill('#q-amount', '1000000'); await toStep2(s); await openTerms(s); await s.p.fill('#q-discount', '100'); await toStep3(s);
  confirm = await requestIssue(s);
  check('할인율 100%(무상 PoC)도 요청할 수 있다', confirm.includes('총 견적금액 0원') && confirm.includes('선납 공급가액 할인율 100%'), confirm);
  await openPending(s); await s.btn('검토').first().click(); await s.t(600);
  await s.dialog().getByText('반려', { exact: true }).click(); await s.t(300);
  await decide(s, '100% 할인은 승인 불가');
  check('파트너 안내 없이는 반려할 수 없다', (await s.dialog().locator('.notice').allInnerTexts()).some((x) => x.includes('파트너에게 보일 안내')));
  await decide(s, null, '할인율을 20% 이하로 고쳐 다시 요청해 주세요.'); await s.dialog().locator('button').last().click(); await s.t(900);
  await s.nav('파트너 포털'); await s.tab('견적서');
  const mine = () => s.p.locator('tbody tr').filter({ hasText: '[검사] 부산시청' });
  check('파트너 목록에 반려', (await mine().innerText()).includes('반려'));
  await mine().getByRole('button', { name: '열기' }).click(); await s.t(500);
  dt = await s.dialogText();
  check('반려 안내가 보이고 초안을 열 수 있다', dt.includes('할인율을 20% 이하로 고쳐 다시 요청해 주세요.') && dt.includes('초안 열기'), dt);
  await s.btn('초안 열기').click(); await s.t(700);
  await toStep2(s); await openTerms(s); await s.p.fill('#q-discount', '15'); await toStep3(s); await requestIssue(s);
  check('고쳐서 다시 요청하면 승인 대기', (await mine().innerText()).includes('승인 대기') && (await mine().innerText()).includes('935,000원'));
  await mine().getByRole('button', { name: '열기' }).click(); await s.t(500);
  await s.btn('요청 철회').click(); await s.t(400); await s.dialog().locator('button').last().click(); await s.t(900);
  check('철회하면 작성 중으로 돌아간다', (await mine().innerText()).includes('작성 중'));
  await s.nav('관리자'); await s.side('견적서 승인·발행');
  check('관리자 승인 대기 0건', await s.p.getByText(/^승인 대기 \d+$/).first().innerText() === '승인 대기 0');
  st = await snap();
  check('결정 기록: 승인 2건, 반려 1건', st.log.filter((x) => x === 'quoteApprove').length === 2 && st.log.filter((x) => x === 'quoteReject').length === 1, st.log.join());
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' | '));
  await s.close();
}
