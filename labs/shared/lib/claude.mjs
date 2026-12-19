/**
 * Gọi Claude API thật: CHỈ dùng khi bạn thêm --backend claude (tuỳ chọn, tốn phí).
 * Mọi lab đều chạy được mà không cần file này.
 *
 * Credential: ưu tiên `ant auth login` (Anthropic CLI, đăng nhập bằng trình duyệt; SDK tự đọc profile),
 * hoặc đặt biến môi trường ANTHROPIC_API_KEY. Không bao giờ ghi key vào code, prompt hay trace.
 *
 * Model ID được pin trong shared/config.json. Request bật fallback phía server (fallbacks: "default"):
 * nếu model chính dừng với stop_reason "refusal" do bộ lọc an toàn, API tự chạy lại bằng model dự phòng phù hợp.
 */
import { readFileSync } from 'node:fs';

export const CONFIG = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));

let client;

async function getClient() {
  if (client) return client;
  let Anthropic;
  try {
    ({ default: Anthropic } = await import('@anthropic-ai/sdk'));
  } catch {
    throw new Error('Chưa cài thư viện @anthropic-ai/sdk: chạy `npm install` trong thư mục labs.');
  }
  try {
    client = new Anthropic(); // tự tìm credential: ANTHROPIC_API_KEY hoặc profile của `ant auth login`
  } catch (e) {
    throw explain(e);
  }
  return client;
}

/** Một lời gọi Messages API (không streaming; max_tokens vừa phải nên an toàn). */
export async function createMessage({ system, messages, tools, maxTokens }) {
  const c = await getClient();
  const params = {
    model: CONFIG.model,
    max_tokens: maxTokens ?? CONFIG.max_tokens,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: CONFIG.fallbacks ?? 'default',
    thinking: { type: 'adaptive' },
    output_config: { effort: CONFIG.effort ?? 'medium' },
    messages,
  };
  if (system) params.system = system;
  if (tools?.length) params.tools = tools; // tool_choice để mặc định (auto)
  try {
    return await c.beta.messages.create(params);
  } catch (e) {
    throw explain(e);
  }
}

/** Ghép các khối text của response (bỏ qua khối thinking và các khối khác). */
export function textOf(res) {
  return (res.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
}

function explain(e) {
  const msg = e?.message || String(e);
  if (e?.status === 401 || /authenticat|api.?key|credential/i.test(msg)) {
    return new Error(
      'Chưa có credential hợp lệ cho Claude API.\n' +
      '  • Cách 1 (khuyến nghị): chạy `ant auth login` trong terminal của bạn rồi chạy lại.\n' +
      '  • Cách 2: đặt biến môi trường ANTHROPIC_API_KEY.\n' +
      '  API tính phí qua tài khoản Claude Console, tách biệt với gói Claude Pro/Max.\n' +
      '  Chi tiết lỗi: ' + msg,
    );
  }
  if (e?.status === 403) return new Error('Không có quyền gọi model này (403). Không retry. Kiểm tra tài khoản Console. Chi tiết: ' + msg);
  if (e?.status === 400) return new Error('Request không hợp lệ (400). Không retry: sửa request. Chi tiết: ' + msg);
  return e;
}
