# 🚀 Mock Project

Mock project là nơi **9 checkpoint gặp nhau**. Bài đánh giá cuối gồm **demo mock project + phỏng vấn 1-1** với mentor, chạy **hoàn toàn local** (không cloud, không CI, không server). Bắt đầu **từ tuần 1**, đắp dần mỗi tuần một lớp. Đừng để dồn đến tuần cuối.

## Project cần thể hiện gì?

| CP | Project phải có | Mức |
|:---:|---|:---:|
| 1 | **Prompt lõi** có version, thẻ XML, schema đầu ra, **validate bằng code**, ≥ 10 mẫu holdout | 🔴 |
| 2 | **≥ 1 skill** đóng gói quy trình chuyên môn, có trigger test | 🔴 |
| 3 | **≥ 1 tool / MCP server** đúng nghiệp vụ, tách đọc/ghi, lời gọi trái phép bị chặn | 🔴 |
| 4 | Vòng lặp/agent **có giới hạn**, completion gate, **progress file**, có trace | 🔴 |
| 5 | **2 phiên song song** có brief + decision log, **hoặc** lập luận vì sao không cần | 🔴 |
| 6 | **pattern-choice.md** + **rubric** + evaluator loop có giới hạn | 🔴 |
| 7 | **Workflow** có gate, nhánh escalate, **kill switch**, model pin, mục "Vận hành" | 🔴 |
| 8 | **harness-map.md** + quyền/hook cho thao tác nguy hiểm | 🟡 |
| 9 | Quyết định **có cần RAG không** (có lập luận); có thì làm bản classic đơn giản | 🟡 |

> Không cần to. **Một bài toán nhỏ, chạy thật, có đo đạc và có lưới an toàn** tốt hơn nhiều so với một hệ thống lớn chạy lúc được lúc không.

## Chọn đề tài: 5 tiêu chí

