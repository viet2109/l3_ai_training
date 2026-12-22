# 📖 Thuật ngữ

Giải thích ngắn gọn, kèm checkpoint để đọc kỹ hơn. Gõ `/` để tìm nhanh trong toàn bộ trang web.

## Prompting & Skill

| Thuật ngữ | Nghĩa ngắn gọn | Xem |
|---|---|:---:|
| **System prompt** | Chỉ dẫn ổn định cho cả phiên: vai trò, quy tắc, định dạng chung | [CP1](#/m/cp1) |
| **User turn** | Lượt người dùng: dữ liệu và yêu cầu cụ thể của lần gọi này | [CP1](#/m/cp1) |
| **Thẻ XML** | `<story>`, `<instructions>`… để tách dữ liệu khỏi chỉ dẫn | [CP1](#/m/cp1) |
| **Output contract** | Định dạng đầu ra bắt buộc (thường là JSON schema), được validate bằng code | [CP1](#/m/cp1) |
| **Few-shot** | Vài cặp input → output mẫu trong prompt để model bắt chước định dạng/văn phong | [CP1](#/m/cp1) |
| **Holdout set** | Bộ test cố định, không trùng ví dụ, dùng so sánh các phiên bản prompt | [CP1](#/m/cp1) |
| **Prompt injection** | Văn bản không tin cậy cố chiếm quyền chỉ dẫn. *Direct*: người dùng gõ. *Indirect*: nằm trong dữ liệu model đọc | [CP1](#/m/cp1) |
| **Lethal trifecta** | Dữ liệu riêng tư + nội dung không tin cậy + kênh gửi ra ngoài = nguy cơ rò rỉ | [CP1](#/m/cp1) |
| **Jailbreak** | Lừa model vượt chính sách an toàn của nó (khác injection: chiếm quyền chỉ dẫn của ứng dụng) | [CP1](#/m/cp1) |
| **Skill** | Thư mục có `SKILL.md` (+ scripts, references, assets) đóng gói một quy trình chuyên môn | [CP2](#/m/cp2) |
| **Progressive disclosure** | Nạp 3 tầng: metadata luôn có → body khi kích hoạt → tài nguyên khi cần | [CP2](#/m/cp2) |
| **Trigger test** | Bộ câu có nhãn "nên/không nên kích hoạt" để kiểm tra description của skill | [CP2](#/m/cp2) |
| **Degree of freedom** | Mức tự do của một bước: cao (văn xuôi), vừa (pseudocode), thấp (script cố định) | [CP2](#/m/cp2) |
| **CLAUDE.md / AGENTS.md** | Bộ nhớ dự án: quy ước áp dụng cho mọi việc trong repo | [CP2](#/m/cp2) |

## Tool & MCP

| Thuật ngữ | Nghĩa ngắn gọn | Xem |
|---|---|:---:|
| **Tool calling** | Model đề xuất gọi một thao tác có kiểu; host kiểm tra và thực thi | [CP3](#/m/cp3) |
| **tool_use / tool_result** | Khối model yêu cầu gọi tool / khối host trả kết quả (ghép bằng `tool_use_id`) | [CP3](#/m/cp3) |
| **is_error** | Cờ báo tool lỗi kèm lý do, để model tự sửa thay vì làm sập vòng lặp | [CP3](#/m/cp3) |
| **tool_choice** | auto / any / tool cụ thể / none: model có được/bị buộc gọi tool không | [CP3](#/m/cp3) |
| **Strict schema** | Ràng buộc tham số tool đúng schema ngay khi sinh | [CP3](#/m/cp3) |
| **MCP** | Model Context Protocol: chuẩn kết nối ứng dụng AI với hệ thống ngoài | [CP3](#/m/cp3) |
| **Host / Client / Server** | Ứng dụng AI / kết nối 1–1 / chương trình phơi năng lực của một hệ thống | [CP3](#/m/cp3) |
| **Tools / Resources / Prompts** | Primitive phía server: hành động (model chọn) / dữ liệu (app chọn) / template (người dùng chọn) | [CP3](#/m/cp3) |
| **Sampling / Roots / Elicitation** | Primitive phía client: server nhờ LLM của host / phạm vi thư mục / hỏi thêm người dùng | [CP3](#/m/cp3) |
| **stdio / Streamable HTTP** | Transport cho server local / remote | [CP3](#/m/cp3) |
| **Token passthrough** | Chuyển thẳng token của client sang API phía sau: bị cấm | [CP3](#/m/cp3) |
| **Confused deputy** | Thành phần có quyền bị lừa dùng quyền đó cho kẻ khác | [CP3](#/m/cp3) |
| **Least privilege** | Chỉ cấp quyền tối thiểu cần thiết | [CP3](#/m/cp3) |
| **Fail-open / fail-closed** | Lớp kiểm tra bị lỗi thì cho qua / thì chặn. Kiểm tra bảo mật phải fail-closed | [CP8](#/m/cp8) |
| **Threat model** | Bảng: bảo vệ gì, ai tấn công bằng đường nào, control ở đâu, bằng chứng gì | [CP3](#/m/cp3) |

## Agent

| Thuật ngữ | Nghĩa ngắn gọn | Xem |
|---|---|:---:|
| **Agent** | Model + prompt + tools + vòng lặp + quyền + trạng thái; model tự chọn bước tiếp theo | [CP4](#/m/cp4) |
| **stop_reason** | Lý do model dừng: `tool_use`, `end_turn`, `max_tokens`, `pause_turn`, `refusal`, `stop_sequence` | [CP4](#/m/cp4) |
| **Completion gate** | Kiểm chứng bằng code (test, validator) trước khi chấp nhận "xong" | [CP4](#/m/cp4) |
| **No-progress / oscillation** | Lặp cùng lời gọi / dao động A→B→A: dấu hiệu cần dừng | [CP4](#/m/cp4) |
| **Context engineering** | Chọn tập token nhỏ nhất mà giá trị nhất cho mỗi bước | [CP4](#/m/cp4) |
| **Compaction** | Tóm tắt lịch sử khi ngữ cảnh gần đầy | [CP4](#/m/cp4) |
| **Progress file** | File ghi mục tiêu, việc đã xong, việc tiếp theo để phiên mới tiếp tục được | [CP4](#/m/cp4) |
| **Hook** | Code chạy tự động tại sự kiện (PreToolUse, PostToolUse, Stop…), không phụ thuộc model | [CP4](#/m/cp4) · [CP8](#/m/cp8) |
| **Subagent** | Agent con với ngữ cảnh, prompt, tool riêng; trả về bản tóm tắt | [CP4](#/m/cp4) |
| **pass@k / pass^k** | Thành công ít nhất 1 lần / cả k lần trong k lần thử | [CP4](#/m/cp4) |
| **Task / trial / outcome** | Đề bài / một lần chạy / trạng thái cuối trong môi trường (không phải lời model) | [CP4](#/m/cp4) |
| **Grader** | Thứ chấm kết quả: code, model (LLM-as-judge) hoặc người | [CP4](#/m/cp4) |
| **Capability / regression eval** | "Làm được việc khó này chưa?" / "Còn làm được việc cũ không?" | [CP4](#/m/cp4) |
| **Trace** | Nhật ký có cấu trúc của mọi model call, tool call, quyết định, giới hạn | [CP4](#/m/cp4) |
| **Failure taxonomy** | Phân loại lỗi agent: lặp, bịa tool, bịa sự thật, xong sớm, bị từ chối quyền, hết ngân sách, injection | [CP4](#/m/cp4) |

## Multi-agent & Orchestrator

| Thuật ngữ | Nghĩa ngắn gọn | Xem |
|---|---|:---:|
| **Multiplexing** | Chạy 2–4 phiên agent song song, cách ly | [CP5](#/m/cp5) |
| **Git worktree** | Nhiều thư mục làm việc từ một repo, mỗi cái một branch | [CP5](#/m/cp5) |
| **Delegation brief** | Phiếu giao việc 7 phần: mục tiêu, phạm vi, input, tool, đầu ra, ngân sách, điều kiện dừng | [CP5](#/m/cp5) |
| **Integration owner** | Một người chịu trách nhiệm hợp nhất kết quả | [CP5](#/m/cp5) |
| **Textual / semantic / factual conflict** | Xung đột văn bản / hành vi / kết luận | [CP5](#/m/cp5) |
| **Fan-out / depth cap** | Giới hạn số worker / số tầng giao việc | [CP5](#/m/cp5) |
| **A2A** | Giao thức mở để agent của các hệ thống khác nhau giao việc cho nhau | [CP5](#/m/cp5) |
| **Prompt chaining** | Chuỗi bước cố định có cổng kiểm tra | [CP6](#/m/cp6) |
| **Routing** | Phân loại input → nhánh chuyên biệt | [CP6](#/m/cp6) |
| **Sectioning / voting** | Song song các phần khác nhau / cùng việc nhiều lần rồi lấy đa số | [CP6](#/m/cp6) |
| **Orchestrator-workers** | Lead lập kế hoạch động, giao worker, tổng hợp | [CP6](#/m/cp6) |
| **Evaluator-optimizer** | Tạo → chấm theo rubric → sửa, có giới hạn vòng | [CP6](#/m/cp6) |
| **Backoff + jitter** | Chờ tăng dần + ngẫu nhiên hoá trước khi retry | [CP6](#/m/cp6) |
| **Idempotency key** | Khoá giúp một thao tác lặp lại không gây tác dụng phụ lần hai | [CP6](#/m/cp6) |
| **Retry budget** | Tổng số lần retry cho cả lần chạy (≤ 10–20% số lời gọi) | [CP6](#/m/cp6) |
| **Circuit breaker** | Closed → open (ngừng gọi) → half-open (thử lại) khi một thành phần hỏng liên tục | [CP6](#/m/cp6) |
| **Best-so-far** | Bản tốt nhất hiện có, trả về khi hết ngân sách/hết vòng | [CP6](#/m/cp6) |

## Workflow & vận hành

| Thuật ngữ | Nghĩa ngắn gọn | Xem |
|---|---|:---:|
| **Workflow** | Luồng định sẵn do code điều khiển, model làm từng bước | [CP7](#/m/cp7) |
| **Gate check** | Kiểm tra bằng code giữa các bước; sai thì fail fast | [CP7](#/m/cp7) |
| **Confidence threshold** | Ngưỡng tin cậy của bộ phân loại; dưới ngưỡng thì chuyển người | [CP7](#/m/cp7) |
| **Dead-letter queue (DLQ)** | Nơi chứa item lỗi vượt giới hạn retry, xử lý thủ công sau | [CP7](#/m/cp7) |
| **Kill switch** | Công tắc tắt AI ngay lập tức, chuyển sang xử lý thủ công | [CP7](#/m/cp7) |
| **Model pinning** | Cố định model ID; đổi model phải qua review + eval | [CP7](#/m/cp7) |
| **NFR** | Yêu cầu phi chức năng: độ trễ, chi phí/việc, tính sẵn sàng, nơi lưu dữ liệu | [CP7](#/m/cp7) |
| **SLO** | Mục tiêu đo được cho một chỉ số, ví dụ p95 ≤ 12 giây | [CP7](#/m/cp7) |
| **p95** | Mức mà 95% số việc nhanh hơn hoặc bằng | [CP7](#/m/cp7) |
| **Runbook** | Tài liệu xử lý sự cố: triệu chứng → nguyên nhân → cách xử lý | [CP7](#/m/cp7) |
| **Drift** | Chất lượng giảm dần do dữ liệu/ngữ cảnh/model thay đổi | [CP7](#/m/cp7) |
| **Prompt caching** | Tái dùng phần đầu prompt giống nhau giữa các lần gọi để rẻ và nhanh hơn | [CP7](#/m/cp7) |

## Harness

| Thuật ngữ | Nghĩa ngắn gọn | Xem |
|---|---|:---:|
| **Harness** | Code bao quanh model: vòng lặp, tool, ngữ cảnh, quyền, giới hạn, nhật ký | [CP8](#/m/cp8) |
| **Loop controller** | Bộ phận gọi model, đọc stop_reason, quyết định chạy tiếp | [CP8](#/m/cp8) |
| **Tool registry + executor** | Danh sách tool, validate tham số, thực thi | [CP8](#/m/cp8) |
| **Skill loader** | Hiện mô tả skill, nạp SKILL.md khi được chọn | [CP8](#/m/cp8) |
| **Evaluation harness** | Chạy agent nhiều lần trên bộ test và chấm điểm | [CP8](#/m/cp8) |
| **Sandbox** | Giới hạn hệ thống file/mạng mà agent chạm tới | [CP8](#/m/cp8) |
| **Permission mode** | Chế độ hỏi trước / tự sửa / chỉ lập kế hoạch (plan mode) | [CP4](#/m/cp4) · [CP8](#/m/cp8) |

## RAG

| Thuật ngữ | Nghĩa ngắn gọn | Xem |
|---|---|:---:|
| **RAG** | Truy xuất → bổ sung vào prompt → sinh câu trả lời có trích dẫn | [CP9](#/m/cp9) |
| **Corpus** | Tập tài liệu được phép tìm kiếm | [CP9](#/m/cp9) |
| **Chunk** | Mảnh tài liệu nhỏ kèm ID nguồn | [CP9](#/m/cp9) |
| **Embedding** | Vector số biểu diễn ý nghĩa | [CP9](#/m/cp9) |
| **BM25** | Thuật toán tìm kiếm theo từ khoá cổ điển | [CP9](#/m/cp9) |
| **Hybrid search** | Kết hợp tìm theo từ khoá và theo ngữ nghĩa | [CP9](#/m/cp9) |
| **Reranker** | Bước xếp hạng lại các chunk truy xuất được | [CP9](#/m/cp9) |
| **Top-k** | Số chunk trả về cho mỗi câu hỏi | [CP9](#/m/cp9) |
| **Grounding / citation** | Trả lời chỉ dựa trên chunk và ghi nguồn | [CP9](#/m/cp9) |
| **Abstain** | Trả lời "không tìm thấy" thay vì đoán | [CP9](#/m/cp9) |
| **Answer relevance** | Câu trả lời có đúng điều được hỏi không | [CP9](#/m/cp9) |
| **Small-to-big / GraphRAG** | Tìm bằng chunk nhỏ, đưa đoạn cha lớn / truy xuất theo đồ thị thực thể | [CP9](#/m/cp9) |
| **recall@k / precision@k / MRR** | Chỉ số đo chất lượng truy xuất | [CP9](#/m/cp9) |
| **Faithfulness** | Mức độ câu trả lời trung thành với tài liệu truy xuất được | [CP9](#/m/cp9) |
| **Classic / agentic RAG** | Code luôn truy xuất 1 lần / agent gọi tool search khi cần | [CP9](#/m/cp9) |
