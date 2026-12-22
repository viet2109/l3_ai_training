#!/usr/bin/env node
/**
 * Lab CP7 · Phần C: cùng một việc, 3 kiểu workflow → đo CHẤT LƯỢNG so với CHI PHÍ và ĐỘ TRỄ (mô phỏng, không tốn API).
 *
 *   single     : 1 lời gọi sinh toàn bộ test case
 *   sectioning : 3 nhánh SONG SONG (positive · negative + biên · bảo mật) rồi fan-in kiểu merge
 *   evaluator  : 1 lời gọi → chấm bằng CODE → gửi lỗi cụ thể để sửa, tối đa --max-rounds vòng, dừng sớm khi đạt
 *
 *   npm run cp7:compare
 *   npm run cp7:compare -- --trials 50 --max-rounds 1
 *   npm run cp7:compare -- --miss-single 0.1        # model giỏi hơn: song song còn đáng không?
 *
 * Chất lượng đo bằng code: % AC có đủ case positive + negative; "đạt" = cả bộ qua validator.
 * GIẢ ĐỊNH (SIM): xác suất model bỏ sót một case. Đây là số để tập ra quyết định; với project thật hãy ĐO trên eval set của bạn.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, num } from '../shared/lib/args.mjs';
import { rng } from '../shared/lib/rng.mjs';
import { getStory } from '../shared/lib/stories.mjs';
import { goodDoc, validateTestcases } from '../shared/lib/testcases.mjs';
import { c, FAIL, title, table } from '../shared/lib/fmt.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const STORIES = ['US-101', 'US-102', 'US-103', 'US-104', 'US-106'];
const SECTIONS = [['positive'], ['negative', 'boundary'], ['security']];

try {
  const args = parseArgs();
  const cfg = JSON.parse(readFileSync(join(HERE, 'config.json'), 'utf8'));
  const trials = num(args.trials ?? 20, 'trials', { min: 1, max: 500 });
  const maxRounds = num(args['max-rounds'] ?? 2, 'max-rounds', { min: 0, max: 3 }); // roadmap: evaluator ≤ 3 vòng
  const seed = num(args.seed ?? 11, 'seed');
  const SIM = {
    missSingle: num(args['miss-single'] ?? 0.2, 'miss-single', { min: 0, max: 1 }),    // ôm cả việc → dễ sót
    missSection: num(args['miss-section'] ?? 0.08, 'miss-section', { min: 0, max: 1 }), // việc hẹp → ít sót hơn
    fix: num(args.fix ?? 0.85, 'fix', { min: 0, max: 1 }),                              // xác suất bổ sung đúng một case bị báo thiếu
  };
  const tpl = readFileSync(join(HERE, `prompts/generic.${cfg.prompt_version}.md`), 'utf8');

  const callCost = (story, nCases, extraIn = 0) => ({ // cùng công thức token/thời gian với fake-model.mjs
    in: Math.round((tpl.length + story.text.length + JSON.stringify(story.acceptance_criteria).length) / 3) + extraIn,
    out: 160 * nCases + 120, ms: 2500 + 420 * nCases,
  });
  const keep = (cases, miss, rand) => cases.filter(() => rand() >= miss);
  const score = (story, doc) => {
    const v = validateTestcases(doc, { story });
    const ids = story.acceptance_criteria.map((a) => a.id);
    const has = (id, positive) => doc.cases.some((x) => x.ac_refs.includes(id) && (x.type === 'positive') === positive);
    return { ok: v.ok, errors: v.errors, coverage: ids.filter((id) => has(id, true) && has(id, false)).length / ids.length };
  };

  const VARIANTS = {
    single(story, rand) {
      const full = goodDoc(story);
      const doc = { ...full, cases: keep(full.cases, SIM.missSingle, rand) };
      return { doc, calls: [callCost(story, doc.cases.length)], parallel: false };
    },
    sectioning(story, rand) {
      const full = goodDoc(story);
      const parts = SECTIONS.map((types) => keep(full.cases.filter((x) => types.includes(x.type)), SIM.missSection, rand));
      return { doc: { ...full, cases: parts.flat() }, calls: parts.map((p) => callCost(story, p.length)), parallel: true }; // fan-in: merge
    },
    evaluator(story, rand) {
      const full = goodDoc(story);
      let best = VARIANTS.single(story, rand);
      const calls = [...best.calls];
      for (let round = 1; round <= maxRounds; round++) { // vòng lặp CÓ bộ đếm
        const s = score(story, best.doc);
        if (s.ok) break;
        const have = new Set(best.doc.cases.map((x) => x.id));
        const added = full.cases.filter((x) => !have.has(x.id) && rand() < SIM.fix);
        const next = { ...best.doc, cases: [...best.doc.cases, ...added] };
        calls.push(callCost(story, added.length, 160 * best.doc.cases.length + 200)); // gửi lại bản cũ + lỗi cụ thể
        best = { doc: next }; // vòng sửa chỉ THÊM case nên không thể tệ hơn; nếu model viết lại cả bộ thì phải so điểm và giữ bản tốt nhất
      }
      return { doc: best.doc, calls, parallel: false };
    },
  };

  const usd = (x) => x.toLocaleString('vi-VN', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  const pct = (x) => `${(x * 100).toFixed(0)}%`;
  const rows = Object.entries(VARIANTS).map(([name, run]) => {
    const rand = rng(seed);
    const acc = { n: 0, ok: 0, coverage: 0, calls: 0, cost: 0, ms: 0 };
    for (let t = 0; t < trials; t++) {
      for (const id of STORIES) {
        const story = getStory(id);
        const r = run(story, rand);
        const s = score(story, r.doc);
        acc.n++; acc.ok += s.ok ? 1 : 0; acc.coverage += s.coverage; acc.calls += r.calls.length;
        acc.cost += r.calls.reduce((a, x) => a + (x.in * cfg.price_usd_per_mtok.input + x.out * cfg.price_usd_per_mtok.output) / 1e6, 0);
        acc.ms += r.parallel ? Math.max(...r.calls.map((x) => x.ms)) : r.calls.reduce((a, x) => a + x.ms, 0); // song song: chờ nhánh chậm nhất
      }
    }
    return { name, ok: acc.ok / acc.n, coverage: acc.coverage / acc.n, calls: acc.calls / acc.n, cost: acc.cost / acc.n, perOk: acc.ok ? acc.cost / acc.ok : null, s: acc.ms / acc.n / 1000 };
  });

  title(`CP7 · So sánh 3 kiểu workflow · ${STORIES.length} story × ${trials} lần`);
  const base = rows[0];
  table(['Kiểu', 'Độ phủ AC', 'Qua gate', 'Lời gọi/story', 'Chi phí/story', 'Chi phí/story ĐẠT', 'Độ trễ', 'So với single'],
    rows.map((r) => [r.name, pct(r.coverage), c.bold(pct(r.ok)), r.calls.toFixed(1).replace('.', ','), `$${usd(r.cost)}`, r.perOk === null ? '-' : `$${usd(r.perOk)}`, `${r.s.toFixed(1).replace('.', ',')}s`,
      r === base ? '-' : `${r.ok >= base.ok ? '+' : ''}${((r.ok - base.ok) * 100).toFixed(0)} điểm · x${(r.cost / base.cost).toFixed(2).replace('.', ',')} chi phí · x${(r.s / base.s).toFixed(2).replace('.', ',')} độ trễ`]));
  console.log(c.dim(`Giả định: single sót ${pct(SIM.missSingle)} case, mỗi nhánh song song sót ${pct(SIM.missSection)}, evaluator bổ sung đúng ${pct(SIM.fix)} case bị thiếu mỗi vòng (≤ ${maxRounds} vòng).`));
  console.log(c.dim('Token, thời gian là số mô phỏng; giá lấy từ config.json. Điền quyết định của bạn vào workflow-choice.md.'));
} catch (e) {
  console.error(`${FAIL} ${e.message}`);
  process.exit(1);
}
