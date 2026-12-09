# Kiểm thử chế độ "Nhập trực tiếp": cùng số liệu 11 tháng, nhưng như người dùng gõ tay –
# không có tiêu đề sổ (TS, Mới, gq, H/c), chỉ có Cũ + TĐC cuối kỳ; Truy tố/Xét xử không nhập dòng "Mới" (trang tự lấy).
import json, os, copy, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
H = os.path.dirname(__file__)
T = json.load(open(os.path.join(H, "doi_chieu_11_thang.json")))["thang"]
src = open(os.path.join(H, "doi_chieu.py"), encoding="utf-8").read()
ns = {"__file__": os.path.join(H, "doi_chieu.py")}; exec(src.split("bad=0")[0], ns)   # dùng chung K2, K3, sw, JS
K2, K3, sw, JS = ns["K2"], ns["K3"], ns["sw"], ns["JS"]
tk = {str(int(k)): v["phan_mem"] for k, v in T.items()}
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("file://" + os.path.abspath(os.path.join(H, "..", "index.html")))
    for m in range(1, 12):
        d = copy.deepcopy(T[f"{m:02d}"]["so"])
        for mo in d["cac_thang"]:
            mo["nhap_tay"] = True
            for g in mo["giai_doan"]:
                g["tieu_de"] = {k: v for k, v in g["tieu_de"].items() if k in ("cu", "tdc_ck")}
                if g["ma"] in ("TT", "XX"): g["muc"] = [x for x in g["muc"] if x["nhom"] != "M"]
                g["muc"] = [x for x in g["muc"] if x["nhom"] != "HC"]
        out = pg.evaluate(JS, d)
        diffs = []
        for ma in K2:
            s = sw(tk[str(m)]['b02'], ma); a = out.get(ma, "0/0" if "/" in ma else "0")
            if a == "chưa nhập": continue
            if s != a: diffs.append(f"B02 {ma}: PM {s} | trang {a}")
        for ma in K3:
            s = sw(tk[str(m)]['b03'], ma); a = out.get(ma, "0/0" if "/" in ma else "0")
            if s != a: diffs.append(f"B03 {ma}: PM {s} | trang {a}")
        bad += len(diffs)
        print(f"T{m:02d}:", "khớp" if not diffs else "\n   " + "\n   ".join(diffs))
    print("ERR", errs)
print("Tổng lệch (nhập trực tiếp):", bad)
