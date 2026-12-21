// 공식 파트너 배지: 등급별 가로형·인장형, Premier 화면 효과, 포털에서 모양 고르기와 저장
import { open, suite, check } from './lib.mjs';

export default async function () {
  suite('배지 · 프로그램 소개의 등급 카드');
  let s = await open('home');
  await s.p.waitForFunction(() => document.querySelectorAll('.tier img.pbadge').length === 3, null, { timeout: 15000 }).catch(() => {});
  const imgs = await s.store(() => [...document.querySelectorAll('.tier .pbadge-wrap')].map((w) => { const i = w.querySelector('img'); return { alt: i.alt, w: i.naturalWidth, h: i.naturalHeight, ratio: i.getBoundingClientRect().width / i.getBoundingClientRect().height, holo: w.classList.contains('holo'), anim: getComputedStyle(w, '::before').animationName }; }));
  check('등급 카드마다 배지가 그려진다', imgs.length === 3 && imgs.every((x) => x.w > 300 && x.h === 200), JSON.stringify(imgs));
  check('배지가 찌그러지지 않는다', imgs.every((x) => Math.abs(x.ratio - x.w / x.h) < 0.05), JSON.stringify(imgs.map((x) => x.ratio)));
  check('Premier에만 화면 효과가 걸린다', imgs.filter((x) => x.holo).length === 1 && imgs.find((x) => x.holo).alt.includes('Premier') && imgs.find((x) => x.holo).anim === 'pbadge-flow', JSON.stringify(imgs));
  await s.close();

  suite('배지 · 포털에서 모양 고르기와 저장');
  s = await open('portal');
  await s.tab('파트너 정보');
  // 2026-12-21 수수료 구간: 2억 미만 5% / 2억~5억 8% / 5억~10억 12% / 10억 이상 15% (별도 협의 줄 없음)
  const fees = await s.p.locator('tr').evaluateAll((rs) => rs.map((r) => r.innerText.replace(/\s+/g, ' ').trim()));
  check('파트너 정보: 새 수수료율표 4구간', ['2억 원 미만 5%', '2억 원 이상 ~ 5억 원 미만 8%', '5억 원 이상 ~ 10억 원 미만 12%', '10억 원 이상 15%'].every((x) => fees.includes(x)) && !fees.some((x) => x.includes('5천만') || x === '10억 원 이상 별도 협의'), JSON.stringify(fees));
  const box = s.p.locator('.box').filter({ hasText: '공식 파트너 배지' }).first();
  const info = () => box.locator('img.pbadge').evaluate((i) => ({ alt: i.alt, w: i.naturalWidth, h: i.naturalHeight }));
  let i1 = await info();
  check('처음에는 가로형', i1.h === 200 && i1.w > i1.h * 2, JSON.stringify(i1));
  await box.getByText('원형 인장형', { exact: true }).click(); await s.t(400);
  i1 = await info();
  check('원형 인장형으로 바뀐다 (1200×1200)', i1.w === 1200 && i1.h === 1200 && i1.alt.includes('원형 인장'), JSON.stringify(i1));
  await box.locator('button').filter({ hasText: '배지 저장' }).click(); await s.t(500);
  check('인장형 PNG로 저장된다', await s.store(async () => { const r = window.__saved; if (!r) return false; const b = new Uint8Array(await r.data.arrayBuffer()); return /^timely-official-partner-seal-[a-z]+\.png$/.test(r.filename) && b[0] === 137 && b[1] === 80; }));
  check('콘솔 오류 없음', s.errs.length === 0, s.errs.join(' | '));
  await s.close();
}
