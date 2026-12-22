# 📚 RAG — trả lời bằng bằng chứng, biết nói "không tìm thấy"

Model chỉ biết những gì có trong dữ liệu huấn luyện: không biết chính sách nội bộ của công ty bạn, không biết tài liệu sửa tuần trước. **RAG** (Retrieval-Augmented Generation) cho model **làm bài thi mở sách**: tìm đúng đoạn tài liệu liên quan, đưa vào prompt, trả lời **dựa trên đoạn đó** và **trích dẫn** để người khác kiểm tra được. CP9 ở mức **hiểu + chạy được bản mini**.

:::analogy Hình dung: thủ thư giỏi
Bạn hỏi thủ thư: "Link đặt lại mật khẩu có hiệu lực bao lâu?". Một thủ thư giỏi **không** đẩy cho bạn cả kệ sách (đó không phải RAG). Họ tìm **đúng trang**, đánh dấu **đúng đoạn**, trả lời "30 phút, theo *Chính sách mật khẩu*, mục 2". Không có trong sách thì họ nói thẳng **"thư viện không có tài liệu này"** chứ không bịa.
:::

![Pipeline RAG: chuẩn bị tài liệu, truy xuất top-k, prompt bổ sung, trả lời có trích dẫn hoặc từ chối](assets/img/rag-pipeline.svg "Chất lượng câu trả lời không bao giờ tốt hơn chất lượng phần được truy xuất")

## Học xong bạn làm được gì

- Định nghĩa RAG là quy trình **truy xuất → bổ sung → sinh câu trả lời có trích dẫn**, không phải "nơi để PDF".
- Dùng đúng thuật ngữ: corpus, chunk, embedding, index, retriever, top-k, reranker, grounding, abstain.
- Phân biệt **classic RAG** và **agentic RAG**; biết RAG nằm ở đâu trong **skill** và **agent**.
- Chạy một RAG mini có trích dẫn + từ chối khi không có dữ liệu, và **đo** nó.

## Mức độ yêu cầu

{{tierlegend}}

:::must Thiếu một mục là chưa qua CP9
- [ ] 📖 RAG = **truy xuất** đoạn tài liệu liên quan → **bổ sung** vào prompt → **sinh** câu trả lời dựa trên các đoạn đó, **có trích dẫn**. Gửi cả kho tài liệu **không phải** RAG. `R01`
- [ ] 📖 **Hiểu lầm phổ biến**: "RAG là nơi lưu PDF và quy định". Kho chỉ là corpus; quy tắc **bắt buộc** (bảo mật, coding standard, format) phải nằm ở **system prompt / CLAUDE.md / SKILL.md / code**, vì truy xuất có thể bỏ sót.
- [ ] 📖 Thuật ngữ: **corpus, chunk, embedding, index, retriever, top-k, reranker, augmented prompt, grounding/citation, abstain**.
- [ ] 📖 **Classic RAG** (code luôn truy xuất 1 lần) và **agentic RAG** (agent gọi tool search khi cần, có thể tìm lại): khi nào dùng cái nào.
- [ ] 🛠️ Chạy RAG mini: câu hỏi → top-k đoạn có nguồn → trả lời có **trích dẫn**; câu hỏi không có trong tài liệu → **abstain**. `R01` `R02`
:::

:::should Biết là vững L3+
- [ ] 📖 **Chunking**: kích thước, overlap, cắt theo cấu trúc (heading); mỗi chunk giữ **nguồn** (doc ID, mục). `R01`
- [ ] 📖 **Hybrid search** (BM25 từ khoá + embedding ngữ nghĩa), **reranking**, **metadata filter**. `R01`
- [ ] 🛠️ **Đánh giá tách đôi**: truy xuất (recall@k, precision@k, MRR) và sinh câu trả lời (faithfulness, citation accuracy, abstention). `R02`
- [ ] 🛠️ Bộ eval có **≥ 10% câu không có đáp án** trong tài liệu (để đo khả năng abstain).
- [ ] 📖 RAG trong **skill** (`references/` hoặc `scripts/search`) và trong **agent** (tool `search_docs(query, top_k)`).
:::

