/**
 * FakeModel cho Lab CP7: trả bộ test case từ fixtures, KHÔNG gọi API.
 * - --flaky p: mỗi lời gọi có xác suất p gặp lỗi TẠM THỜI (529 / 429 có retry-after / timeout), theo seed để lặp lại được.
 * - Cố ý: với US-110, model luôn trích một AC không tồn tại (AC4, "xử lý đồng thời"), kể cả khi được yêu cầu sửa
 *   → minh hoạ "sai sau khi sửa" → dead-letter queue.
 */
import { goodDoc } from '../shared/lib/testcases.mjs';
import { TransientError } from '../shared/lib/resilience.mjs';

export function createFakeModel({ flaky = 0, rand, stepTimeoutMs }) {
  return {
    async generate({ story, promptText, repairErrors }) {
      if (flaky > 0 && rand() < flaky) {
        const kind = rand();
        if (kind < 0.5) throw new TransientError('529 overloaded_error', { status: 529, elapsedMs: 1200 });
        if (kind < 0.8) throw new TransientError('429 rate_limit_error (retry-after: 1)', { status: 429, retryAfterMs: 1000, elapsedMs: 300 });
        throw new TransientError(`timeout: quá ${stepTimeoutMs / 1000}s không phản hồi`, { code: 'ETIMEDOUT', elapsedMs: stepTimeoutMs });
      }
      const doc = goodDoc(story);
      if (story.open_questions?.length) doc.open_questions = [...story.open_questions];
      if (story.id === 'US-110') {
        const tc = doc.cases.find((x) => x.type === 'boundary');
        if (tc) tc.ac_refs = ['AC4']; // model "tin" xử lý đồng thời là một AC riêng
      }
      return {
        doc,
        tokensIn: Math.round(promptText.length / 3) + (repairErrors ? 200 : 0),
        tokensOut: 160 * doc.cases.length + 120,
        ms: 2500 + 420 * doc.cases.length,
      };
    },
  };
}
