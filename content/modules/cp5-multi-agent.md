# 👥 Multi-agent — nhiều agent, mỗi agent một phần việc

Một agent làm tuần tự 3 việc độc lập mất 3 giờ. Ba agent song song mất 1 giờ, **nếu** mỗi agent có phần việc rõ ràng, không giẫm chân nhau, và có **một người chịu trách nhiệm hợp nhất**. Thiếu ba điều đó, bạn chỉ nhận về 3 lần chi phí và một mớ xung đột.

:::analogy Hình dung: bếp nhà hàng
Bếp trưởng không bảo 3 đầu bếp "cùng nấu nồi phở". Mỗi người một **trạm** riêng: người làm nước dùng, người thái thịt, người trụng bánh. Mỗi người có **phiếu order** ghi rõ món, số lượng, giờ ra món (delegation brief). Cuối cùng **một người** ở quầy ra món kiểm tra và ghép lại thành tô hoàn chỉnh (integration owner).
Nếu hai người cùng nêm một nồi nước dùng, bạn sẽ nhận được nồi canh mặn gấp đôi.
:::

![Multi-agent: người điều phối giao brief cho các worker cách ly, integrator hợp nhất bằng test và bằng chứng](assets/img/multi-agent.svg "Brief rõ → worker cách ly (ngữ cảnh, branch riêng) → kết quả cô đọng + bằng chứng → một integrator hợp nhất")

## Học xong bạn làm được gì

- Quyết định **có nên** chạy song song không, dựa trên **độ độc lập** của việc và **chi phí** tăng thêm.
- Chạy **2–3 phiên agent cách ly** (git worktree/branch riêng) mà không đụng file nhau.
- Viết **delegation brief** đủ 7 phần và hợp đồng đầu ra của worker.
- **Hợp nhất** kết quả: nhận diện 3 loại xung đột, giải quyết bằng test/bằng chứng/người quyết định, ghi decision log.

## Mức độ yêu cầu

{{tierlegend}}

:::must Thiếu một mục là chưa qua CP5
- [ ] 📖 Chỉ chạy song song việc **độc lập**; song song **nhân** chi phí token và **nhân** tải review.
- [ ] 🛠️ Chạy **2–3 phiên song song cách ly** (git worktree hoặc branch riêng), không sửa chồng file của nhau. `M01`
- [ ] 🛠️ Viết **delegation brief** đủ: mục tiêu, phạm vi & ngoài phạm vi, input, tool được phép, định dạng đầu ra, ngân sách, điều kiện dừng. `M02`
- [ ] 📖 Worker trả **kết quả cô đọng kèm bằng chứng**, không trả cả transcript. `M02`
- [ ] 📖 Có **một integration owner** hợp nhất kết quả và chạy **test chung** sau khi gộp. `M03`
- [ ] 📖 Giới hạn **fan-out** (số worker) và **độ sâu giao việc** (1–2 tầng) bằng code; worker **không** giao ngược lại cho parent.
:::

:::should Biết là vững L3+
- [ ] 📖 Ba loại xung đột: **textual** (merge conflict), **semantic** (cùng build được nhưng hành vi xung đột), **factual** (kết luận trái ngược); cách giải: test, chất lượng bằng chứng, người quyết định có tên. `M03`
- [ ] 🛠️ Ghi **decision log** khi hợp nhất: xung đột gì, chọn gì, vì sao, ai quyết. `M03`
- [ ] 🛠️ So sánh với **baseline một agent**: chất lượng tăng bao nhiêu so với token và thời gian review tăng thêm.
- [ ] 📖 Worker lỗi → retry **tối đa 1 lần** với brief chỉnh lại → giao lại hoặc báo người; **không nhân đôi tác dụng phụ** (idempotency key, branch riêng).
- [ ] 📖 Mâu thuẫn giữa các worker phải được **nêu ra**, không được "hoà" mất khi tổng hợp.
:::