:::could Cho người tiến nhanh
- [ ] 📖 **Contextual retrieval**: thêm ngữ cảnh tài liệu vào từng chunk trước khi index.
- [ ] 🛠️ Thay BM25 bằng **embedding + vector index** thật, so sánh recall@k.
- [ ] 📖 Lọc theo **quyền truy cập** (người dùng chỉ được truy xuất tài liệu họ được xem).
- [ ] 📖 Small-to-big, GraphRAG, query rewriting: khi nào cần.
:::

## 1. RAG là quy trình, không phải nơi lưu trữ

| ❌ Hiểu lầm | ✅ Thực tế |
|---|---|
| "Chúng tôi có RAG: toàn bộ PDF nằm trên SharePoint" | Đó mới là **corpus**. Thành RAG khi **mỗi câu hỏi** truy xuất đúng đoạn và trả lời **từ đoạn đó, có trích dẫn** |
| "Đưa coding standard vào RAG để agent tuân thủ" | Quy tắc **bắt buộc** đặt ở CLAUDE.md / SKILL.md / hook. Truy xuất có thể **bỏ sót** chunk |
| "Dán cả 300 trang vào prompt cho chắc" | Tốn kém, loãng chú ý; không trích dẫn được chính xác |

:::key Câu cần nhớ
**Chất lượng câu trả lời không bao giờ tốt hơn chất lượng phần được truy xuất.** Phần lớn công sức làm RAG nằm ở **tài liệu tốt, chunk tốt, tìm kiếm tốt**, không phải ở prompt.
:::

## 2. Thuật ngữ trong một bảng

| Thuật ngữ | Nghĩa | Ví dụ trong lab |
|---|---|---|
| **Corpus** | Tập tài liệu **được phép** tìm kiếm | `labs/shared/docs/*.md` |
| **Chunk** | Mảnh nhỏ của tài liệu, **kèm ID nguồn** | `chinh-sach-mat-khau#2` |
| **Embedding** | Vector số biểu diễn **ý nghĩa** của chunk | *(lab dùng BM25, chưa cần)* |
| **Index** | Kho tìm kiếm: vector (ý nghĩa) hoặc từ khoá (chính xác từng chữ) | Chỉ mục BM25 trong bộ nhớ |
| **Retriever** | Nhận câu hỏi, trả về các chunk tốt nhất | Hàm `retrieve(index, query, { k })` trong `rag.mjs` |
| **Top-k** | Số chunk trả về | `k = 3` |
| **Reranker** | Bước tuỳ chọn, xếp hạng lại chunk | *(mở rộng)* |
| **Augmented prompt** | Câu hỏi + các chunk truy xuất được | Prompt có thẻ `<documents>` |
| **Grounding / citation** | Trả lời **chỉ** dựa trên chunk, **ghi tên** chunk hỗ trợ | `[chinh-sach-mat-khau#2]` |
| **Abstain** | "Không tìm thấy trong tài liệu" thay vì đoán | Điểm thấp dưới ngưỡng → từ chối |

```prompt title="Augmented prompt (classic RAG)"
<documents>
<doc id="chinh-sach-mat-khau#2">Link đặt lại mật khẩu có hiệu lực 30 phút và chỉ dùng được một lần...</doc>
<doc id="faq-tai-khoan#4">Sau 5 lần nhập sai liên tiếp, tài khoản bị khoá tạm 15 phút...</doc>
</documents>

<instructions>
Chỉ trả lời dựa trên <documents>. Sau mỗi ý, ghi nguồn dạng [doc-id].
Nếu tài liệu không chứa câu trả lời, trả lời đúng một câu: "Không tìm thấy trong tài liệu."
</instructions>

<question>Link đặt lại mật khẩu có hiệu lực bao lâu?</question>
```

## 3. Hai hình dạng: classic và agentic

| | **Classic RAG** (pipeline) | **Agentic RAG** (retrieval là tool) |
|---|---|---|
| Ai quyết định truy xuất | **Code**: luôn truy xuất 1 lần rồi gọi model | **Agent** gọi `search` khi cần, có thể **tìm lại** với truy vấn tốt hơn |
| Phù hợp | Hỏi đáp, workflow, câu hỏi dễ đoán | Điều tra, câu hỏi nhiều bước |
| Ưu điểm | Dễ đoán, rẻ, dễ đánh giá | Linh hoạt, xử lý câu hỏi phức tạp |

**Cùng ý tưởng trong skill và agent:**

