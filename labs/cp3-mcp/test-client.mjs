#!/usr/bin/env node
/**
 * Client MCP thật nói chuyện với server.mjs qua stdio (giống cách Claude Code làm), chạy các ca kiểm thử.
 *   npm run cp3:test
 * Dùng bản sao dữ liệu tạm, không đụng vào dữ liệu làm việc của bạn.
 */
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { c, OK, FAIL, short } from '../shared/lib/fmt.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'story-tracker-'));
const results = [];

async function connect(mode) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [join(HERE, 'server.mjs')],
    env: { ...getDefaultEnvironment(), STORY_TRACKER_MODE: mode, STORY_TRACKER_DATA: join(tmp, 'store.json'), STORY_TRACKER_AUDIT: join(tmp, 'audit.log') },
    stderr: 'pipe',
  });
  const client = new Client({ name: 'cp3-test-client', version: '1.0.0' });
  await client.connect(transport);
  return client;
}

const text = (res) => (res.content || []).map((b) => b.text || '').join('');

async function test(name, fn) {
  try {
    const detail = await fn();
    results.push(true);
    console.log(`${OK} ${name}${detail ? c.dim(' · ' + detail) : ''}`);
  } catch (e) {
    results.push(false);
    console.log(`${FAIL} ${name}\n    ${c.red(e.message)}`);
  }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

console.log(c.bold('\n━━ Server chế độ CHỈ-ĐỌC (STORY_TRACKER_MODE=readonly)'));
let client = await connect('readonly');

await test('initialize: kết nối được, server tự giới thiệu', async () => {
  const info = client.getServerVersion();
  expect(info?.name === 'story-tracker', `serverInfo.name = ${info?.name}`);
  return `${info.name} v${info.version}`;
});

let toolNames = [];
await test('tools/list: liệt kê tool kèm mô tả và schema', async () => {
  const { tools } = await client.listTools();
  toolNames = tools.map((t) => t.name);
  for (const t of ['search_stories', 'get_story', 'update_story_status']) expect(toolNames.includes(t), `thiếu tool ${t}`);
  for (const t of tools) console.log(c.dim(`    - ${t.name}: ${short(t.description, 90)}`));
  return toolNames.join(', ');
});

await test('search_stories(keyword="mật khẩu", status="Ready") → có US-102', async () => {
  const res = await client.callTool({ name: 'search_stories', arguments: { keyword: 'mật khẩu', status: 'Ready' } });
  expect(!res.isError, text(res));
  const data = JSON.parse(text(res));
  expect(data.items.some((s) => s.id === 'US-102'), 'không thấy US-102');
  return data.items.map((s) => `${s.id}(${s.status})`).join(', ');
});

await test('get_story("US-102") → trả nội dung + AC', async () => {
  const res = await client.callTool({ name: 'get_story', arguments: { story_id: 'US-102' } });
  expect(!res.isError, text(res));
  const s = JSON.parse(text(res));
  expect(s.acceptance_criteria.length === 4, 'US-102 phải có 4 AC');
  return `${s.title} · ${s.acceptance_criteria.length} AC`;
});

await test('get_story("102") sai tham số → is_error kèm hướng dẫn sửa (không sập)', async () => {
  const res = await client.callTool({ name: 'get_story', arguments: { story_id: '102' } });
  expect(res.isError === true, 'lẽ ra phải là is_error');
  expect(/US-123|US-/.test(text(res)), 'thông báo lỗi chưa nói định dạng đúng');
  return short(text(res), 100);
});

await test('get_story("US-999") không tồn tại → NOT_FOUND + gợi ý', async () => {
  const res = await client.callTool({ name: 'get_story', arguments: { story_id: 'US-999' } });
  expect(res.isError === true && /NOT_FOUND/.test(text(res)), text(res));
  return short(text(res), 100);
});

await test('update_story_status ở chế độ chỉ-đọc → bị SERVER từ chối (PERMISSION_DENIED)', async () => {
  const res = await client.callTool({ name: 'update_story_status', arguments: { story_id: 'US-102', status: 'Done', reason: 'Kiểm thử quyền' } });
  expect(res.isError === true && /PERMISSION_DENIED/.test(text(res)), 'lời gọi ghi lẽ ra phải bị từ chối: ' + text(res));
  return short(text(res), 100);
});

await test('resources: đọc story://US-102', async () => {
  const { resources } = await client.listResources();
  expect(resources.some((r) => r.uri === 'story://US-102'), 'không thấy story://US-102 trong resources/list');
  const r = await client.readResource({ uri: 'story://US-102' });
  expect(JSON.parse(r.contents[0].text).id === 'US-102', 'nội dung resource sai');
  return `${resources.length} resource`;
});

if (toolNames.includes('list_open_questions')) {
  await test('[mở rộng] list_open_questions("US-105") → có câu hỏi mở', async () => {
    const res = await client.callTool({ name: 'list_open_questions', arguments: { story_id: 'US-105' } });
    expect(!res.isError, text(res));
    expect(/\?/.test(text(res)), 'kết quả chưa có câu hỏi nào');
    return short(text(res), 100);
  });
} else {
  console.log(c.dim('⏭  [mở rộng] chưa có tool list_open_questions (bước 5 của lab): thêm vào server.mjs rồi chạy lại'));
}
await client.close();

console.log(c.bold('\n━━ Server chế độ ĐỌC-GHI (STORY_TRACKER_MODE=readwrite)'));
client = await connect('readwrite');

await test('update_story_status(US-102 → Done) → thành công', async () => {
  const res = await client.callTool({ name: 'update_story_status', arguments: { story_id: 'US-102', status: 'Done', reason: 'Đã test xong' } });
  expect(!res.isError, text(res));
  return short(text(res).replace(/\s+/g, ' '), 100);
});

await test('update_story_status(US-105 → Ready) khi chưa có AC → PRECONDITION_FAILED', async () => {
  const res = await client.callTool({ name: 'update_story_status', arguments: { story_id: 'US-105', status: 'Ready', reason: 'Thử nghiệm' } });
  expect(res.isError === true && /PRECONDITION_FAILED/.test(text(res)), text(res));
  return short(text(res), 100);
});
await client.close();

await test('audit.log ghi lại mọi lời gọi, không chứa secret', async () => {
  const p = join(tmp, 'audit.log');
  expect(existsSync(p), 'không thấy audit.log');
  const lines = readFileSync(p, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  for (const code of ['PERMISSION_DENIED', 'NOT_FOUND', 'PRECONDITION_FAILED']) {
    expect(lines.some((l) => l.error === code), `không thấy dòng ${code}`);
  }
  expect(lines.some((l) => l.ok === true && l.tool === 'update_story_status'), 'không thấy dòng ghi thành công');
  expect(!/(api[_-]?key|token|password)"\s*:/i.test(JSON.stringify(lines)), 'audit có trường giống secret');
  const denied = lines.find((l) => l.error === 'PERMISSION_DENIED');
  return `${lines.length} dòng · ví dụ: ${JSON.stringify({ tool: denied.tool, mode: denied.mode, ok: denied.ok, error: denied.error })}`;
});

rmSync(tmp, { recursive: true, force: true });
const pass = results.filter(Boolean).length;
console.log(`\n${pass === results.length ? OK : FAIL} ${c.bold(`PASS ${pass}/${results.length}`)}`);
process.exit(pass === results.length ? 0 : 1);
