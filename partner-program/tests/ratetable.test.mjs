// 새 요율표는 2027-01-01에 계약한 딜부터 쓴다. 그 전에 계약한 건은 협력사 형태로 맺은 계약서를 근거로 한다(2026-12-21 정함).
//  2027-01-01 요율표: 2억 미만 5% / ~5억 8% / ~10억 12% / 10억 이상 15%
//  계약일은 본사가 고객사 카드에 기록한 타임리–고객 계약일만 쓴다(2026-12-21 정함). 그 표를 쓰고, 계약 전 딜과
//  파트너가 계약 완료로 바꿨지만 본사 기록이 없는 딜은 지금 표로 미리 계산한다.
//  2027-01-01 전에 계약한 딜과 고객사는 수수료율 표를 적용하지 않고 "협력사 계약서"로 보이며, 수수료 지급액을 미리 채우지 않는다.
//  다른 검사는 요율표 시작일을 앞당겨 돌리므로(tests/lib.mjs), 여기서는 rateFrom: false 로 실제 시작일을 쓴다.
import { open, suite, check } from './lib.mjs';

const at = '2026-11-01T00:00:00.000Z';
const deal = (o) => Object.assign({ segment: '일반기업 · 중견기업', ai: 0, router: 0, close: '2027-01', stage: '제안', memo: '', createdAt: at, updatedAt: at }, o);
const ok = { status: '승인', approvedAt: '2026-11-20' };
const linked = (cid, dealId, name, date, amount) => ({
  ['deals/u_me/customers/' + cid]: { name, segment: '일반기업 · 중견기업', domain: cid, dealId, dealLinkedAt: at, createdAt: at, contracted: { date, domain: cid, amount, at } },
  ['partners/u_me/customerReviews/' + cid]: { partnerContract: { date, amount, at, by: 'u_me' } },
});
const seed = {
  'deals/u_me/items/r1': deal({ customer: '[검사] 예전계약상사', bizno: '101-01-00011', ai: 300000000, stage: '계약 완료', closedAt: '2027-02-01T01:00:00.000Z' }),
  'partners/u_me/dealReviews/r1': ok,
  'deals/u_me/items/r2': deal({ customer: '[검사] 새계약상사', bizno: '101-01-00012', ai: 300000000, stage: '계약 완료', closedAt: '2026-12-15T01:00:00.000Z' }),
  'partners/u_me/dealReviews/r2': ok,
  'deals/u_me/items/r3': deal({ customer: '[검사] 진행중상사', bizno: '101-01-00013', ai: 300000000 }),
  'partners/u_me/dealReviews/r3': ok,
  'deals/u_me/items/r4': deal({ customer: '[검사] 예전대형상사', bizno: '101-01-00014', ai: 1200000000, stage: '계약 완료', closedAt: '2026-12-31T05:00:00.000Z' }),
  'partners/u_me/dealReviews/r4': ok,
  // 파트너가 2026-12에 계약 완료로 바꿨지만 본사가 계약일을 기록하지 않은 딜: 지금 표로 미리 계산
  'deals/u_me/items/r5': deal({ customer: '[검사] 기록전상사', bizno: '101-01-00015', ai: 300000000, stage: '계약 완료', closedAt: '2026-12-01T01:00:00.000Z' }),
  'partners/u_me/dealReviews/r5': ok,
  // r1·r2·r4는 고객사를 연결하고 본사가 타임리–고객 계약일을 기록했다. 파트너가 바꾼 날(closedAt)과 일부러 다르게 둔다.
  ...linked('m1', 'r1', '[검사] 예전계약상사', '2026-12-01', 300000000),
  ...linked('m2', 'r2', '[검사] 새계약상사', '2027-01-01', 300000000),
  ...linked('m4', 'r4', '[검사] 예전대형상사', '2026-12-31', 1200000000),
  // 2026-12에 타임리–고객 계약을 기록하고 잔금까지 받은 고객사(딜 연결 없음, 이름이 같은 진행 중 딜 r3)
  'deals/u_me/customers/c1': { name: '[검사] 진행중상사', segment: '일반기업 · 중견기업', domain: 'oldc', createdAt: at, contracted: { date: '2026-12-01', domain: 'oldc', amount: 300000000, at } },
  'partners/u_me/customerReviews/c1': { partnerContract: { date: '2026-12-01', amount: 300000000, at, by: 'u_me' }, spaceDelivered: { date: '2026-12-02', credits: 100, at, by: 'u_me' },
    collections: [{ id: 'k1', date: '2026-12-10', amount: 300000000, at, by: 'u_me' }] },
};

export default async function () {
  const s = await open('portal', { seed, rateFrom: false });
  await s.tab('딜 등록·관리');
  const row = async (name) => (await s.p.locator('tbody tr').filter({ hasText: name }).first().innerText()).replace(/\s+/g, ' ');

  suite('요율표 시작일 2027-01-01 · 그 전 계약은 협력사 계약서');
  let t = await row('[검사] 예전계약상사');
  check('본사 계약일 2026-12-01인 3억 원 딜은 파트너가 2027-02에 계약 완료로 바꿨어도 "협력사 계약서"', t.includes('협력사 계약서') && !t.includes('12%') && !t.includes('8%'), t);
  t = await row('[검사] 예전대형상사');
  check('본사 계약일 2026-12-31인 12억 원 딜도 "협력사 계약서"', t.includes('협력사 계약서') && !t.includes('15%'), t);
  t = await row('[검사] 새계약상사');
  check('본사 계약일 2027-01-01인 3억 원 딜은 파트너가 2026-12에 계약 완료로 바꿨어도 새 표의 8%', t.includes('8%') && !t.includes('협력사 계약서'), t);
  t = await row('[검사] 기록전상사');
  check('파트너가 2026-12에 계약 완료로 바꿨지만 본사 계약일이 없는 딜은 지금 표의 8%로 미리 계산', t.includes('8%') && !t.includes('협력사 계약서'), t);
  t = await row('[검사] 진행중상사');
  check('계약 전 3억 원 딜은 지금 표의 8%', t.includes('8%') && !t.includes('협력사 계약서'), t);

  await s.tab('파트너 정보');
  const info = (await s.txt('#app')).replace(/\s+/g, ' ');
  check('파트너 정보에 2027-01-01부터 쓰고 그 전은 협력사 계약서를 따른다는 안내', info.includes('이 요율표는 2027-01-01에 계약한 딜부터 써요') && info.includes('협력사 형태로 맺은 계약서를 따르고'), '');

  await s.tab('고객사 진행');
  const card = (await s.p.locator('.box').filter({ hasText: '[검사] 진행중상사' }).first().innerText()).replace(/\s+/g, ' ');
  check('2026-12에 계약한 고객사: 정산 상자에 협력사 계약서 기준이라고 알리고 예상 금액은 미정', card.includes('2027-01-01 전에 계약한 건이라 수수료율 표를 적용하지 않아요') && card.includes('금액 미정'), card);
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' / '));
}