- **Skill, corpus nhỏ**: tài liệu đặt trong `references/`; SKILL.md ghi "câu hỏi loại X thì đọc file Y".
- **Skill, corpus lớn hơn**: script `scripts/search_docs.mjs "từ khoá"` in ra top chunk kèm ID.
- **Agent**: tool tìm kiếm (tự viết hoặc MCP) `search_docs(query, top_k=3)` trả về `{id, text}`; agent tự quyết khi nào gọi.

## 4. Chunking và tìm kiếm (mức "nên biết")

- **Kích thước chunk**: quá to → loãng, tốn token; quá nhỏ → mất ngữ cảnh. Bắt đầu với vài trăm từ, **cắt theo heading** nếu tài liệu có cấu trúc, overlap 10–20%.
- **Giữ nguồn**: mỗi chunk mang doc ID + mục, để trích dẫn và kiểm tra lại được.
- **BM25 (từ khoá)** giỏi với mã lỗi, tên riêng, số hiệu ("ERR-504", "US-102"). **Embedding (ngữ nghĩa)** giỏi khi người hỏi dùng từ khác tài liệu ("quên pass" so với "đặt lại mật khẩu"). **Hybrid** kết hợp cả hai, rồi **rerank**.
- **Metadata filter**: chỉ tìm trong tài liệu đúng sản phẩm, đúng phiên bản, đúng **quyền** của người hỏi.

:::details 🟢 Mở rộng: bốn kỹ thuật khi truy xuất cơ bản chưa đủ tốt
Chỉ thêm khi eval chỉ ra đúng triệu chứng. Mỗi kỹ thuật đều tăng chi phí và số chỗ có thể hỏng.

| Kỹ thuật | Triệu chứng nó chữa | Ý tưởng | Giá phải trả |
|---|---|---|---|
| **Query rewriting** | Người hỏi viết tắt, dùng từ khác tài liệu, câu hỏi dựa vào câu trước | Viết lại câu hỏi cho rõ (hoặc thành vài biến thể) rồi mới tìm | Thêm 1 lời gọi model mỗi câu |
| **Contextual retrieval** | Chunk tách ra thì mất nghĩa ("Thời hạn là 30 phút": của cái gì?) | Thêm 1–2 câu ngữ cảnh tài liệu vào đầu mỗi chunk **trước khi index** | Tốn một lần lúc index |
| **Small-to-big** | Chunk nhỏ thì tìm trúng nhưng thiếu ý, chunk to thì tìm trượt | Tìm bằng chunk **nhỏ**, đưa cho model đoạn **cha** lớn hơn chứa nó | Prompt dài hơn |
| **GraphRAG** | Câu hỏi nối nhiều tài liệu ("những hệ thống nào bị ảnh hưởng nếu đổi luồng X?") | Trích thực thể + quan hệ thành **đồ thị**, tìm theo liên kết và bản tóm tắt cụm | Xây và cập nhật đồ thị tốn kém |

Thứ tự nên thử: sửa chunking → hybrid + rerank → query rewriting / contextual → small-to-big → GraphRAG. Phần lớn project nhỏ dừng ở hai bước đầu.
:::

## 5. Đo RAG: tách truy xuất và câu trả lời

| Đo cái gì | Chỉ số | Ý nghĩa |
|---|---|---|
| **Truy xuất** | **recall@k** | Trong top-k có chứa chunk đúng không? |
| | **precision@k** | Bao nhiêu phần trong top-k là liên quan? |
| | **MRR** | Chunk đúng đứng ở hạng mấy (càng cao càng tốt) |
| **Câu trả lời** | **Faithfulness / groundedness** | Mọi ý trong câu trả lời đều có trong chunk? |
| | **Citation accuracy** | Trích dẫn có trỏ đúng chunk hỗ trợ ý đó? |
| | **Answer relevance** | Có trả lời **đúng điều được hỏi** không? Câu đúng tài liệu mà lạc đề thì vẫn hỏng |
| | **Abstention** | Câu hỏi không có đáp án → có từ chối đúng không? |

:::example Ví dụ đọc kết quả eval
recall@3 = 0,92 nhưng faithfulness = 0,70 → **truy xuất tốt, phần sinh câu trả lời đang "chế"**: siết prompt (chỉ dùng tài liệu, trích nguồn từng ý). Ngược lại, recall@3 = 0,55 → sửa **chunking / tìm kiếm** trước, prompt có hay đến mấy cũng không cứu được.
:::

## Lỗi thường gặp

