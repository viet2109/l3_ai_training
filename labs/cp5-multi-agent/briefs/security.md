## Mục tiêu
Review bảo mật luồng của story {{STORY_ID}} và viết case **security** cho rủi ro tìm được.

## Phạm vi / NGOÀI phạm vi
- Trong: lộ thông tin qua thông báo lỗi, dùng lại link/token, truy cập dữ liệu người khác.
- Ngoài: UI, hiệu năng, các luồng khác. KHÔNG sửa code, KHÔNG sửa story.

## Input
- Story + AC: labs/shared/stories.json ({{STORY_ID}})

## Tool được phép
Read, Grep, Glob (chỉ đọc). Không chạy shell, không ghi file.

## Định dạng đầu ra
JSON: {"status": "done|blocked", "cases": [<test case đúng schema, type = security>],
"claims": [{"claim": "...", "evidence": "đường dẫn:dòng hoặc ID AC hoặc trích dẫn"}], "open_questions": []}

## Ngân sách
Tối đa 20 lượt tool / 15 phút.

## Điều kiện dừng
Xong khi đã xét hết 3 nhóm rủi ro ở phạm vi. Hết ngân sách → status = "blocked" + lý do.