- [ ] **Đau thật**: một việc lặp lại, tốn thời gian trong công việc của bạn (hoặc lấy từ danh sách đề bài của chương trình nếu có)
- [ ] **Nhỏ**: một người làm xong phần lõi trong **khoảng 8 giờ** (khoảng 2 giờ mỗi cuối tuần)
- [ ] **Local + dữ liệu giả**: chạy trên máy cá nhân, không đụng dữ liệu công ty (xem [quy tắc dữ liệu](#/p/setup))
- [ ] **Đầu ra kiểm chứng được**: có cách kiểm tra đúng/sai bằng code (schema, test, so khớp)
- [ ] **Có chỗ cho workflow/agent**: không chỉ là một lần gọi model

## Gợi ý đề tài theo vai trò

:::cols
**👩‍💻 DEV**
- **PR reviewer**: đọc diff, kiểm tra theo checklist của team (skill), ghi comment có bằng chứng file:dòng; hook chặn lệnh nguy hiểm.
- **Log triage**: phân loại log lỗi (routing), subagent tóm tắt log dài, đề xuất nguyên nhân kèm trích dẫn dòng log.
- **API contract checker**: so OpenAPI spec với response mẫu, sinh báo cáo sai lệch; MCP server đọc spec.
- **Changelog / release note**: workflow lấy commit → phân loại → tóm tắt → định dạng, có gate.
+++
**🧪 Tester / QA**
- **TestGen**: story → AC → test case (ví dụ chạy xuyên suốt các lab).
- **Bug report normalizer**: chuẩn hoá bug report tự do thành mẫu chuẩn, phân loại mức độ (voting), hỏi lại khi thiếu bước tái hiện.
- **Test data generator**: sinh dữ liệu test theo ràng buộc schema + giá trị biên, có validator.
- **Regression picker**: từ danh sách file thay đổi, chọn bộ test cần chạy lại, có lập luận.
+++
**📋 BA / PM**
- **Requirement QA**: kiểm tra story theo INVEST, phát hiện mơ hồ, sinh câu hỏi cho khách hàng.
- **Meeting → action items**: biên bản (giả lập) → việc cần làm + người phụ trách + hạn, có trích dẫn đoạn gốc.
- **Policy Q&A**: hỏi đáp quy trình/chính sách nội bộ (dữ liệu giả) bằng RAG có trích dẫn + từ chối.
- **Estimation helper**: phân rã epic thành story, ước lượng theo dữ liệu lịch sử giả lập.
:::

## Ví dụ chạy xuyên suốt: TestGen

Các lab trong chương trình cùng xây dần một hệ thống **TestGen**. Bạn có thể **dùng luôn TestGen làm mock project** (nếu là Tester/QA), hoặc dùng nó làm mẫu để áp dụng cho đề tài riêng.

| CP | TestGen có gì | Lab |
|:---:|---|---|
| 1 | Prompt trích AC thành JSON, validate, chống injection | `labs/cp1-prompt` |
| 2 | Skill `testcase-writer` với validator và template | `labs/cp2-skill` |
| 3 | MCP server `story-tracker` (tìm, đọc, đổi trạng thái story) | `labs/cp3-mcp` |
| 4 | Agent sinh test case có giới hạn, completion gate, trace | `labs/cp4-agent` |
| 5 | 3 worker song song (positive / negative / security) + integrator | `labs/cp5-multi-agent` |
| 6 | Router + evaluator rubric + circuit breaker + ngân sách | `labs/cp6-orchestrator` |
| 7 | Dây chuyền 10 story: gate, human queue, DLQ, kill switch | `labs/cp7-workflow` |
| 8 | Hook chặn lệnh nguy hiểm, validate sau khi ghi | `labs/cp8-harness` |
| 9 | Hỏi đáp chính sách có trích dẫn, biết từ chối | `labs/cp9-rag` |

## Mẫu project brief (1 trang, hạn Thứ Sáu 25/12)

```markdown title="BRIEF.md"
# <Tên project>
## Vấn đề
Ai đang gặp khó khăn gì? Mất bao nhiêu thời gian/tuần? (1–3 câu)
## Người dùng & cách dùng
Ai dùng, dùng khi nào, đầu vào là gì, đầu ra là gì.
## Phạm vi
- Trong phạm vi: ...
- NGOÀI phạm vi: ...
## Dữ liệu
Dữ liệu giả lập lấy từ đâu / tự tạo thế nào. Không dùng dữ liệu công ty.
## Thiết kế dự kiến (sẽ cập nhật)
Prompt lõi · Skill · Tool/MCP · Workflow hay agent · Có cần RAG không
## Đo thành công
Ví dụ: ≥ 90% output hợp lệ schema; giảm thời gian từ 30' xuống 5'/việc; 0 hành động ghi không được duyệt.
## Rủi ro
Điều gì có thể làm project không xong? Phương án cắt giảm?
```

## Cấu trúc repo gợi ý

```text title="Cấu trúc repo mock project"
my-project/
├── README.md              ← vấn đề, cách chạy, kiến trúc, "Vận hành", quyết định RAG, số đo
├── BRIEF.md
├── CLAUDE.md              ← quy ước dự án cho AI tool
├── prompts/               ← prompt lõi có version (*.v1.md, *.v2.md)
├── schemas/               ← JSON schema đầu ra
├── .claude/
│   ├── skills/<tên>/      ← skill của project
│   ├── agents/            ← subagent (nếu có)
│   └── settings.json      ← permissions + hooks
├── src/                   ← code workflow/agent/MCP server
├── data/                  ← dữ liệu giả lập
├── evals/                 ← holdout set, trigger test, rubric, kết quả
├── briefs/                ← delegation brief (CP5)
├── docs/                  ← pattern-choice.md, harness-map.md, decision-log.md
└── evidence/              ← ảnh/log nộp mentor theo từng CP
```

## Lộ trình project theo tuần

| Tuần | Project đạt được | Gắn với |
|:---:|---|---|
| 1 | Brief được duyệt; prompt lõi v2 + schema + validate; 1 skill | CP1, CP2 |
| 2 | Tool/MCP server; vòng lặp chạy được **happy path end-to-end**; progress file | CP3, CP4 |
| 3 | Pattern-choice + rubric/evaluator; workflow có gate + kill switch; 2 phiên song song (hoặc lập luận) | CP5–CP7 |
| 4 | Harness-map + hook; quyết định RAG; README hoàn chỉnh; luyện demo | CP8, CP9 |

## Kịch bản demo (10–12 phút)

| Phút | Nội dung | Mẹo |
|:---:|---|---|
| 0–1 | **Vấn đề**: ai đau, đau thế nào, tốn bao nhiêu thời gian | Một con số cụ thể |
| 1–3 | **Kiến trúc**: sơ đồ 1 trang, chỉ rõ 9 lớp nằm ở đâu (hoặc vì sao không có) | Dùng harness-map |
| 3–6 | **Demo happy path** chạy thật | Chuẩn bị sẵn input; có video dự phòng |
| 6–8 | **Demo lỗi có chủ đích**: input xấu bị gate chặn, guard dừng vòng lặp, lời gọi bị từ chối | Phần ghi điểm nhất |
| 8–10 | **Số đo**: v1 vs v2, baseline vs skill, chi phí/việc, pass rate | Bảng, không cần đẹp |
| 10–12 | **Bài học**: 2 lỗi đã gặp, đã sửa thế nào; nếu làm tiếp sẽ làm gì | Thật thà ghi điểm hơn khoe |

Sau demo là **phỏng vấn 1-1 (~30')**: mentor chọn câu hỏi theo checkpoint, ưu tiên CP4–CP7, hỏi đào sâu vào chính project của bạn. Luyện ở [Luyện phỏng vấn](#/interview).

## Rubric đánh giá cuối (tham khảo cho mentor)

| Tiêu chí | Trọng số | Chưa đạt | Đạt | Tốt |
|---|:---:|---|---|---|
| **Vấn đề & giá trị** | 10% | Mơ hồ, không có người dùng rõ | Vấn đề thật, phạm vi rõ | Có số đo giá trị (thời gian tiết kiệm…) |
| **Building blocks** (prompt, skill, tool) | 20% | Prompt chat, không schema | Schema + validate, skill + tool chạy được | Có holdout, trigger test, tool design tốt |
| **Runtime pattern** (agent/workflow/orchestrator) | 20% | Không giải thích được vì sao chọn | Pattern hợp lý, có lập luận | Có số đo so với phương án đơn giản hơn |
| **Lưới an toàn** ([6 lưới](#/p/gateway)) | 20% | Không có giới hạn/guard | Có giới hạn, gate, quyền cho thao tác ghi | Demo được lỗi có chủ đích được xử lý đúng |
| **Evidence & đo đạc** | 15% | Không có bằng chứng | Evidence đủ cho CP1–CP7 | Trace, bảng đo, failure log rõ ràng |
| **Giải thích (phỏng vấn)** | 15% | Đọc thuộc, không áp dụng được | Trả lời đủ khung 5 ý cho câu 🔴 | Trả lời tốt câu đào sâu, biết đánh đổi |

:::key Thế nào là "đạt L3+"?
- Đã qua checkpoint **CP1 → CP6/CP7** (mốc tối thiểu), CP8–CP9 ở mức **hiểu**.
- Demo **chạy được** và có **ít nhất một lưới an toàn** được chứng minh.
- Phỏng vấn: trả lời được các câu **🔴 Bắt buộc** theo khung 5 ý, **gắn với chính project của mình**.
:::