:::could Cho người tiến nhanh
- [ ] 🛠️ Dùng **subagent song song** trong một phiên (agent chính tự fan-out) và so sánh với nhiều phiên do người điều phối.
- [ ] 🛠️ Tự động hoá fan-out bằng script với **giới hạn đồng thời** (concurrency cap) và timeout cho từng worker.
- [ ] 📖 Giao thức agent-to-agent (A2A): vòng đời một task giữa các agent của các hệ thống khác nhau.
:::

## 1. Khi nào nhiều agent đáng giá?

| Câu hỏi | Nếu "có" | Nếu "không" |
|---|---|---|
| Các phần việc có **độc lập** (không sửa chung file, không chờ kết quả của nhau)? | Song song được | Làm tuần tự hoặc dùng workflow |
| Mỗi phần có **đầu ra kiểm chứng được** riêng? | Integrator kiểm tra được | Sẽ khó hợp nhất |
| Lợi ích (nhanh hơn, góc nhìn độc lập) **lớn hơn** chi phí token + review? | Đáng làm | Một agent là đủ |

:::key Góc nhìn architect
**Song song nhân chi phí và tải review.** Chỉ dùng cho việc độc lập, và luôn có **một người chịu trách nhiệm hợp nhất**.
:::

Ví dụ phù hợp: trong cùng sprint, một phiên **viết test**, một phiên **viết tài liệu API**, một phiên **review bảo mật**. Ba việc khác thư mục, khác loại đầu ra.
Ví dụ không phù hợp: ba agent cùng refactor một module. Xung đột chắc chắn xảy ra.

## 2. Multiplexing: 2–4 phiên cách ly

```sh title="Mỗi phiên một worktree + một branch riêng"
git worktree add ../shop-tests  -b agent/tests     # phiên 1: viết test
git worktree add ../shop-docs   -b agent/api-docs  # phiên 2: tài liệu API
# mở mỗi thư mục trong một terminal riêng, chạy AI agent trong đó
# ...
git worktree list            # xem các worktree đang có
git worktree remove ../shop-docs   # dọn sau khi đã merge
```

- **Ngữ cảnh riêng** cho mỗi phiên: không phiên nào thấy lịch sử chat của phiên khác.
- **Branch riêng**: không ghi đè file của nhau; xung đột chỉ xuất hiện lúc merge, ở nơi bạn kiểm soát được.
- **Con người là người điều phối**: thống nhất trước **nhịp merge** (ví dụ cuối mỗi buổi) và **Definition of Done** chung (test pass, lint sạch).

## 3. Delegation brief: phiếu giao việc

Worker **không biết gì** ngoài những gì bạn ghi trong brief. Brief mơ hồ thì worker đoán, mà đoán thì sai.

```markdown title="briefs/security-review.md"
## Mục tiêu
Review bảo mật luồng "đặt lại mật khẩu" (US-102) trước khi demo.

## Phạm vi / NGOÀI phạm vi
- Trong: src/auth/reset-password/*, cấu hình email token
- Ngoài: UI, hiệu năng, các luồng đăng nhập khác. KHÔNG sửa code.

## Input
- Story + AC: labs/shared/stories.json (US-102)
- Checklist: docs/security-checklist.md

## Tool được phép
Read, Grep, Glob (chỉ đọc). Không chạy shell, không ghi file.

## Định dạng đầu ra
JSON: {"status": "done|blocked", "findings": [{"severity": "high|med|low", "claim": "...",
"evidence": "đường dẫn:dòng hoặc trích dẫn"}], "open_questions": []}

## Ngân sách & điều kiện dừng
Tối đa 20 lượt tool / 15 phút. Xong khi đã xét hết checklist hoặc hết ngân sách
(khi đó status = "blocked" + lý do).
```

:::tip Checklist 7 phần của brief
**Mục tiêu · Phạm vi & ngoài phạm vi · Input · Tool được phép · Định dạng đầu ra · Ngân sách · Điều kiện dừng.** Thiếu "ngoài phạm vi" thì worker hay làm lấn sang việc của worker khác. Thiếu "điều kiện dừng" thì worker không biết khi nào là xong.
:::

## 4. Hợp nhất kết quả: một người chịu trách nhiệm

