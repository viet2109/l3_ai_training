# 🔌 Tool Calling & MCP — cho model "tay chân" an toàn

Không có tool, model chỉ **nói**. Có tool, model **đề xuất hành động** và chương trình của bạn **thực thi**: tra Jira, đọc DB, chạy test. Ở L3+, bạn phải tự thiết kế được tool, nối hệ thống qua **MCP**, và biết **chặn** những lời gọi không được phép.

:::analogy Hình dung: bác sĩ và y tá
Bác sĩ (model) **ghi chỉ định**: "xét nghiệm máu, mã XN-12". Y tá (host/chương trình của bạn) **kiểm tra chỉ định có hợp lệ không**, có đúng thẩm quyền không, rồi mới thực hiện và **trả kết quả** về cho bác sĩ đọc. Bác sĩ không tự cầm kim. Model cũng **không bao giờ tự chạy tool**: nó chỉ yêu cầu, còn quyền quyết định thuộc về code.
:::

![Chu trình tool calling: model đề xuất tool_use, host kiểm tra và thực thi, trả tool_result](assets/img/tool-calling.svg "Model đề xuất, host kiểm tra quyền, validate rồi thực thi; kết quả tool là dữ liệu không tin cậy")

## Học xong bạn làm được gì

- Giải thích và lập trình được chu trình **tool_use → tool_result**, xử lý lỗi bằng `is_error`.
- Thiết kế **tool schema** dễ dùng cho model: tên, mô tả, input có kiểu, lỗi hành động được.
- Giải thích **kiến trúc MCP** (host/client/server, primitives, transports) và tự chạy một **MCP server**.
- Áp dụng **least privilege**: tách tool đọc/ghi, quy tắc allow/ask/deny, chứng minh một lời gọi trái phép **bị từ chối**.

## Mức độ yêu cầu

{{tierlegend}}

:::must Thiếu một mục là chưa qua CP3
- [ ] 📖 Giải thích chu trình **tool_use → tool_result**: model đề xuất, **host** validate và thực thi; `stop_reason: "tool_use"`. `T01`
- [ ] 🛠️ Thiết kế tool schema: **tên rõ**, **mô tả** (làm gì, khi nào dùng, trả về gì), input **có kiểu/enum/required**. `T01`
- [ ] 🛠️ Lỗi tool trả về dạng **`is_error` kèm lý do + gợi ý sửa**, không làm sập vòng lặp. `T01`
- [ ] 📖 Giải thích **MCP**: host / client / server; tools / resources / prompts; transport **stdio** (local) và **Streamable HTTP** (remote). `T02`
- [ ] 🛠️ **Chạy một MCP server** và kết nối vào AI tool của bạn, gọi được tool. `T02`
- [ ] 📖 **Least privilege**: tách tool đọc và ghi; quy tắc **allow / ask / deny** trong host. `T03`
:::

