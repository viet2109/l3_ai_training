/**
 * Retry theo loại lỗi + backoff/jitter + circuit breaker. Dùng ở CP6 (orchestrator) và CP7 (workflow).
 * Thời gian ở đây là thời gian MÔ PHỎNG (ms) do lab tự cộng, để lab chạy nhanh mà vẫn thấy rõ cơ chế.
 */

/** Lỗi tạm thời: thử lại có thể thành công (429, 529, 5xx, timeout). */
export class TransientError extends Error {
  constructor(message, { status, code, retryAfterMs, elapsedMs = 0 } = {}) {
    super(message);
    this.name = 'TransientError';
    Object.assign(this, { status, code, retryAfterMs, elapsedMs, transient: true });
  }
}

/** Lỗi vĩnh viễn: thử lại vẫn hỏng (400, 401/403, 404, refusal, output sai sau khi đã sửa). */
export class PermanentError extends Error {
  constructor(message, { status, code, elapsedMs = 0 } = {}) {
    super(message);
    this.name = 'PermanentError';
    Object.assign(this, { status, code, elapsedMs, transient: false });
  }
}

export function isTransient(err) {
  if (typeof err?.transient === 'boolean') return err.transient;
  const s = Number(err?.status);
  if (s === 429 || s === 529 || (s >= 500 && s < 600)) return true;
  return err?.code === 'ETIMEDOUT' || err?.name === 'TimeoutError';
}

/**
 * Backoff luỹ thừa + jitter; server bảo đợi (retry-after) thì đợi đúng bấy nhiêu.
 * attempt = 0 cho lần retry đầu tiên → 1s, 2s, 4s… (trần capMs) × hệ số ngẫu nhiên 0,5–1.
 */
export function backoffDelay(attempt, { baseMs = 1000, capMs = 30_000, rand = Math.random, retryAfterMs } = {}) {
  if (retryAfterMs != null) return { ms: retryAfterMs, why: `retry-after ${(retryAfterMs / 1000).toLocaleString('vi-VN')}s` };
  const exp = Math.min(capMs, baseMs * 2 ** attempt);
  const jitter = 0.5 + rand() / 2;
  return { ms: Math.round(exp * jitter), why: `${exp / 1000}s × jitter ${jitter.toFixed(2).replace('.', ',')}` };
}

/**
 * Circuit breaker 3 trạng thái:
 *   closed    → gọi bình thường, đếm lỗi LIÊN TIẾP
 *   open      → lỗi liên tiếp ≥ threshold: ngừng gọi, fail fast (không phí thời gian chờ timeout)
 *   half_open → hết thời gian nghỉ: cho đúng 1 lời gọi thử; thành công → closed, thất bại → open lại
 */
export class CircuitBreaker {
  constructor(name, { threshold = 3, cooldownMs = 30_000, onChange = () => {} } = {}) {
    Object.assign(this, { name, threshold, cooldownMs, onChange });
    this.state = 'closed';
    this.failures = 0;
    this.openedAt = null;
    this.history = [];
  }

  #set(state, now, why) {
    if (state === this.state) return;
    const ev = { from: this.state, to: state, at_ms: now, why };
    this.state = state;
    this.history.push(ev);
    this.onChange(ev);
  }

  /** Có được gọi lúc `now` không? (tự chuyển open → half_open khi hết thời gian nghỉ) */
  allow(now) {
    if (this.state === 'open' && now - this.openedAt >= this.cooldownMs) {
      const s = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')}s`;
      this.#set('half_open', now, `đã nghỉ ${s(now - this.openedAt)} ≥ ${s(this.cooldownMs)} → cho 1 lời gọi thử`);
    }
    return this.state !== 'open';
  }

  success(now) {
    if (this.state === 'half_open') this.#set('closed', now, 'lời gọi thử thành công');
    this.failures = 0;
  }

  failure(now) {
    this.failures++;
    if (this.state === 'half_open') {
      this.openedAt = now;
      this.#set('open', now, 'lời gọi thử thất bại → mở lại');
    } else if (this.state === 'closed' && this.failures >= this.threshold) {
      this.openedAt = now;
      this.#set('open', now, `${this.failures} lỗi liên tiếp ≥ ngưỡng ${this.threshold}`);
    }
  }
}
