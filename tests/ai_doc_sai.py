# Kiểm thử các lỗi AI đọc sai đã gặp (T01–T04/2026): trang phải tự sửa ra đúng số phần mềm. Chạy: python3 tests/ai_doc_sai.py
import json, os
from playwright.sync_api import sync_playwright
here=os.path.dirname(os.path.abspath(__file__)); C=json.load(open(os.path.join(here,"ai_doc_sai.json")))
JS="""(d)=>{const S=window.__stk; const m=S.use(S.normalize(d)); const r=S.compute(m); const o={};
 const put=l=>{ if(Array.isArray(l)) return; const v=l.val; o[l.ma]= v&&typeof v==='object'&&'v' in v ? (l.ma.includes('/')? v.v+'/'+v.b : String(v.v)) : String(v); };
 S.b02Lines(r).forEach(put); S.b03Lines(r).forEach(put); return o; }"""
loi=0
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); pg.goto("file://"+os.path.join(here,"..","index.html"))
    for ten,c in C.items():
        o=pg.evaluate(JS,c["du_lieu"]); sai=[f"{k}: cần {v}, ra {o.get(k)}" for k,v in c["mong_doi"].items() if o.get(k)!=v]
        loi+=len(sai); print(ten, "OK" if not sai else sai)
print("Tổng lỗi:", loi)
