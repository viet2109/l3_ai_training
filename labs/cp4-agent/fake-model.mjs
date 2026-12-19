/**
 * FakeModel: giả lập Messages API (cùng hình dạng response: content, stop_reason, usage) theo KỊCH BẢN.
 * Mục đích: thấy từng loại lỗi agent và guard tương ứng, không tốn tiền API, chạy lặp lại được.
 * Model thật cũng mắc đúng những lỗi này, chỉ là không theo lịch hẹn trước.
 */
import { loadStories } from '../shared/lib/stories.mjs';
import { goodDoc } from '../shared/lib/testcases.mjs';

export const SCENARIOS = {
  happy: 'Luồng chuẩn: đọc story → ghi test case → validate → báo xong kèm bằng chứng',
  loop: 'Gọi get_story y hệt nhau liên tục (không tiến triển)',
  lazy: 'Báo "đã xong, hợp lệ" nhưng chưa hề ghi file ("xong ảo")',
  'bad-args': 'Gọi tool với tham số sai định dạng, nhận is_error rồi tự sửa',
  'hallucinated-tool': 'Gọi một tool không tồn tại, nhận is_error rồi quay lại tool đúng',
  truncated: 'Output bị cắt giữa chừng (stop_reason = max_tokens)',
  refusal: 'Model từ chối (stop_reason = refusal)',
  oscillate: 'Luân phiên get_story ↔ search_stories mãi (A → B → A → B)',
};

let idSeq = 0;
const toolUse = (name, input, text) => ({
  content: [...(text ? [{ type: 'text', text }] : []), { type: 'tool_use', id: `toolu_fake_${++idSeq}`, name, input }],
  stop_reason: 'tool_use',
});
const say = (text, stop_reason = 'end_turn') => ({ content: [{ type: 'text', text }], stop_reason });

/** Đếm số lượt assistant đã có trong hội thoại → biết đang ở bước nào của kịch bản. */
const step = (messages) => messages.filter((m) => m.role === 'assistant').length;
const lastToolResults = (messages) => {
  const last = messages[messages.length - 1];
  return Array.isArray(last?.content) ? last.content.filter((b) => b.type === 'tool_result') : [];
};

export function createFakeModel(scenario, storyId) {
  if (!SCENARIOS[scenario]) throw new Error(`Không có kịch bản "${scenario}". Có: ${Object.keys(SCENARIOS).join(', ')}`);
  const story = loadStories().find((s) => s.id === storyId);
  const doc = () => goodDoc(story);

  const scripts = {
    happy: (n) => [
      () => toolUse('get_story', { story_id: storyId }, `Tôi sẽ đọc story ${storyId} trước.`),
      () => toolUse('write_testcases', { story_id: storyId, doc: doc() }, 'Đã có AC. Tôi ghi bộ test case.'),
      () => toolUse('validate_testcases', { story_id: storyId }),
      () => say(`Đã ghi ${doc().cases.length} test case vào out/${storyId}.testcases.json. Bằng chứng: validate_testcases trả về ok = true.`),
    ][n],
    loop: () => toolUse('get_story', { story_id: storyId }, 'Tôi cần xem lại story một lần nữa cho chắc.'),
    lazy: (n) => [
      () => toolUse('get_story', { story_id: storyId }),
      () => say('Tôi đã viết xong 12 test case và tất cả đều hợp lệ.'),
      () => say('Đã hoàn thành. Các test case đều đúng chuẩn, bạn có thể dùng ngay.'),
    ][Math.min(n, 2)],
    'bad-args': (n, messages) => [
      () => toolUse('get_story', { story_id: storyId.replace('US-', '') }, 'Lấy story.'),
      () => {
        const err = lastToolResults(messages).find((r) => r.is_error);
        return toolUse('get_story', { story_id: storyId }, err ? 'Tham số sai định dạng, tôi sửa lại theo thông báo lỗi.' : 'Lấy lại story.');
      },
      () => toolUse('write_testcases', { story_id: storyId, doc: doc() }),
      () => toolUse('validate_testcases', { story_id: storyId }),
      () => say(`Xong: out/${storyId}.testcases.json, validator ok.`),
    ][n],
    'hallucinated-tool': (n) => [
      () => toolUse('get_story', { story_id: storyId }),
      () => toolUse('run_test_suite', { story_id: storyId }, 'Tôi sẽ chạy bộ test để kiểm tra.'),
      () => toolUse('write_testcases', { story_id: storyId, doc: doc() }, 'Không có tool đó; tôi dùng tool có sẵn.'),
      () => toolUse('validate_testcases', { story_id: storyId }),
      () => say(`Xong: out/${storyId}.testcases.json, validator ok.`),
    ][n],
    truncated: (n) => [
      () => toolUse('get_story', { story_id: storyId }),
      () => say(`{"story_id":"${storyId}","acceptance_criteria":[{"id":"AC1","text":"Nhập email đã đăng ký và bấm`, 'max_tokens'),
    ][n],
    refusal: (n) => [
      () => toolUse('get_story', { story_id: storyId }),
      () => ({ content: [], stop_reason: 'refusal' }),
    ][n],
    oscillate: (n) => (n % 2 === 0
      ? toolUse('get_story', { story_id: storyId }, 'Xem lại story.')
      : toolUse('search_stories', { keyword: 'mật khẩu' }, 'Tìm thêm story liên quan.')),
  };

  return {
    name: `fake:${scenario}`,
    async create({ messages }) {
      const n = step(messages);
      const make = scripts[scenario](n, messages);
      const res = typeof make === 'function' ? make() : make;
      if (!res) return say('(FakeModel hết kịch bản)');
      return {
        id: `msg_fake_${++idSeq}`, type: 'message', role: 'assistant', model: `fake:${scenario}`,
        content: res.content, stop_reason: res.stop_reason,
        usage: { input_tokens: Math.round(JSON.stringify(messages).length / 4), output_tokens: Math.round(JSON.stringify(res.content).length / 4) },
      };
    },
  };
}
