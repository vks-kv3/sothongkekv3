#!/bin/sh
# Chạy toàn bộ kiểm thử trước khi đưa bản mới lên: đối chiếu 11 tháng + các lỗi AI đọc sai đã gặp.
cd "$(dirname "$0")/.." || exit 1
python3 tests/doi_chieu.py | tail -1
python3 tests/doi_chieu_nhap_tay.py | tail -1
python3 tests/ai_doc_sai.py | tail -1 | grep -q "Tổng lỗi: 0" && echo "Lỗi AI đọc sai: đã tự sửa hết" || { python3 tests/ai_doc_sai.py; exit 1; }
