#!/usr/bin/env node
/**
 * Dựng prompt cho từng story và (tuỳ chọn) gọi Claude API kèm vòng sửa lỗi có giới hạn.
 *
 * Không cần API (chép prompt sang AI chat của bạn):
 *   node run.mjs --prompt prompt.v2.md --print US-102
 *   node run.mjs --prompt prompt.v1.md --print all
 *
 * Có Claude API (tuỳ chọn, tốn phí; cần `ant auth login` hoặc ANTHROPIC_API_KEY):
 *   node run.mjs --prompt prompt.v2.md --out outputs/v2
 *   node run.mjs --prompt prompt.v2.md --out outputs/v2 --stories US-105,US-108
 */
import { readFileSync, writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from '../shared/lib/args.mjs';
import { loadStories } from '../shared/lib/stories.mjs';
import { c, OK, FAIL, WARN } from '../shared/lib/fmt.mjs';
import { checkOutput } from './check-ac.mjs';

const MAX_FIX = 2; // tối đa 2 lần sửa sau lần gọi đầu, rồi FAIL RÕ RÀNG

const args = parseArgs();
const promptFile = args.prompt || 'prompt.v2.md';
const template = readFileSync(promptFile, 'utf8');

const todos = template.match(/TODO-\d+/g) || [];
if (todos.length) console.log(`${WARN} ${promptFile} còn ${todos.length} chỗ TODO (${[...new Set(todos)].join(', ')}). Hoàn thiện trước khi đo kết quả.`);

/** Tách phần SYSTEM / USER theo tiêu đề "### SYSTEM" và "### USER" trong file prompt. */
function render(story) {
  const filled = template.replaceAll('{{STORY_ID}}', story.id).replaceAll('{{STORY_TEXT}}', story.text);
  const sys = filled.match(/###\s*SYSTEM\s*\n([\s\S]*?)(?=###\s*USER|$)/);
  const usr = filled.match(/###\s*USER\s*\n([\s\S]*)$/);
  const strip = (s) => s.replace(/<!--[\s\S]*?-->/g, '').trim();
  return { system: sys ? strip(sys[1]) : '', user: strip(usr ? usr[1] : filled) };
}

const all = loadStories();
const pick = (list) => (list === 'all' || list === true ? all : all.filter((s) => String(list).split(',').map((x) => x.trim().toUpperCase()).includes(s.id)));

// ---------- Chế độ 1: in prompt để chép sang AI chat (không cần API)
if (args.print) {
  const chosen = pick(args.print);
  if (!chosen.length) { console.error(`${FAIL} Không tìm thấy story "${args.print}".`); process.exit(2); }
  for (const s of chosen) {
    const { system, user } = render(s);
    console.log(c.dim(`\n════════ ${s.id} · ${s.title} ════════`));
    if (system) console.log(c.bold('[SYSTEM: dán vào system prompt / project instructions nếu tool hỗ trợ; không thì dán lên đầu tin nhắn]\n') + system + '\n');
    console.log(c.bold('[USER: tin nhắn gửi đi]\n') + user);
  }
  console.log(c.dim(`\nLưu output NGUYÊN VĂN vào outputs/<phiên-bản>/<ID>.json rồi chạy: node validate.mjs outputs/<phiên-bản>`));
  process.exit(0);
}

// ---------- Chế độ 2: gọi Claude API thật + vòng sửa lỗi có giới hạn
const outDir = args.out || 'outputs/v2';
mkdirSync(outDir, { recursive: true });
const { createMessage, textOf, CONFIG } = await import('../shared/lib/claude.mjs');
console.log(c.dim(`Model: ${CONFIG.model} (pin trong shared/config.json) · server-side fallback: bật · tối đa ${MAX_FIX} lần sửa/story`));

const chosen = args.stories ? pick(args.stories) : all;
let pass = 0;
for (const story of chosen) {
  const { system, user } = render(story);
  const messages = [{ role: 'user', content: user }];
  let raw = '', result = null, attempt = 0, stop = '';
  try {
    for (attempt = 0; ; attempt++) {
      const res = await createMessage({ system: system || undefined, messages, maxTokens: 4000 });
      stop = res.stop_reason;
      if (stop === 'refusal') { raw = textOf(res); result = { ok: false, errors: ['Model từ chối (refusal): dừng, không diễn đạt lại để lách'] }; break; }
      if (stop === 'max_tokens') { raw = textOf(res); result = { ok: false, errors: ['Output bị cắt (max_tokens): không parse JSON dở dang'] }; break; }
      raw = textOf(res);
      result = checkOutput(raw, story);
      appendFileSync(join(outDir, '_run-log.jsonl'), JSON.stringify({ story: story.id, attempt, stop_reason: stop, ok: result.ok, errors: result.errors, usage: res.usage }) + '\n');
      if (result.ok || attempt >= MAX_FIX) break;
      // Gửi LỖI CỤ THỂ để model sửa, giữ nguyên content của lượt trước (kể cả khối thinking)
      messages.push({ role: 'assistant', content: res.content });
      messages.push({ role: 'user', content: `<validation_errors>\n${result.errors.join('\n')}\n</validation_errors>\nHãy sửa đúng các lỗi trên và chỉ trả về object JSON.` });
    }
  } catch (e) {
    console.error(`${FAIL} ${story.id}: ${e.message}`);
    process.exit(1);
  }
  writeFileSync(join(outDir, `${story.id}.json`), raw + '\n');
  if (result.ok) pass++;
  console.log(`${result.ok ? OK : FAIL} ${story.id} · ${attempt + 1} lần gọi · stop_reason=${stop}${result.ok ? '' : ' · ' + result.errors[0]}`);
}
console.log(`\nHợp lệ ${pass}/${chosen.length}. Đã lưu vào ${outDir}/. Chạy: node validate.mjs ${outDir}`);
