// 발행본 무효 처리: 관리자가 사유를 적고 무효 → 목록·견적서·파일에 무효 표시, 금액 합계와 최신 버전 집계에서 제외, 발행자는 파일 저장 불가
import { open, suite, check } from './lib.mjs';

async function request(s, discount, first) {
  if (first) { await s.tab('견적서'); await s.btn('새 견적').click(); await s.t(700); await s.p.selectOption('#q-type', 'poc'); await s.p.fill('#q-name', '[검사] 무효시청'); await s.p.fill('#q-amount', '1000000'); }
  else { await s.btn('열기').first().click(); await s.t(500); await s.btn('초안 열기').click(); await s.t(700); }
  await s.btn('다음 · 추가 옵션').click(); await s.t(400);
  await s.p.locator('summary').filter({ hasText: '문서 정보' }).click(); await s.t(200);
  await s.p.fill('#q-discount', discount);
  await s.btn('다음 · 견적 확인').click(); await s.t(400);
  await s.btn('발행 요청').first().click(); await s.t(400); await s.btn('발행 요청').last().click(); await s.t(900);
}
async function approve(s) {
  await s.nav('관리자'); await s.side('견적서 승인·발행'); await s.p.getByText(/^승인 대기 \d+$/).first().click(); await s.t(400);
  await s.btn('검토').first().click(); await s.t(600);
  await s.p.fill('#qr-reason', '승인'); await s.dialog().locator('button').last().click(); await s.t(400);
  await s.dialog().locator('button').last().click(); await s.t(900);
}
async function issuedTab(s) { await s.nav('관리자'); await s.side('견적서 승인·발행'); await s.p.getByText(/^발행본 \d+$/).first().click(); await s.t(500); }
const tabCount = (s) => s.p.getByText(/^발행본 \d+$/).first().innerText();

