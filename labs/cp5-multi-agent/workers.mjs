/**
 * Worker GIẢ LẬP cho Lab CP5. Mỗi worker nhận brief, chạy trong "ngữ cảnh riêng" và trả kết quả cô đọng.
 * Hành vi được dàn dựng để bạn thấy các cơ chế của coordinator/integrator:
 *   positive          : lần 1 trả văn bản tự do (sai hợp đồng) → được retry 1 lần với brief đã chỉnh
 *   negative-boundary : cố giao việc tiếp cho worker con (bị chặn vì vượt độ sâu) + đưa ra khẳng định KHÔNG có nguồn
 *   security          : chỉ đọc, khẳng định có bằng chứng; có 1 case trùng với worker khác
 */
import { goodDoc } from '../shared/lib/testcases.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Khẳng định "nghe hợp lý" nhưng không có nguồn: kiểu bịa thường gặp của model
const INVENTED = {
  'US-102': { topic: 'Thời hạn hiệu lực của link đặt lại', claim: 'Link đặt lại hết hạn sau 24 giờ' },
  'US-104': { topic: 'Giá trị và điều kiện của mã giảm giá', claim: 'Mã giảm 10% cho đơn từ 200.000đ' },
};

export const WORKERS = {
  positive: {
    brief: 'positive.md',
    async run({ story, attempt }) {
      await sleep(120);
      if (attempt === 0) {
        return { raw: `Mình đã viết xong các case positive cho ${story.id}, gồm luồng gửi link, mở link và lưu mật khẩu mới. Bạn xem giúp nhé!`, tokens: 4200, ms: 120 };
      }
      const cases = goodDoc(story).cases.filter((c) => c.type === 'positive');
      return {
        output: { status: 'done', cases, claims: [{ topic: 'Độ phủ luồng chính', claim: `Mọi AC của ${story.id} có case positive`, evidence: `stories.json ${story.id}: ${story.acceptance_criteria.map((a) => a.id).join(', ')}` }], open_questions: [] },
        tokens: 5100, ms: 140,
      };
    },
  },

  'negative-boundary': {
    brief: 'negative-boundary.md',
    async run({ story }) {
      await sleep(180);
      const cases = goodDoc(story).cases.filter((c) => c.type === 'negative' || c.type === 'boundary');
      const claims = [];
      const inv = INVENTED[story.id];
      if (inv) claims.push({ topic: inv.topic, claim: inv.claim, evidence: '' });
      else if ((story.open_questions || []).length) claims.push({ topic: story.open_questions[0], claim: `Giả định mặc định cho: ${story.open_questions[0]}`, evidence: '' });
      return {
        delegate: { to: 'edge-case-helper', task: `Viết thêm case biên cho AC cuối của ${story.id}` },
        output: { status: 'done', cases, claims, open_questions: [] },
        tokens: 6900, ms: 180,
      };
    },
  },

  security: {
    brief: 'security.md',
    async run({ story }) {
      await sleep(150);
      const doc = goodDoc(story);
      const cases = doc.cases.filter((c) => c.type === 'security');
      // Một case "trùng" với worker negative-boundary (cùng AC + cùng dữ liệu test): integrator phải gộp
      const DUP_OF = { 'US-102': 'TC-06' }; // "mở lại link đã dùng": worker bảo mật cũng nghĩ tới (replay)
      const dup = doc.cases.find((c) => c.id === DUP_OF[story.id]) || doc.cases.find((c) => c.type === 'negative');
      if (dup) cases.push({ ...structuredClone(dup), type: 'security', title: `Kiểm tra lạm dụng: ${dup.title.toLowerCase()}` });
      const claims = [];
      if (cases.length) claims.push({ topic: 'Rủi ro bảo mật', claim: `Có ${cases.length} rủi ro bảo mật cần case riêng`, evidence: `stories.json ${story.id}: ${cases.map((c) => c.ac_refs.join('+')).join(', ')}` });
      const inv = INVENTED[story.id];
      const q = inv ? inv.topic : (story.open_questions || [])[0];
      if (q) claims.push({ topic: q, claim: `Story không nêu: ${q.toLowerCase()}`, evidence: `stories.json ${story.id}: không có câu nào nêu thông tin này` });
      return { output: { status: 'done', cases, claims, open_questions: q ? [q.endsWith('?') ? q : `${q}?`] : [] }, tokens: 5600, ms: 150 };
    },
  },
};
