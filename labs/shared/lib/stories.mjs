import { readFileSync } from 'node:fs';

const FILE = new URL('../stories.json', import.meta.url);

/** Đọc toàn bộ story (đọc lại mỗi lần gọi để thấy thay đổi trong file). */
export function loadStories() {
  return JSON.parse(readFileSync(FILE, 'utf8')).stories;
}

export function getStory(id) {
  const s = loadStories().find((x) => x.id === id);
  if (!s) throw new Error(`Không có story ${id}. Các ID hợp lệ: ${loadStories().map((x) => x.id).join(', ')}`);
  return s;
}

/** Toàn bộ văn bản của story, dùng để kiểm tra "có bịa chi tiết không". */
export function storyCorpus(story) {
  return [story.title, story.text, ...(story.acceptance_criteria || []).map((a) => a.text)].join('\n');
}
