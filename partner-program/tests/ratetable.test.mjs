// 요율표가 바뀌어도 바뀌기 전에 계약한 딜은 계약할 때의 요율표를 그대로 쓴다(2026-12-21 정함).
//  2026-12-21 전 요율표: 5천만 미만 5% / ~2억 8% / ~5억 12% / ~10억 15% / 10억 이상 별도 협의
//  2026-12-21 요율표: 2억 미만 5% / ~5억 8% / ~10억 12% / 10억 이상 15%
//  계약 완료 딜은 계약일(계약 완료로 바꾼 날, 연결한 고객사가 있으면 본사가 기록한 타임리–고객 계약일)의 표를 쓰고, 계약 전 딜은 지금 표를 쓴다.
import { open, suite, check } from './lib.mjs';

const at = '2026-11-01T00:00:00.000Z';
const deal = (o) => Object.assign({ segment: '일반기업 · 중견기업', ai: 0, router: 0, close: '2027-01', stage: '제안', memo: '', createdAt: at, updatedAt: at }, o);
const ok = { status: '승인', approvedAt: '2026-11-20' };
const seed = {
  'deals/u_me/items/r1': deal({ customer: '[검사] 예전계약상사', bizno: '101-01-00011', ai: 300000000, stage: '계약 완료', closedAt: '2026-12-01T01:00:00.000Z' }),
  'partners/u_me/dealReviews/r1': ok,
  'deals/u_me/items/r2': deal({ customer: '[검사] 새계약상사', bizno: '101-01-00012', ai: 300000000, stage: '계약 완료', closedAt: '2026-12-21T01:00:00.000Z' }),
  'partners/u_me/dealReviews/r2': ok,
  'deals/u_me/items/r3': deal({ customer: '[검사] 진행중상사', bizno: '101-01-00013', ai: 300000000 }),
  'partners/u_me/dealReviews/r3': ok,
  'deals/u_me/items/r4': deal({ customer: '[검사] 예전대형상사', bizno: '101-01-00014', ai: 1200000000, stage: '계약 완료', closedAt: '2026-12-10T01:00:00.000Z' }),
  'partners/u_me/dealReviews/r4': ok,
};

export default async function () {
  const s = await open('portal', { seed });
  await s.tab('딜 등록·관리');
  const row = async (name) => (await s.p.locator('tbody tr').filter({ hasText: name }).first().innerText()).replace(/\s+/g, ' ');

  suite('요율표 변경 · 계약한 딜은 계약 때의 표');
  let t = await row('[검사] 예전계약상사');
  check('12-21 전에 계약한 3억 원 딜은 이전 표의 12%', t.includes('12% (이전 요율표)'), t);
  t = await row('[검사] 새계약상사');
  check('12-21에 계약한 3억 원 딜은 새 표의 8%', t.includes('8%') && !t.includes('이전 요율표'), t);
  t = await row('[검사] 진행중상사');
  check('계약 전 3억 원 딜은 지금 표의 8%', t.includes('8%') && !t.includes('이전 요율표'), t);
  t = await row('[검사] 예전대형상사');
  check('12-21 전에 계약한 12억 원 딜은 이전 표대로 별도 협의', t.includes('별도 협의'), t);

  await s.tab('파트너 정보');
  const info = (await s.txt('#app')).replace(/\s+/g, ' ');
  check('파트너 정보에 계약 때의 표를 쓴다는 안내', info.includes('바뀌기 전에 계약한 딜은 계약할 때의 요율표를 그대로 써요'), '');
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' / '));
}