export default async function () {
  suite('견적서 · 발행본 무효 처리 (관리자)');
  const s = await open('portal');
  const snap = () => s.store(() => { const S = window.__store, r = Object.keys(S).filter((k) => k.includes('quoteReviews'))[0];
    return { issues: (S[r].issues || []).map((i) => ({ v: i.v, number: i.number, total: i.total })), voids: S[r].voids || {}, log: Object.keys(S).filter((k) => k.startsWith('log/')).map((k) => S[k]) }; });
  await request(s, '7.5', true); await approve(s);
  await s.nav('파트너 포털'); await s.tab('견적서'); await request(s, '10', false); await approve(s);
  let st = await snap();
  const v1 = st.issues[0], v2 = st.issues[1];
  check('준비: v1(1,017,500원), v2(990,000원) 발행', st.issues.length === 2 && v1.total === 1017500 && v2.total === 990000, JSON.stringify(st.issues));

  await issuedTab(s);
  await s.btn('열기').first().click(); await s.t(500);
  check('발행본 창에 무효 처리 버튼', (await s.dialogText()).includes('무효 처리') && (await s.dialogText()).includes(v2.number));
  await s.btn('무효 처리').click(); await s.t(400);
  let dt = await s.dialogText();
  check('무효 처리 창: 발행자·버전·금액과 되돌릴 수 없다는 안내', dt.includes('한빛아이티') && dt.includes('v2') && dt.includes('990,000원') && dt.includes('되돌릴 수 없어요'), dt);
  await s.dialog().locator('button').last().click(); await s.t(300);
  check('판단 근거 없이는 무효로 할 수 없다', (await s.dialog().locator('.notice').allInnerTexts()).some((x) => x.includes('판단 근거를 적어 주세요')));
  await s.p.fill('#qv-reason', '할인율 착오로 재발행 필요'); await s.dialog().locator('button').last().click(); await s.t(300);
  check('무효 사유 없이는 무효로 할 수 없다', (await s.dialog().locator('.notice').allInnerTexts()).some((x) => x.includes('무효 사유를 적어 주세요')));
  await s.p.fill('#qv-note', '할인율을 잘못 적용했습니다.'); await s.dialog().locator('button').last().click(); await s.t(400);
  dt = await s.dialogText();
  check('확인 팝업: 발행 번호·금액·사유·근거', dt.includes('이 발행본을 무효로 할까요?') && dt.includes(v2.number) && dt.includes('990,000원') && dt.includes('할인율을 잘못 적용했습니다.') && dt.includes('할인율 착오로 재발행 필요'), dt);
  check('확인 전에는 저장하지 않는다', Object.keys((await snap()).voids).length === 0);
  await s.dialog().locator('button').last().click(); await s.t(900);
  st = await snap();
  check('무효 표시가 quoteReviews.voids에 남고 발행본은 그대로', !!st.voids[v2.number] && st.voids[v2.number].note === '할인율을 잘못 적용했습니다.' && st.voids[v2.number].by === 'u_me' && st.issues.length === 2, JSON.stringify(st.voids));
  const lg = st.log.filter((x) => x.type === 'quoteVoid');
  check('결정 기록에 견적 발행본 무효', lg.length === 1 && lg[0].reason === '할인율 착오로 재발행 필요' && lg[0].result.includes(v2.number) && lg[0].result.includes('990,000원'), JSON.stringify(lg));
  dt = await s.dialogText();
  check('발행본 창에 무효 안내, 무효 처리 버튼은 사라진다', dt.includes('무효 처리된 발행본이에요') && dt.includes('할인율을 잘못 적용했습니다.') && !(await s.dialog().locator('button').allInnerTexts()).includes('무효 처리'), dt);
  let paper = await s.txt('.qpaper');
  check('견적서에 무효 표시와 사유', paper.includes('무효 처리된 견적서입니다') && paper.includes('사유 : 할인율을 잘못 적용했습니다.') && paper.includes('이 견적서는 효력이 없습니다.'), paper.slice(0, 200));
  if (process.env.SHOT) await s.p.locator('.qpaper').first().screenshot({ path: process.env.SHOT });   // 눈으로 볼 때: SHOT=/경로/파일.png
  await s.btn('무효 표시 파일 저장').click(); await s.t(500);
  check('관리자 파일 저장: 파일 이름과 내용에 무효', await s.store((n) => !!window.__saved && window.__saved.filename === '견적서-무효-' + n + '.html' && String(window.__saved.data).includes('무효 처리된 견적서입니다'), v2.number));
  await s.p.getByText('닫기', { exact: true }).last().click(); await s.t(300);

  check('발행본 탭 건수는 그대로 1건 (v1이 최신)', await tabCount(s) === '발행본 1', await tabCount(s));
  let rs = await s.rows(), kp = await s.txt('.kpis');
  check('목록: 무효 v2와 최신 v1 두 줄', rs.length === 2 && rs.some((x) => x.includes(v2.number) && x.includes('무효')) && rs.some((x) => x.includes(v1.number) && x.includes('최신')), rs.join(' // '));
  check('금액 합계는 무효를 빼고 v1만 (1,017,500원)', kp.includes('조회 결과 금액 합계 1,017,500원') && kp.includes('무효 1건 제외'), kp);
  await s.nav('결정 기록').catch(() => {}); await s.side('결정 기록');
  check('결정 기록 화면에 견적 발행본 무효', (await s.rows()).some((x) => x.includes('견적 발행본 무효') && x.includes('[검사] 무효시청')), (await s.rows())[0]);

  suite('견적서 · 발행본 무효 처리 (파트너 화면)');
  await s.nav('파트너 포털'); await s.tab('견적서');
  rs = await s.rows();
  check('남은 발행본이 있으면 발행 완료, 금액은 v1', rs[0].includes('발행 완료') && rs[0].includes('1,017,500원'), rs[0]);
  await s.btn('열기').first().click(); await s.t(500);
  dt = await s.dialogText();
  check('발행본 목록에서 v2에 무효 표시', new RegExp(v2.number + ' · [0-9.\\- ]+ · v2 ?무효').test(dt) && !new RegExp(v1.number + ' · [0-9.\\- ]+ · v1 ?무효').test(dt), dt);
  await s.btn('발행본 조회').first().click(); await s.t(700);
  const page = await s.txt('#app');
  check('무효 발행본 조회: 무효 안내와 사유', page.includes('본사가 무효 처리한 발행본이에요') && page.includes('할인율을 잘못 적용했습니다.') && !page.includes('타임리가 승인한 발행본이에요'), page.slice(0, 300));
  check('무효 발행본은 파일로 저장할 수 없다', await s.p.getByRole('button', { name: '견적서 파일 저장' }).count() === 0);
  check('견적서에 무효 표시', (await s.txt('.qpaper')).includes('무효 처리된 견적서입니다'));
  check('복사하여 새 견적은 할 수 있다', await s.p.getByRole('button', { name: '복사하여 새 견적' }).count() === 1);
  await s.p.getByRole('button', { name: /내역으로/ }).first().click(); await s.t(500);

  suite('견적서 · 발행본이 모두 무효일 때');
  await issuedTab(s);
  await s.p.locator('tbody tr').filter({ hasText: v1.number }).getByRole('button', { name: '열기' }).click(); await s.t(500);
  await s.btn('무효 처리').click(); await s.t(400);
  await s.p.fill('#qv-reason', '고객 요청으로 취소'); await s.p.fill('#qv-note', '고객 요청으로 취소했습니다.');
  await s.dialog().locator('button').last().click(); await s.t(400); await s.dialog().locator('button').last().click(); await s.t(900);
  await s.p.getByText('닫기', { exact: true }).last().click(); await s.t(300);
  kp = await s.txt('.kpis');
  check('발행본 0건, 금액 합계 0원, 무효 2건은 목록에 남는다', await tabCount(s) === '발행본 0' && kp.includes('조회 결과 금액 합계 0원') && kp.includes('무효 2건 제외') && (await s.rows()).length === 2, kp);
  await s.nav('파트너 포털'); await s.tab('견적서');
  rs = await s.rows();
  check('파트너 목록 상태가 무효', rs[0].includes('무효') && !rs[0].includes('발행 완료'), rs[0]);
  await s.p.selectOption('#ql-status', 'void'); await s.t(300);
  check('상태 필터 "무효"로 찾을 수 있다', (await s.rows()).length === 1 && (await s.rows())[0].includes('[검사] 무효시청'));
  await s.btn('열기').first().click(); await s.t(500);
  dt = await s.dialogText();
  check('모두 무효 안내와 초안 열기', dt.includes('발행본이 모두 무효 처리됐어요') && dt.includes('초안 열기'), dt);
  st = await snap();
  check('결정 기록: 무효 2건', st.log.filter((x) => x.type === 'quoteVoid').length === 2);
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' | '));
  await s.close();
}
