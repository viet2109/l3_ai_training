# 🔗 Tài liệu & công cụ

## Roadmap chính thức (v1.1)

| Trang | Nội dung |
|---|---|
| [Tổng quan roadmap](https://roadmap-knowledge-flow.vercel.app/#roadmap-overview) | Trình tự L2c → 9 checkpoint |
| [1 · Prompting](https://roadmap-knowledge-flow.vercel.app/#roadmap-m1) · [2 · Skill](https://roadmap-knowledge-flow.vercel.app/#roadmap-m2) · [3 · Tool Calling, MCP](https://roadmap-knowledge-flow.vercel.app/#roadmap-m3) | Building blocks |
| [4 · Agent](https://roadmap-knowledge-flow.vercel.app/#roadmap-m4) · [5 · Multi-agent](https://roadmap-knowledge-flow.vercel.app/#roadmap-m5) · [6 · Orchestrator](https://roadmap-knowledge-flow.vercel.app/#roadmap-m6) · [7 · Workflow](https://roadmap-knowledge-flow.vercel.app/#roadmap-m7) | Runtime patterns |
| [8 · Harness](https://roadmap-knowledge-flow.vercel.app/#roadmap-m8) · [9 · RAG](https://roadmap-knowledge-flow.vercel.app/#roadmap-m9) | Infrastructure & building block |
| [Gateway standard](https://roadmap-knowledge-flow.vercel.app/#roadmap-x1) · [Pattern chooser](https://roadmap-knowledge-flow.vercel.app/#roadmap-x2) · [Kiến trúc end-to-end](https://roadmap-knowledge-flow.vercel.app/#roadmap-x3) | Trang tổng hợp |

Roadmap còn có các bộ **cheatsheet** chuyên sâu (AI agents, RAG, prompt engineering): mở từ trang tổng quan.

## Anthropic: bài viết nền tảng

- [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents): 5 pattern, workflow vs agent (CP4, CP6, CP7)
- [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) (CP4)
- [Writing effective tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents) (CP3)
- [How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) (CP5, CP6)
- [Equipping agents for the real world with Agent Skills](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills) (CP2)
- [Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval) (CP9)

## Tài liệu kỹ thuật

| Chủ đề | Link |
|---|---|
| Prompt engineering | [Overview](https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview) · [XML tags](https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/use-xml-tags) · [Long context tips](https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/long-context-tips) |
| Agent Skills | [Overview](https://docs.claude.com/en/docs/agents-and-tools/agent-skills/overview) · [Best practices](https://docs.claude.com/en/docs/agents-and-tools/agent-skills/best-practices) · [Đặc tả mở](https://agentskills.io) · [Skill mẫu](https://github.com/anthropics/skills) |
| Tool use | [Tool use overview](https://docs.claude.com/en/docs/agents-and-tools/tool-use/overview) · [Stop reasons](https://docs.claude.com/en/api/handling-stop-reasons) |
| MCP | [Giới thiệu](https://modelcontextprotocol.io/docs/getting-started/intro) · [Kiến trúc](https://modelcontextprotocol.io/docs/learn/architecture) · [Security best practices](https://modelcontextprotocol.io/specification/latest/basic/security_best_practices) · [TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) |
| Claude Code | [Tổng quan](https://code.claude.com/docs/en/overview) · [Skills](https://code.claude.com/docs/en/skills) · [Subagents](https://code.claude.com/docs/en/sub-agents) · [Hooks](https://code.claude.com/docs/en/hooks) · [MCP](https://code.claude.com/docs/en/mcp) · [Settings](https://code.claude.com/docs/en/settings) |
| Claude Agent SDK | [Overview](https://code.claude.com/docs/en/agent-sdk/overview) |
| Google Antigravity (Gemini) | [Cài đặt](https://antigravity.google/docs/getting-started/?tab=cli) · [Skills](https://antigravity.google/docs/skills/) · [Subagents](https://antigravity.google/docs/subagents/) · [Hooks](https://antigravity.google/docs/hooks/) · [MCP](https://antigravity.google/docs/mcp/) · [Permissions](https://antigravity.google/docs/permissions/) |
| Bảo mật LLM | [OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/) · [The lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/) |

## Lệnh lab hay dùng

Chạy trong thư mục `labs/` (sau `npm install`):

| Lệnh | Làm gì |
|---|---|
| `npm run check` | Kiểm tra môi trường + chạy thử nhanh mọi lab |
| `node cp1-prompt/validate.mjs cp1-prompt/outputs/v2` | Validate output JSON của prompt (CP1) |
| `node cp2-skill/check-skill.mjs <thư-mục-skill>` | Lint một skill folder (CP2) |
| `npm run cp3:test` | Client MCP thật kiểm thử server `story-tracker` (CP3) |
| `npm run cp4 -- --scenario <tên>` · `npm run cp4:all` | Agent loop với FakeModel: happy, loop, lazy, bad-args, hallucinated-tool, truncated, refusal, oscillate (CP4) |
| `npm run cp4:eval [-- --k 10 --seed 7]` | Chạy agent nhiều lần, tính pass@k / pass^k, dùng làm cổng phát hành (CP4) |
| `npm run cp5 -- --story US-102` | Fan-out 3 worker + hợp nhất (CP5) |
| `npm run cp6 -- --story US-102 [--inject timeout] [--budget-steps 5]` | Router + evaluator + circuit breaker (CP6) |
| `npm run cp7 [-- --kill-switch] [-- --flaky 0.5]` | Workflow 10 story: gate, human queue, DLQ (CP7) |
| `npm run cp7:compare` · `npm run cp7:cost` | So chất lượng/chi phí/độ trễ của 3 kiểu workflow · báo cáo chi phí mỗi việc và SLO (CP7) |
| `npm run cp8:test [-- --harness antigravity]` | Kiểm thử các hook, giả làm Claude Code hoặc Antigravity (CP8) |
| `npm run antigravity -- mcp` · `npm run antigravity -- hooks` | Tạo cấu hình MCP (CP3) / hook (CP8) cho Antigravity |
| `npm run cp9 -- ask "câu hỏi"` · `npm run cp9:eval` | RAG mini + đánh giá (CP9) |

Chạy với Claude API thật (tuỳ chọn, tốn phí, xem [Tuần 0](#/p/setup)): CP1 `node run.mjs --prompt prompt.v2.md --out outputs/v2` (trong `cp1-prompt/`), CP4 `npm run cp4 -- --backend claude`, CP9 `npm run cp9 -- ask "…" --backend claude`. CP5–CP8 chỉ chạy offline: mục tiêu là thấy cơ chế (fan-out, evaluator, retry, hook), không phải chất lượng model.

## Công cụ

- [Node.js LTS](https://nodejs.org/) · [Git](https://git-scm.com/) · [VS Code](https://code.visualstudio.com/)
- [Claude Code](https://code.claude.com/docs/en/setup) · [Anthropic CLI (`ant`)](https://github.com/anthropics/anthropic-cli)
- [MCP Inspector](https://github.com/modelcontextprotocol/inspector): công cụ trực quan để thử MCP server
