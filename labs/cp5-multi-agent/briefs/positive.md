## Mục tiêu
Viết test case **positive** (luồng chính thành công) cho story {{STORY_ID}}.

## Phạm vi / NGOÀI phạm vi
- Trong: mỗi AC của {{STORY_ID}} có ít nhất 1 case positive, dữ liệu test cụ thể.
- Ngoài: case negative, biên, bảo mật (worker khác làm). KHÔNG sửa story, KHÔNG đổi trạng thái story.

## Input
- Story + AC: labs/shared/stories.json ({{STORY_ID}})
- Schema test case: labs/shared/testcases.schema.json

## Tool được phép
Read (chỉ đọc). Không chạy shell, không ghi file ngoài kết quả trả về.

## Định dạng đầu ra
JSON: {"status": "done|blocked", "cases": [<test case đúng schema, type = positive>],
"claims": [{"claim": "...", "evidence": "nguồn: file/ID AC hoặc trích dẫn"}], "open_questions": []}

## Ngân sách
Tối đa 20 lượt tool / 15 phút.

## Điều kiện dừng
Xong khi mọi AC có case positive. Hết ngân sách → status = "blocked" + lý do.
