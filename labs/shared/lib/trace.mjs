/** Trace JSONL: mỗi dòng một sự kiện, đủ để tái hiện và phân loại lỗi. KHÔNG ghi secret vào đây. */
import { mkdirSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

export function createTrace(dir, label = 'run') {
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const run = `r-${Math.random().toString(16).slice(2, 6)}`;
  const file = join(dir, `${stamp}-${label}-${run.slice(2)}.jsonl`);
  const start = Date.now();
  return {
    run,
    file,
    log(event) {
      const line = JSON.stringify({ run, t_ms: Date.now() - start, ...event });
      appendFileSync(file, line + '\n');
      return event;
    },
  };
}
