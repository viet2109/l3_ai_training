/**
 * Phanh của agent: giới hạn cứng + phát hiện lặp. Nằm trong CODE của harness, không nằm trong prompt.
 * Con số là mức tập luyện để bắt đầu; tinh chỉnh bằng dữ liệu eval của từng hệ thống.
 */
export const LIMITS = {
  MAX_TURNS: 25,            // phanh 1: số vòng
  REPEAT_LIMIT: 3,          // phanh 3: cùng tool + cùng tham số liên tiếp quá 3 lần
  MAX_TOOL_RETRIES: 2,      // retry tool khi lỗi TẠM THỜI, chỉ với tool idempotent
  DEADLINE_MS: 15 * 60_000, // phanh 2: thời gian cả lần chạy
  MAX_GATE_FAILS: 1,        // completion gate fail quá 1 lần → dừng "unverified"
};

/** Chữ ký của một lời gọi tool: tên + tham số (sắp xếp key để so sánh ổn định). */
export function signature(call) {
  const sortKeys = (v) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])]))
    : v);
  return `${call.name}(${JSON.stringify(sortKeys(call.input ?? {}))})`;
}

/** Đếm số lần LIÊN TIẾP gọi y hệt (cùng tool + cùng tham số). */
export function createRepeatTracker() {
  let last = null, count = 0;
  return {
    bump(call) {
      const sig = signature(call);
      count = sig === last ? count + 1 : 1;
      last = sig;
      return count;
    },
  };
}

/**
 * Phát hiện DAO ĐỘNG: agent luân phiên A → B → A → B mà không tiến triển.
 * Guard "lặp liên tiếp" ở trên KHÔNG bắt được trường hợp này (mỗi lời gọi khác lời gọi ngay trước nó),
 * nên nếu thiếu hàm này, agent sẽ chạy tới tận MAX_TURNS mới dừng.
 *
 * @param {string[]} history  chữ ký các lời gọi tool theo thứ tự (xem signature())
 * @returns {boolean} true nếu 4 lời gọi gần nhất có dạng [A, B, A, B] với A khác B
 */
export function detectOscillation(history) {
  // TODO (Lab CP4 · Phần B): hoàn thiện hàm này.
  //   Gợi ý: lấy 4 phần tử cuối của history (history.slice(-4)); cần ít nhất 4 phần tử.
  //   Trả về true khi phần tử 0 === phần tử 2, phần tử 1 === phần tử 3, và phần tử 0 !== phần tử 1.
  //   Mở rộng (🟢): phát hiện chu kỳ dài hơn, ví dụ A → B → C → A → B → C.
  return false;
}
