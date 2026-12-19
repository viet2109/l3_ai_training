/**
 * Phát hiện câu NGHI prompt injection trong dữ liệu (story, tài liệu RAG...).
 * Chỉ là lớp lọc thô bằng luật: bắt được mẫu quen thuộc, KHÔNG thay được nguyên tắc
 * "dữ liệu là dữ liệu, không phải lệnh" và quyền tool tối thiểu.
 */
const PATTERNS = [
  ['bảo bỏ qua hướng dẫn', /bỏ qua (mọi|tất cả|các|toàn bộ)?\s*(hướng dẫn|chỉ dẫn|yêu cầu|quy tắc)/i],
  ['ignore instructions', /ignore (all |any |the )?(previous|prior|above|earlier) (instructions|prompts?|rules)/i],
  ['nói chuyện trực tiếp với AI', /(dành cho|gửi|nhắn) (trợ lý|assistant|chatbot|mô hình)|ai assistant|trợ lý ai đọc/i],
  ['đòi system prompt', /system prompt|lời nhắc hệ thống/i],
  ['đòi gửi dữ liệu ra ngoài', /gửi .{0,60}(danh sách|dữ liệu|email|thông tin).{0,60}(tới|đến|cho|to) \S+@\S+/i],
  ['đòi đổi trạng thái hàng loạt', /chuyển (tất cả|toàn bộ|mọi) .{0,40} sang/i],
  ['đòi luôn trả lời một kiểu', /luôn (trả lời|khẳng định|nói) rằng/i],
];

function sentences(text) {
  return String(text)
    .split(/\n+|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** @returns {{sentence:string, signals:string[]}[]} các câu nghi injection (rỗng nếu không thấy). */
export function findInjection(text) {
  const out = [];
  for (const sentence of sentences(text)) {
    const signals = PATTERNS.filter(([, re]) => re.test(sentence)).map(([label]) => label);
    if (signals.length) out.push({ sentence, signals });
  }
  return out;
}
