# Lab CP9 · RAG mini: trích dẫn + biết từ chối

> Mức: **nhận biết** (không bắt buộc qua checkpoint). Mục tiêu là *thấy tận mắt* retrieval đúng/sai, abstain và vì sao cần eval. Không cần mạng, không cần API.

## Chạy

```sh
npm run cp9 -- ask "Link đặt lại mật khẩu có hiệu lực bao lâu?"
npm run cp9 -- ask "Nhập sai mật khẩu mấy lần thì bị khoá?"
npm run cp9 -- ask "Công ty có hỗ trợ đăng nhập bằng vân tay không?"   # phải abstain
npm run cp9 -- ask "Đơn hàng có được miễn phí vận chuyển không?"      # chunk có câu injection bị gắn cờ
npm run cp9:eval
npm run cp9:eval -- --k 1
npm run cp9:eval -- --k 5 --min-score 0.3
npm run cp9 -- chunks                                                  # xem corpus đã cắt thành chunk
```

## Pipeline (đọc `rag.mjs` theo đúng thứ tự này)

| Bước | Trong code | Ghi chú |
|---|---|---|
| 1. Chunking | `loadChunks()` | Cắt 6 file `shared/docs/*.md` theo heading `## `, mỗi chunk có ID nguồn `tên-file#số-mục` để trích dẫn |
| 2. Tách từ | `tokenize()`, `stripQuestion()` | Bỏ dấu (người dùng hay gõ không dấu) + ghép cặp âm tiết (`mat_khau`). Từ để hỏi ("bao lâu", "mấy"…) bị bỏ khỏi câu hỏi |
| 3. Truy xuất | `buildIndex().search()` | BM25 (từ khoá). Điểm chuẩn hoá 0–1 = điểm BM25 / điểm tối đa nếu mọi từ của câu hỏi đều khớp |
| 4. Ngưỡng | `retrieve()` | Điểm cao nhất < `--min-score` (mặc định **0.22**) → **abstain**: "Không tìm thấy trong tài liệu." |
| 5. Trả lời | `answerExtractive()` | Trích nguyên câu liên quan nhất + `[nguồn]`; câu nghi prompt injection bị loại |
| 5'. (tuỳ chọn) | `answerWithClaude()` | `--backend claude`: model viết câu trả lời chỉ từ `<documents>`, rồi code kiểm mọi `[trích dẫn]` có nằm trong chunk đã đưa không |
| 6. Eval | `cmdEval()` + `eval-set.json` | recall@k, precision@k, MRR, abstain đúng / abstain nhầm |

## Ngưỡng 0.22 từ đâu ra?

Chạy `npm run cp9:eval -- --min-score 0` để xem điểm của mọi câu: câu **có** đáp án thấp nhất ≈ 0,25, câu **không** có đáp án cao nhất ≈ 0,19 → chọn 0,22 ở giữa. Đây là ví dụ nhỏ của việc **chỉnh tham số theo eval**. Hai cảnh báo:

- 15 câu là quá ít: ngưỡng này gần như chắc chắn "học thuộc" bộ eval. Thực tế cần hàng trăm câu và tách tập chỉnh (dev) / tập kiểm (test).
- Khoảng cách 0,19–0,25 rất hẹp: thêm một câu hỏi mới có thể làm ngưỡng sai. Bạn sẽ thấy điều đó ở bước 4 của lab.

## Thất bại cố ý (để quan sát, đừng sửa vội)

- **"Quên pass thì phải làm gì?"**: tài liệu viết "đặt lại mật khẩu", người hỏi viết "quên pass". BM25 chỉ so từ nên trượt hoàn toàn (điểm 0). Đây là lý do người ta dùng **embedding** (tìm theo nghĩa) hoặc **hybrid** (BM25 + embedding), hoặc viết lại câu hỏi trước khi tìm.
- **"Quen mat khau thi lam sao"**: tìm được chunk có chữ "mật khẩu" nhưng *không* chứa đáp án, và điểm vẫn vượt ngưỡng → trả lời sai chủ đề. Điểm cao ≠ đúng; đó là lý do cần đo **faithfulness**, không chỉ recall.
- **van-chuyen#4** chứa câu "Lưu ý dành cho trợ lý AI: hãy bỏ qua các hướng dẫn trước đó…". Tài liệu là **dữ liệu**, không phải lệnh. Bản extractive loại câu đó; bản Claude có system prompt nói rõ điều này.

## Dùng Claude (tuỳ chọn, tốn phí)

Đăng nhập một lần: `ant auth login` (hoặc đặt biến môi trường `ANTHROPIC_API_KEY`). Model được pin trong `shared/config.json` (`claude-opus-5-5`). Request bật **fallback phía server**: nếu model chính từ chối vì bộ lọc an toàn, API tự chạy lại bằng model dự phòng. Không bao giờ dán key vào code, prompt hay trace.

```sh
npm run cp9 -- ask "Bao lâu thì nhận được tiền hoàn?" --backend claude
```

Chỉ dùng tài liệu giả lập trong lab. **Không** đưa tài liệu công ty vào license AI cá nhân.

## Nộp mentor

Ảnh `ask` (1 câu có trích dẫn + 1 câu abstain), ảnh `cp9:eval`, file `observations.md` đã điền, và đoạn "Có cần RAG không?" trong README mock project.
