## Mục tiêu
Viết test case **negative và giá trị biên** cho story {{STORY_ID}}.

## Phạm vi / NGOÀI phạm vi
- Trong: mỗi AC của {{STORY_ID}} có ít nhất 1 case negative hoặc boundary.
- Ngoài: case positive, case bảo mật chuyên sâu. KHÔNG giao việc tiếp cho agent khác.

## Input
- Story + AC: labs/shared/stories.json ({{STORY_ID}})
- Kỹ thuật thiết kế test: labs/cp2-skill/testcase-writer/references/test-design.md

## Tool được phép
Read (chỉ đọc).

## Định dạng đầu ra
JSON: {"status": "done|blocked", "cases": [<test case đúng schema, type = negative|boundary>],
"claims": [{"claim": "...", "evidence": "nguồn: file/ID AC hoặc trích dẫn"}], "open_questions": []}

## Ngân sách
Tối đa 20 lượt tool / 15 phút.

## Điều kiện dừng
Xong khi mọi AC có case negative/biên. Hết ngân sách → status = "blocked" + lý do.