| Loại xung đột | Ví dụ | Cách giải |
|---|---|---|
| **Textual** | Hai branch cùng sửa `routes.ts` | Merge thủ công, chạy test chung |
| **Semantic** | Cả hai build được, nhưng worker A đổi format ngày `dd/MM`, worker B parse kiểu `MM/dd` | **Test tích hợp**, review hành vi |
| **Factual** | Worker A: "link reset hết hạn sau 24h"; worker B: "story không nói thời hạn" | So **chất lượng bằng chứng**; không đủ thì **người có tên** quyết định (PO/BA) |

```markdown title="decision-log.md"
| # | Xung đột | Lựa chọn | Lý do / bằng chứng | Ai quyết |
|---|---|---|---|---|
| 1 | Thời hạn link reset (A: 24h, B: không rõ) | Ghi vào open_questions | A không trích được nguồn; story không nêu | Integrator → hỏi PO |
| 2 | 2 đề xuất API /reset khác nhau | Chọn đề xuất B | B có test cover lỗi token hết hạn | Integrator |
```

:::danger Đừng "hoà" mâu thuẫn
Khi hai worker kết luận trái ngược, tổng hợp kiểu "có thể là 24h hoặc không rõ" là **che giấu vấn đề**. Mâu thuẫn phải được **nêu ra** trong decision log hoặc open questions. Integrator **từ chối** mọi khẳng định không có bằng chứng.
:::

## 5. Giới hạn bằng code

| Giới hạn | Giá trị gợi ý | Chống lại |
|---|---|---|
| Fan-out | 2–4 worker / lần | Bùng nổ chi phí, quá tải review |
| Độ sâu giao việc | 1–2 tầng; worker không giao ngược cho parent | Giao việc vòng tròn |
| Lượt / thời gian mỗi worker | Theo brief (ví dụ 20 lượt / 15 phút) | Worker treo, lan man |
| Retry worker | Tối đa 1 lần, **brief đã chỉnh lại** | Lặp lại cùng một thất bại |
| Tác dụng phụ | Idempotency key, branch riêng | Ghi trùng, gửi trùng |

## 6. Có đáng không? Đo với baseline

| | 1 agent tuần tự | 3 worker song song |
|---|:---:|:---:|
| Thời gian chờ | 52 phút | 21 phút |
| Token tiêu thụ | 180K | 410K (≈ 2,3×) |
| Lỗi bảo mật phát hiện | 2 | 4 (reviewer độc lập, ngữ cảnh sạch) |
| Thời gian integrator review + merge | 0 | 25 phút |

*Số liệu minh hoạ.* Kết luận phải dựa trên **số đo của chính bạn**: nếu chất lượng không tăng tương xứng thì quay về một agent.

:::details 🟢 Mở rộng: A2A, khi agent của hai hệ thống nói chuyện với nhau
Subagent và worktree là chuyện **trong một hệ thống** của bạn. **A2A (Agent2Agent)** là giao thức mở cho agent của **các hệ thống khác nhau** (khác team, khác nhà cung cấp) giao việc cho nhau.

- **MCP nối dọc**: agent ↔ tool, dữ liệu. **A2A nối ngang**: agent ↔ agent. Hai giao thức bổ sung cho nhau.
- **Agent Card**: file mô tả agent làm được gì, gọi ở đâu, xác thực thế nào. Vai trò giống `description` của skill.
- **Task có vòng đời**: *submitted → working →* một trạng thái kết thúc (*completed, failed, canceled, rejected*). Giữa chừng có thể dừng ở *input-required* (cần thêm thông tin) hoặc *auth-required*.
- Task đã kết thúc thì **không chạy lại**; làm tiếp là tạo task mới tham chiếu task cũ.

Mọi điều ở CP5 vẫn áp dụng: brief rõ, ngân sách, bằng chứng, giới hạn độ sâu. Khác biệt lớn nhất là **ranh giới tin cậy**: output của agent bên ngoài là dữ liệu không tin cậy. Với mock project, chỉ cần biết A2A giải quyết bài toán gì.
:::

## Lỗi thường gặp

