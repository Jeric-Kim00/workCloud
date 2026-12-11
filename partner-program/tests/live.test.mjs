// 게시본에 실제로 쌓여 있는 모양의 기록(2026-12-10에 읽은 것)을 새 화면에 넣어 본다.
// 두 고객사 모두 식별번호, 계약금액, 정산 방식, 수금 기록이 없는 예전 모양이다. 이름과 메모는 검사용으로 바꿨다.
import { open, suite, check } from './lib.mjs';

const seed = {
  'deals/u_me/customers/cmw1': { consulted: { at: '2026-11-04T05:27:19.396Z', date: '2026-11-04' }, contracted: { at: '2026-11-04T05:27:29.412Z', date: '2026-11-04' }, createdAt: '2026-11-04T05:27:13.268Z', domain: 'www.timelyai.io', name: '[검사] 예전기관',
    pocRequested: { at: '2026-11-04T05:27:25.792Z', date: '2026-11-04', domain: 'www.timelyai.io' }, segment: '공공기관 · 지방 출자·출연기관', spaceRequested: { at: '2026-11-04T05:28:06.357Z', credits: 50000, date: '2026-11-04', domain: 'www.timelyai.io' }, updatedAt: '2026-11-04T05:28:06.357Z' },
  'partners/u_me/customerReviews/cmw1': { partnerContract: { at: '2026-11-04T05:27:52.634Z', by: 'u_me', date: '2026-11-04' }, spaceDelivered: { at: '2026-11-04T05:28:14.389Z', by: 'u_me', credits: 50000, date: '2026-11-04' } },
  'deals/u_me/customers/cmwn': { consulted: { at: '2026-11-19T06:08:38.156Z', date: '2026-11-19', memo: '진행 필요' }, contracted: { at: '2026-11-19T06:09:39.860Z', date: '2026-11-19', memo: '진행' }, createdAt: '2026-11-19T06:08:23.288Z', dealId: null, dealLinkedAt: null,
    domain: 'newtesttest', name: '[검사] 예전신규', pocRequested: { at: '2026-11-19T06:08:51.073Z', date: '2026-11-19', domain: 'newtesttest', memo: 'poc' }, segment: '공공기관 · 교육청·국공립학교', updatedAt: '2026-12-08T06:03:42.042Z' },
  'partners/u_me/customerReviews/cmwn': { pocDelivered: { at: '2026-11-19T06:09:04.173Z', by: 'u_me', date: '2026-11-19', email: 'test@test.com', memo: 'ok' } },
};

export default async function () {
  const s = await open('admin', { seed });
  const card = (name) => s.p.locator('.box').filter({ hasText: name }).first();
  const text = async (n) => (await card(n).innerText()).replace(/\s+/g, ' ');
  await s.side('고객사 진행'); await s.p.getByText(/^전체 \d+$/).first().click(); await s.t(500);

  suite('게시본 기록 모양 · 새 화면에서 보기');
  let t = await text('[검사] 예전기관');
  check('계약금액·정산 방식이 없는 예전 기록: 정산 상자가 하나 뜨고 수금을 기다린다', t.includes('본사 처리 대기 · 고객 대금 수금') && t.includes('계약금액 -') && !t.includes('정산 · Timely'), t);
  check('식별번호가 없는 기록은 번호 줄 없이 그대로 보인다(남은 수금액은 0원으로 나온다)', !t.includes('식별번호 ') && t.includes('남은 수금액 0원'), t);
  await card('[검사] 예전기관').getByRole('button', { name: '7. 고객 대금 수금 기록' }).click(); await s.t(500);
  const dt = await s.dialogText();
  check('수금 기록 창이 열린다(Timely AI 방식)', dt.includes('수금') && (await s.p.locator('#st-billMonth').count()) === 0, dt);
  await s.p.keyboard.press('Escape'); await s.t(300);
  t = await text('[검사] 예전신규');
  check('계약 이관 요청까지 한 예전 기록: 5단계(타임리–고객 계약)를 기다린다', /5\. /.test(t), t);
  await s.nav('파트너 포털'); await s.tab('고객사 진행');
  check('파트너 포털에서도 두 고객사가 보인다', (await s.txt('#app')).includes('[검사] 예전기관') && (await s.txt('#app')).includes('[검사] 예전신규'));
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' | '));
  await s.close();
}
