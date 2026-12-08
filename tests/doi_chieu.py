import json, sys
from playwright.sync_api import sync_playwright
import os; T=json.load(open(os.path.join(os.path.dirname(__file__),"doi_chieu_11_thang.json")))["thang"]; tk={str(int(k)):v["phan_mem"] for k,v in T.items()}
K2=["57/64","58/65","59/66","60/67","61/68","62/69","71/72","73/74","75/76","77/79","83/86","92/95","93/96","100/117","134/141","135","151/153","154/156","260/265","261/266","262/267","270/271","278/279","280/281","282/285","292/296","293/297","300/310","326/332","344/346","352/367","102/119","109/126","114/131","115/132","136/142"]
K2.append("116"); K3=["1/5","3/7","9/12","10/13","15/16","17/18","22/35","34","52/61","70/76","84/86","88/111"]
def sw(b,ma):
    p=ma.split("/"); g=lambda k: b.get(k) or 0
    return f"{g(p[0])}/{g(p[1])}" if len(p)==2 else str(g(p[0]))
JS="""(d)=>{ const S=window.__stk; const n=S.normalize(d); const m=S.use(n); const r=S.compute(m); const b02Lines=S.b02Lines, b03Lines=S.b03Lines;
 const out={}; const put=l=>{ if(Array.isArray(l)) return; const v=l.val; out[l.ma]= v&&typeof v==='object'&&'v' in v ? (l.ma.includes('/')? v.v+'/'+v.b : String(v.v)) : String(v); };
 b02Lines(r).forEach(put); b03Lines(r).forEach(put); return out; }"""
bad=0
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("file://"+os.path.abspath(os.path.join(os.path.dirname(__file__),"..","index.html")))
    for m in range(1,12):
        d=T[f"{m:02d}"]["so"]
        out=pg.evaluate(JS,d)
        diffs=[]
        for ma in K2:
            s=sw(tk[str(m)]['b02'],ma); a=out.get(ma, "0/0" if "/" in ma else "0")
            if a in ("chưa nhập",): continue
            if s!=a: diffs.append(f"B02 {ma}: PM {s} | trang {a}")
        for ma in K3:
            s=sw(tk[str(m)]['b03'],ma); a=out.get(ma, "0/0" if "/" in ma else "0")
            if s!=a: diffs.append(f"B03 {ma}: PM {s} | trang {a}")
        bad+=len(diffs)
        print(f"T{m:02d}:", "khớp" if not diffs else "\n   "+"\n   ".join(diffs))
    print("ERR",errs)
print("Tổng lệch:",bad)