:::should Biết là vững L3+
- [ ] 📖 `tool_choice` (auto / any / tool cụ thể / none) và lưu ý với model mới; **gọi tool song song**: trả mọi `tool_result` trong **một** message. `T01`
- [ ] 📖 **Strict schema**: tên tool lạ hoặc tham số sai bị chặn ngay ở tầng schema. `T01`
- [ ] 📖 MCP dùng **JSON-RPC 2.0**; **thương lượng capability** lúc `initialize`; client primitives: sampling, roots, elicitation. `T02`
- [ ] 🛠️ **Demo lời gọi bị từ chối** (tool ghi trên connector chỉ-đọc) và có **audit log**. `T03`
- [ ] 📖 Chính sách retry theo loại lỗi: tạm thời → backoff + jitter (tối đa 3); validation → `is_error`, model sửa 1–2 lần; auth → **không retry**, báo người.
- [ ] 📖 **Kết quả tool là dữ liệu không tin cậy** (nguồn indirect injection, xem [CP1](#/m/cp1)).
- [ ] 🛠️ Viết **threat model** ngắn cho một connector: tài sản, điểm vào, ranh giới tin cậy, ≥ 5 mối đe doạ, control và **bằng chứng**. `T03`
:::

:::could Cho người tiến nhanh
- [ ] 📖 **OAuth 2.1** cho MCP server remote; token gắn **audience**; **không token passthrough**; rủi ro **confused deputy**. `T03`
- [ ] 🛠️ Đo **độ chính xác chọn tool** trên ≥ 10 câu có nhãn (đúng tool + đúng tham số).
- [ ] 🛠️ Host **chặn lời gọi giống hệt lặp lại** vượt ngưỡng (chống vòng lặp).
- [ ] 📖 Khi nào dùng **resource** (dữ liệu để đọc, do ứng dụng chọn) thay vì **tool** (hành động do model chọn).
:::

## 1. Chu trình tool calling: model đề xuất, host quyết định

Bạn khai báo tool cho model bằng **tên + mô tả + JSON schema** của input:

```json title="Khai báo tool (Messages API)"
{
  "name": "get_story",
  "description": "Lấy chi tiết một user story theo ID (ví dụ US-102): tiêu đề, mô tả, acceptance criteria, trạng thái. Dùng khi cần nội dung story để phân tích hoặc viết test. Nếu chưa biết ID, dùng search_stories trước.",
  "input_schema": {
    "type": "object",
    "properties": {
      "story_id": { "type": "string", "pattern": "^US-\\d{3}$", "description": "ID dạng US-123" }
    },
    "required": ["story_id"],
    "additionalProperties": false
  },
  "strict": true
}
```

Khi cần, model **dừng lại** với `stop_reason: "tool_use"` và đưa ra lời gọi:

```json title="Model trả về"
{
  "stop_reason": "tool_use",
  "content": [
    { "type": "text", "text": "Tôi sẽ lấy nội dung story US-102." },
    { "type": "tool_use", "id": "toolu_01A", "name": "get_story", "input": { "story_id": "US-102" } }
  ]
}
```

Chương trình của bạn **kiểm tra quyền, validate input, thực thi**, rồi gửi kết quả trong lượt `user` tiếp theo, ghép bằng `tool_use_id`:

```json title="Host gửi lại kết quả"
{
  "role": "user",
  "content": [
    { "type": "tool_result", "tool_use_id": "toolu_01A", "content": "{\"id\":\"US-102\",\"title\":\"Đặt lại mật khẩu qua email\",\"status\":\"Ready\"}" }
  ]
}
```

:::key Ba điều phải nhớ
1. **Model không chạy tool.** Nó chỉ yêu cầu. Mọi kiểm tra quyền, validate, thực thi nằm trong **code của bạn**.
2. Gửi lại **toàn bộ** `content` của model (cả text lẫn `tool_use`) vào lịch sử, sau đó mới thêm `tool_result`.
3. Model gọi **nhiều tool song song** → trả **tất cả** `tool_result` trong **một** message `user`.
:::

### tool_choice

| Giá trị | Ý nghĩa | Khi nào |
|---|---|---|
| `auto` (mặc định) | Model tự quyết có gọi tool hay không | Hầu hết trường hợp |
| `any` | Bắt buộc gọi một tool nào đó | Luồng cố định cần output có cấu trúc |
| `{"type":"tool","name":...}` | Bắt buộc gọi đúng tool này | Trích xuất theo schema của tool |
| `none` | Không được gọi tool | Bước tổng hợp cuối |

:::note Lưu ý với model mới
Một số model đời mới **không cho phép ép** `any`/tool cụ thể (trả lỗi 400). Cách làm thay thế: `auto` + mô tả tool rõ ràng + `strict: true`, hoặc dùng **structured outputs**. Luôn kiểm tra tài liệu của model bạn dùng.
:::

## 2. Thiết kế tool cho model dùng

> "Tool là API của agent: thiết kế cho **sự dễ dùng của model**, enforce quyền ở **phía server**, và coi mọi response là **input không tin cậy**." (roadmap, góc nhìn architect)

| ❌ Tool khó dùng | ✅ Tool dễ dùng |
|---|---|
| `query(sql: string)`: model tự viết SQL vào DB | `search_stories(keyword, status?, limit≤20)`: đúng nghiệp vụ, có giới hạn |
| Mô tả: "Lấy dữ liệu" | Mô tả: làm gì, **khi nào dùng**, trả về gì, lỗi thường gặp |
| Trả về 5.000 dòng JSON thô | Trả về **gọn**, đúng trường cần, có phân trang |
| Lỗi: `Error 500` | Lỗi: `NOT_FOUND: Không có US-999. Gọi search_stories để tìm ID đúng.` |
| `manage_story(action, ...)` làm cả đọc, sửa, xoá | Tách `get_story` (đọc) và `update_story_status` (ghi, cần duyệt) |

:::tip Ít mà chất
Model chọn tool dựa trên **tên + mô tả**, giống cách agent chọn skill. 5 tool rõ ràng tốt hơn 30 tool chồng chéo. Hai tool có mô tả giống nhau thì model sẽ chọn nhầm.
:::

## 3. Lỗi và retry: mỗi loại lỗi một cách xử lý

```json title="Trả lỗi cho model tự sửa (không throw làm sập vòng lặp)"
{ "type": "tool_result", "tool_use_id": "toolu_01B", "is_error": true,
  "content": "INVALID_ARGUMENT: status phải là một trong [Draft, Ready, Done]. Bạn đã gửi 'finished'." }
```

| Loại lỗi | Ví dụ | Cách xử lý |
|---|---|---|
| **Tạm thời** | 429, 529, 5xx, timeout | Retry với **exponential backoff + jitter**, tôn trọng `retry-after`, **tối đa 3** lần |
| **Validation** | Sai tham số, ID không tồn tại | Trả `is_error` + lý do; model sửa **1–2 lần** |
| **Quyền / xác thực** | 401, 403, token hết hạn | **Không retry.** Dừng và báo người dùng/quản trị |
| **Lặp vô ích** | Gọi y hệt lời gọi trước 3 lần liên tiếp | Host **chặn** và trả lỗi giải thích |

## 4. MCP: một chuẩn cắm cho mọi công cụ

Trước MCP: **N ứng dụng AI × M hệ thống** = N×M bộ tích hợp tự viết. Với MCP: mỗi hệ thống viết **một MCP server**, mỗi ứng dụng AI là **một MCP host**, tổng cộng **N + M**. Giống cổng USB-C: một chuẩn cắm cho mọi thiết bị.

![Kiến trúc MCP: host chứa nhiều client, mỗi client nối một server qua stdio hoặc Streamable HTTP](assets/img/mcp-architecture.svg "Host (VD: Claude Code) → mỗi server một client → server phơi tools/resources/prompts")

| Vai trò | Là gì | Ví dụ |
|---|---|---|
| **Host** | Ứng dụng AI người dùng tương tác, quản lý quyền | Claude Code, Claude Desktop, VS Code |
| **Client** | Kết nối 1–1 từ host tới một server | Host tạo 1 client cho mỗi server |
| **Server** | Chương trình phơi năng lực của một hệ thống | `story-tracker`, Jira, GitHub, Postgres |

| Primitive | Phía | Ai điều khiển | Ví dụ |
|---|---|---|---|
| **Tools** | Server | **Model** chọn gọi | `get_story`, `update_story_status` |
| **Resources** | Server | **Ứng dụng/người dùng** chọn đưa vào ngữ cảnh | `story://US-102`, file schema |
| **Prompts** | Server | **Người dùng** chọn (template) | `/review-story` |
| **Sampling** | Client | Server nhờ LLM của host sinh văn bản | Server cần tóm tắt nội dung |
| **Roots** | Client | Host cho server biết phạm vi thư mục được phép | Chỉ `./workspace` |
| **Elicitation** | Client | Server hỏi thêm thông tin người dùng | "Chọn project nào?" |

**Transports:** `stdio` cho server **chạy local** như một tiến trình con (đơn giản, phù hợp chương trình này), **Streamable HTTP** cho server **remote** (cần xác thực, thường là OAuth 2.1).

```json title="Bên dưới là JSON-RPC 2.0"
→ {"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"…","capabilities":{…},"clientInfo":{…}}}
← {"jsonrpc":"2.0","id":1,"result":{"capabilities":{"tools":{},"resources":{}},"serverInfo":{"name":"story-tracker"}}}
→ {"jsonrpc":"2.0","id":2,"method":"tools/list"}
→ {"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"get_story","arguments":{"story_id":"US-102"}}}
← {"jsonrpc":"2.0","id":3,"result":{"content":[{"type":"text","text":"{…}"}],"isError":false}}
```

## 5. Quyền: đọc thì dễ, ghi phải xin

```json title=".claude/settings.json: quy tắc quyền trong Claude Code"
{
  "permissions": {
    "allow": ["mcp__story-tracker__search_stories", "mcp__story-tracker__get_story"],
    "ask":   ["mcp__story-tracker__update_story_status"],
    "deny":  ["mcp__story-tracker__delete_story"]
  }
}
```

- **Allow**: chạy luôn (đọc, vô hại). **Ask**: hỏi người dùng mỗi lần (ghi, có thể đảo ngược). **Deny**: cấm hẳn. Khi xung đột thì `deny` thắng `ask`, `ask` thắng `allow`.
- Nhưng quyền trong host **chưa đủ**: **server phải tự kiểm tra quyền** (connector chỉ-đọc từ chối lệnh xoá dù ai gọi).
- **Không để credential lọt vào trace/log/ngữ cảnh.** Token nằm trong biến môi trường của server, không nằm trong prompt.

:::details 🟢 Mở rộng: OAuth 2.1, token passthrough, confused deputy
- **OAuth 2.1**: MCP server remote đóng vai *resource server*, chỉ nhận token **cấp cho chính nó** (kiểm tra *audience*).
- **Không token passthrough**: server **không được** nhận token của client rồi chuyển thẳng cho API phía sau. Làm vậy sẽ phá vỡ kiểm soát, audit và giới hạn quyền.
- **Confused deputy**: server proxy dùng *một* client ID chung với hệ thống bên thứ ba có thể bị lừa cấp quyền cho kẻ tấn công. Cách phòng: xin đồng ý (consent) **cho từng client**.
:::

:::details Dùng Antigravity (Gemini): kết nối MCP và đặt quyền
**Kết nối.** Server giữ nguyên, chỉ khác file cấu hình. Script của lab tạo sẵn với đường dẫn đúng trên máy bạn:

```sh title="Trong thư mục labs/"
npm run antigravity -- mcp      # tạo .agents/mcp_config.json ở gốc repo
```

Mở phiên `agy` mới ở gốc repo, gõ `/mcp`: `story-tracker` phải ở trạng thái *connected*.

**Quyền.** Cũng là allow / ask / deny với thứ tự ưu tiên **deny > ask > allow**, nhưng cú pháp là `mcp(server/tool)`:

```json title="~/.gemini/antigravity-cli/settings.json (gộp vào file đang có)"
{
  "permissions": {
    "allow": ["mcp(story-tracker/search_stories)", "mcp(story-tracker/get_story)"],
    "ask":   ["mcp(story-tracker/update_story_status)"],
    "deny":  ["mcp(story-tracker/delete_story)"]
  }
}
```

- File này áp dụng cho **mọi dự án** trên máy, không đi theo repo. Muốn cả nhóm có cùng lớp chặn thì đặt trong **server** (như lab này) hoặc hook.
- Tool MCP chưa có luật thì Antigravity **hỏi** trước khi gọi.
- **Trên Windows**, luật cho lệnh shell phải khớp **cả dòng lệnh**: `command(git push)` không khớp `git push origin main`. Dùng regex: `command(regex:git push( .*)?)`.

Nguồn: [Antigravity: MCP](https://antigravity.google/docs/mcp/), [Permissions](https://antigravity.google/docs/permissions/)
:::

## 6. Threat model: nghĩ như kẻ tấn công trong 20 phút

**Threat model** trả lời 4 câu hỏi về một connector: *ta đang bảo vệ cái gì, ai có thể phá, phá bằng đường nào, và cái gì chặn họ lại?* Không cần tài liệu dài; một bảng là đủ, miễn mỗi dòng có **control nằm trong code** và **bằng chứng**.

1. **Tài sản**: dữ liệu story, quyền đổi trạng thái, token của hệ thống phía sau, tính toàn vẹn của audit log.
2. **Ranh giới tin cậy**: *người dùng → host → model → MCP server → hệ thống phía sau*. Mỗi mũi tên là một chỗ phải kiểm tra lại, vì bên nhận **không được tin** bên gửi.
3. **Mối đe doạ**: đi qua từng ranh giới và hỏi "nếu bên này nói dối hoặc bị lừa thì sao?".
4. **Control + bằng chứng**: chặn bằng gì, ở đâu, test nào chứng minh.

| Mối đe doạ | Đường tấn công | Control (ở đâu) | Bằng chứng |
|---|---|---|---|
| Model bị lừa đổi trạng thái story | Câu lệnh cài trong nội dung story (indirect injection) | Host **hỏi** trước khi ghi; server chỉ-đọc từ chối | Test "bị SERVER từ chối" PASS |
| Vượt quyền do host cấu hình sai | Người dùng đặt nhầm tool ghi vào `allow` | **Server tự kiểm tra quyền** (`STORY_TRACKER_MODE`) | `PERMISSION_DENIED` trong `audit.log` |
| Lộ token | Token bị in ra log hoặc trả về trong thông báo lỗi | Token chỉ ở biến môi trường của server; lỗi trả mã ngắn gọn | Test "audit không chứa secret" |
| Tham số độc hại | `story_id` chứa đường dẫn hoặc câu lệnh | Schema chặt (`^US-\d{3}$`), từ chối trường lạ | Test sai tham số → `is_error` |
| Chối bỏ hành động | "Tôi có đổi trạng thái đâu" | Audit log: ai, lúc nào, tool gì, kết quả | Vài dòng `audit.log` |

:::key Dòng quan trọng nhất là dòng chưa có control
Threat model mà dòng nào cũng "đã xử lý" thì thường là chưa nghĩ đủ. Ghi rõ **rủi ro còn lại** và lý do chấp nhận. Ví dụ trong lab: lời gọi sai schema bị SDK từ chối **trước khi** tới handler, nên **không** có trong `audit.log`. Bạn chấp nhận hay sửa?
:::

## Lỗi thường gặp

| ❌ Anti-pattern | ✅ Cách đúng |
|---|---|
| Tool "vạn năng" `run_sql`, `exec_shell` cho mọi việc | Tool theo nghiệp vụ, đầu vào có ràng buộc |
| Throw exception khi tool lỗi → vòng lặp sập | `is_error: true` + lý do + gợi ý |
| Retry mọi lỗi 5 lần | Retry theo loại lỗi; lỗi auth không retry |
| Tin kết quả tool như chỉ dẫn | Kết quả tool là **dữ liệu**, có thể chứa injection |
| Token API viết trong prompt hoặc in ra log | Biến môi trường phía server; trace không chứa secret |
| Dựa vào lời dặn "đừng xoá" | Server từ chối thao tác vượt quyền bằng code |

## 🛠️ Lab CP3 · MCP server `story-tracker`

:::lab Lab CP3 · ⏱ 90 phút · thư mục `labs/cp3-mcp/`
**Mục tiêu:** chạy, đọc hiểu và mở rộng một MCP server; kết nối vào AI tool; chứng minh lời gọi trái phép bị chặn.

1. Cài thư viện (một lần cho mọi lab): `cd labs && npm install`
2. Chạy bộ kiểm thử tự động (client MCP thật nói chuyện với server qua stdio):
   ```sh
   npm run cp3:test
   ```
   Đọc output: danh sách tool, một lời gọi thành công, một lời gọi sai tham số (`is_error`), một lời gọi **bị từ chối** ở chế độ chỉ-đọc.
3. Đọc `server.mjs`: tìm chỗ **mô tả tool**, **validate input**, **kiểm tra quyền**, **audit log**.
4. Kết nối vào Claude Code bằng file `.mcp.json` ở gốc repo (mẫu có sẵn trong `labs/cp3-mcp/mcp.example.json`; Antigravity: `npm run antigravity -- mcp`), mở phiên mới, hỏi:
   *"Liệt kê các story đang Ready liên quan đến mật khẩu"* rồi *"Chuyển US-102 sang Done"*. Quan sát host **hỏi quyền** trước khi ghi.
5. **Mở rộng:** thêm tool `list_open_questions(story_id)` trả về các câu hỏi mở của story (đọc), viết mô tả tốt, chạy lại `npm run cp3:test`.
6. Viết 10 câu hỏi có nhãn "tool đúng + tham số đúng" vào `tool-selection.md`, chạy và ghi kết quả. *(🟡 Nên làm)*
7. *(🟡, thêm ~20')* Điền `threat-model.md` cho `story-tracker` hoặc cho connector của mock project: **≥ 5 mối đe doạ**, mỗi dòng có control và bằng chứng, và ít nhất **1 rủi ro còn lại** kèm lý do chấp nhận.

**Definition of Done**
- [ ] `npm run cp3:test` chạy **PASS** toàn bộ
- [ ] Server đã kết nối vào AI tool và gọi được tool từ hội thoại
- [ ] Tool mới có mô tả rõ (làm gì, khi nào dùng, trả về gì) và lỗi `is_error` hành động được
- [ ] Chứng minh được **lời gọi ghi bị từ chối** ở chế độ chỉ-đọc (ảnh chụp hoặc log)
- [ ] Không có token/secret nào trong code hay log
- [ ] *(🟡)* `threat-model.md` có ≥ 5 mối đe doạ kèm bằng chứng + ≥ 1 rủi ro còn lại

**Evidence nộp mentor:** ảnh `npm run cp3:test`, ảnh hội thoại có tool call + hỏi quyền, file `audit.log` (vài dòng).
:::

## Áp dụng vào mock project

- Liệt kê **hệ thống ngoài** mà project cần đọc/ghi (Jira giả lập, file, DB, API…), rồi thiết kế **2–4 tool** đúng nghiệp vụ.
- Đánh dấu tool nào **đọc** (allow), tool nào **ghi** (ask), thao tác nào **cấm** (deny), và **server tự kiểm tra quyền**.
- Không có hệ thống thật? Giả lập bằng file JSON như `story-tracker`. Mentor đánh giá **thiết kế và kiểm soát**, không đánh giá quy mô.

## Tự kiểm tra

{{quiz}}

## Câu hỏi checkpoint với mentor

{{interview}}

## Cổng checkpoint CP3

:::gate Hoàn tất cả 3 mục để qua CP3
- [ ] Quiz CP3 đạt **≥ 80% câu 🔴 Bắt buộc**
- [ ] Đã nộp **evidence lab** (test PASS, hội thoại có tool call, lời gọi bị từ chối)
- [ ] **Mentor đã xác nhận** sau buổi hỏi đáp
:::

## Đọc thêm

- Roadmap chính thức: [3 · Tool Calling, MCP](https://roadmap-knowledge-flow.vercel.app/#roadmap-m3)
- Anthropic: [Tool use overview](https://docs.claude.com/en/docs/agents-and-tools/tool-use/overview), [Writing tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents)
- MCP: [Giới thiệu](https://modelcontextprotocol.io/docs/getting-started/intro), [Kiến trúc](https://modelcontextprotocol.io/docs/learn/architecture), [Security best practices](https://modelcontextprotocol.io/specification/latest/basic/security_best_practices)
- OWASP: [Threat Modeling](https://owasp.org/www-community/Threat_Modeling)
- Claude Code: [Kết nối MCP](https://code.claude.com/docs/en/mcp), [Permissions](https://code.claude.com/docs/en/iam)