| ❌ Anti-pattern | ✅ Cách đúng |
|---|---|
| Gửi cả kho tài liệu vào prompt | Truy xuất top-k đoạn liên quan |
| Chunk không giữ nguồn | Mỗi chunk có doc ID + mục để trích dẫn |
| Không có câu hỏi "không có đáp án" trong eval | ≥ 10% câu không có đáp án, đo abstention |
| Chỉ đo câu trả lời cuối | Tách đo truy xuất và đo sinh câu trả lời |
| Quy tắc bắt buộc nằm trong RAG | Đặt ở system prompt / CLAUDE.md / SKILL.md / hook |
| Tin mọi tài liệu truy xuất được | Tài liệu cũng có thể chứa injection: vẫn là dữ liệu, không phải chỉ dẫn |

## 🛠️ Lab CP9 · RAG mini có trích dẫn và biết từ chối

:::lab Lab CP9 · ⏱ 60 phút · thư mục `labs/cp9-rag/`
**Mục tiêu:** thấy toàn bộ pipeline RAG chạy trên tài liệu tiếng Việt (BM25, không cần API), đo nó, và quyết định project của bạn có cần RAG không.

1. Hỏi vài câu và đọc kỹ output (top-k chunk, điểm số, câu trả lời có trích dẫn):
   ```sh
   npm run cp9 -- ask "Link đặt lại mật khẩu có hiệu lực bao lâu?"
   npm run cp9 -- ask "Nhập sai mật khẩu mấy lần thì bị khoá?"
   npm run cp9 -- ask "Công ty có hỗ trợ đăng nhập bằng vân tay không?"
   ```
   Câu cuối **không có** trong tài liệu: hệ thống phải **abstain**.
2. Chạy bộ đánh giá và đọc các chỉ số:
   ```sh
   npm run cp9:eval
   ```
3. Thử đổi `--k 1` và `--k 5`, rồi đổi ngưỡng `--min-score`; ghi recall@k / abstention thay đổi thế nào vào `observations.md`.
4. Thêm **2 câu hỏi** vào `eval-set.json` (1 câu có đáp án, 1 câu không), chạy lại eval.
5. *(🟢)* Có API: `npm run cp9 -- ask "…" --backend claude` để model viết câu trả lời có trích dẫn từ đúng các chunk đó.
6. Viết 3–5 dòng trong README mock project: **project có cần RAG không?** Nếu có thì classic hay agentic, corpus là gì; nếu không thì vì sao.

**Definition of Done**
- [ ] Giải thích được output của `ask`: chunk nào được chọn, vì sao, trích dẫn trỏ về đâu
- [ ] Câu hỏi ngoài tài liệu được **abstain**
- [ ] Chạy `cp9:eval`, đọc được recall@k, MRR, abstention; đã thêm 2 câu hỏi mới
- [ ] README project có đoạn "Có cần RAG không?" với lập luận

**Evidence nộp mentor:** ảnh `ask` (có trích dẫn + abstain) + ảnh `cp9:eval` + đoạn quyết định trong README.
:::

## Áp dụng vào mock project

- Không phải project nào cũng cần RAG. **Quyết định có lý do** quan trọng hơn việc cố nhét RAG vào.
- Nếu project cần tra cứu tài liệu (quy trình, chính sách, guideline), dùng **classic RAG** đơn giản như lab, hoặc đặt tài liệu trong `references/` của skill khi corpus nhỏ.

## Tự kiểm tra

{{quiz}}

## Câu hỏi checkpoint với mentor

{{interview}}

## Cổng checkpoint CP9

:::gate Hoàn tất cả 3 mục để qua CP9
- [ ] Quiz CP9 đạt **≥ 80% câu 🔴 Bắt buộc**
- [ ] Đã nộp **evidence lab** (ask có trích dẫn + abstain, eval, quyết định RAG)
- [ ] **Mentor đã xác nhận** sau buổi hỏi đáp
:::

## Đọc thêm

- Roadmap chính thức: [9 · RAG](https://roadmap-knowledge-flow.vercel.app/#roadmap-m9)
- Anthropic: [Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval)
- Claude Docs: [Giảm hallucination: trích dẫn trước, trả lời sau](https://docs.claude.com/en/docs/test-and-evaluate/strengthen-guardrails/reduce-hallucinations)
- [Okapi BM25 (Wikipedia)](https://en.wikipedia.org/wiki/Okapi_BM25)