| ❌ Anti-pattern | ✅ Cách đúng |
|---|---|
| Nhiều agent sửa chung một thư mục, một branch | Worktree/branch riêng, phạm vi tách bạch |
| Brief một dòng: "review giúp phần auth" | Brief đủ 7 phần |
| Worker trả lại toàn bộ transcript 3.000 dòng | Kết quả cô đọng + bằng chứng theo định dạng |
| Ai merge cũng được | Một integration owner; test chung sau merge |
| Worker lỗi thì chạy lại y nguyên brief | Retry 1 lần với brief chỉnh lại, rồi báo người |
| "Càng nhiều agent càng tốt" | Fan-out cap + đo với baseline |

## 🛠️ Lab CP5 · Fan-out, hợp đồng và hợp nhất

:::lab Lab CP5 · ⏱ 75–90 phút · thư mục `labs/cp5-multi-agent/`
**Mục tiêu:** thấy cơ chế fan-out có giới hạn và hợp nhất có bằng chứng (mô phỏng, không tốn API), rồi chạy **2 phiên song song thật** trên mock project.

**Phần A: mô phỏng (25')**
1. Chạy:
   ```sh
   npm run cp5 -- --story US-102
   ```
   Ba worker (positive / negative-boundary / security) chạy song song với brief trong `briefs/`. Quan sát: worker nào bị **retry 1 lần**, worker nào cố **giao việc tiếp** (bị chặn vì vượt độ sâu), khẳng định nào bị **loại vì thiếu bằng chứng**, mâu thuẫn nào được **đưa vào decision log**.
2. Mở `out/US-102.integrated.json` và `out/decision-log.md`. Đối chiếu với bảng ở mục 4.

**Phần B: thật trên mock project (50')**
3. Chọn **2 việc độc lập** trong project (ví dụ: viết test cho module A + viết README/tài liệu API).
4. Viết 2 brief theo mẫu 7 phần vào `briefs/` của project.
5. Tạo 2 worktree + branch, mở 2 phiên agent song song, mỗi phiên nhận một brief.
6. Đóng vai **integrator**: merge từng branch, chạy test chung, ghi `decision-log.md` (kể cả khi không có xung đột thì ghi "không có").
7. *(🟡)* Ghi nhanh so sánh với cách làm một agent tuần tự: thời gian, số lượt, chất lượng.

**Definition of Done**
- [ ] Chạy mô phỏng và giải thích được: retry, chặn độ sâu, loại khẳng định thiếu bằng chứng, decision log
- [ ] 2 brief đủ 7 phần cho mock project
- [ ] 2 phiên chạy song song trên 2 worktree/branch, **không** xung đột file ngoài dự kiến
- [ ] Đã merge, test chung pass, có `decision-log.md`

**Evidence nộp mentor:** 2 brief + `git log --graph --oneline` sau khi merge + `decision-log.md`.
:::

## Áp dụng vào mock project

- Xác định phần nào trong project **thật sự độc lập** để chạy song song (nếu không có, ghi rõ vì sao chọn một agent: đó cũng là quyết định đúng).
- Lưu brief trong repo (`briefs/`): đây là tài liệu mentor rất hay hỏi.
- Ghi số đo: một agent vs nhiều agent, để trả lời câu "có đáng không?" trong buổi demo.

## Tự kiểm tra

{{quiz}}

## Câu hỏi checkpoint với mentor

{{interview}}

## Cổng checkpoint CP5

:::gate Hoàn tất cả 3 mục để qua CP5
- [ ] Quiz CP5 đạt **≥ 80% câu 🔴 Bắt buộc**
- [ ] Đã nộp **evidence lab** (brief, git graph, decision log)
- [ ] **Mentor đã xác nhận** sau buổi hỏi đáp
:::

## Đọc thêm

- Roadmap chính thức: [5 · Multi-agent](https://roadmap-knowledge-flow.vercel.app/#roadmap-m5)
- Anthropic: [How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)
- Claude Code: [Chạy song song với git worktrees](https://code.claude.com/docs/en/common-workflows), [Subagents](https://code.claude.com/docs/en/sub-agents)
- Git: [git worktree](https://git-scm.com/docs/git-worktree)
