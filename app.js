/* Ghi chép sổ số liệu thống kê – VKSND KV3 Quảng Trị
   Toàn bộ xử lý chạy trên trình duyệt; chỉ ảnh được gửi tới Gemini API. */
(() => {
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

const STAGES = { DT: "1. Điều tra", TT: "2. Truy tố", XX: "3. Xét xử" };
const NHOM = {
  DT: { M:"M – Mới khởi tố", M_BC:"M-bc – Khởi tố bổ sung bị can", DTBS:"ĐTBS – Nhận lại để ĐTBS (VKS trả)", DTL:"ĐTL – Điều tra lại", PH:"PH – Phục hồi", TACH:"T – Tách vụ", NHAP:"N – Nhập vụ", CD:"CĐ – Nơi khác chuyển đến", CDI:"CĐi – Chuyển đi", KTDT:"KTĐT – Đề nghị truy tố", KTDT_L:"KTĐT-L – Đề nghị truy tố lại sau ĐTBS", DC:"ĐC – Đình chỉ", TDC:"TĐC – Tạm đình chỉ", HC:"H/c – Còn lại", KHAC:"Khác" },
  TT: { M:"M – Mới thụ lý", HL:"HL – CQĐT hoàn lại sau ĐTBS", DTBS_TA:"ĐTBS-TA – Nhận lại do Tòa trả", PH:"PH – Phục hồi", TACH:"T – Tách vụ", NHAP:"N – Nhập vụ", CD:"CĐ – Chuyển đến", CDI:"CĐi – Chuyển đi", TT:"TT – Truy tố", TT_L:"TT-L – Truy tố lại (Tòa đã trả)", TT_TC:"TT-TC – Truy tố vụ cấp trên phân công", DC:"ĐC – Đình chỉ", TDC:"TĐC – Tạm đình chỉ", TRA_DT:"TRẢ-ĐT – VKS trả CQĐT để ĐTBS", HC:"H/c – Còn lại", KHAC:"Khác" },
  XX: { M:"M – Mới thụ lý", TC:"TC – VKS tỉnh phân công", DTBS:"ĐTBS – VKS chuyển lại sau ĐTBS", HX:"HX – Hủy án xét xử lại", PH:"PH – Phục hồi xét xử", XX:"XX – Đã xét xử", DC:"ĐC – Tòa đình chỉ", TDC:"TĐC – Tòa tạm đình chỉ", TA_TRA:"TA-TRẢ – Tòa trả hồ sơ ĐTBS", CDI:"CĐi – Chuyển đi", HC:"H/c – Còn lại", KHAC:"Khác" }
};
const CODE = { M:"M", M_BC:"M-bc", DTBS:"ĐTBS", DTL:"ĐTL", PH:"PH", TACH:"T", NHAP:"N", CD:"CĐ", CDI:"CĐi", KTDT:"KTĐT", KTDT_L:"KTĐT-L", DC:"ĐC", TDC:"TĐC", HC:"H/c", HL:"HL", DTBS_TA:"ĐTBS-TA", TT:"TT", TT_L:"TT-L", TT_TC:"TT-TC", TRA_DT:"TRẢ-ĐT", TC:"TC", HX:"HX", XX:"XX", TA_TRA:"TA-TRẢ", KHAC:"Khác" };

let images = [];      // {name, dataUrl, b64}
let data = null;      // {cac_thang:[...]}
let cur = 0;          // tháng đang xem
let bieuTab = "b02";

/* ---------------- Tabs ---------------- */
$$(".tabs button").forEach(b => b.onclick = () => {
  $$(".tabs button").forEach(x => x.classList.toggle("on", x === b));
  $$(".tab").forEach(t => t.classList.toggle("on", t.id === "tab-" + b.dataset.tab));
});
$$(".subtabs button").forEach(b => b.onclick = () => {
  bieuTab = b.dataset.b;
  $$(".subtabs button").forEach(x => x.classList.toggle("on", x === b));
  renderBieu();
});

/* ---------------- Cài đặt ---------------- */
const LS = { key: "stk_kv3_key", model: "stk_kv3_model" };
const DEFAULT_MODEL = "gemini-3.8-flash";
function loadSettings() {
  try {
    $("#apiKey").value = localStorage.getItem(LS.key) || "";
    let mdl = localStorage.getItem(LS.model) || DEFAULT_MODEL;
    if (/^gemini-(1|2)\./.test(mdl)) mdl = DEFAULT_MODEL;   // mẫu cũ đã ngừng
    $("#model").value = mdl;
  } catch (e) {}
}
$("#btnSave").onclick = () => {
  try {
    if ($("#remember").checked) localStorage.setItem(LS.key, $("#apiKey").value.trim());
    else localStorage.removeItem(LS.key);
    localStorage.setItem(LS.model, $("#model").value.trim());
  } catch (e) {}
  $("#saveMsg").textContent = "Đã lưu.";
  updateReadBtn();
};
$("#btnForget").onclick = () => { try { localStorage.removeItem(LS.key); } catch (e) {} $("#apiKey").value = ""; $("#saveMsg").textContent = "Đã xóa khóa."; updateReadBtn(); };
const apiKey = () => $("#apiKey").value.trim();
$("#btnModels").onclick = async () => {
  if (!apiKey()) { $("#saveMsg").textContent = "Nhập API key trước."; return; }
  $("#saveMsg").textContent = "Đang hỏi Google…";
  const best = await pickModel();
  if (best) { $("#model").value = best; $("#saveMsg").textContent = "Đã chọn mẫu mới nhất: " + best + " (bấm Lưu để ghi nhớ)."; }
  else $("#saveMsg").textContent = "Không lấy được danh sách – kiểm tra lại API key.";
};

/* ---------------- Ảnh ---------------- */
const drop = $("#drop");
["dragover", "dragenter"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", async e => addFiles(await droppedFiles(e.dataTransfer)));
$("#file").onchange = e => { const fs = [...e.target.files]; e.target.value = ""; addFiles(fs); };
$("#fileDir").onchange = e => { const fs = [...e.target.files]; e.target.value = ""; addFiles(fs); };
$("#fileCam").onchange = e => {
  const fs = [...e.target.files].map((f, i) => new File([f], `Chup ${String(images.length + 1 + i).padStart(3, "0")}.jpg`, { type: f.type }));
  e.target.value = ""; addFiles(fs);
};
$("#btnClear").onclick = () => { images = []; renderThumbs(); updateReadBtn(); status(""); };
// Dán ảnh bằng Ctrl+V (ảnh chụp màn hình, ảnh copy từ Zalo…)
document.addEventListener("paste", e => {
  if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  const fs = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith("image/"))
    .map((f, i) => new File([f], `Dan ${String(images.length + 1 + i).padStart(3, "0")}.${f.type.split("/")[1] || "png"}`, { type: f.type }));
  if (fs.length) { e.preventDefault(); addFiles(fs); }
});
// Lấy file khi kéo thả, kể cả kéo thả cả thư mục
async function droppedFiles(dt) {
  const entries = [...(dt.items || [])].map(it => it.webkitGetAsEntry && it.webkitGetAsEntry()).filter(Boolean);
  if (!entries.length) return [...dt.files];
  const out = [];
  const walk = async (entry, path) => {
    if (entry.isFile) {
      out.push(await new Promise((res, rej) => entry.file(f => res(new File([f], path + f.name, { type: f.type })), rej)));
      return;
    }
    const reader = entry.createReader();
    let batch;
    do {
      batch = await new Promise((res, rej) => reader.readEntries(res, rej));
      for (const en of batch) await walk(en, path + entry.name + "/");
    } while (batch.length);
  };
  for (const en of entries) await walk(en, "");
  return out;
}
const fname = f => f.webkitRelativePath || f.name;
const natural = (a, b) => fname(a).localeCompare(fname(b), "vi", { numeric: true, sensitivity: "base" });
const isImg = f => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name);
// Mở file .zip lấy ảnh bên trong
async function unzip(f) {
  if (!window.JSZip) throw new Error("thiếu thư viện giải nén");
  const zip = await JSZip.loadAsync(f);
  const ents = Object.values(zip.files).filter(z => !z.dir && /\.(jpe?g|png|webp|gif|bmp)$/i.test(z.name) && !/__MACOSX\//.test(z.name));
  const out = [];
  for (const z of ents) {
    const blob = await z.async("blob");
    const ext = z.name.split(".").pop().toLowerCase();
    out.push(new File([blob], z.name, { type: "image/" + (ext === "jpg" ? "jpeg" : ext) }));
  }
  return out;
}

async function addFiles(files) {
  $("#btnRead").disabled = true;
  const list = [], notes = [];
  for (const f of files) {
    if (/\.zip$/i.test(f.name) || /zip/.test(f.type)) {
      status(`<span class="spin"></span> Đang giải nén ${esc(f.name)}…`);
      try { const got = await unzip(f); list.push(...got); notes.push(`${esc(f.name)}: ${got.length} ảnh`); }
      catch (e) { notes.push(`Không mở được ${esc(f.name)}`); }
    } else if (/\.rar$/i.test(f.name)) {
      notes.push(`Không mở được file .rar (${esc(f.name)}) trên trình duyệt – hãy nén lại thành .zip hoặc chọn cả thư mục ảnh`);
    } else if (isImg(f)) list.push(f);
  }
  list.sort(natural);
  let i = 0;
  for (const f of list) {
    status(`<span class="spin"></span> Đang chuẩn bị ảnh ${++i}/${list.length}…`);
    try { images.push(await shrink(f)); }
    catch (e) { notes.push(`Không đọc được ảnh ${esc(f.name)} (ảnh HEIC hãy chuyển sang JPG)`); }
  }
  renderThumbs(); updateReadBtn();
  status([`Đã có ${images.length} ảnh.`, ...notes].join(" · "), notes.some(x => /Không/.test(x)));
}
function shrink(file, max = 1600) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL("image/jpeg", 0.82);
      const k2 = Math.min(1, 1000 / Math.max(img.width, img.height));
      const c2 = document.createElement("canvas");
      c2.width = Math.round(img.width * k2); c2.height = Math.round(img.height * k2);
      c2.getContext("2d").drawImage(img, 0, 0, c2.width, c2.height);
      const ctx = c2.toDataURL("image/jpeg", 0.7).split(",")[1];
      URL.revokeObjectURL(img.src);
      res({ name: file.webkitRelativePath || file.name, dataUrl, b64: dataUrl.split(",")[1], ctx });
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}
function renderThumbs() {
  $("#btnClear").hidden = !images.length;
  $("#imgCount").textContent = images.length ? `${images.length} ảnh – thứ tự trang theo số trên ảnh` : "";
  $("#thumbs").innerHTML = images.map((im, i) =>
    `<figure><img src="${im.dataUrl}" alt="${esc(im.name)}" title="${i + 1}. ${esc(im.name)}"><span class="pg">${i + 1}</span><button data-i="${i}" title="Bỏ ảnh">×</button></figure>`).join("");
  $$("#thumbs button").forEach(b => b.onclick = () => { images.splice(+b.dataset.i, 1); renderThumbs(); updateReadBtn(); });
}
function updateReadBtn() {
  $("#btnRead").disabled = !images.length;
  $("#btnRead").title = apiKey() ? "" : "Cần nhập Gemini API key ở mục Cài đặt";
}
function status(msg, bad) { $("#status").innerHTML = msg; $("#status").style.color = bad ? "#b00020" : ""; }

/* ---------------- Gọi Gemini ---------------- */
const MODEL_GONE = /no longer available|not found|not supported|deprecated|is not available|unknown model/i;
const BUSY = /high demand|overloaded|unavailable|try again later|RESOURCE_EXHAUSTED|rate limit|quota/i;
const FALLBACK_MODELS = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-flash-latest", "gemini-3.5-flash-lite"];
/* ---- Hạn mức lượt gọi (khóa miễn phí: mỗi mẫu ~20 lượt/ngày) ---- */
const today = () => new Date().toISOString().slice(0, 10);
function quotaState() {
  let q = {}; try { q = JSON.parse(localStorage.getItem("stk_kv3_quota") || "{}"); } catch (e) {}
  if (q.date !== today()) q = { date: today(), used: {}, out: [] };
  return q;
}
function saveQuota(q) { try { localStorage.setItem("stk_kv3_quota", JSON.stringify(q)); } catch (e) {} showQuota(); }
function countCall(model) { const q = quotaState(); q.used[model] = (q.used[model] || 0) + 1; saveQuota(q); }
function markOut(model) { const q = quotaState(); if (!q.out.includes(model)) q.out.push(model); saveQuota(q); }
const isOut = m => quotaState().out.includes(m);
function showQuota() {
  const q = quotaState(), el = $("#quotaInfo"); if (!el) return;
  const parts = Object.entries(q.used).map(([m, n]) => `${m}: ${n}${q.out.includes(m) ? " (hết lượt)" : ""}`);
  el.textContent = parts.length ? `Lượt đã dùng hôm nay – ${parts.join(" · ")}` : "";
}
const DAILY = /per day|daily|PerDay|per_day/i;
// Chạy một yêu cầu, tự đổi mẫu khi mẫu đang quá tải, không còn hoặc đã hết lượt trong ngày.
async function withFallback(fn, onSwitch) {
  let model = ($("#model").value || DEFAULT_MODEL).trim();
  let candidates = null;
  const tried = new Set();
  if (isOut(model)) {
    candidates = [...new Set([model, ...(await listModels()), ...FALLBACK_MODELS])];
    const alt = candidates.find(x => !isOut(x));
    if (alt) { model = alt; $("#model").value = alt; }
  }
  while (true) {
    tried.add(model);
    try {
      countCall(model);
      const r = await fn(model);
      try { localStorage.setItem(LS.model, model); } catch (_) {}
      return { r, model };
    } catch (e) {
      const daily = DAILY.test(e.message) || (e.status === 429 && /quota/i.test(e.message) && /free_tier|FreeTier/i.test(e.message));
      if (daily) markOut(model);
      if (!(daily || BUSY.test(e.message) || MODEL_GONE.test(e.message) || e.status === 429 || e.status >= 500)) throw e;
      candidates = candidates || [...new Set([model, ...(await listModels()), ...FALLBACK_MODELS])];
      const next = candidates.find(x => !tried.has(x) && !isOut(x));
      if (!next) {
        if (daily || quotaState().out.length) throw new Error("Đã hết lượt gọi miễn phí trong ngày của các mẫu Gemini với khóa này. Lượt sẽ được cấp lại vào ngày mai (khoảng 14–15 giờ chiều giờ Việt Nam), hoặc bật thanh toán cho khóa ở aistudio.google.com để không bị giới hạn 20 lượt/ngày.");
        throw e;
      }
      if (onSwitch) onSwitch(model, next, daily);
      model = next; $("#model").value = next;
    }
  }
}

/* ---- Đọc sổ ---- */
$("#btnRead").onclick = async () => {
  if (!apiKey()) { status("Chưa có API key – vào tab <b>Cài đặt</b> để nhập.", true); $$(".tabs button")[2].click(); return; }
  const mode = $("#readMode").value;
  try { localStorage.setItem("stk_kv3_mode", mode); } catch (_) {}
  $("#btnRead").disabled = true;
  const t0 = Date.now(), n = images.length;
  let done = 0, label = "";
  const sec = () => Math.round((Date.now() - t0) / 1000);
  const tick = () => status(`<span class="spin"></span> ${mode === "one" ? `Đang đọc ${n} trang trong 1 lượt` : `Đang đọc song song ${n} trang… đã xong ${done}/${n}`} ${label} (${sec()} giây)`);
  const timer = setInterval(tick, 1000); tick();
  const onSwitch = (a, b, daily) => { label = `– ${esc(a)} ${daily ? "hết lượt hôm nay" : "đang quá tải"}, chuyển sang ${esc(b)}`; tick(); };
  try {
    let results, model;
    if (mode === "one") {
      // Gộp cả tháng: 1 lượt gọi, AI thấy đủ các trang nên xếp đúng phần các dòng ở trang nối tiếp.
      const parts = [];
      images.forEach((im, i) => { parts.push({ text: `Ảnh trang ${i + 1}/${n}:` }); parts.push({ inline_data: { mime_type: "image/jpeg", data: im.b64 } }); });
      parts.push({ text: `Đây là ${n} trang liên tiếp của sổ số liệu thống kê, theo đúng thứ tự. Hãy chép lại toàn bộ theo quy ước và định dạng dòng. Mỗi khi bắt đầu chép nội dung của một trang ảnh mới, ghi dòng TRANG|số thứ tự ảnh (ví dụ TRANG|2). Dòng ở đầu một trang thường là phần tiếp nối của trang trước – xếp vào đúng phần và mục đang dở. BẮT BUỘC: mỗi phần (DT, TT, XX) phải có đúng một dòng TD chép các số TS, Cũ, Mới, gq, H/c sổ ghi; mã phần viết không dấu: DT, TT, XX.` });
      const onText = t => { const k = (t.match(/^R\|/gm) || []).length; const pg = (t.match(/^TRANG\|(\d+)/gm) || []).pop(); label = `– đã nhận ${k} dòng${pg ? ", đang ở trang " + pg.split("|")[1] : ""}`; tick(); };
      const out = await withFallback(m => gemini(m, parts, false, onText), onSwitch);
      results = [out.r]; model = out.model; done = n;
    } else {
      // Song song từng trang: nhanh hơn nhưng tốn n lượt; trang sau kèm ảnh nhỏ của trang trước làm ngữ cảnh.
      const pageParts = i => {
        const parts = [];
        if (i > 0) {
          parts.push({ text: `ẢNH THAM KHẢO – trang ${i} (trang liền trước), KHÔNG chép ảnh này, chỉ dùng để biết trang cần chép đang tiếp nối phần nào (Điều tra/Truy tố/Xét xử) và mục nào (Mới, gq, H/c…), tháng nào:` });
          parts.push({ inline_data: { mime_type: "image/jpeg", data: images[i - 1].ctx } });
        }
        parts.push({ text: `TRANG CẦN CHÉP – trang ${i + 1}/${n}. Chỉ chép nội dung trang này. Nếu đầu trang là phần tiếp nối (không có tiêu đề), xếp các dòng vào đúng giai đoạn và nhóm đang dở ở trang trước; ghi "thang" theo tháng của trang trước nếu trang này không có tiêu đề tháng.` });
        parts.push({ inline_data: { mime_type: "image/jpeg", data: images[i].b64 } });
        return parts;
      };
      results = await pool(images.map((_, i) => async () => {
        const out = await withFallback(m => gemini(m, pageParts(i), false, () => {}), onSwitch);
        model = out.model;
        (out.r?.cac_thang || []).forEach(mm => (mm.giai_doan || []).forEach(gg => (gg.muc || []).forEach(x => { if (x.trang === undefined) x.trang = i; })));
        done++; tick(); return out.r;
      }), n > 12 ? 4 : 6);
    }
    setData(normalize(mergePages(results)));
    clearInterval(timer);
    const lech = stagesToFix();
    status(`Đã đọc xong ${n} trang trong ${sec()} giây. ${lech.length ? `Còn lệch ở phần: ${lech.map(x => STAGE_NAME[x.st]).join(", ")} – sửa tay theo ảnh (nút 🖼) hoặc bấm <b>Nhờ AI đọc lại</b> ở bước 3.` : "Các số đã khớp – soát nhanh lại từng dòng ở bước 2."}`, !!lech.length);
  } catch (e) {
    status("Lỗi: " + esc(e.message), true);
  } finally { clearInterval(timer); updateReadBtn(); showQuota(); }
};

// chạy tối đa `limit` việc cùng lúc, giữ đúng thứ tự kết quả
async function pool(tasks, limit) {
  const out = new Array(tasks.length); let next = 0;
  const worker = async () => { while (next < tasks.length) { const i = next++; out[i] = await tasks[i](); } };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return out;
}
// ghép kết quả các trang theo thứ tự thành từng tháng
function mergePages(results) {
  const months = []; let last = null;
  results.forEach((res, pi) => {
    const list = Array.isArray(res?.cac_thang) ? res.cac_thang : (res?.thang ? [res] : []);
    list.forEach(m => {
      const key = (m.thang || "").trim() || (last && last.thang) || "?";
      let t = months.find(x => x.thang === key);
      if (!t) { t = { thang: key, giai_doan: [], chuyen_de: [], nghi_van_chung: [] }; months.push(t); }
      (m.giai_doan || []).forEach(g => {
        let tg = t.giai_doan.find(x => x.ma === g.ma);
        if (!tg) { tg = { ma: g.ma, tieu_de: {}, muc: [] }; t.giai_doan.push(tg); }
        Object.entries(g.tieu_de || {}).forEach(([k, v]) => { if (v && !tg.tieu_de[k]) tg.tieu_de[k] = v; });
        tg.muc.push(...(g.muc || []));
      });
      t.chuyen_de.push(...(m.chuyen_de || []));
      (m.nghi_van_chung || []).forEach(s => t.nghi_van_chung.push(`Trang ${pi + 1}: ${s}`));
      last = t;
    });
  });
  if (!months.length) throw new Error("AI không nhận ra nội dung sổ trong ảnh.");
  return { cac_thang: months };
}
// Lấy danh sách mẫu khóa API được dùng (Flash trước, mới nhất trước)
async function listModels() {
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": apiKey() } });
    const j = await r.json();
    const ok = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map(m => m.name.replace(/^models\//, ""))
      .filter(n => /^gemini-\d+(\.\d+)?-(flash|pro)$/.test(n));
    const ver = n => parseFloat(n.match(/gemini-(\d+(?:\.\d+)?)/)[1]);
    ok.sort((a, b) => ver(b) - ver(a) || (a.includes("flash") ? -1 : 1));
    fillModelList(ok);
    return ok;
  } catch (e) { return []; }
}
async function pickModel() { return (await listModels())[0] || null; }
function fillModelList(names) {
  if (!names.length) return;
  $("#models").innerHTML = names.map(n => `<option value="${esc(n)}">`).join("");
}

// Gọi Gemini. Mặc định: kết quả dạng dòng gọn (ít chữ hơn JSON nhiều lần → nhanh hơn), suy luận ở mức tối thiểu.
// Tự hạ dần các tùy chọn mà mẫu không hỗ trợ; nếu không đọc được dạng dòng thì thử lại dạng JSON.
const THINK_STEPS = ["minimal", "low", null];
const THINK_DEEP = ["medium", "low", null];   // dùng khi đọc lại: kỹ hơn một chút
async function gemini(model, parts, deep, onText) {
  const steps = deep ? THINK_DEEP : THINK_STEPS;
  let think = 0, mode = "lines", schema = true;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const out = await geminiCall(model, parts, { mode, schema, think: steps[think], onText: mode === "lines" ? onText : null });
      if (mode === "lines") {
        const j = parseLines(out);
        if (j) return j;
        mode = "json"; continue;          // AI không theo dạng dòng → thử JSON
      }
      return JSON.parse(out.replace(/^```(json)?|```$/g, "").trim());
    } catch (e) {
      if (/thinking/i.test(e.message) && think < steps.length - 1) { think++; continue; }
      if (mode === "json" && schema && /schema/i.test(e.message)) { schema = false; continue; }
      if (e instanceof SyntaxError && mode === "json" && schema) { schema = false; continue; }
      throw e;
    }
  }
  throw new Error("AI trả về nội dung không đọc được.");
}
async function geminiCall(model, parts, opts) {
  const waits = [2, 5];   // thử lại nhanh; quá tải lâu thì chuyển mẫu khác
  for (let k = 0; ; k++) {
    try { return await geminiOnce(model, parts, opts); }
    catch (e) {
      if (k < waits.length && (e.status === 429 || e.status >= 500 || /quota|rate|overloaded|unavailable|RESOURCE_EXHAUSTED/i.test(e.message)) && !/per day|daily/i.test(e.message)) {
        await new Promise(r => setTimeout(r, waits[k] * 1000)); continue;
      }
      throw e;
    }
  }
}
async function geminiOnce(model, parts, { mode, schema, think, onText }) {
  const gc = { temperature: 0.1 };
  let sys = window.SYSTEM_PROMPT;
  if (mode === "json") {
    gc.responseMimeType = "application/json";
    if (schema) gc.responseSchema = window.RESPONSE_SCHEMA;
    sys += "\n\nLƯU Ý: lần này KHÔNG dùng định dạng dòng; trả về DUY NHẤT JSON theo schema (cac_thang → giai_doan → muc), bỏ các trường rỗng.";
  }
  if (think) gc.thinkingConfig = /gemini-2\./.test(model) ? { thinkingBudget: think === "minimal" ? 0 : think === "low" ? 512 : 2048 } : { thinkingLevel: think };
  const body = JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts }], generationConfig: gc });
  const base = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`;
  const headers = { "Content-Type": "application/json", "x-goog-api-key": apiKey() };
  // Truyền dần (stream): nhận chữ ngay khi AI viết ra, để hiện tiến độ từng dòng
  if (onText && window.ReadableStream) {
    const r = await fetch(`${base}:streamGenerateContent?alt=sse`, { method: "POST", headers, body });
    if (!r.ok) { const j = await r.json().catch(() => ({})); const err = new Error(j.error?.message || j[0]?.error?.message || `HTTP ${r.status}`); err.status = r.status; throw err; }
    const reader = r.body.getReader(), dec = new TextDecoder();
    let buf = "", text = "", finish = "", raw = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      const piece = dec.decode(value, { stream: true });
      buf += piece; raw += piece;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        try {
          const j = JSON.parse(line.slice(5));
          if (j.error) { const err = new Error(j.error.message); err.status = j.error.code; throw err; }
          const c = j.candidates?.[0];
          text += (c?.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join("");
          if (c?.finishReason) finish = c.finishReason;
          onText(text);
        } catch (e) { if (e.status) throw e; }
      }
    }
    if (!text) {   // máy chủ trả về một khối JSON thay vì truyền dần
      try { const j = JSON.parse(raw); const c = (Array.isArray(j) ? j : [j]).flatMap(x => x.candidates || []);
        text = c.flatMap(x => x.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join(""); } catch (e) {}
    }
    if (!text) throw new Error("AI không trả về nội dung (" + (finish || "không rõ") + ").");
    return text;
  }
  const r = await fetch(`${base}:generateContent`, { method: "POST", headers, body });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const err = new Error(j.error?.message || `HTTP ${r.status}`); err.status = r.status; throw err; }
  const text = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join("");
  if (!text) throw new Error("AI không trả về nội dung (" + (j.candidates?.[0]?.finishReason || "không rõ") + ").");
  return text;
}
// Chuẩn hóa mã do AI viết lệch (có dấu, gạch nối…)
const deAcc = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
function normSt(x) {
  const t = deAcc(x).toUpperCase().replace(/[^A-Z]/g, "");
  return { DT: "DT", DIEUTRA: "DT", TT: "TT", TRUYTO: "TT", XX: "XX", XETXU: "XX" }[t] || "";
}
function normTag(x) {
  const t = deAcc(x).toUpperCase().replace(/[^A-Z]/g, "");
  return { TD: "TD", TIEUDE: "TD", HDR: "TD", HEADER: "TD", R: "R", ROW: "R", DONG: "R", THANG: "THANG", TRANG: "TRANG", CD: "CD", CHUYENDE: "CD", NV: "NV", NGHIVAN: "NV" }[t] || t;
}
function normNhom(x) {
  const t = deAcc(x).toUpperCase().replace(/[\s\-\/]+/g, "_").replace(/[^A-Z_]/g, "");
  const alias = { H_C: "HC", HIEN_CON: "HC", CON_LAI: "HC", MOI: "M", MS: "M", MBC: "M_BC", KTDTL: "KTDT_L", TRA: "TRA_DT", TRADT: "TRA_DT", TA_TRA: "TA_TRA", TATRA: "TA_TRA", DTBSTA: "DTBS_TA", TTL: "TT_L", TTTC: "TT_TC", T: "TACH", N: "NHAP", CDI: "CDI" };
  return alias[t] || t;
}
// Chuyển kết quả dạng dòng gọn thành cấu trúc dữ liệu; trả null nếu không nhận ra dòng nào
function parseLines(text) {
  const months = []; let cur = null, n = 0, page;
  const month = t => { cur = { thang: t || (cur && cur.thang) || "", giai_doan: [], chuyen_de: [], nghi_van_chung: [] }; months.push(cur); };
  const stage = ma => { if (!cur) month(""); let g = cur.giai_doan.find(x => x.ma === ma); if (!g) { g = { ma, tieu_de: {}, muc: [] }; cur.giai_doan.push(g); } return g; };
  text.replace(/```\w*/g, "").split(/\r?\n/).forEach(raw => {
    const line = raw.trim(); if (!line) return;
    const f = line.split("|").map(x => x.trim());
    const tag = normTag(f[0]);
    if (f.length > 1) f[1] = normSt(f[1]) || f[1];
    if (tag === "TRANG") { page = Math.max(0, toInt(f[1]) - 1); return; }
    if (tag === "THANG") { const t = f[1] || ""; if (!cur || (cur.thang && t && cur.thang !== t)) month(t); else if (t) cur.thang = t; n++; }
    else if (tag === "TD" && STAGES[f[1]]) {
      const g = stage(f[1]); const keys = ["ts", "cu", "moi", "gq", "hc", "khac"];
      f.slice(2).forEach((val, i) => {
        if (!val) return;
        const kv = val.match(/^(ts|tổng số|tong so|cũ|cu|mới|moi|ms|gq|giải quyết|h\/c|hc|còn lại|khac|khác)\s*[:=]\s*(.*)$/i);
        if (kv) { const k = deAcc(kv[1]).toLowerCase().replace(/\s+/g, ""); const map = { ts: "ts", tongso: "ts", cu: "cu", moi: "moi", ms: "moi", gq: "gq", giaiquyet: "gq", "h/c": "hc", hc: "hc", conlai: "hc", khac: "khac" }; if (map[k] && kv[2]) g.tieu_de[map[k]] = kv[2]; }
        else if (keys[i]) g.tieu_de[keys[i]] = val;
      }); n++;
    } else if (tag === "R" && STAGES[f[1]]) {
      const co = (f[10] || "").toUpperCase();
      stage(f[1]).muc.push({ nhom: f[2], stt: f[3] || "", ten: f[4] || "", dieu: f[5] || "", vu: toInt(f[6]), bc: toInt(f[7]),
        can_cu: f[8] || "", hinh_phat: f[9] || "", gach_bo: co.includes("X"), chua_nhan_lai: co.includes("C") || undefined, toa_tra: co.includes("T"),
        ghi_chu: f[11] || "", nghi_van: f.slice(12).join(" ") || "", trang: page });
      n++;
    } else if (tag === "CD") { if (!cur) month(""); cur.chuyen_de.push({ loai: f[1] || "KHAC", noi_dung: f.slice(2).join(" | ") }); n++; }
    else if (tag === "NV") { if (!cur) month(""); cur.nghi_van_chung.push(f.slice(1).join(" | ")); n++; }
  });
  return n ? { cac_thang: months } : null;
}

/* ---------------- Đọc lại phần còn lệch ---------------- */
const STAGE_NAME = { DT: "Điều tra", TT: "Truy tố", XX: "Xét xử" };
function stagesToFix() {
  if (!data || !images.length) return [];
  const m = M(), cs = checks(m, compute(m));
  return Object.keys(STAGES).map(st => ({ st, msgs: cs.filter(c => c.ok === false && c.st === st).map(c => c.msg.replace(/<[^>]+>/g, "")) })).filter(x => x.msgs.length);
}
function stageLines(m, st) {
  const g = m.giai_doan.find(x => x.ma === st), td = g.tieu_de;
  const L = [`THANG|${m.thang}`, `TD|${st}|${td.ts || ""}|${td.cu || ""}|${td.moi || ""}|${td.gq || ""}|${td.hc || ""}`];
  g.muc.forEach(x => L.push(["R", st, x.nhom, x.stt, x.ten, x.dieu, x.vu, x.bc, x.can_cu, x.hinh_phat,
    (x.gach_bo ? "X" : "") + (x.chua_nhan_lai && /TRA/.test(x.nhom) ? "C" : "") + (x.toa_tra ? "T" : ""), x.ghi_chu].join("|")));
  return L.join("\n");
}
// Đọc lại: gửi TẤT CẢ các trang của tháng trong một lần, kèm kết quả lần đầu của cả 3 phần,
// để AI xếp lại đúng phần các dòng nằm ở trang nối tiếp và sửa chữ số đọc sai.
async function recheck(auto) {
  const todo = stagesToFix();
  if (!todo.length) return;
  const m = M(), t0 = Date.now();
  const sts = todo.map(x => x.st);
  const names = sts.map(st => STAGE_NAME[st]).join(", ");
  const msg = t => { status(t); const e = $("#recheckMsg"); if (e) e.innerHTML = t; };
  msg(`<span class="spin"></span> ${auto ? "Có phần chưa khớp – " : ""}đang nhờ AI đọc lại toàn bộ các trang cho phần: ${names}…`);
  const parts = [];
  images.forEach((im, i) => { parts.push({ text: `Ảnh trang ${i + 1}/${images.length}:` }); parts.push({ inline_data: { mime_type: "image/jpeg", data: im.b64 } }); });
  parts.push({ text: `ĐỌC LẠI tháng ${m.thang}. Các ảnh trên là các trang liên tiếp của sổ theo thứ tự. Lần đầu (mỗi trang đọc riêng) đã chép cả 3 phần như sau:
${Object.keys(STAGES).map(st => stageLines(m, st)).join("\n")}

Kiểm tra cộng số thấy lệch ở phần: ${names}
- ${todo.flatMap(x => x.msgs).join("\n- ")}

Nguyên nhân hay gặp: dòng ở đầu một trang là phần tiếp nối của trang trước nhưng bị xếp nhầm phần/nhóm (ví dụ danh sách truy tố của phần Truy tố bị xếp vào Mới hoặc vào phần Xét xử); chữ số đọc sai (7 viết như chữ J, 1 như chữ l); chép trùng một dòng; dòng bị gạch chưa đánh cờ X; danh sách Truy tố – Mới thường không liệt kê tên (chỉ ghi số).
Hãy đọc lại từ đầu, theo đúng thứ tự trang, và trả về TOÀN BỘ lại các phần: ${names} – gồm dòng THANG, dòng TD và mọi dòng R của các phần đó, theo đúng định dạng dòng. Mỗi vụ chỉ một dòng. Không trả về phần khác.` });
  let fixed = [], err = "";
  try {
    const res = (await withFallback(mm => gemini(mm, parts, true), (a, b, d) => msg(`<span class="spin"></span> ${esc(a)} ${d ? "hết lượt hôm nay" : "đang quá tải"}, chuyển sang ${esc(b)}…`))).r;
    const mm = (res.cac_thang || []).find(x => !x.thang || x.thang === m.thang) || (res.cac_thang || [])[0];
    const norm = mm && normalize({ cac_thang: [{ thang: m.thang, giai_doan: mm.giai_doan || [] }] }).cac_thang[0];
    sts.forEach(st => {
      const ng = norm && norm.giai_doan.find(x => x.ma === st);
      if (!ng || !ng.muc.length) return;
      const g = m.giai_doan.find(x => x.ma === st);
      const sig = list => JSON.stringify(list.map(x => [x.nhom, x.ten, x.dieu, x.vu, x.bc, x.gach_bo]));
      const before = sig(g.muc);
      // giữ số trang ảnh của vụ trùng tên + điều (từ mọi phần của lần đọc đầu)
      const pageOf = {};
      m.giai_doan.forEach(gg => gg.muc.forEach(x => { if (x.trang !== undefined) pageOf[(x.ten + "|" + x.dieu).toLowerCase()] ??= x.trang; }));
      ng.muc.forEach(x => { const t = pageOf[(x.ten + "|" + x.dieu).toLowerCase()]; if (t !== undefined) x.trang = t; });
      g.muc = ng.muc;
      Object.entries(ng.tieu_de).forEach(([k, v]) => { if (v) g.tieu_de[k] = v; });
      if (sig(g.muc) !== before) fixed.push(STAGE_NAME[st]);
    });
  } catch (e) { err = e.message; }
  renderAll();
  const left = stagesToFix();
  const sec = Math.round((Date.now() - t0) / 1000);
  status(err ? `Đọc lại không thành công: ${esc(err)}` :
    `Đã đọc lại (${sec} giây)${fixed.length ? ", có sửa ở: " + fixed.join(", ") : ", AI giữ nguyên cách đọc"}. ${left.length ? "Vẫn còn chỗ lệch – xem các dòng ✖ và dòng tô vàng, đối chiếu với ảnh để sửa tay (hoặc bấm đọc lại thêm lần nữa)." : "Các số đã khớp."}`, !!(err || left.length));
}

/* ---------------- Dữ liệu ---------------- */
function normalize(j) {
  const months = Array.isArray(j?.cac_thang) ? j.cac_thang : (j?.thang ? [j] : []);
  if (!months.length) throw new Error("Không nhận ra tháng nào trong kết quả.");
  months.forEach(m => {
    const byMa = {};
    (m.giai_doan || []).forEach(g => { if (STAGES[g.ma]) byMa[g.ma] = g; });
    m.giai_doan = Object.keys(STAGES).map(ma => {
      const g = byMa[ma] || { ma, tieu_de: {}, muc: [] };
      g.tieu_de = g.tieu_de || {};
      g.muc = (g.muc || []).map(x => { const nh = normNhom(x.nhom); x.nhom = NHOM[ma][nh] ? nh : (NHOM[ma][x.nhom] ? x.nhom : "KHAC");
        if (x.nhom === "XX" && !x.hinh_phat && /CTKGG|treo|tù|tu |\d+\s*(n|th|tháng|năm)\b|PT\s*\d/i.test(x.ghi_chu || "")) { x.hinh_phat = x.ghi_chu; x.ghi_chu = ""; }
        return x; }).map(x => ({ nhom: x.nhom, stt: x.stt || "", ten: x.ten || "", dieu: String(x.dieu || "").trim(),
        vu: toInt(x.vu), bc: toInt(x.bc), can_cu: x.can_cu || "", hinh_phat: x.hinh_phat || "", chua_nhan_lai: x.chua_nhan_lai ?? (x.nhom === "TRA_DT"),
        toa_tra: !!x.toa_tra, gach_bo: !!x.gach_bo, ghi_chu: x.ghi_chu || "", nghi_van: x.nghi_van || "", trang: x.trang }));
      if (m.nhap_tay) return g;   // nhập trực tiếp: không "sửa lỗi đọc ảnh"
      dropSubtotals(g);
      repairColumns(g);
      repairDieu(g);
      repairGqAsMoi(g);
      repairMoiHc(g);
      repairDcNote(g);
      g.muc.forEach(x => { if (x.nhom === "DC") { const c = normCanCu(x.can_cu || x.ghi_chu); if (c) x.can_cu = c; } });
      g.muc.forEach(x => { if (x.nhom === "TDC") { const c = normTdc(x.can_cu) || normTdc(x.ghi_chu); if (c) x.can_cu = c;
        // vụ chưa xác định bị can (x/0): phần mềm các tháng 01, 03, 04, 08 ghi dòng 135 → chọn sẵn
        else if (!x.bc && g.ma === "DT") { x.can_cu = "CXDBC"; x.nghi_van = (x.nghi_van ? x.nghi_van + "; " : "") + "Vụ chưa xác định bị can – tự chọn lý do “chưa xác định bị can” (dòng 135); nếu sổ ghi lý do khác thì chọn lại"; } } });
      fixTdcToDc(g);
      return g;
    });
    if (!m.nhap_tay) try { repairMonth(m); } catch (e) { console.warn(e); }
    m.chuyen_de = m.chuyen_de || [];
    m.nghi_van_chung = m.nghi_van_chung || [];
  });
  return { cac_thang: months };
}
// AI hay chép cả dòng số tổng của mục ("+ KTĐT: 4/6", "+ TĐC: 2/0") thành một dòng không tên → bỏ nếu các dòng có tên cùng nhóm cộng đúng bằng nó.
// AI cũng hay coi dấu khoanh/gạch đánh dấu của KSV là "gạch bỏ" cho cả danh sách → nếu cả nhóm đều bị gạch mà số dòng đúng bằng số sổ ghi thì bỏ gạch.
function dropSubtotals(g) {
  const named = x => (x.ten || "").trim() || (x.dieu || "").trim();
  [...new Set(g.muc.map(x => x.nhom))].forEach(code => {
    const rows = g.muc.filter(x => x.nhom === code && !x.gach_bo), sub = rows.filter(x => !named(x) && !String(x.stt || "").trim() && x.nhom !== "M_BC"), ten = rows.filter(x => !sub.includes(x));
    if (!sub.length || !ten.length) return;
    const t = ten.reduce((a, x) => ({ v: a.v + x.vu, b: a.b + x.bc }), { v: 0, b: 0 });
    sub.forEach(x => { if (x.vu === t.v && (x.bc === t.b || x.vu === ten.length)) { x.gach_bo = true; x.nghi_van = (x.nghi_van ? x.nghi_van + "; " : "") + `Dòng số tổng của mục (${fmt(x.vu, x.bc)}) – không tính, đã có danh sách chi tiết`; } });
  });
  const so = { M: vb(g.tieu_de.moi), HC: vb(g.tieu_de.hc) }, gqSo = vb(g.tieu_de.gq);
  const groups = [["M"], ["HC"], GQ_CODES[g.ma]];
  groups.forEach(codes => {
    const rows = g.muc.filter(x => codes.includes(x.nhom)); if (rows.length < 3 || rows.some(x => !x.gach_bo)) return;
    const head = codes[0] === "M" ? so.M : codes[0] === "HC" ? so.HC : gqSo;
    if (head && Math.abs(rows.length - head.v) <= 1) rows.forEach(x => { x.gach_bo = false; x.nghi_van = (x.nghi_van ? x.nghi_van + "; " : "") + "AI đánh dấu gạch cả danh sách (thường là dấu khoanh/tích của KSV) – đã bỏ gạch, xem lại ảnh"; });
  });
}
// Trang sổ chia 2 cột: danh sách H/c bắt đầu ở cột trái rồi chạy tiếp sang cột phải (số thứ tự nối tiếp),
// AI hay gán phần cột phải vào mục gq/Mới nằm phía trên. Dòng có số thứ tự vượt số vụ sổ ghi ở tiêu đề
// mục đó và chưa có trong danh sách H/c → trả về H/c.
const GQ_CODES = { DT: ["KTDT", "KTDT_L", "DC", "TDC", "CDI"], TT: ["TT", "TT_L", "TT_TC", "DC", "TDC", "TRA_DT", "CDI"], XX: ["XX", "DC", "TDC", "TA_TRA", "CDI"] };
function repairColumns(g) {
  const hc = g.muc.filter(x => x.nhom === "HC"), hcSo = vb(g.tieu_de.hc);
  if (!hc.length && !hcSo) return;
  const n = x => parseInt((String(x.stt).match(/\d+/) || [""])[0], 10);
  const hcStt = new Set(hc.map(n).filter(v => !isNaN(v)));
  [[GQ_CODES[g.ma], vb(g.tieu_de.gq)], [["M", "HL"], vb(g.tieu_de.moi)]].forEach(([codes, so]) => {
    if (!so) return;
    const rows = g.muc.filter(x => codes.includes(x.nhom) && !x.gach_bo);
    if (rows.length <= so.v) return;
    rows.filter(x => n(x) > so.v && !hcStt.has(n(x))).forEach(x => {
      x.nghi_van = (x.nghi_van ? x.nghi_van + "; " : "") + `Tự chuyển từ ${CODE[x.nhom]} sang H/c: số thứ tự ${x.stt} vượt số vụ sổ ghi (${so.v}), nối tiếp danh sách H/c ở cột bên`;
      x.nhom = "HC"; hcStt.add(n(x));
    });
  });
}
// a và b chỉ khác nhau ở các chữ số hay nhầm khi viết tay (7 ↔ 2, 7 ↔ 1, 4 ↔ 9)
function digitAlt(a, b) {
  const x = String(a), y = String(b); if (x === y) return true; if (x.length !== y.length) return false;
  const ok = new Set(["72", "27", "71", "17", "49", "94", "14", "41", "78", "87"]);
  return [...x].every((c, i) => c === y[i] || ok.has(c + y[i]));
}
// H/c cuối tháng đã nhập trên phần mềm thống kê (Biểu 02 dòng 154/156, 344/346; Biểu 03 dòng 84/86) T01–T11/2026 – dùng khi máy chưa lưu tháng trước
const HC_PM = {"01/2026": {"DT": "33/59", "TT": "8/10", "XX": "15/29"}, "02/2026": {"DT": "33/51", "TT": "6/15", "XX": "19/35"}, "03/2026": {"DT": "26/40", "TT": "4/7", "XX": "17/31"}, "04/2026": {"DT": "27/40", "TT": "1/1", "XX": "12/20"}, "05/2026": {"DT": "26/43", "TT": "6/14", "XX": "12/19"}, "06/2026": {"DT": "32/52", "TT": "3/4", "XX": "12/20"}, "07/2026": {"DT": "33/55", "TT": "5/12", "XX": "13/22"}, "08/2026": {"DT": "28/39", "TT": "2/2", "XX": "19/41"}, "09/2026": {"DT": "28/38", "TT": "9/21", "XX": "1/2"}, "10/2026": {"DT": "23/30", "TT": "5/11", "XX": "17/30"}, "11/2026": {"DT": "24/39", "TT": "2/3", "XX": "15/37"}};
// H/c cuối tháng trước của một giai đoạn = Cũ tháng này
function prevHc(m, ma) {
  const [mm, yy] = String(m.thang || "").split("/").map(Number); if (!mm || !yy) return null;
  const key = mm === 1 ? `12/${yy - 1}` : `${String(mm - 1).padStart(2, "0")}/${yy}`;
  const pm = (data?.cac_thang || []).find(x => normThang(x.thang) === key);
  const g = pm && pm.giai_doan.find(x => x.ma === ma);
  if (g && vb(g.tieu_de.hc || g.tieu_de.hc_tinh)) return vb(g.tieu_de.hc || g.tieu_de.hc_tinh);
  try { const sm = soLuu()[key]?.giai_doan?.find(x => x.ma === ma); if (sm && vb(sm.tieu_de.hc_tinh)) return vb(sm.tieu_de.hc_tinh); } catch (e) {}
  try { const st = JSON.parse(localStorage.getItem("stk_kv3_hc") || "{}"); const v = vb(st[key]?.[ma]); if (v) return v; } catch (e) {}
  return vb(HC_PM[key]?.[ma]);
}
const normThang = t => { const [a, b] = String(t || "").split("/"); return a && b ? `${String(+a).padStart(2, "0")}/${b}` : ""; };
// Tạm đình chỉ tính đến cuối kỳ (Biểu 02 dòng 151/153, 342/343; Biểu 03 dòng 82/83) – BẮT BUỘC nhập mỗi tháng
const TDC_CK = { DT: ["151/153", "Tổng số vụ/bị can CQĐT tạm đình chỉ tính đến cuối kỳ"], TT: ["342/343", "Tổng số vụ/bị can VKS tạm đình chỉ tính đến cuối kỳ"], XX: ["82/83", "Tổng số vụ/bị cáo Tòa án tạm đình chỉ tính đến cuối kỳ"] };
// Số đã nhập trên phần mềm thống kê (Biểu 02 dòng 151/153, 342/343; Biểu 03 dòng 82/83) các tháng 01–11/2026
const TDC_CK_PM = {"01/2026": {"DT": "43/3", "TT": "0/0", "XX": "0/0"}, "02/2026": {"DT": "44/3", "TT": "0/0", "XX": "0/0"}, "03/2026": {"DT": "44/3", "TT": "0/0", "XX": "0/0"}, "04/2026": {"DT": "46/3", "TT": "0/0", "XX": "0/0"}, "05/2026": {"DT": "46/3", "TT": "0/0", "XX": "0/0"}, "06/2026": {"DT": "44/3", "TT": "0/0", "XX": "0/0"}, "07/2026": {"DT": "44/3", "TT": "0/0", "XX": "0/0"}, "08/2026": {"DT": "44/3", "TT": "0/0", "XX": "0/0"}, "09/2026": {"DT": "44/3", "TT": "0/0", "XX": "0/0"}, "10/2026": {"DT": "43/2", "TT": "0/0", "XX": "0/0"}, "11/2026": {"DT": "41/1", "TT": "0/0", "XX": "0/0"}};
function prevTdcCk(m, ma) {
  const [mm, yy] = String(m.thang || "").split("/").map(Number); if (!mm || !yy) return null;
  const key = mm === 1 ? `12/${yy - 1}` : `${String(mm - 1).padStart(2, "0")}/${yy}`;
  const pm = (data?.cac_thang || []).find(x => normThang(x.thang) === key);
  const g = pm && pm.giai_doan.find(x => x.ma === ma);
  if (g && vb(g.tieu_de.tdc_ck)) return vb(g.tieu_de.tdc_ck);
  try { const sm = soLuu()[key]?.giai_doan?.find(x => x.ma === ma); if (sm && vb(sm.tieu_de.tdc_ck)) return vb(sm.tieu_de.tdc_ck); } catch (e) {}
  try { const v = vb(JSON.parse(localStorage.getItem("stk_kv3_tdcck") || "{}")[key]?.[ma]); if (v) return v; } catch (e) {}
  return vb(TDC_CK_PM[key]?.[ma]);
}
// gợi ý = cuối kỳ trước + TĐC trong kỳ − phục hồi trong kỳ (chỉ để tham khảo, phải đối chiếu sổ theo dõi án TĐC)
function goiYTdcCk(m, ma) {
  const p = prevTdcCk(m, ma); if (!p) return null;
  const g = m.giai_doan.find(x => x.ma === ma), L = g.muc.filter(x => !x.gach_bo);
  // Quy chuẩn (khớp phần mềm T01–T11/2026): cuối kỳ = cuối kỳ trước + TĐC trong kỳ (134/141) − phục hồi (62/69) − đình chỉ vụ đang TĐC (115/132)
  const t = sum(L, isIn("TDC")), ph = sum(L, isIn("PH")), dc = sum(L, isSauTdc);
  return { v: p.v + t.v - ph.v - dc.v, b: p.b + t.b - ph.b - dc.b };
}
function tdcCkInput(g, gi) {
  const [ma, ten] = TDC_CK[g.ma], val = g.tieu_de.tdc_ck || "", gy = goiYTdcCk(M(), g.ma);
  return `<label class="req ${vb(val) ? "" : "empty"}" title="${esc(ten)} – bắt buộc nhập (Biểu ${g.ma === "XX" ? "03" : "02"} dòng ${ma})">TĐC cuối kỳ <b>*</b> (dòng ${ma})
    <input data-g="${gi}" data-h="tdc_ck" value="${esc(val)}" placeholder="${gy ? "gợi ý " + fmt(gy.v, gy.b) : "vụ/bc"}"></label>
    ${TDC_CK_PM[normThang(M().thang)] ? `<span class="status"><b>Phần mềm đã nhập tháng này: ${TDC_CK_PM[normThang(M().thang)][g.ma]}</b></span>` : ""}
    <span class="status">${gy ? `Gợi ý = cuối kỳ tháng trước + TĐC trong kỳ − phục hồi − đình chỉ vụ đang TĐC (dòng 115/132); đối chiếu sổ theo dõi án TĐC rồi nhập.` : `Nhập số vụ/bị can đang tạm đình chỉ đến cuối tháng (xem Biểu tháng trước trên phần mềm).`}</span>`;
}
function saveHc(m) {
  try { const st = JSON.parse(localStorage.getItem("stk_kv3_hc") || "{}"), k = normThang(m.thang); if (!k) return;
    st[k] = Object.fromEntries(m.giai_doan.filter(g => vb(g.tieu_de.hc || g.tieu_de.hc_tinh)).map(g => [g.ma, g.tieu_de.hc || g.tieu_de.hc_tinh]));
    localStorage.setItem("stk_kv3_hc", JSON.stringify(st));
    const tc = JSON.parse(localStorage.getItem("stk_kv3_tdcck") || "{}");
    tc[k] = Object.fromEntries(m.giai_doan.filter(g => vb(g.tieu_de.tdc_ck)).map(g => [g.ma, g.tieu_de.tdc_ck]));
    localStorage.setItem("stk_kv3_tdcck", JSON.stringify(tc)); } catch (e) {}
}
// Điều luật gặp trong thống kê của đơn vị (Biểu 10 năm 2026). Đọc ra điều lạ mà đổi chữ số hay nhầm thì ra điều quen → sửa.
const DIEU_QUEN = new Set("128 134 138 145 146 168 170 171 173 174 175 178 180 190 191 201 215 226 227 232 249 250 251 255 260 304 318 319 321 322 348".split(" "));
const DIEU_ALT = { "2": ["7"], "8": ["7"], "1": ["7", "2"], "3": ["7"], "9": ["4"], "4": ["9", "7"], "0": ["7"], "7": ["2", "1"] };
function repairDieu(g) {
  g.muc.forEach(x => {
    const d = String(x.dieu || "").replace(/\D/g, ""); if (!d || DIEU_QUEN.has(d)) return;
    const alts = new Set();
    [...d].forEach((c, i) => (DIEU_ALT[c] || []).forEach(a => { const t = d.slice(0, i) + a + d.slice(i + 1); if (DIEU_QUEN.has(t)) alts.add(t); }));
    if (alts.size === 1) { const t = [...alts][0]; x.nghi_van = (x.nghi_van ? x.nghi_van + "; " : "") + `Điều ${d} → tự sửa thành ${t} (chữ số 7 viết tay hay bị đọc nhầm)`; x.dieu = t; }
  });
}
// Truy tố/Xét xử: AI xếp danh sách gq vào mục Mới (Mới không có danh sách) → trả về TT/XX
function repairGqAsMoi(g) {
  if (g.ma === "DT") return;
  const code = g.ma === "TT" ? "TT" : "XX", gqSo = vb(g.tieu_de.gq), moiSo = vb(g.tieu_de.moi);
  if (!gqSo || g.muc.some(x => GQ_CODES[g.ma].includes(x.nhom))) return;
  const M = g.muc.filter(x => x.nhom === "M" && !x.gach_bo); if (!M.length) return;
  const t = M.reduce((a, x) => ({ v: a.v + x.vu, b: a.b + x.bc }), { v: 0, b: 0 });
  if (t.v === gqSo.v && t.b === gqSo.b && !(moiSo && moiSo.v === t.v && moiSo.b === t.b))
    M.forEach(x => { x.nhom = code; x.nghi_van = (x.nghi_van ? x.nghi_van + "; " : "") + `Tự chuyển từ Mới sang ${code}: danh sách cộng đúng bằng số gq sổ ghi ${fmt(gqSo.v, gqSo.b)}`; });
}
// Cùng một vụ ở danh sách Mới và H/c mà số bị can khác nhau: chọn số làm danh sách Mới cộng đúng số Mới sổ ghi
function repairMoiHc(g) {
  const moiSo = vb(g.tieu_de.moi); if (!moiSo) return;
  const newC = ["M", "M_BC"], k = x => (x.ten || "").trim().toLowerCase() + "|" + (x.dieu || "").trim();
  const M = g.muc.filter(x => newC.includes(x.nhom) && !x.gach_bo), H = g.muc.filter(x => x.nhom === "HC" && !x.gach_bo);
  const tot = () => M.reduce((a, x) => ({ v: a.v + x.vu, b: a.b + x.bc }), { v: 0, b: 0 });
  if (tot().b === moiSo.b) return;
  M.forEach(a => {
    const h = H.filter(b => k(b) === k(a)); if (h.length !== 1 || h[0].bc === a.bc) return;
    const t = tot(), nb = t.b - a.bc + h[0].bc;
    if (nb === moiSo.b) { a.nghi_van = (a.nghi_van ? a.nghi_van + "; " : "") + `Tự sửa ${a.vu}/${a.bc} → ${a.vu}/${h[0].bc} theo danh sách H/c (khớp số Mới sổ ghi)`; a.bc = h[0].bc; }
  });
}
// Dòng có ghi chú "(ĐC)", "đình chỉ", "XLCH", "(TĐC)" mà AI để nhóm khác → sửa nhóm cho đúng
function repairDcNote(g) {
  g.muc.forEach(x => {
    if (!["KTDT", "KTDT_L", "HC", "M", "KHAC", "TT", "XX"].includes(x.nhom)) return;
    const t = deAcc(`${x.ghi_chu} ${x.can_cu} ${x.stt}`).toUpperCase();
    let to = null;
    if (/\bT\.?\s*D\s*[\/.]?\s*C\b|TAM DINH CHI|229/.test(t)) to = "TDC";
    else if (/\bD\s*[\/.]?\s*C\b|DINH CHI|XLCH|CHUYEN HUONG|230|155|157|91K2/.test(t)) to = "DC";
    if (to && to !== x.nhom) { x.nghi_van = (x.nghi_van ? x.nghi_van + "; " : "") + `Tự chuyển từ ${CODE[x.nhom]} sang ${CODE[to]} theo ghi chú "${x.ghi_chu || x.can_cu}"`; x.nhom = to; }
  });
}
// Sổ của đơn vị chỉ ghi TĐC cho vụ chưa xác định bị can ("Vụ 174: 1/0 (TĐC)"); vụ có tên người, có bị can mà bị xếp TĐC
// trong khi giai đoạn chưa có dòng đình chỉ nào → gần như chắc là "(Đ/c)" bị đọc thành TĐC → chuyển sang ĐC.
function fixTdcToDc(g) {
  // Phần mềm T01–T11/2026: dòng 141 (bị can TĐC trong kỳ) luôn bằng 0 – TĐC ở đơn vị chỉ có vụ chưa xác định bị can.
  // Vụ có bị can mà AI xếp TĐC (kể cả AI tự ghi lý do 229…) gần như chắc là "(Đ/c)" đọc nhầm → chuyển ĐC.
  if (g.ma !== "DT") return;
  g.muc.filter(x => x.nhom === "TDC" && !x.gach_bo && x.bc > 0 && !/^v[uụ]\b/i.test((x.ten || "").trim()))
    .forEach(x => { x.nhom = "DC"; if (normTdc(x.can_cu)) x.can_cu = ""; x.nghi_van = (x.nghi_van ? x.nghi_van + "; " : "") + `Tự chuyển TĐC → ĐC: vụ có bị can (${fmt(x.vu, x.bc)}), sổ thường ghi "(Đ/c)" – TĐC ở sổ này chỉ dùng cho vụ chưa xác định bị can. Xem lại ảnh.`; });
}
const toInt = v => { const n = parseInt(v, 10); return isNaN(n) ? 0 : n; };
function vb(s) { const m = String(s || "").match(/(\d+)\s*(?:\/|v)\s*(\d+)/i); return m ? { v: +m[1], b: +m[2] } : null; }
const fmt = (v, b) => `${v}/${b}`;

function setData(d) {
  data = d; cur = 0;
  const pick = $("#monthPick");
  pick.hidden = data.cac_thang.length < 2;
  pick.innerHTML = data.cac_thang.map((m, i) => `<option value="${i}">Tháng ${esc(m.thang)}</option>`).join("");
  pick.onchange = () => { cur = +pick.value; renderAll(); };
  $("#result").hidden = false;
  renderAll();
  $("#result").scrollIntoView({ behavior: "smooth" });
}
const M = () => data.cac_thang[cur];
// Đình chỉ vụ đang TĐC (dòng 115/132) không nằm trong thụ lý tháng này → không tính vào giải quyết / H/c
const isSauTdc = x => x.nhom === "DC" && /^SAUTDC/.test(normCanCu(x.can_cu));
const live = g => g.muc.filter(x => !x.gach_bo && !isSauTdc(x));
function sum(list, pred = () => true) { let v = 0, b = 0; list.filter(pred).forEach(x => { v += x.vu; b += x.bc; }); return { v, b }; }
const isIn = (...codes) => x => codes.includes(x.nhom);

/* ---------------- Tính toán ---------------- */
// Số liệu một giai đoạn. Danh sách trong sổ có thể thiếu (sổ chỉ ghi số tổng), nên:
//  - mục Mới không liệt kê tên nhưng sổ có ghi số "Mới" → lấy số đó;
//  - Truy tố không có số Mới → lấy số đề nghị truy tố của Điều tra trong tháng;
//  - không đọc được số "Cũ" → suy ra từ TS sổ ghi (TS − tăng + giảm).
function compute(m) {
  const g = Object.fromEntries(m.giai_doan.map(x => [x.ma, x]));
  const r = {};
  const add = (...xs) => xs.reduce((a, x) => ({ v: a.v + x.v, b: a.b + x.b }), { v: 0, b: 0 });
  const neg = x => ({ v: -x.v, b: -x.b });
  const stage = (ma, newCodes, otherInc, decCodes, extraDec, fallbackMoi, loai) => {
    const G = g[ma], L = live(G), td = G.tieu_de, s = k => sum(L, isIn(k));
    const Lt = loai ? L.filter(y => !loai(y)) : L;
    const notes = [];
    let mList = sum(L, isIn(...newCodes));
    let moi = mList;
    const moiSo = vb(td.moi);
    if (!L.some(isIn(...newCodes))) {
      if (moiSo) { moi = moiSo; notes.push(`Mục Mới không liệt kê tên – lấy số sổ ghi ${fmt(moiSo.v, moiSo.b)}`); }
      else if (fallbackMoi && (fallbackMoi.v || fallbackMoi.b)) { moi = fallbackMoi; notes.push(`Mục Mới không có – lấy bằng số ${ma === "XX" ? "truy tố của phần Truy tố" : "đề nghị truy tố của Điều tra"} ${fmt(fallbackMoi.v, fallbackMoi.b)}`); }
    } else if (fallbackMoi && (fallbackMoi.v || fallbackMoi.b)) {
      // "bỏ phiếu" giữa 3 nguồn độc lập: danh sách Mới, số Mới sổ ghi, danh sách giai đoạn trước (quy chuẩn: phải bằng nhau)
      const eq = (a, b) => a && b && a.v === b.v && a.b === b.b;
      if (!eq(mList, moiSo) && eq(fallbackMoi, moiSo)) { moi = moiSo; notes.push(`Danh sách Mới cộng được ${fmt(mList.v, mList.b)} nhưng số sổ ghi và danh sách giai đoạn trước cùng là ${fmt(moiSo.v, moiSo.b)} – dùng ${fmt(moiSo.v, moiSo.b)}; xem lại danh sách Mới`); }
      else if (!eq(mList, fallbackMoi) && !moiSo && fallbackMoi) { notes.push(`Danh sách Mới ${fmt(mList.v, mList.b)} khác danh sách giai đoạn trước ${fmt(fallbackMoi.v, fallbackMoi.b)} – kiểm tra`); }
    }
    let inc = add(moi, sum(Lt, isIn(...otherInc)));
    const dec = add(sum(L, isIn(...decCodes)), extraDec(L));
    let cu = vb(td.cu), cuSuyRa = false;
    const tsSo = vb(td.ts);
    // Số Cũ hay bị đọc nhầm 7 → 2/1. Nếu đổi chữ số 2/1 ↔ 7 làm cho TS = Cũ + Mới (tiêu đề) + các mục tăng khác − giảm thì sửa luôn.
    if (cu && !m.nhap_tay && ((tsSo && moiSo) || prevHc(m, ma))) {
      const others = add(sum(L, isIn(...otherInc)), neg(dec));
      const cands = tsSo && moiSo ? [add(tsSo, neg(moiSo), neg(others)), add(tsSo, neg(moiSo), sum(L, isIn("PH", "DTBS", "TACH")), neg(others))] : [];
      // ưu tiên H/c kỳ trước (tháng trước trong cùng phiên hoặc đã lưu trên máy) – Cũ tháng này = H/c tháng trước
      const pv = prevHc(m, ma); if (pv) cands.unshift(pv);
      // sửa riêng từng số (vụ, bị can): chỉ đổi khi số đọc được khác và chỉ lệch ở chữ số hay nhầm
      let fixed = null;
      if (!cands.some(c => c.v === cu.v && c.b === cu.b)) for (const c of cands) {
        const v = c.v !== cu.v && c.v >= 0 && digitAlt(cu.v, c.v) ? c.v : cu.v, b = c.b !== cu.b && c.b >= 0 && digitAlt(cu.b, c.b) ? c.b : cu.b;
        if (v !== cu.v || b !== cu.b) { fixed = { v, b }; break; }
      }
      if (fixed) { G.cuSua = `${fmt(cu.v, cu.b)} → ${fmt(fixed.v, fixed.b)}`; cu = fixed; td.cu = fmt(fixed.v, fixed.b); }
    }
    if (G.cuSua) notes.push(`Số Cũ AI đọc ${G.cuSua.split(' → ')[0]} không khớp TS ${td.ts} − Mới ${td.moi}; so với TS − Mới / H/c tháng trước, đổi chữ số hay nhầm (7 ↔ 2/1, 4 ↔ 9) thì khớp → đã sửa Cũ thành ${G.cuSua.split(' → ')[1]} (xem lại ảnh)`);
    if (!cu && tsSo) { cu = add(tsSo, neg(inc), dec); cuSuyRa = true; notes.push(`Không đọc được số Cũ – suy ra từ TS sổ ghi: Cũ = ${fmt(cu.v, cu.b)} (kiểm tra lại với H/c tháng trước)`); }
    cu = cu || { v: 0, b: 0 };
    // Tiêu đề sổ tự khớp (TS = Cũ + Mới + tăng khác − giảm) mà danh sách Mới cộng lệch → danh sách bị đọc sai/thiếu, dùng số tiêu đề cho tổng (Biểu 02/03)
    if (tsSo && moiSo && L.some(isIn(...newCodes)) && (mList.v !== moiSo.v || mList.b !== moiSo.b)) {
      const t = add(cu, moiSo, sum(L, isIn(...otherInc)), neg(dec));
      if (t.v === tsSo.v && t.b === tsSo.b) { moi = moiSo; inc = add(moi, sum(Lt, isIn(...otherInc))); notes.push(`Danh sách Mới cộng được ${fmt(mList.v, mList.b)} nhưng tiêu đề sổ tự khớp với Mới ${fmt(moiSo.v, moiSo.b)} – dùng số tiêu đề để tính tổng; xem lại danh sách Mới (Biểu 10 lấy theo danh sách)`); }
    }
    const ts = add(cu, inc, neg(dec));
    return { G, L, td, s, cu, cuSuyRa, moi, mList, moiSo, inc, dec, ts, notes };
  };
  // ĐIỀU TRA
  {
    const x = stage("DT", ["M", "M_BC"], ["DTL", "DTBS", "PH", "TACH", "CD"], ["NHAP", "CDI"], () => ({ v: 0, b: 0 }));
    const s = x.s, ktdt = sum(x.L, isIn("KTDT", "KTDT_L")), dc = s("DC"), tdc = s("TDC");
    const gq = add(ktdt, dc);
    const mbc = s("M_BC");
    const mOnly = x.L.some(isIn("M", "M_BC")) && x.moi === x.mList ? s("M") : { v: x.moi.v, b: x.moi.b - mbc.b };
    r.DT = { ...x, gq, ktdt, ktdtl: s("KTDT_L"), dc, tdc, hc: add(x.ts, neg(gq), neg(tdc)), hcList: s("HC"),
      m: mOnly, mbc, dtl: s("DTL"), dtbs: s("DTBS"), ph: s("PH"), tach: s("TACH"), nhap: s("NHAP"), cd: s("CD"), cdi: s("CDI") };
  }
  postHc(r.DT, add(r.DT.gq, r.DT.tdc));
  // TRUY TỐ
  {
    const traChuaF = L => sum(L, y => y.nhom === "TRA_DT" && y.chua_nhan_lai);
    const x = stage("TT", ["M"], ["HL", "DTBS_TA", "PH", "TACH", "CD"], ["NHAP", "CDI"], traChuaF, r.DT.ktdt);
    const s = x.s, tt = sum(x.L, isIn("TT", "TT_L", "TT_TC")), dc = s("DC"), tdc = s("TDC");
    const gq = add(tt, dc);
    r.TT = { ...x, gq, tt, ttl: s("TT_L"), tttc: s("TT_TC"), dc, tdc, hc: add(x.ts, neg(gq), neg(tdc)), hcList: s("HC"),
      m: x.moi, hl: s("HL"), dtbsta: s("DTBS_TA"), ph: s("PH"), tach: s("TACH"), nhap: s("NHAP"), cd: s("CD"), cdi: s("CDI"),
      tra: s("TRA_DT"), traChua: traChuaF(x.L), traKhongToa: sum(x.L, y => y.nhom === "TRA_DT" && !y.toa_tra) };
  }
  postHc(r.TT, add(r.TT.gq, r.TT.tdc));
  // XÉT XỬ
  {
    const traChuaF = L => sum(L, y => y.nhom === "TA_TRA" && y.chua_nhan_lai);
    // vụ Tòa trả rồi VKS chuyển lại ngay trong tháng: không tính trả (88/111, 15/16), không tính nhận lại (3/7) – chỉ ghi dòng 34
    const kk = y => deAcc((y.ten || "").trim().toLowerCase()) + "|" + (y.dieu || "").trim();
    const GX = g.XX, traK = new Set(GX.muc.filter(y => y.nhom === "TA_TRA" && !y.gach_bo).map(kk)), lai = GX.muc.filter(y => y.nhom === "DTBS" && !y.gach_bo && traK.has(kk(y)));
    const laiK = new Set(lai.map(kk)), cungThang = y => laiK.has(kk(y)) && ["TA_TRA", "DTBS"].includes(y.nhom);
    const x = stage("XX", ["M"], ["TC", "DTBS", "HX", "PH"], ["CDI"], L => traChuaF(L.filter(y => !cungThang(y))), sum(r.TT.L, isIn("TT", "TT_TC")), cungThang);
    const s = x.s, xx = s("XX"), dc = s("DC"), tdc = s("TDC"), L2 = x.L.filter(y => !cungThang(y));
    r.XX = { ...x, xx, dc, tdc, hc: add(x.ts, neg(xx), neg(dc), neg(tdc)), hcList: s("HC"),
      m: x.moi, tc: s("TC"), dtbs: sum(L2, isIn("DTBS")), hx: s("HX"), ph: s("PH"), cdi: s("CDI"), tra: sum(L2, isIn("TA_TRA")), traChua: traChuaF(L2), laiCungThang: sum(lai, () => true) };
  }
  postHc(r.XX, add(r.XX.xx, r.XX.dc, r.XX.tdc));
  return r;
  // Sổ không đọc được cả TS lẫn Cũ nhưng có danh sách H/c → suy ra ngược: Cũ = H/c + giải quyết + TĐC − tăng + giảm
  function postHc(R, removed) {
    if (vb(R.td.cu) || vb(R.td.ts) || !(R.hcList.v || R.hcList.b)) return;
    R.cu = add(R.hcList, removed, neg(R.inc), R.dec);
    R.ts = add(R.cu, R.inc, neg(R.dec));
    R.hc = { ...R.hcList };
    R.cuSuyRa = true;
    R.notes.push(`Không đọc được TS và Cũ – suy ra từ danh sách H/c: Cũ = ${fmt(R.cu.v, R.cu.b)}, TS = ${fmt(R.ts.v, R.ts.b)} (kiểm tra lại với sổ)`);
  }
}

/* Hình phạt → cột Biểu 04 */
const B04COLS = ["KPT","MTNHS","MHP","TGD","CC","PT","CTKGG","TX","TREO","T3","T7","T15","T15P","CT","TH","+CAM","+CUTRU","+QUANCHE","+TUOCQ","+TICHTHU","+PT"];
const B04NAME = { KPT:"Không phạm tội", MTNHS:"Miễn TNHS", MHP:"Miễn HP", TGD:"Trường GD", CC:"Cảnh cáo", PT:"Phạt tiền", CTKGG:"CTKGG", TX:"Trục xuất", TREO:"Án treo",
  T3:"≤3 năm tù", T7:">3–7 năm", T15:">7–15 năm", T15P:">15 năm", CT:"Chung thân", TH:"Tử hình", "+CAM":"BS: Cấm đảm nhiệm", "+CUTRU":"BS: Cấm cư trú", "+QUANCHE":"BS: Quản chế",
  "+TUOCQ":"BS: Tước quyền", "+TICHTHU":"BS: Tịch thu TS", "+PT":"BS: Phạt tiền" };
function months(s) { // "8n6th tù" → 102; "27th tù" → 27; "3n tù" → 36
  const t = s.toLowerCase().replace(/năm/g, "n")
    .replace(/(\d)\s*(tháng|thg|tg|th)/g, "$1m").replace(/(\d)\s*t(?!ù|reo)/g, "$1m");
  let n = 0, th = 0, m;
  if ((m = t.match(/(\d+)\s*n/))) n = +m[1];
  if ((m = t.match(/(\d+)\s*m/))) th = +m[1];
  if (!n && !th && (m = t.match(/(\d+)/))) th = +m[1];
  return n * 12 + th;
}
function parsePenalties(str) {
  const out = [];
  String(str || "").split(";").map(s => s.trim()).filter(Boolean).forEach(seg => {
    const [main, ...bs] = seg.split("+").map(s => s.trim());
    const p = { main: null, bs: [] , raw: seg };
    const u = main.toUpperCase();
    if (/KPT/.test(u)) p.main = "KPT";
    else if (/MTNHS/.test(u)) p.main = "MTNHS";
    else if (/MHP/.test(u)) p.main = "MHP";
    else if (/TGD/.test(u)) p.main = "TGD";
    else if (/^CC\b/.test(u)) p.main = "CC";
    else if (/CTKGG/.test(u)) p.main = "CTKGG";
    else if (/TREO/.test(u)) p.main = "TREO";
    else if (/^CT\b|CHUNG THÂN/.test(u)) p.main = "CT";
    else if (/^TH\b|TỬ HÌNH/.test(u)) p.main = "TH";
    else if (/TRỤC XUẤT|^TX\b/.test(u)) p.main = "TX";
    else if (/^PT\b/.test(u)) p.main = "PT";
    else if (/TÙ|\d/.test(u)) { const mo = months(main); p.main = mo <= 36 ? "T3" : mo <= 84 ? "T7" : mo <= 180 ? "T15" : "T15P"; p.months = mo; }
    bs.forEach(b => { const x = b.toUpperCase();
      p.bs.push(/CƯ TRÚ/.test(x) ? "+CUTRU" : /QUẢN CHẾ/.test(x) ? "+QUANCHE" : /TƯỚC/.test(x) ? "+TUOCQ" : /TỊCH THU/.test(x) ? "+TICHTHU" : /CẤM/.test(x) ? "+CAM" : "+PT"); });
    out.push(p);
  });
  return out;
}

/* ---------------- Render: bảng soát ---------------- */
// Khối "Mục bắt buộc nhập": TĐC cuối kỳ, căn cứ đình chỉ / lý do TĐC (luôn hiện, không cần mở bảng từng dòng)
function batBuocHtml(m) {
  const tdc = m.giai_doan.map((g, gi) => `<div class="hdr req-row"><b style="min-width:90px;display:inline-block">${STAGES[g.ma]}</b> ${tdcCkInput(g, gi)}</div>`).join("");
  const rows = [];
  m.giai_doan.forEach((g, gi) => g.muc.forEach((x, i) => {
    if (x.gach_bo || !["DC", "TDC"].includes(x.nhom) || (g.ma === "XX" && x.nhom !== "DC")) return;
    const sel = x.nhom === "TDC"
      ? `<select data-f="can_cu" class="${normTdc(x.can_cu) ? "" : "req-sel"}"><option value="">— chọn lý do TĐC (bắt buộc) —</option>${TDC_LD.map(c => `<option value="${c[0]}" ${normTdc(x.can_cu) === c[0] ? "selected" : ""}>${c[1]} (dòng ${g.ma === "DT" ? c[2] : c[3]})</option>`).join("")}</select>`
      : g.ma === "XX" ? `<select data-f="can_cu"><option value="">Tòa đình chỉ (dòng 52/61)</option><option value="SAUTDC_TH" ${isSauTdc(x) ? "selected" : ""}>Tòa đình chỉ vụ đang TĐC – không tính giải quyết (dòng 60/69)</option></select>`
      : `<select data-f="can_cu" class="${normCanCu(x.can_cu) ? "" : "req-sel"}"><option value="">— chọn căn cứ đình chỉ (bắt buộc) —</option>${DC_CC.map(c => `<option value="${c[0]}" ${normCanCu(x.can_cu) === c[0] ? "selected" : ""}>${c[1]} (dòng ${c[2]})</option>`).join("")}</select>`;
    rows.push(`<tr data-g="${gi}" data-i="${i}"><td>${g.ma === "DT" ? "Điều tra" : g.ma === "TT" ? "Truy tố" : "Xét xử"} – ${x.nhom === "DC" ? "Đình chỉ" : "Tạm đình chỉ"}</td><td>${esc(x.ten)} ${esc(x.dieu)}</td><td class="n">${fmt(x.vu, x.bc)}</td><td>${sel}</td></tr>`);
  }));
  return `<h3>Tạm đình chỉ tính đến cuối kỳ</h3>${tdc}
    <h3>Căn cứ đình chỉ / lý do tạm đình chỉ</h3>${rows.length ? `<div class="wide"><table class="ed"><thead><tr><th>Loại</th><th>Vụ</th><th>Vụ/BC</th><th>Căn cứ / lý do</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>` : `<p class="hint">Tháng này không có vụ đình chỉ / tạm đình chỉ. Nếu có vụ đang TĐC được đình chỉ (hết thời hiệu…) thì mở "Xem / sửa từng dòng" để thêm dòng ĐC.</p>`}`;
}
function renderAll() {
  try { saveHc(M()); } catch (e) {}
  const m = M();
  $("#monthLabel").textContent = "Tháng " + (m.thang || "?");
  cheDoNhap(!!m.nhap_tay);
  $("#warnings").innerHTML = m.nghi_van_chung.length ? `<div class="chk-bad"><b>AI lưu ý:</b><br>${m.nghi_van_chung.map(esc).join("<br>")}</div>` : "";
  checks(m, compute(m));   // đánh dấu trước các dòng nghi đọc sai để tô vàng
  $("#stages").innerHTML = m.giai_doan.map((g, gi) => stageHtml(g, gi)).join("") + chuyenDeHtml(m);
  $("#batbuoc").innerHTML = batBuocHtml(m) + hoatDongHtml(m) + dacBietHtml(m);
  bindEditors();
  bindHoatDong();
  bindDacBiet();
  recalc();
}
function stageHtml(g, gi) {
  const td = g.tieu_de;
  const opts = sel => Object.entries(NHOM[g.ma]).map(([k, v]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${esc(v)}</option>`).join("");
  const rows = g.muc.map((x, i) => `
    <tr data-g="${gi}" data-i="${i}" class="${x.nghi_van ? "unsure" : ""} ${x.gach_bo ? "struck" : ""}" title="${esc(x.nghi_van)}">
      <td><select data-f="nhom">${opts(x.nhom)}</select></td>
      ${M().nhap_tay ? "" : `<td class="w-s"><input data-f="stt" value="${esc(x.stt)}"></td>`}
      <td><input data-f="ten" value="${esc(x.ten)}" placeholder="${M().nhap_tay ? "tên bị can / vụ" : ""}"></td>
      <td class="w-n"><input data-f="dieu" value="${esc(x.dieu)}"></td>
      <td class="w-n"><input data-f="vu" type="number" min="0" value="${x.vu}"></td>
      <td class="w-n"><input data-f="bc" type="number" min="0" value="${x.bc}"></td>
      <td>${x.nhom === "TDC" && g.ma !== "XX" ? `<select data-f="can_cu" class="${normTdc(x.can_cu) ? "" : "req-sel"}" title="Lý do tạm đình chỉ – bắt buộc"><option value="">— chọn lý do TĐC (bắt buộc) —</option>${TDC_LD.map(c => `<option value="${c[0]}" ${normTdc(x.can_cu) === c[0] ? "selected" : ""}>${c[1]} (dòng ${g.ma === "DT" ? c[2] : c[3]})</option>`).join("")}</select>${x.bc === 0 ? `<div class="status">vụ chưa xác định bị can → cũng tính dòng 135</div>` : ""}` : x.nhom === "DC" && g.ma !== "XX" ? `<select data-f="can_cu" class="${normCanCu(x.can_cu) ? "" : "req-sel"}" title="Căn cứ đình chỉ – bắt buộc"><option value="">— chọn căn cứ (bắt buộc) —</option>${DC_CC.map(c => `<option value="${c[0]}" ${normCanCu(x.can_cu) === c[0] ? "selected" : ""}>${c[1]} (dòng ${c[2]})</option>`).join("")}</select>` : `<input data-f="can_cu" value="${esc(x.can_cu)}" placeholder="${g.ma === "XX" ? "" : "căn cứ / lý do"}">`}</td>
      <td>${g.ma === "XX" ? `<input data-f="hinh_phat" value="${esc(x.hinh_phat)}" placeholder="12th CTKGG; 18th treo +PT 10tr">` : ""}
          ${["TRA_DT","TA_TRA"].includes(x.nhom) ? `<label title="Cuối tháng chưa nhận lại hồ sơ"><input type="checkbox" data-f="chua_nhan_lai" ${x.chua_nhan_lai ? "checked" : ""}> chưa nhận lại</label>` : ""}
          ${x.nhom === "TRA_DT" ? `<label><input type="checkbox" data-f="toa_tra" ${x.toa_tra ? "checked" : ""}> vụ Tòa trả</label>` : ""}</td>
      <td><input data-f="ghi_chu" value="${esc([x.ghi_chu, x.nghi_van && "⚠ " + x.nghi_van].filter(Boolean).join(" | "))}"></td>
      ${M().nhap_tay ? "" : `<td class="n"><input type="checkbox" data-f="gach_bo" ${x.gach_bo ? "checked" : ""} title="Dòng bị gạch – không tính"></td>`}
      <td class="n">${x.trang !== undefined && images[x.trang] ? `<button class="del" data-img="${x.trang}" title="Xem ảnh trang ${x.trang + 1}">🖼</button>` : ""}<button class="del" data-del="1" title="Xóa dòng">✕</button></td>
    </tr>`).join("");
  if (M().nhap_tay) return `<div class="stage">
    <h3>${STAGES[g.ma]} <span class="status" id="sum-${g.ma}"></span></h3>
    <div class="hdr"><label title="Tự lấy = H/c tháng trước; sửa nếu khác">Cũ (còn lại kỳ trước) <input data-g="${gi}" data-h="cu" value="${esc(td.cu || "")}" placeholder="v/bc"></label>
      <span class="status">${(() => { const p = prevHc(M(), g.ma); return p ? `= H/c tháng trước ${fmt(p.v, p.b)}` : "nhập số vụ/bị can còn lại cuối tháng trước"; })()}</span></div>
    <p class="hint" style="margin:6px 14px">${NHAP_HINT[g.ma]}</p>
    <div class="wide"><table class="ed"><thead><tr><th>Loại</th><th>Tên</th><th>Điều</th><th>Vụ</th><th>BC</th><th>Căn cứ / lý do</th><th>${g.ma === "XX" ? "Hình phạt từng bị cáo" : "Trả hồ sơ"}</th><th>Ghi chú</th><th></th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <div class="row quick">${NHAP_NHANH[g.ma].map(([k, t]) => `<button class="ghost add" data-qadd="${gi}" data-qn="${k}">+ ${t}</button>`).join("")}</div>
  </div>`;
  return `<div class="stage">
    <h3>${STAGES[g.ma]} <span class="status" id="sum-${g.ma}"></span></h3>
    <div class="hdr">Sổ ghi:
      ${["ts","cu","moi","gq","hc"].map(k => `<label>${{ts:"TS",cu:"Cũ",moi:"Mới",gq:"gq",hc:"H/c"}[k]} <input data-g="${gi}" data-h="${k}" value="${esc(td[k] || "")}" placeholder="v/bc"></label>`).join("")}
      ${td.khac ? `<span class="status">${esc(td.khac)}</span>` : ""}
    </div>
    <div class="wide"><table class="ed"><thead><tr><th>Nhóm</th><th>STT</th><th>Tên</th><th>Điều</th><th>Vụ</th><th>BC</th><th>Căn cứ</th><th>${g.ma === "XX" ? "Hình phạt từng bị cáo" : "Trả hồ sơ"}</th><th>Ghi chú</th><th title="Gạch bỏ">Gạch</th><th>${images.length ? `<button class="del" data-allimg="1" title="Xem ảnh các trang">🖼</button>` : ""}</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <button class="ghost add" data-add="${gi}">+ Thêm dòng</button>
  </div>`;
}
function chuyenDeHtml(m) {
  const rows = m.chuyen_de.map((c, i) => `<tr data-cd="${i}"><td class="w-n"><input data-cf="loai" value="${esc(c.loai)}"></td><td><input data-cf="noi_dung" value="${esc(c.noi_dung)}"></td><td class="n"><button class="del" data-cdel="${i}">✕</button></td></tr>`).join("");
  return `<div class="stage"><h3>4. Ghi chú chuyên đề (CTN, CH, BH18, TĐ, PTRKN, KN…)</h3>
    <div class="wide"><table class="ed"><thead><tr><th>Loại</th><th>Nội dung</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <button class="ghost add" data-cadd="1">+ Thêm ghi chú</button></div>`;
}
// Xem ảnh trang sổ bên cạnh bảng để đối chiếu
function showPage(i) {
  let v = $("#viewer");
  if (!v) {
    v = document.createElement("div"); v.id = "viewer";
    v.innerHTML = `<div class="vbar"><button data-v="-1">◀</button><span id="vlabel"></span><button data-v="1">▶</button><button data-v="z">🔍</button><button data-v="x">✕</button></div><div class="vimg"><img id="vimg"></div>`;
    document.body.appendChild(v);
    v.querySelectorAll("[data-v]").forEach(b => b.onclick = () => {
      const a = b.dataset.v, cur = +v.dataset.i;
      if (a === "x") v.hidden = true;
      else if (a === "z") v.classList.toggle("big");
      else showPage(Math.min(images.length - 1, Math.max(0, cur + +a)));
    });
  }
  v.hidden = false; v.dataset.i = i;
  $("#vimg").src = images[i].dataUrl;
  $("#vlabel").textContent = `Trang ${i + 1}/${images.length}`;
}
function bindEditors() {
  $$("#stages [data-allimg]").forEach(b => b.onclick = () => showPage(0));
  $$("#result tr[data-g]").forEach(tr => {
    const x = M().giai_doan[+tr.dataset.g].muc[+tr.dataset.i];
    $$("[data-f]", tr).forEach(inp => {
      inp.onchange = inp.oninput = () => {
        const f = inp.dataset.f;
        if (inp.type === "checkbox") x[f] = inp.checked;
        else if (f === "vu" || f === "bc") x[f] = toInt(inp.value);
        else if (f === "ghi_chu") { x.ghi_chu = inp.value; x.nghi_van = ""; }
        else x[f] = inp.value;
        if (f === "nhom" && ["TRA_DT", "TA_TRA"].includes(x.nhom)) x.chua_nhan_lai = true;
        if (f === "nhom" || f === "gach_bo" || (f === "can_cu" && ["DC", "TDC"].includes(x.nhom))) { renderAll(); return; }
        recalc();
      };
    });
    const ib = $("[data-img]", tr); if (ib) ib.onclick = () => showPage(+ib.dataset.img);
    const dl = $("[data-del]", tr); if (dl) dl.onclick = () => { M().giai_doan[+tr.dataset.g].muc.splice(+tr.dataset.i, 1); renderAll(); };
  });
  $$("#result [data-h]").forEach(inp => inp.oninput = () => { M().giai_doan[+inp.dataset.g].tieu_de[inp.dataset.h] = inp.value;
    if (inp.dataset.h === "cu") M().giai_doan[+inp.dataset.g].tieu_de.cu_tay = true;
    if (inp.dataset.h === "tdc_ck") { inp.closest("label").classList.toggle("empty", !vb(inp.value)); saveHc(M()); }
    recalc(); });
  $$("#stages [data-qadd]").forEach(b => b.onclick = () => {
    const g = M().giai_doan[+b.dataset.qadd], nh = b.dataset.qn;
    g.muc.push({ nhom: nh, stt: "", ten: "", dieu: "", vu: 1, bc: ["M_BC"].includes(nh) ? 1 : 1, can_cu: "", hinh_phat: "", chua_nhan_lai: ["TRA_DT", "TA_TRA"].includes(nh), toa_tra: false, gach_bo: false, ghi_chu: "", nghi_van: "" });
    if (nh === "M_BC") g.muc[g.muc.length - 1].vu = 0;
    renderAll();
    const trs = $$(`#stages tr[data-g="${b.dataset.qadd}"]`); const t = trs[trs.length - 1]; if (t) { const i = $("[data-f=ten]", t); i && i.focus(); }
  });
  $$("#stages [data-add]").forEach(b => b.onclick = () => {
    const g = M().giai_doan[+b.dataset.add];
    g.muc.push({ nhom: "HC", stt: "", ten: "", dieu: "", vu: 1, bc: 1, can_cu: "", hinh_phat: "", chua_nhan_lai: false, toa_tra: false, gach_bo: false, ghi_chu: "", nghi_van: "" });
    renderAll();
  });
  $$("#stages tr[data-cd]").forEach(tr => {
    const c = M().chuyen_de[+tr.dataset.cd];
    $$("[data-cf]", tr).forEach(inp => inp.oninput = () => { c[inp.dataset.cf] = inp.value; recalc(); });
  });
  $$("#stages [data-cdel]").forEach(b => b.onclick = () => { M().chuyen_de.splice(+b.dataset.cdel, 1); renderAll(); });
  $$("#stages [data-cadd]").forEach(b => b.onclick = () => { M().chuyen_de.push({ loai: "KHAC", noi_dung: "" }); renderAll(); });
}

/* ---------------- Kiểm tra ---------------- */
function recalc() {
  const m = M(), r = compute(m);
  if (m.nhap_tay) { ["DT", "TT", "XX"].forEach(k => { const G = m.giai_doan.find(x => x.ma === k); G.tieu_de.hc_tinh = fmt(r[k].hc.v, r[k].hc.b); }); luuThang(m); }
  ["DT", "TT", "XX"].forEach(k => {
    const x = r[k];
    $("#sum-" + k).textContent = `Tính được: TS ${fmt(x.ts.v, x.ts.b)} · ${k === "XX" ? "Đã XX " + fmt(x.xx.v, x.xx.b) : "GQ " + fmt(x.gq.v, x.gq.b)} · H/c ${fmt(x.hc.v, x.hc.b)}`;
  });
  const cs = checks(m, r);
  $("#checks").innerHTML = cs.map(c => `<div class="${c.ok === "warn" ? "chk-warn" : c.ok ? "chk-ok" : "chk-bad"}">${c.ok === "warn" ? "⚠" : c.ok ? "✔" : "✖"} ${c.msg}</div>`).join("")
    + (images.length && cs.some(c => c.ok === false && c.st) ? `<div class="row" style="margin-top:8px"><button id="btnRecheck" class="primary">🔍 Nhờ AI đọc lại các phần còn lệch</button><span class="status" id="recheckMsg"></span></div>` : "");
  const rb = $("#btnRecheck"); if (rb) rb.onclick = () => recheck(false);
  renderBieu();
  $("#transcript").value = transcript(m, r);
}
const add2 = (a, b) => ({ v: a.v + b.v, b: a.b + b.b });
function checks(m, r) {
  const out = [], g = Object.fromEntries(m.giai_doan.map(x => [x.ma, x]));
  let k = "";
  const cmp = (label, sổ, tinh) => {
    const s = vb(sổ); if (!s) return;
    const ok = s.v === tinh.v && s.b === tinh.b;
    out.push({ ok, st: k, msg: `${label}: sổ ghi <b>${fmt(s.v, s.b)}</b>, tính từ danh sách <b>${fmt(tinh.v, tinh.b)}</b>${ok ? "" : " – cần xem lại"}` });
  };
  [["DT", "Điều tra"], ["TT", "Truy tố"], ["XX", "Xét xử"]].forEach(([kk, name]) => {
    k = kk;
    const x = r[k], td = g[k].tieu_de;
    x.notes.forEach(t => out.push({ ok: /Không đọc được|đã sửa|Danh sách Mới/.test(t) ? "warn" : true, msg: `${name}: ${t}${/Cũ/.test(t) ? " – nên nhập đúng số ở ô Cũ" : ""}.` }));
    { const cuSo = vb(td.cu), tsSo = vb(td.ts);
      if (cuSo && tsSo && !x.cuSuyRa) {
        const need = { v: tsSo.v - x.inc.v + x.dec.v, b: tsSo.b - x.inc.b + x.dec.b };
        const gopTs = [x.cdi, x.traChua].filter(p => p && (p.v || p.b)).reduce((a, p) => ({ v: a.v + p.v, b: a.b + p.b }), { v: 0, b: 0 });
        const needGop = { v: need.v - gopTs.v, b: need.b - gopTs.b };
        if ((need.v !== cuSo.v || need.b !== cuSo.b) && !(needGop.v === cuSo.v && needGop.b === cuSo.b) && need.v >= 0 && need.b >= 0)
          { const pv = prevHc(m, k), pvOk = pv && pv.v === cuSo.v && pv.b === cuSo.b;
          out.push({ ok: false, st: k, msg: `${name}: Cũ <b>${fmt(cuSo.v, cuSo.b)}</b> (theo sổ${pvOk ? ", khớp H/c tháng trước" : pv ? `; H/c tháng trước ${fmt(pv.v, pv.b)}` : ""}) + các mục tăng − giảm đọc được = <b>${fmt(cuSo.v + x.inc.v - x.dec.v, cuSo.b + x.inc.b - x.dec.b)}</b>, nhưng TS sổ ghi <b>${fmt(tsSo.v, tsSo.b)}</b> – lệch ${fmt(tsSo.v - cuSo.v - x.inc.v + x.dec.v, tsSo.b - cuSo.b - x.inc.b + x.dec.b)}. ${pvOk ? "Cũ đã đúng, lỗi nằm ở danh sách Mới/phục hồi/tách… – xem dòng nào thừa hoặc thiếu." : "Kiểm tra số Cũ trên ảnh (7 hay bị đọc thành 2/1) – nên đối chiếu H/c tháng trước trên phần mềm thống kê – rồi đến danh sách Mới."}` }); }
      } }
    if (!vb(td.cu) && !vb(td.ts) && !x.cuSuyRa) out.push({ ok: false, st: k, msg: `${name}: chưa có số "Cũ" và "TS" – nhập ở ô Cũ để tính tổng thụ lý.` });
    // danh sách Mới so với số Mới sổ ghi
    const moiSo = vb(td.moi);
    if (moiSo && x.L.some(isIn("M", "M_BC"))) {
      const lst = sum(x.L, isIn("M", "M_BC"));
      // sổ hay cộng luôn trả hồ sơ / phục hồi / tách / tỉnh chuyển về vào số "Mới"
      const extras = ["DTBS", "PH", "TACH", "TC", "HL", "DTBS_TA"].filter(c => x.L.some(isIn(c)));
      let gop = null;
      for (let mask = 1; mask < (1 << extras.length) && !gop; mask++) {
        const cs = extras.filter((_, i) => mask & (1 << i)), t = sum(x.L, isIn("M", "M_BC", ...cs));
        if (t.v === moiSo.v && t.b === moiSo.b) gop = cs;
      }
      if (gop && k === "XX" && gop.join() === "TC") out.push({ ok: true, st: k, msg: `${name}: Mới sổ ghi <b>${fmt(moiSo.v, moiSo.b)}</b> gồm cả vụ tỉnh chuyển về – đúng với dòng 9/12 (đã gồm dòng 10/13).` });
      else       if (gop && (lst.v !== moiSo.v || lst.b !== moiSo.b)) out.push({ ok: "warn", st: k, msg: `${name}: số Mới sổ ghi <b>${fmt(moiSo.v, moiSo.b)}</b> đã gộp cả ${gop.map(c => CODE[c]).join(", ")}; phần mềm tách riêng nên Mới đúng là <b>${fmt(lst.v, lst.b)}</b> – không phải lỗi đọc.` });
      else if (lst.v !== moiSo.v || lst.b !== moiSo.b) out.push({ ok: false, st: k, msg: `${name} – danh sách Mới cộng được <b>${fmt(lst.v, lst.b)}</b>, sổ ghi Mới <b>${fmt(moiSo.v, moiSo.b)}</b> – có thể AI chép trùng/thiếu một dòng, hoặc dòng bị gạch chưa đánh dấu "Gạch".` });
    }
    const soGop = (so, base, parts) => { const sv = vb(so); if (!sv) return null;
      for (let mask = 1; mask < (1 << parts.length); mask++) { const ps = parts.filter((_, i) => mask & (1 << i)); const t = ps.reduce((a, [, p]) => ({ v: a.v + p.v, b: a.b + p.b }), { ...base });
        if (t.v === sv.v && t.b === sv.b && !(base.v === sv.v && base.b === sv.b)) return ps.map(([t]) => t); } return null; };
    const tsParts = [["chuyển đi", x.cdi || { v: 0, b: 0 }], ["trả hồ sơ chưa nhận lại", x.traChua || { v: 0, b: 0 }]].filter(([, p]) => p.v || p.b);
    const tsGop = soGop(td.ts, x.ts, tsParts);
    if (tsGop) out.push({ ok: "warn", st: k, msg: `${name} – TS: sổ ghi <b>${td.ts}</b> là chưa trừ ${tsGop.join(", ")}; phần mềm trừ riêng nên TS đúng là <b>${fmt(x.ts.v, x.ts.b)}</b> – không phải lỗi đọc.` });
    else if (!x.cuSuyRa) cmp(`${name} – TS`, td.ts, x.ts);
    if (k !== "XX") {
      const gqGop = soGop(td.gq, x.gq, [["TĐC", x.tdc], ["chuyển đi", x.cdi || { v: 0, b: 0 }], ["trả hồ sơ ĐTBS", x.tra || { v: 0, b: 0 }]].filter(([, p]) => p.v || p.b));
      if (gqGop)
        out.push({ ok: "warn", msg: `${name} – gq: sổ ghi <b>${td.gq}</b> là đã gộp cả ${gqGop.join(", ")}; phần mềm tách riêng nên gq đúng là <b>${fmt(x.gq.v, x.gq.b)}</b> – không phải lỗi đọc.` });
      else cmp(`${name} – gq (theo cách tính phần mềm)`, td.gq, x.gq);
    }
    { const hcGop = soGop(td.hc, x.hc, [["vụ trả hồ sơ chưa nhận lại", x.traChua || { v: 0, b: 0 }]].filter(([, p]) => p.v || p.b));
      if (hcGop) out.push({ ok: "warn", st: k, msg: `${name} – H/c: sổ ghi <b>${td.hc}</b> là chưa trừ ${hcGop.join(", ")}; theo biểu (dòng 15/16 trừ khỏi tổng thụ lý) H/c đúng là <b>${fmt(x.hc.v, x.hc.b)}</b> – tháng sau Cũ cũng phải bằng số này.` });
      else cmp(`${name} – H/c`, td.hc, x.hc); }
    if (x.hcList.v || x.hcList.b) {
      const ok = x.hcList.v === x.hc.v && x.hcList.b === x.hc.b;
      out.push({ ok, st: k, msg: `${name} – danh sách H/c cộng được <b>${fmt(x.hcList.v, x.hcList.b)}</b> so với TS − giải quyết − TĐC = <b>${fmt(x.hc.v, x.hc.b)}</b>` });
    }
  });
  // cùng một vụ xuất hiện ở hai danh sách nối tiếp nhau mà số bị can khác nhau → nhiều khả năng đọc sai chữ số
  const key = x => (x.ten || "").trim().toLowerCase() + "|" + (x.dieu || "").trim();
  const pairs = [
    [r.DT.L.filter(isIn("KTDT", "KTDT_L")), "Điều tra – đề nghị truy tố", r.TT.L.filter(isIn("M", "HL")), "Truy tố – mới", "TT"],
    [r.TT.L.filter(isIn("TT", "TT_L", "TT_TC")), "Truy tố – đã truy tố", r.XX.L.filter(isIn("M", "TC", "DTBS")), "Xét xử – mới", "XX"],
    [r.DT.L.filter(isIn("M")), "Điều tra – mới", r.DT.L.filter(isIn("HC")), "Điều tra – H/c", "DT"],
    [r.TT.L.filter(isIn("M", "HL")), "Truy tố – mới", r.TT.L.filter(isIn("HC")), "Truy tố – H/c", "TT"],
    [r.XX.L.filter(isIn("M", "TC", "DTBS")), "Xét xử – mới", r.XX.L.filter(isIn("HC")), "Xét xử – H/c", "XX"],
  ];
  pairs.forEach(([A, an, B, bn, st]) => {
    A.forEach(a => {
      const same = B.filter(b => key(b) === key(a));
      if (same.length === 1 && same[0].bc !== a.bc) {
        out.push({ ok: false, st, msg: `Vụ <b>${esc(a.ten)} ${esc(a.dieu)}</b>: ${an} ghi <b>${fmt(a.vu, a.bc)}</b> nhưng ${bn} ghi <b>${fmt(same[0].vu, same[0].bc)}</b> – một trong hai bị đọc sai (hay gặp: số 7 viết như chữ J bị đọc thành 2 hoặc 1). Xem ảnh và sửa.` });
        a.nghi_van = a.nghi_van || "Lệch số bị can với danh sách giai đoạn sau"; same[0].nghi_van = same[0].nghi_van || "Lệch số bị can với danh sách giai đoạn trước";
      }
    });
  });
  // vụ chuyển giai đoạn phải có mặt ở danh sách giai đoạn sau (sổ hay quên ghi một vụ ở một bên)
  const names = L => L.map(x => `${esc(x.ten)} ${esc(x.dieu)} ${fmt(x.vu, x.bc)}`).join("; ");
  const flow = [
    [r.DT.L.filter(isIn("KTDT", "KTDT_L")), "Điều tra đề nghị truy tố", r.TT.L.filter(isIn("M", "HL")), "Truy tố – mới/hoàn lại", "TT", [r.TT.moiSo]],
    [r.TT.L.filter(isIn("TT", "TT_L", "TT_TC")), "Truy tố đã truy tố", r.XX.L.filter(isIn("M", "TC", "DTBS")), "Xét xử – mới/nhận lại", "XX", [r.XX.moiSo]],
  ];
  flow.forEach(([A, an, B, bn, st]) => {
    A = A.filter(x => (x.ten || "").trim()); B = B.filter(x => (x.ten || "").trim());
    if (!A.length || !B.length) return;
    const ten = x => deAcc((x.ten || "").trim().toLowerCase());
    const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
      for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
    const giong = (a, b) => (a.dieu || "").trim() === (b.dieu || "").trim() && (lev(ten(a), ten(b)) <= 1 || (ten(a)[0] === ten(b)[0] && a.bc === b.bc));
    const thieuB = A.filter(a => !B.some(b => giong(a, b))), thieuA = B.filter(b => !A.some(a => giong(a, b)) && b.nhom !== "TC");
    if (thieuB.length) out.push({ ok: false, st, msg: `${an} có nhưng ${bn} không có: <b>${names(thieuB)}</b> – sổ (hoặc AI) bỏ sót vụ ở danh sách sau; nếu bỏ sót thì số Mới/H/c của ${bn.split(" –")[0]} trong phần mềm sẽ lệch.` });
    if (thieuA.length) out.push({ ok: "warn", st, msg: `${bn} có nhưng ${an} tháng này không có: <b>${names(thieuA)}</b> – kiểm tra vụ này chuyển sang từ tháng trước hay sổ quên ghi ở phần trước.` });
  });
  { // tổng số truy tố phải bằng số Tòa nhận (mới + ĐTBS nhận lại, không kể tỉnh chuyển về)
    const tt = r.TT.tt, nhan = sum(r.XX.L, isIn("M", "DTBS"));
    if ((tt.v || tt.b) && r.XX.L.some(isIn("M", "DTBS")) && (tt.v !== nhan.v || tt.b !== nhan.b))
      out.push({ ok: false, st: "XX", msg: `Truy tố ${fmt(tt.v, tt.b)} nhưng Xét xử nhận mới + nhận lại sau ĐTBS chỉ ${fmt(nhan.v, nhan.b)} (Biểu 03 dòng 9/12 + 3/7). Hay gặp: vụ Tòa trả rồi truy tố lại trong cùng tháng mà quên ghi phần Tòa nhận lại.` });
  }
  r.XX.L.filter(isIn("TC")).forEach(x => { if (!x.vu && x.bc) out.push({ ok: false, st: "XX", msg: `Tỉnh chuyển về <b>${esc(x.ten)} ${esc(x.dieu)}</b> ghi 0 vụ/${x.bc} bị can – dòng 10/13 Biểu 03 phải có số vụ (1).` }); });
  r.XX.L.filter(isIn("TA_TRA")).forEach(x => {
    const lai = r.TT.L.some(y => key(y) === key(x) && /TT/.test(y.nhom)), nhan = r.XX.L.some(y => key(y) === key(x) && y.nhom === "DTBS");
    if (lai && !nhan) out.push({ ok: false, st: "XX", msg: `Vụ <b>${esc(x.ten)} ${esc(x.dieu)}</b>: Tòa trả rồi VKS truy tố lại ngay trong tháng – phần Xét xử cần thêm dòng ĐTBS (Tòa nhận lại, Biểu 03 dòng 3/7) và Biểu 10 cột Tòa trả vẫn phải ghi vụ này.` });
  });
  { // phục hồi: số bị can theo danh sách, không chuyển sang Mới
    const ph = r.DT.ph; if (ph.v && ph.b < ph.v) out.push({ ok: "warn", st: "DT", msg: `Phục hồi ${fmt(ph.v, ph.b)}: ít bị can hơn số vụ – kiểm tra lại; bị can của vụ phục hồi nhập dòng 69, không nhập vào dòng 72 (Mới).` });
  }
  [["DT", "Điều tra", ["KTDT", "KTDT_L"]], ["TT", "Truy tố", ["TT", "TT_L", "TT_TC"]]].forEach(([st, name, main]) => {
    const gs = vb(g[st].tieu_de.gq), R = r[st]; if (!gs) return;
    const chinh = sum(R.L, isIn(...main)), du = { v: gs.v - chinh.v - R.tdc.v - (R.cdi?.v || 0) - (R.tra?.v || 0), b: gs.b - chinh.b - R.tdc.b - (R.cdi?.b || 0) - (R.tra?.b || 0) };
    if ((R.dc.v || R.dc.b) && (du.v - R.dc.v > 0 || du.b - R.dc.b > 0)) out.push({ ok: false, st, msg: `${name}: sổ ghi gq ${fmt(gs.v, gs.b)} nhưng danh sách (truy tố/KTĐT ${fmt(chinh.v, chinh.b)} + đình chỉ ${fmt(R.dc.v, R.dc.b)}${R.tdc.v ? ` + TĐC ${fmt(R.tdc.v, R.tdc.b)}` : ""}) còn thiếu <b>${fmt(du.v - R.dc.v, du.b - R.dc.b)}</b> – AI có thể bỏ sót dòng cuối danh sách gq (hay ở cuối cột hoặc đầu trang sau). Thêm dòng còn thiếu.` });
    else if (!R.dc.v && !R.dc.b && (du.v > 0 || du.b > 0)) out.push({ ok: false, st, msg: `${name}: sổ ghi gq ${fmt(gs.v, gs.b)} nhưng danh sách chỉ có ${fmt(chinh.v, chinh.b)}${R.tdc.v ? ` + TĐC ${fmt(R.tdc.v, R.tdc.b)}` : ""} và chưa có dòng đình chỉ – còn thiếu ${fmt(du.v, du.b)}, thường là vụ đình chỉ (ghi "(ĐC)" bên cạnh). Đổi nhóm dòng đó thành ĐC để dòng 100/117 không bị 0/0.` });
  });
  ["DT", "TT", "XX"].forEach(ma => { const v = vb(g[ma].tieu_de.tdc_ck), gy = goiYTdcCk(m, ma);
    if (v && gy && (v.v !== gy.v || v.b !== gy.b)) out.push({ ok: "warn", st: ma, msg: `TĐC cuối kỳ ${STAGES[ma]} nhập <b>${fmt(v.v, v.b)}</b> nhưng theo công thức (cuối kỳ trước + TĐC − phục hồi − đình chỉ vụ đang TĐC) là <b>${fmt(gy.v, gy.b)}</b> – kiểm tra có vụ TĐC nào được phục hồi/đình chỉ mà sổ không ghi.` }); });
  ["DT", "TT", "XX"].forEach(ma => { if (!vb(g[ma].tieu_de.tdc_ck)) { const gy = goiYTdcCk(m, ma); out.push({ ok: false, st: ma, msg: `<b style="color:#b00020">Chưa nhập TĐC cuối kỳ</b> ${STAGES[ma]} (dòng ${TDC_CK[ma][0]}) – bắt buộc${gy ? `, gợi ý ${fmt(gy.v, gy.b)}` : ""}. Nhập ở ô màu đỏ đầu phần ${STAGES[ma]}.` }); } });
  // Quy chuẩn rút từ 11 tháng phần mềm: TT mới (270/271) = ĐT đề nghị truy tố (92/95); XX mới (9/12) = TT truy tố (292/296, không kể truy tố lại) + tỉnh chuyển về
  { const kt = sum(r.DT.L, isIn("KTDT", "KTDT_L")), tm = r.TT.m;
    if ((kt.v || kt.b) && (tm.v !== kt.v || tm.b !== kt.b)) out.push({ ok: false, st: "TT", msg: `Truy tố – Mới <b>${fmt(tm.v, tm.b)}</b> khác Điều tra đề nghị truy tố <b>${fmt(kt.v, kt.b)}</b>. Trên phần mềm 11 tháng qua dòng 270/271 luôn bằng dòng 92/95 – kiểm tra lại một trong hai danh sách.` });
    const tt = sum(r.TT.L, isIn("TT", "TT_TC")), xm = add2(r.XX.m, r.XX.tc);
    if ((tt.v || tt.b) && (xm.v !== tt.v + r.XX.tc.v || xm.b !== tt.b + r.XX.tc.b) && r.XX.m.v !== tt.v) out.push({ ok: false, st: "XX", msg: `Xét xử – Mới <b>${fmt(r.XX.m.v, r.XX.m.b)}</b> khác Truy tố đã truy tố <b>${fmt(tt.v, tt.b)}</b> (không kể truy tố lại). Phần mềm: dòng 9/12 = dòng 292/296 (trừ 293/297) + vụ tỉnh chuyển về.` }); }
  hdChecks(m, r, out);
  dbChecks(m, out);
  r.DT.L.filter(isIn("NHAP")).forEach(x => { if (!x.bc) out.push({ ok: false, st: "DT", msg: `Nhập vụ <b>${esc(x.ten)} ${esc(x.dieu)}</b> đang ghi ${fmt(x.vu, x.bc)} – phần mềm trừ cả bị can của vụ bị nhập (dòng 61/68 thường là 1/1). Sửa số bị can cho đúng.` }); });
  // cảnh báo theo quy ước
  if (r.DT.cdi.v || r.DT.tdc.v) out.push({ ok: true, msg: `Điều tra: chuyển đi ${fmt(r.DT.cdi.v, r.DT.cdi.b)} và TĐC ${fmt(r.DT.tdc.v, r.DT.tdc.b)} đã được tách khỏi gq (dòng 75/76, 134/141).` });
  if (r.TT.tra.v) out.push({ ok: true, msg: `Truy tố: ${fmt(r.TT.tra.v, r.TT.tra.b)} trả hồ sơ ĐTBS KHÔNG tính vào gq; ${fmt(r.TT.traChua.v, r.TT.traChua.b)} chưa nhận lại → dòng 278/279.` });
  if (r.TT.tra.v && !r.DT.dtbs.v) out.push({ ok: false, msg: `Truy tố có vụ trả hồ sơ cho CQĐT nhưng phần Điều tra chưa có dòng ĐTBS (nhận lại để ĐTBS – dòng 59/66).` });
  if (r.XX.tra.v && !r.TT.dtbsta.v) out.push({ ok: false, msg: `Xét xử có vụ Tòa trả hồ sơ nhưng phần Truy tố chưa có dòng ĐTBS-TA (dòng 262/267).` });
  const xxPen = r.XX.L.filter(isIn("XX"));
  xxPen.forEach(x => { const n = parsePenalties(x.hinh_phat).length; if (n !== x.bc) out.push({ ok: false, msg: `Hình phạt vụ <b>${esc(x.ten)} ${esc(x.dieu)}</b>: ${n} bị cáo có hình phạt / ${x.bc} bị cáo (Biểu 04 sẽ thiếu – sổ không ghi thì nhập tay vào ô Hình phạt, ví dụ "18th tù", "12th treo").` }); });
  const dc91 = [...r.DT.L, ...r.TT.L].filter(x => x.nhom === "DC" && /91/.test(x.can_cu));
  if (dc91.length && !m.chuyen_de.some(c => /CTN|CH/i.test(c.loai))) out.push({ ok: "warn", msg: `Có đình chỉ K2 Đ91 (xử lý chuyển hướng) nhưng chưa ghi chú CTN/CH – nhớ đưa vào Biểu 13 và 13.2 (ghi biện pháp).` });
  return out;
}

/* ---------------- Lý do tạm đình chỉ (Biểu 02 dòng 136–140/142–146 ĐT; 327–331/333–337 TT) ---------------- */
const TDC_LD = [
  ["CXDBC", "Chưa xác định được bị can (chỉ tính dòng 135)", "135", "—"],
  ["229a", "Điểm a K1 Đ229 – không biết rõ bị can ở đâu, đã hết thời hạn", "136/142", "327/333"],
  ["229b", "Điểm b K1 Đ229 – bị can bệnh tâm thần / bệnh hiểm nghèo (có KL giám định)", "137/143", "328/334"],
  ["229c", "Điểm c K1 Đ229 – chờ kết quả giám định, định giá, tương trợ tư pháp, đã hết thời hạn", "138/144", "329/335"],
  ["BKK", "Bất khả kháng do thiên tai, dịch bệnh, đã hết thời hạn", "139/145", "330/336"],
  ["KHAC", "Vì các lý do khác", "140/146", "331/337"],
];
function normTdc(t) {
  const s = deAcc(t || "").toUpperCase().replace(/\s+/g, " ").trim();
  if (!s) return "";
  if (TDC_LD.some(c => c[0] === s)) return s;
  if (/CHUA X(AC )?D|CXD/.test(s)) return "CXDBC";
  if (/THIEN TAI|DICH BENH|BAT KHA KHANG/.test(s)) return "BKK";
  if (/LY DO KHAC/.test(s)) return "KHAC";
  const m = s.match(/229\s*([ABC])\b|DIEM\s*([ABC])\b|\b([ABC])\s*K\s*1\s*D?\s*229/);
  if (m) return "229" + (m[1] || m[2] || m[3]).toLowerCase();
  if (/BO TRON|KHONG (BIET|RO) .*O DAU|TRUY NA/.test(s)) return "229a";
  if (/TAM THAN|HIEM NGHEO/.test(s)) return "229b";
  if (/GIAM DINH|DINH GIA|TUONG TRO/.test(s)) return "229c";
  return "";
}
/* ---------------- Căn cứ đình chỉ (Biểu 02 dòng 102–115 / 119–132) ---------------- */
const DC_CC = [
  ["155K2", "K2 Đ155 BLTTHS – bị hại rút yêu cầu", "102/119"],
  ["157K12", "K1,2 Đ157 – không có sự việc / không cấu thành tội phạm", "103/120"],
  ["157K3", "K3 Đ157 – chưa đến tuổi chịu TNHS", "104/121"],
  ["157K5", "K5 Đ157 – hết thời hiệu truy cứu TNHS", "105/122"],
  ["157K7", "K7 Đ157 – bị can chết", "106/123"],
  ["TAMTHAN", "Bị can mắc bệnh tâm thần", "107/125"],
  ["230b", "Điểm b K1 Đ230 – hết thời hạn điều tra, không chứng minh được", "108/124"],
  ["91K2", "K2 Đ91 BLHS – miễn TNHS người dưới 18 (xử lý chuyển hướng)", "109/126"],
  ["29K1", "K1 Đ29 BLHS – miễn TNHS", "110/127"],
  ["29K2", "K2 Đ29 BLHS – miễn TNHS", "112/129"],
  ["29K3", "K3 Đ29 BLHS – miễn TNHS (hòa giải, bị hại đề nghị miễn)", "114/131"],
  ["NQ37", "Miễn / loại trừ TNHS theo NQ 37/2026/QH16 (kinh tế, KHCN, đổi mới sáng tạo) – chỉ tính tổng", "100/117"],
  ["NQ29", "Miễn TNHS theo NQ 29/2026/QH16 (vi phạm đất đai) – chỉ tính tổng", "100/117"],
  ["NQ54", "Hành vi không còn là tội phạm / quy định có lợi BLHS 2026 (NQ 54/2026/QH16) – chỉ tính tổng", "100/117"],
  ["SAUTDC", "Đình chỉ vụ đang TĐC (trước đó đã TĐC) – bị can chết, không phục hồi", "115/132"],
  ["SAUTDC_TH", "Đình chỉ vụ đang TĐC – hết thời hiệu truy cứu TNHS", "115/132 + 116"],
];
function normCanCu(t) {
  const s = deAcc(t || "").toUpperCase().replace(/\s+/g, " ");
  if (!s.trim()) return "";
  if (DC_CC.some(c => c[0] === s.trim())) return s.trim();
  if (/SAU\s*T\.?D\.?C|DANG TDC|VU TDC/.test(s)) return /THOI HIEU/.test(s) ? "SAUTDC_TH" : "SAUTDC";
  const nq = s.match(/NQ\s*(37|29|54)\b|NGHI QUYET\s*(?:SO\s*)?(37|29|54)\//); if (nq) return "NQ" + (nq[1] || nq[2]);
  if (/TAM THAN/.test(s)) return "TAMTHAN";
  if (/XLCH|CHUYEN HUONG/.test(s)) return "91K2";
  const dm = s.match(/(?:D|DIEU|Đ)\s*\.?\s*(155|157|91|29|230)\b|\b(155|157|91|29|230)\s*K/), d = dm && (dm[1] || dm[2]);
  const km = s.match(/(?:\bK|KHOAN)\s*\.?\s*(\d)(?:\s*,\s*(\d))?|\b(?:155|157|91|29|230)\s*K\s*(\d)/), k = km && (km[1] || km[3]);
  if (d === "230" || /230\s*B|DIEM B/.test(s)) return "230b";
  if (d === "155") return "155K2";
  if (d === "91") return "91K2";
  if (d === "29" && k) return "29K" + k;
  if (d === "157" && k) return k === "1" || k === "2" ? "157K12" : "157K" + k;
  return "";
}
/* ---------------- Hoạt động điều tra KSV trực tiếp kiểm sát (dòng 167–181) và gia hạn ---------------- */
const HD = [
  ["KNHT", "Khám nghiệm hiện trường", "168", "169"],
  ["TUTHI", "Khám nghiệm tử thi", "170", "171"],
  ["DOICHAT", "Đối chất", "172", "173"],
  ["NHANDANG", "Nhận dạng", "174", "175"],
  ["GIONGNOI", "Nhận biết giọng nói", "176", "177"],
  ["KHAMXET", "Khám xét", "178", "179"],
  ["THUCNGHIEM", "Thực nghiệm điều tra", "180", "181"],
];
// Gợi ý theo loại tội phạm của các vụ MỚI khởi tố trong tháng (sửa lại theo thực tế)
const HD_THEO_DIEU = {
  KNHT: d => (d >= 123 && d <= 140) || (d >= 168 && d <= 173) || d === 178 || (d >= 260 && d <= 266) || d === 313,
  TUTHI: d => d >= 123 && d <= 128,
  KHAMXET: d => (d >= 248 && d <= 256) || (d >= 304 && d <= 306) || d === 321 || d === 322,
};
function goiYHoatDong(m) {
  const g = m.giai_doan.find(x => x.ma === "DT"), M = g.muc.filter(x => x.nhom === "M" && !x.gach_bo && x.vu);
  const o = {}, ds = {};
  HD.forEach(([k]) => { o[k] = 0; ds[k] = []; });
  M.forEach(x => { const d = parseInt(x.dieu, 10); Object.entries(HD_THEO_DIEU).forEach(([k, f]) => { if (f(d)) { o[k]++; ds[k].push(`${x.ten} ${x.dieu}`); } }); });
  const tnGt = M.filter(x => parseInt(x.dieu, 10) === 260).map(x => `${x.ten} 260`);
  return { o, ds, tnGt };
}
function ensureHd(m) {
  if (!m.hoat_dong) {
    const { o } = goiYHoatDong(m);
    m.hoat_dong = Object.fromEntries(HD.map(([k]) => [k, { so: o[k], kt: 0 }]));
    m.hd_xac_nhan = false;
  }
  if (!m.gia_han) {
    const gh = (m.chuyen_de || []).filter(c => /GH/i.test(c.loai) || /gia h[aạ]n/i.test(c.noi_dung)).map(c => c.noi_dung).join(" ");
    const n = (gh.match(/gia h[aạ]n\s*(?:th[oờ]i h[aạ]n\s*)?đi[eề]u tra\s*:?\s*0*(\d+)/i) || [])[1], t = (gh.match(/gia h[aạ]n\s*(?:th[oờ]i h[aạ]n\s*)?truy t[oố]\s*:?\s*0*(\d+)/i) || [])[1];
    m.gia_han = { l1: "", l2: "", l3: "", tt: "", goiY: { l1: n ? +n : null, tt: t ? +t : null } };
  }
}
const numOrNull = v => (v === "" || v === null || v === undefined || isNaN(+v)) ? null : +v;
function hdTotal(m) { return HD.reduce((a, [k]) => a + (+m.hoat_dong[k].so || 0), 0); }
function hoatDongHtml(m) {
  ensureHd(m);
  const { o, ds, tnGt } = goiYHoatDong(m), H = m.hoat_dong, G = m.gia_han;
  const rows = HD.map(([k, ten, a, b]) => `<tr><td>${ten}</td><td class="n">${a}</td><td class="w-n"><input type="number" min="0" data-hd="${k}" data-hf="so" value="${H[k].so}"></td>
      <td class="n">${b}</td><td class="w-n"><input type="number" min="0" data-hd="${k}" data-hf="kt" value="${H[k].kt}"></td>
      <td class="status">${o[k] ? `gợi ý ${o[k]} (${esc(ds[k].join(", "))})` : ""}</td></tr>`).join("");
  const ghIn = (k, ma, ten) => `<label class="req ${numOrNull(G[k]) === null ? "empty" : ""}">${ten} <b>*</b> (dòng ${ma}) <input type="number" min="0" data-gh="${k}" value="${G[k] ?? ""}" placeholder="${G.goiY?.[k] != null ? "gợi ý " + G.goiY[k] : "số vụ"}"></label>`;
  return `<div class="stage"><h3>Hoạt động điều tra & gia hạn <span style="color:#b00020">bắt buộc kiểm tra</span></h3>
    <p class="hint">Số lần CQĐT tiến hành hoạt động điều tra mà KSV trực tiếp kiểm sát (Biểu 02 dòng 167 = tổng các dòng dưới). Trang tự điền theo loại tội của các vụ khởi tố mới (trộm cắp, cố ý gây thương tích, giao thông → khám nghiệm hiện trường; giết người, vô ý làm chết người → khám nghiệm tử thi; ma túy, vũ khí, đánh bạc → khám xét) – sửa lại theo thực tế.
    ${tnGt.length ? `<br><b>Vụ giao thông (Điều 260): ${esc(tnGt.join(", "))}</b> – nếu có người chết thì cộng thêm khám nghiệm tử thi.` : ""}</p>
    <div class="wide"><table class="ed"><thead><tr><th>Hoạt động</th><th>Dòng</th><th>Số lần</th><th>Dòng</th><th>Tr.đó không tham gia</th><th>Gợi ý theo vụ mới</th></tr></thead><tbody>${rows}
      <tr><th>Tổng (dòng 167)</th><th class="n">167</th><th class="n" id="hdTong">${hdTotal(m)}</th><th colspan="3"></th></tr></tbody></table></div>
    <label class="req ${m.hd_xac_nhan ? "" : "empty"}" style="display:inline-block;margin:6px 0"><input type="checkbox" id="hdOk" ${m.hd_xac_nhan ? "checked" : ""}> Đã kiểm tra số hoạt động điều tra <b>*</b></label>
    <div class="hdr req-row">Gia hạn điều tra (số vụ): ${ghIn("l1", "250", "Lần 1")} ${ghIn("l2", "251", "Lần 2")} ${ghIn("l3", "252", "Lần 3")}</div>
    <div class="hdr req-row">${ghIn("tt", "351", "Gia hạn thời hạn quyết định truy tố")} <span class="status">Không có thì nhập 0.</span></div>
  </div>`;
}
function bindHoatDong() {
  const m = M();
  $$("#result [data-hd]").forEach(inp => inp.oninput = () => { m.hoat_dong[inp.dataset.hd][inp.dataset.hf] = toInt(inp.value); $("#hdTong").textContent = hdTotal(m); recalc(); });
  const ok = $("#hdOk"); if (ok) ok.onchange = () => { m.hd_xac_nhan = ok.checked; ok.closest("label").classList.toggle("empty", !ok.checked); recalc(); };
  $$("#result [data-gh]").forEach(inp => inp.oninput = () => { m.gia_han[inp.dataset.gh] = inp.value; inp.closest("label").classList.toggle("empty", numOrNull(inp.value) === null); recalc(); });
}
function hdLines(m) {
  ensureHd(m);
  const H = m.hoat_dong, G = m.gia_han, n = k => numOrNull(G[k]);
  const ln = (ma, ten, val, req) => ({ ma, ten, val, z: !req && !val, req: req === undefined ? undefined : req });
  const all = [n("l1"), n("l2"), n("l3")];
  return [
    ["— HOẠT ĐỘNG ĐIỀU TRA KSV TRỰC TIẾP KIỂM SÁT —"],
    ln("167", "Số lần CQĐT tiến hành hoạt động điều tra KSV trực tiếp kiểm sát" + (m.hd_xac_nhan ? "" : " (CHƯA KIỂM TRA)"), hdTotal(m), !m.hd_xac_nhan),
    ...HD.flatMap(([k, ten, a, b]) => [ln(a, "– " + ten, H[k].so), ln(b, "  Tr.đó: không tham gia", H[k].kt)]),
    ["— GIA HẠN —"],
    ln("249", "Số vụ án VKS gia hạn thời hạn điều tra", all.some(x => x === null) ? "chưa nhập" : all.reduce((a, x) => a + x, 0), all.some(x => x === null)),
    ln("250", "Tr.đó: gia hạn lần 1", n("l1") ?? "chưa nhập", n("l1") === null), ln("251", "– gia hạn lần 2", n("l2") ?? "chưa nhập", n("l2") === null),
    ln("252", "– gia hạn lần 3", n("l3") ?? "chưa nhập", n("l3") === null),
    ln("351", "Số vụ án VKS gia hạn thời hạn quyết định việc truy tố", n("tt") ?? "chưa nhập", n("tt") === null),
  ];
}
function hdChecks(m, r, out) {
  ensureHd(m);
  [...r.DT.L, ...r.TT.L].filter(x => x.nhom === "DC").forEach(x => {
    if (!normCanCu(x.can_cu)) out.push({ ok: false, msg: `<b style="color:#b00020">Đình chỉ chưa có căn cứ</b>: vụ <b>${esc(x.ten)} ${esc(x.dieu)}</b> ${fmt(x.vu, x.bc)} – chọn căn cứ ở cột "Căn cứ" (ví dụ K3 Đ29 → dòng 114/131; K2 Đ155 → 102/119; K2 Đ91 → 109/126).` });
  });
  [["DT", r.DT.L, "136–140/142–146"], ["TT", r.TT.L, "327–331/333–337"]].forEach(([st, L, dong]) => L.filter(x => x.nhom === "TDC").forEach(x => {
    if (!normTdc(x.can_cu)) out.push({ ok: false, st, msg: `<b style="color:#b00020">Tạm đình chỉ chưa có lý do</b>: vụ <b>${esc(x.ten)} ${esc(x.dieu)}</b> ${fmt(x.vu, x.bc)} – chọn lý do ở cột "Căn cứ" (điểm a/b/c K1 Đ229, bất khả kháng, lý do khác → dòng ${dong}).` });
  }));
  if (!m.hd_xac_nhan) out.push({ ok: false, msg: `<b style="color:#b00020">Chưa kiểm tra hoạt động điều tra</b> (khám nghiệm hiện trường, tử thi, khám xét… – dòng 167–181). Xem mục Hoạt động điều tra, sửa số rồi đánh dấu "Đã kiểm tra".` });
  const G = m.gia_han, thieu = [["l1", "lần 1"], ["l2", "lần 2"], ["l3", "lần 3"], ["tt", "truy tố"]].filter(([k]) => numOrNull(G[k]) === null).map(([, t]) => t);
  if (thieu.length) out.push({ ok: false, msg: `<b style="color:#b00020">Chưa nhập số vụ gia hạn</b> (${thieu.join(", ")}) – dòng 249–252 và 351. Không có thì nhập 0.${G.goiY?.l1 != null ? ` Sổ có ghi chú gia hạn điều tra ${G.goiY.l1} vụ.` : ""}` });
}

// ---- Sửa lỗi đọc ở cấp cả tháng (đối chiếu giữa các giai đoạn) – rút từ đối chiếu sổ với Biểu 02 tháng 01, 02/2026 ----
function repairMonth(m) {
  const G = Object.fromEntries(m.giai_doan.map(g => [g.ma, g]));
  const k = x => deAcc((x.ten || "").trim().toLowerCase()) + "|" + (x.dieu || "").trim();
  const live = g => g.muc.filter(x => !x.gach_bo);
  const note = (x, t) => { x.nghi_van = (x.nghi_van ? x.nghi_van + "; " : "") + t; };
  const nn = x => parseInt((String(x.stt).match(/\d+/) || [""])[0], 10);
  const D = G.DT, T = G.TT, X = G.XX;
  // (0) tiêu đề Truy tố/Xét xử bị đọc lệch cột (TS ghi vào ô Cũ…): Cũ phải bằng H/c tháng trước, Mới Truy tố = đề nghị truy tố của Điều tra
  [[T, D.muc.filter(x => ["KTDT", "KTDT_L"].includes(x.nhom) && !x.gach_bo)], [X, null]].forEach(([g, nguon]) => {
    const td = g.tieu_de, pv = prevHc(m, g.ma), cu = vb(td.cu), ts = vb(td.ts);
    const moiN = nguon && nguon.length ? nguon.reduce((a, x) => ({ v: a.v + x.vu, b: a.b + x.bc }), { v: 0, b: 0 }) : vb(td.moi);
    if (!ts && cu && pv && moiN && (cu.v !== pv.v || cu.b !== pv.b) && cu.v === pv.v + moiN.v && cu.b === pv.b + moiN.b) {
      const goc = `TS ${td.ts || "–"}; Cũ ${td.cu || "–"}; Mới ${td.moi || "–"}; gq ${td.gq || "–"}; H/c ${td.hc || "–"}`;
      td.ts = fmt(cu.v, cu.b); td.cu = fmt(pv.v, pv.b); td.moi = fmt(moiN.v, moiN.b);
      const gq = vb(td.gq), hc = vb(td.hc);
      if (!(gq && hc && gq.v + hc.v === cu.v && gq.b + hc.b === cu.b)) { td.gq = ""; td.hc = ""; }
      td.khac = (td.khac ? td.khac + "; " : "") + `Tiêu đề AI đọc lệch cột (${goc}) – đã sắp lại theo H/c tháng trước và số đề nghị truy tố; xem lại ảnh`;
    }
  });
  // (00) phần Truy tố không đọc được tiêu đề nào (thường do thiếu ảnh trang sau): Cũ = H/c tháng trước, Mới = đề nghị truy tố của Điều tra
  { const td = T.tieu_de, pv = prevHc(m, "TT"), kt = D.muc.filter(x => ["KTDT", "KTDT_L"].includes(x.nhom) && !x.gach_bo);
    if (!vb(td.ts) && !vb(td.cu) && !vb(td.moi) && pv) { td.cu = fmt(pv.v, pv.b); td.khac = (td.khac ? td.khac + "; " : "") + `Không đọc được tiêu đề Truy tố – Cũ lấy H/c tháng trước ${td.cu}${kt.length ? ", Mới lấy số đề nghị truy tố của Điều tra" : ""}; kiểm tra đã tải đủ ảnh trang Truy tố chưa`; } }
  // (0a) Cũ lệch H/c tháng trước đúng một chữ số hay nhầm → lấy H/c tháng trước; rồi Mới = TS − Cũ nếu Mới đọc ra vô lý
  [T, X].forEach(g => {
    const td = g.tieu_de, pv = prevHc(m, g.ma), cu = vb(td.cu), ts = vb(td.ts);
    if (pv && cu && (cu.v !== pv.v || cu.b !== pv.b) && digitAlt(cu.v, pv.v) && digitAlt(cu.b, pv.b)) { td.khac = (td.khac ? td.khac + "; " : "") + `Cũ AI đọc ${td.cu} – sửa thành H/c tháng trước ${fmt(pv.v, pv.b)}`; td.cu = fmt(pv.v, pv.b); }
    const c2 = vb(td.cu), moi = vb(td.moi), hasList = g.muc.some(x => ["M", "TC", "DTBS", "HL", "DTBS_TA", "PH"].includes(x.nhom) && !x.gach_bo && (x.ten || "").trim());
    if (ts && c2 && !hasList && ts.v >= c2.v && ts.b >= c2.b && (!moi || moi.v + c2.v > ts.v || moi.b + c2.b > ts.b)) { td.khac = (td.khac ? td.khac + "; " : "") + `Mới AI đọc ${td.moi || "–"} – lấy TS − Cũ = ${fmt(ts.v - c2.v, ts.b - c2.b)}`; td.moi = fmt(ts.v - c2.v, ts.b - c2.b); }
  });
  // (0b) TS đọc sai một chữ số: Cũ + Mới (tiêu đề) khớp TS nếu đổi chữ số hay nhầm → sửa TS
  [T, X].forEach(g => {
    const td = g.tieu_de, ts = vb(td.ts), cu = vb(td.cu), moi = vb(td.moi); if (!ts || !cu || !moi) return;
    const t = { v: cu.v + moi.v, b: cu.b + moi.b };
    if ((t.v !== ts.v || t.b !== ts.b) && digitAlt(ts.v, t.v) && digitAlt(ts.b, t.b)) { td.khac = (td.khac ? td.khac + "; " : "") + `TS AI đọc ${td.ts} – sửa thành ${fmt(t.v, t.b)} cho khớp Cũ + Mới (xem lại ảnh)`; td.ts = fmt(t.v, t.b); }
  });
  // (a0) dòng TĐC đọc thành 0 vụ (sổ ghi "+ TĐC: 1/0 (Vụ 173: 1/0)") → 1 vụ
  [D, T].forEach(g => g.muc.filter(x => x.nhom === "TDC" && !x.vu && !x.gach_bo).forEach(x => {
    x.vu = 1; if (!x.ten || /^\d+$/.test(x.ten)) x.ten = "Vụ"; if (+x.dieu < 100) x.dieu = "";
    note(x, "Dòng TĐC đọc ra 0 vụ – tính 1 vụ (sổ thường ghi “+ TĐC: 1/0 (Vụ …)”); nhập điều luật nếu thiếu");
  }));
  // (a1) danh sách gq bị xếp vào "Khác" khi giai đoạn chưa có dòng gq nào
  [[D, "KTDT"], [T, "TT"], [X, "XX"]].forEach(([g, code]) => {
    const gqSo = vb(g.tieu_de.gq), tsSo = vb(g.tieu_de.ts); if (live(g).some(x => GQ_CODES[g.ma].includes(x.nhom))) return;
    const kh = live(g).filter(x => x.nhom === "KHAC" && x.vu);
    const khB = kh.reduce((a, x) => a + x.bc, 0);
    if (gqSo && khB === gqSo.b && kh.length !== gqSo.v && digitAlt(gqSo.v, kh.length)) { g.tieu_de.khac = (g.tieu_de.khac ? g.tieu_de.khac + "; " : "") + `gq AI đọc ${g.tieu_de.gq} – sửa thành ${fmt(kh.length, gqSo.b)} theo danh sách`; g.tieu_de.gq = fmt(kh.length, gqSo.b); }
    const gq2 = vb(g.tieu_de.gq);
    const hop = gq2 ? (kh.length <= gq2.v && kh.length >= gq2.v - 2) || khB === gq2.b : (g.ma !== "DT" && kh.length >= 2 && !live(g).some(x => x.nhom === "M") && (!tsSo || kh.length <= tsSo.v));
    if (kh.length && hop) kh.forEach(x => { x.nhom = code; note(x, `Tự chuyển Khác → ${CODE[code]} (mục gq${gqSo ? " " + fmt(gqSo.v, gqSo.b) : ""} chưa có dòng nào – đây là danh sách gq)`); });
  });
  // (a) tách vụ: mỗi dòng tách là 1 vụ
  D.muc.filter(x => x.nhom === "TACH" && !x.vu).forEach(x => { x.vu = 1; note(x, "Tách vụ tính 1 vụ"); });
  // (b) vụ vừa khởi tố mới vừa "đề nghị truy tố" trong tháng mà Truy tố không nhận → thường là chuyển đi (chuyển tỉnh)
  const mKey = new Set(live(D).filter(x => x.nhom === "M").map(k)), ttMKey = new Set(live(T).filter(x => ["M", "HL"].includes(x.nhom)).map(k));
  live(D).filter(x => x.nhom === "KTDT" && mKey.has(k(x)) && ttMKey.size && !ttMKey.has(k(x))).forEach(x => { x.nhom = "CDI"; note(x, "Tự chuyển KTĐT → Chuyển đi: vụ mới khởi tố trong tháng, Truy tố không nhận (sổ thường ghi “Chuyển tỉnh”) – xem lại ảnh"); });
  live(D).filter(x => x.nhom === "KTDT" && /chuy[eể]n\s*(t[iỉ]nh|đi|di)/i.test(x.ghi_chu || "")).forEach(x => { x.nhom = "CDI"; note(x, "Tự chuyển KTĐT → Chuyển đi theo ghi chú"); });
  // (d) Truy tố/Xét xử: dòng xếp vào Mới nhưng thực ra là danh sách gq chạy sang cột bên (điền vào chỗ trống số thứ tự của gq)
  [[T, "TT", D.muc.filter(x => ["KTDT", "KTDT_L"].includes(x.nhom))], [X, "XX", T.muc.filter(x => ["TT", "TT_L", "TT_TC"].includes(x.nhom))]].forEach(([g, code, nguon]) => {
    const gqSo = vb(g.tieu_de.gq), moiSo = vb(g.tieu_de.moi); if (!gqSo) return;
    const gqRows = live(g).filter(x => GQ_CODES[g.ma].includes(x.nhom)), gqStt = new Set(gqRows.map(nn));
    const nguonKey = new Set(nguon.map(k)), seen = new Set();
    live(g).filter(x => x.nhom === "M").forEach(x => {
      const s = nn(x), dup = seen.has(s); seen.add(s);
      const la = (moiSo && s > moiSo.v) || dup || (nguonKey.size && !nguonKey.has(k(x)) && code === "TT");
      if (la && s && s <= gqSo.v && !gqStt.has(s)) { x.nhom = code; gqStt.add(s); note(x, `Tự chuyển Mới → ${code}: số thứ tự ${s} điền đúng chỗ trống của danh sách gq (${fmt(gqSo.v, gqSo.b)}) chạy sang cột bên`); }
    });
    // dòng đã bị chuyển sang H/c ở bước trước nhưng đúng ra là gq
    live(g).filter(x => x.nhom === "HC" && /T[ựu] chuy[eể]n t[uừ] M/i.test(x.nghi_van || "")).forEach(x => { const s = nn(x); if (s && s <= gqSo.v && !gqStt.has(s)) { x.nhom = code; gqStt.add(s); note(x, `→ ${code} (điền chỗ trống số thứ tự gq)`); } });
    // dòng "Khác" nối tiếp số thứ tự của Mới → Mới
    const mStt = new Set(live(g).filter(x => x.nhom === "M").map(nn));
    if (mStt.size) live(g).filter(x => x.nhom === "KHAC" && nn(x) && moiSo && nn(x) <= moiSo.v && !mStt.has(nn(x))).forEach(x => { x.nhom = "M"; if (!x.vu) x.vu = 1; if (!x.bc) x.bc = 1; mStt.add(nn(x)); note(x, "Tự chuyển Khác → Mới (nối tiếp số thứ tự danh sách Mới); kiểm tra số bị can"); });
  });
  // (f) Tòa trả hồ sơ: phần Truy tố có dòng nhận lại → ĐTBS-TA; Tòa trả đã được VKS nhận lại thì không còn "chưa nhận lại"
  const traKey = new Set(X.muc.filter(x => x.nhom === "TA_TRA").map(k));
  T.muc.filter(x => x.nhom === "KHAC" && traKey.has(k(x))).forEach(x => { x.nhom = "DTBS_TA"; note(x, "Tự chuyển Khác → ĐTBS-TA (VKS nhận lại hồ sơ Tòa trả)"); });
  const nhanLai = new Set(T.muc.filter(x => x.nhom === "DTBS_TA").map(k));
  // Tòa trả: "chưa nhận lại" (dòng 15/16) là Tòa chưa nhận lại hồ sơ đến cuối tháng – chỉ bỏ khi phần Xét xử có dòng ĐTBS (Tòa nhận lại) cùng vụ
  const toaNhan = new Set(X.muc.filter(x => x.nhom === "DTBS").map(k));
  X.muc.filter(x => x.nhom === "TA_TRA").forEach(x => { x.chua_nhan_lai = !toaNhan.has(k(x)); });
  T.muc.filter(x => x.nhom === "TRA_DT" && traKey.has(k(x))).forEach(x => { x.toa_tra = true; });
  // (e) số bị can sai một chữ số: tổng danh sách lệch tiêu đề → tìm đúng một dòng đổi chữ số hay nhầm thì khớp, sửa luôn các dòng cùng vụ ở danh sách khác
  const fixed = [];
  const sub = (a, b) => a && b ? { v: a.v - b.v, b: a.b - b.b } : a;
  const sumC = (g, cs) => live(g).filter(x => cs.includes(x.nhom)).reduce((a, x) => ({ v: a.v + x.vu, b: a.b + x.bc }), { v: 0, b: 0 });
  m.giai_doan.forEach(g => [["M", "M_BC"], ["HC"], g.ma === "DT" ? ["KTDT", "KTDT_L", "DC"] : g.ma === "TT" ? ["TT", "TT_L", "TT_TC", "DC"] : ["XX", "DC"]].forEach((codes, i) => {
    let so = vb(i === 0 ? g.tieu_de.moi : i === 1 ? g.tieu_de.hc : g.tieu_de.gq); if (!so) return;
    if (i === 2) { so = sub(so, sumC(g, ["TDC", "CDI"])); if (g.ma === "TT" || g.ma === "XX") so = sub(so, sumC(g, [g.ma === "TT" ? "TRA_DT" : "TA_TRA"])); }
    const L = live(g).filter(x => codes.includes(x.nhom)); if (!L.length || L.reduce((a, x) => a + x.vu, 0) !== so.v) return;
    const delta = so.b - L.reduce((a, x) => a + x.bc, 0); if (!delta) return;
    let c = L.filter(x => x.bc + delta > 0 && digitAlt(x.bc, x.bc + delta));
    if (c.length > 1) { const c7 = c.filter(x => /7/.test(String(x.bc + delta)) !== /7/.test(String(x.bc))); if (c7.length === 1) c = c7; }
    if (c.length === 1) { const x = c[0], old = x.bc; x.bc = old + delta; note(x, `Tự sửa số bị can ${old} → ${x.bc} (tổng danh sách khớp số sổ ghi ${fmt(so.v, so.b)}; 7 viết tay hay bị đọc thành 2/1)`); fixed.push([k(x), old, x.bc]); }
  }));
  fixed.forEach(([key, old, nw]) => m.giai_doan.forEach(g => g.muc.filter(x => k(x) === key && x.bc === old).forEach(x => { x.bc = nw; note(x, `Tự sửa số bị can ${old} → ${nw} theo danh sách khác của cùng vụ`); })));
  // (h) Mới của Truy tố = đề nghị truy tố của Điều tra; Mới của Xét xử = truy tố của Truy tố (cùng tháng).
  //     Danh sách Mới đọc ra không khớp số sổ ghi mà danh sách nguồn khớp đúng → lấy theo danh sách nguồn.
  [[T, ["M"], D, ["KTDT", "KTDT_L"]], [X, ["M", "DTBS"], T, ["TT", "TT_L"]]].forEach(([g, codes, src, sc]) => {
    const so = vb(g.tieu_de.moi), cur = sumC(g, codes.slice(0, 1)), nguon = live(src).filter(x => sc.includes(x.nhom));
    if (!so || !nguon.length) return;
    const ns = nguon.reduce((a, x) => ({ v: a.v + x.vu, b: a.b + x.bc }), { v: 0, b: 0 });
    if ((cur.v === so.v && cur.b === so.b) || ns.v !== so.v || ns.b !== so.b) return;
    const old = g.muc.filter(x => x.nhom === "M");
    g.muc = g.muc.filter(x => x.nhom !== "M");
    const nguonKey = new Set(nguon.map(k));
    // các vụ "nhận lại sau ĐTBS" đã có thì không thêm lại
    const daCo = new Set(g.muc.filter(x => x.nhom === "DTBS").map(k));
    g.muc.unshift(...nguon.filter(x => !daCo.has(k(x))).map((x, i) => ({ ...x, nhom: "M", stt: String(i + 1), can_cu: "", hinh_phat: "", chua_nhan_lai: false, toa_tra: false, gach_bo: false, ghi_chu: "", nghi_van: `Lấy theo danh sách ${src.ma === "DT" ? "đề nghị truy tố (Điều tra)" : "truy tố (Truy tố)"} cùng tháng – danh sách Mới AI đọc (${fmt(cur.v, cur.b)}) không khớp sổ ghi ${fmt(so.v, so.b)}` })));
    old.filter(x => !nguonKey.has(k(x))).forEach(x => { x.gach_bo = true; x.nhom = "KHAC"; note(x, "Dòng Mới AI đọc không có trong danh sách giai đoạn trước – đã gạch, xem lại ảnh"); g.muc.push(x); });
  });
}

/* ---------------- Án trọng điểm, phiên tòa rút kinh nghiệm, xét xử trực tuyến – bắt buộc nhập (0 nếu không có) ---------------- */
const DB = [
  ["tdTS", "02", "78", "ĐT – Số vụ án trọng điểm (trong tổng thụ lý)"],
  ["tdMoi", "02", "80", "ĐT – Số vụ án xác định trọng điểm trong kỳ"],
  ["tdGq", "02", "85", "ĐT – Số vụ trọng điểm đã giải quyết"],
  ["tdTT", "02", "284", "TT – Số vụ trọng điểm đã giải quyết (truy tố/đình chỉ)"],
  ["xxTD", "03", "29", "XX – Số vụ án trọng điểm đã xét xử"],
  ["xxTrucTuyen", "03", "30", "XX – Số vụ xét xử trực tuyến (NQ 33/2021/QH15)"],
  ["rkn", "03", "32", "XX – Số phiên tòa VKS rút kinh nghiệm"],
  ["rknTT", "03", "33", "  Tr.đó: phiên tòa rút kinh nghiệm bằng hình thức trực tuyến"],
];
function goiYDacBiet(m) {
  const t = (m.chuyen_de || []).map(c => `[${c.loai}] ${c.noi_dung}`).join(" | "), o = {};
  const num = re => { const x = t.match(re); return x ? +x[1] : null; };
  o.tdMoi = num(/tr[oọ]ng đi[eể]m\D{0,15}0*(\d+)/i);
  o.rkn = num(/(?:r[uú]t (?:kinh nghi[eệ]m|KN)|RKN|PTRKN)\D{0,15}0*(\d+)/i) ?? num(/0*(\d+)\s*phi[eê]n t[oò]a\s*(?:RKN|r[uú]t)/i);
  o.xxTrucTuyen = num(/tr[uự]c tuy[eế]n\D{0,15}0*(\d+)/i) ?? num(/0*(\d+)\s*phi[eê]n\D{0,20}tr[uự]c tuy[eế]n/i);
  return o;
}
function ensureDb(m) { if (!m.dac_biet) m.dac_biet = Object.fromEntries(DB.map(([k]) => [k, ""])); }
function dacBietHtml(m) {
  ensureDb(m);
  const gy = goiYDacBiet(m), D = m.dac_biet;
  const inp = ([k, bieu, ma, ten]) => `<label class="req ${numOrNull(D[k]) === null ? "empty" : ""}" style="display:block;margin:4px 0">${esc(ten)} <b>*</b> (Biểu ${bieu} dòng ${ma})
      <input type="number" min="0" data-db="${k}" value="${D[k] ?? ""}" placeholder="${gy[k] != null ? "gợi ý " + gy[k] : "số vụ"}" style="width:80px"></label>`;
  const cd = (m.chuyen_de || []).filter(c => /TD|PTRKN|tr[oọ]ng đi[eể]m|r[uú]t kinh|tr[uự]c tuy[eế]n/i.test(`${c.loai} ${c.noi_dung}`));
  return `<div class="stage"><h3>Án trọng điểm, phiên tòa rút kinh nghiệm, xét xử trực tuyến <span style="color:#b00020">bắt buộc kiểm tra</span></h3>
    <p class="hint">Nhập số theo sổ / sổ thụ lý; không có thì nhập 0. ${cd.length ? `<b style="color:#b00020">Sổ có ghi chú: ${cd.map(c => esc(c.noi_dung)).join("; ")}</b>` : "Sổ tháng này không thấy ghi chú về án trọng điểm, phiên tòa rút kinh nghiệm hay xét xử trực tuyến."}</p>
    ${DB.map(inp).join("")}</div>`;
}
function bindDacBiet() {
  const m = M();
  $$("#result [data-db]").forEach(inp => inp.oninput = () => { m.dac_biet[inp.dataset.db] = inp.value; inp.closest("label").classList.toggle("empty", numOrNull(inp.value) === null); recalc(); });
}
function dbLines(m, bieu) {
  ensureDb(m);
  return DB.filter(d => d[1] === bieu).map(([k, , ma, ten]) => { const v = numOrNull(m.dac_biet[k]); return { ma, ten: ten + " (BẮT BUỘC)", val: v ?? "chưa nhập", z: false, req: v === null }; });
}
function dbChecks(m, out) {
  ensureDb(m);
  const gy = goiYDacBiet(m);
  const thieu = DB.filter(([k]) => numOrNull(m.dac_biet[k]) === null);
  if (thieu.length) out.push({ ok: false, msg: `<b style="color:#b00020">Chưa nhập án trọng điểm / phiên tòa rút kinh nghiệm / xét xử trực tuyến</b>: ${thieu.map(d => `${d[3].trim()} (dòng ${d[2]})`).join("; ")}. Không có thì nhập 0 (mục Án trọng điểm).` });
  Object.entries(gy).forEach(([k, v]) => { const d = DB.find(x => x[0] === k), n = numOrNull(m.dac_biet[k]); if (v != null && n !== null && n !== v) out.push({ ok: "warn", msg: `${d[3].trim()}: nhập ${n} nhưng ghi chú sổ ghi ${v} – kiểm tra lại.` }); });
}

/* ---------------- Biểu ---------------- */
function line(ma, ten, val) { const z = !val || (val.v === 0 && val.b === 0) || val === "0"; return { ma, ten, val, z }; }
function tbl(head, rows) {
  return `<div class="bieu wide"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}
function tdcCkLine(ma) {
  const g = M().giai_doan.find(x => x.ma === ma), v = vb(g?.tieu_de.tdc_ck);
  return { ma: TDC_CK[ma][0], ten: TDC_CK[ma][1] + " (BẮT BUỘC)", val: v || "chưa nhập", z: false, req: !v };
}
function rowsLines(list) {
  return list.map(l => {
    let v = l.val;
    if (v && typeof v === "object" && "v" in v) v = l.ma.includes("/") ? fmt(v.v, v.b) : (l.which === "b" ? v.b : v.v);
    return `<tr class="${l.z ? "z" : ""} ${l.req !== undefined ? "req-line" : ""} ${l.req ? "req-miss" : ""}"><td class="n">${l.ma}</td><td>${l.ten}</td><td class="v">${v ?? ""}</td></tr>`;
  });
}
function b02Lines(r) {
  const D = r.DT, T = r.TT;
  const dcBy = (L, re) => sum(L, x => x.nhom === "DC" && re.test(x.can_cu));
  const tdcNo = sum(D.L, x => x.nhom === "TDC" && normTdc(x.can_cu) === "CXDBC");
  return [
    ["— ĐIỀU TRA —"],
    line("57/64", "Còn lại kỳ trước", D.cu), line("58/65", "Nhận để điều tra lại", D.dtl), line("59/66", "Nhận lại để ĐTBS (kể cả VKS trả theo yêu cầu Tòa)", D.dtbs),
    line("60/67", "Tách từ vụ khác", D.tach), line("61/68", "Nhập vào vụ khác", D.nhap), line("62/69", "Phục hồi điều tra", D.ph),
    line("71/72", "Mới khởi tố (vụ / bị can, gồm cả khởi tố bổ sung bị can)", { v: D.m.v, b: D.m.b + D.mbc.b }),
    line("73/74", "Nơi khác chuyển đến", D.cd), line("75/76", "Chuyển đi", D.cdi), line("77/79", "TỔNG THỤ LÝ", D.ts), ...dbLines(M(), "02").filter(l => ["78", "80"].includes(l.ma)),
    line("83/86", "Đã giải quyết (đề nghị truy tố + đình chỉ)", D.gq), ...dbLines(M(), "02").filter(l => l.ma === "85"), line("92/95", "Đề nghị truy tố", D.ktdt), line("93/96", "Trong đó: đề nghị truy tố lại (do trả hồ sơ ĐTBS)", D.ktdtl),
    line("100/117", "Đình chỉ điều tra", D.dc), line("101/118", "Tr.đó: sau khi VKS trả hồ sơ ĐTBS", dcBy(D.L, /ĐTBS|DTBS/i)), ...DC_CC.filter(c => !/^(SAUTDC|NQ)/.test(c[0])).map(c => line(c[2], "Tr.đó: " + c[1], sum(D.L, x => x.nhom === "DC" && normCanCu(x.can_cu) === c[0]))),
    line("115/132", "Đình chỉ vụ đang TĐC (bị can chết / hết thời hiệu) – không tính vào 100/117", sum(D.G.muc, x => !x.gach_bo && isSauTdc(x))),
    line("116", "Tr.đó: hết thời hiệu (vụ)", { v: sum(D.G.muc, x => !x.gach_bo && normCanCu(x.can_cu) === "SAUTDC_TH").v, b: 0 }),
    ...(D.dc.v && D.L.some(x => x.nhom === "DC" && !normCanCu(x.can_cu)) ? [{ ma: "1xx", ten: "Đình chỉ CHƯA CHỌN CĂN CỨ – bắt buộc", val: sum(D.L, x => x.nhom === "DC" && !normCanCu(x.can_cu)), z: false, req: true }] : []),
    line("134/141", "Tạm đình chỉ trong kỳ", D.tdc), line("135", "Tr.đó: chưa xác định bị can (vụ)", { v: tdcNo.v, b: tdcNo.b }),
    ...TDC_LD.filter(c => c[0] !== "CXDBC").map(c => line(c[2], "Tr.đó: " + c[1], sum(D.L, x => x.nhom === "TDC" && normTdc(x.can_cu) === c[0]))),
    ...(D.L.some(x => x.nhom === "TDC" && !normTdc(x.can_cu)) ? [{ ma: "136–140/142–146", ten: "Tạm đình chỉ CHƯA CHỌN LÝ DO – bắt buộc", val: sum(D.L, x => x.nhom === "TDC" && !normTdc(x.can_cu)), z: false, req: true }] : []),
    line("154/156", "Còn lại chưa kết thúc điều tra", D.hc), tdcCkLine("DT"),
    ...hdLines(M()).slice(0, 21),
    ["— TRUY TỐ —"],
    line("260/265", "Còn lại kỳ trước", T.cu), line("261/266", "Tạm đình chỉ được phục hồi", T.ph), line("262/267", "Nhận lại do Tòa trả để ĐTBS", T.dtbsta),
    line("263/268", "Tách từ vụ khác", T.tach), line("264/269", "Nhập vào vụ khác", T.nhap), line("270/271", "Mới thụ lý", T.m),
    line("272/273", "Nhận lại do CQĐT hoàn lại sau ĐTBS", T.hl), line("274/275", "Nơi khác chuyển đến", T.cd), line("276/277", "Chuyển đi", T.cdi),
    line("278/279", "VKS trả hồ sơ ĐTBS, cuối kỳ chưa nhận lại", T.traChua), line("280/281", "TỔNG THỤ LÝ", T.ts),
    line("282/285", "Đã giải quyết (truy tố + đình chỉ)", T.gq), ...dbLines(M(), "02").filter(l => l.ma === "284"), line("292/296", "Truy tố", T.tt), line("293/297", "Tr.đó: đã truy tố kỳ trước (Tòa trả)", T.ttl),
    line("294/298", "Tr.đó: VKS cấp trên phân công", T.tttc), line("300/310", "Đình chỉ", T.dc), line("308/324", "VKS đình chỉ vụ đang TĐC (bị can chết / hết thời hiệu) – không tính vào 300/310", sum(T.G.muc, x => !x.gach_bo && isSauTdc(x))), line("301/311", "Tr.đó: sau khi Tòa trả hồ sơ", dcBy(T.L, /T[òo]a|TA/i)),
    line("326/332", "Tạm đình chỉ", T.tdc),
    ...TDC_LD.filter(c => c[0] !== "CXDBC").map(c => line(c[3], "Tr.đó: " + c[1], sum(T.L, x => x.nhom === "TDC" && normTdc(x.can_cu) === c[0]))),
    ...(T.L.some(x => x.nhom === "TDC" && !normTdc(x.can_cu)) ? [{ ma: "327–331/333–337", ten: "VKS tạm đình chỉ CHƯA CHỌN LÝ DO – bắt buộc", val: sum(T.L, x => x.nhom === "TDC" && !normTdc(x.can_cu)), z: false, req: true }] : []), line("344/346", "Còn lại chưa giải quyết", T.hc), tdcCkLine("TT"), hdLines(M())[21],
    line("352/367", "VKS trả hồ sơ cho CQĐT để ĐTBS (không tính vụ Tòa trả)", T.traKhongToa),
  ];
}
function b03Lines(r) {
  const X = r.XX;
  return [
    line("1/5", "Còn lại kỳ trước", X.cu), line("2/6", "Hủy mới nhận để xét xử lại", X.hx), line("3/7", "ĐTBS mới nhận lại", X.dtbs), line("4/8", "Tạm đình chỉ đã phục hồi", X.ph),
    line("9/12", "Mới thụ lý (gồm cả vụ cấp trên phân công)", { v: X.m.v + X.tc.v, b: X.m.b + X.tc.b }), line("10/13", "Tr.đó: VKS cấp trên phân công", X.tc),
    line("15/16", "Tòa trả hồ sơ ĐTBS, cuối kỳ chưa nhận lại", X.traChua), line("17/18", "TỔNG THỤ LÝ", X.ts),
    line("22/35", "Đã xét xử sơ thẩm", X.xx), line("34", "Tr.đó: vụ VKS chuyển lại sau ĐTBS (Tòa trả và nhận lại trong tháng)", { v: X.laiCungThang.v, b: X.laiCungThang.b }), ...dbLines(M(), "03"), line("52/61", "Tòa đình chỉ", X.dc), line("60/69", "Tòa đình chỉ vụ đang TĐC (bị cáo chết / hết thời hiệu) – không tính vào 52/61", sum(X.G.muc, x => !x.gach_bo && isSauTdc(x))), line("70/76", "Tòa tạm đình chỉ", X.tdc),
    line("84/86", "Còn lại chưa giải quyết", X.hc), tdcCkLine("XX"), line("88/111", "Tòa trả hồ sơ cho VKS để ĐTBS", X.tra),
  ];
}
function renderLines(list) {
  return tbl(["Mã dòng", "Tiêu chí", "Vụ/Bị can"], list.map(l => Array.isArray(l) ? `<tr><th colspan="3">${l[0]}</th></tr>` : rowsLines([l])[0]));
}
function byDieu(L, pred) {
  const o = {}; L.filter(pred).forEach(x => { const d = x.dieu || "?"; (o[d] ||= { v: 0, b: 0 }); o[d].v += x.vu; o[d].b += x.bc; }); return o;
}
function b10(r) {
  const D = r.DT, T = r.TT, X = r.XX;
  const cols = [
    ["ĐT – Tổng thụ lý", byDieu(D.L, isIn("HC", "KTDT", "KTDT_L", "DC", "TDC"))],
    ["ĐT – Khởi tố mới", byDieu(D.L, isIn("M", "M_BC"))],
    ["ĐT – Đề nghị TT", byDieu(D.L, isIn("KTDT", "KTDT_L"))],
    ["ĐT – Đình chỉ", byDieu(D.L, isIn("DC"))],
    ["ĐT – TĐC", byDieu(D.L, isIn("TDC"))],
    ["TT – Tổng thụ lý", byDieu(T.L, isIn("HC", "TT", "TT_L", "TT_TC", "DC", "TDC"))],
    ["TT – Truy tố", byDieu(T.L, isIn("TT", "TT_L", "TT_TC"))],
    ["TT – Đình chỉ", byDieu(T.L, isIn("DC"))],
    ["TT – TĐC", byDieu(T.L, isIn("TDC"))],
    ["TT – VKS trả ĐTBS", byDieu(T.L, isIn("TRA_DT"))],
    ["XX – Tổng thụ lý", byDieu(X.L, isIn("HC", "XX", "DC", "TDC"))],
    ["XX – Xét xử", byDieu(X.L, isIn("XX"))],
    ["XX – Đình chỉ", byDieu(X.L, isIn("DC"))],
    ["XX – TĐC", byDieu(X.L, isIn("TDC"))],
    ["XX – Tòa trả ĐTBS", byDieu(X.L, isIn("TA_TRA"))],
  ];
  const dieus = [...new Set(cols.flatMap(c => Object.keys(c[1])))].sort((a, b) => (parseInt(a) || 9999) - (parseInt(b) || 9999));
  return { cols, dieus };
}
function b04(r) {
  const o = {};
  r.XX.L.filter(isIn("XX")).forEach(x => {
    const d = x.dieu || "?"; const row = (o[d] ||= { tong: 0, c: {} });
    row.tong += x.bc;
    parsePenalties(x.hinh_phat).forEach(p => { if (p.main) row.c[p.main] = (row.c[p.main] || 0) + 1; p.bs.forEach(b => row.c[b] = (row.c[b] || 0) + 1); });
  });
  return o;
}
function renderBieu() {
  if (!data) return;
  const m = M(), r = compute(m);
  let h = "";
  if (bieuTab === "b02") h = `<p class="hint">Mã dòng dạng "a/b": a = dòng số vụ, b = dòng số bị can. Các dòng con khác (lý do trả hồ sơ, căn cứ đình chỉ, TĐC theo điểm…) xem cột "Căn cứ" ở bước 2.</p>` + renderLines(b02Lines(r));
  if (bieuTab === "b03") h = renderLines(b03Lines(r));
  if (bieuTab === "b04") {
    const o = b04(r), used = B04COLS.filter(c => Object.values(o).some(x => x.c[c]));
    const rows = Object.entries(o).sort((a, b) => (parseInt(a[0]) || 0) - (parseInt(b[0]) || 0)).map(([d, x]) => {
      const cnt = Object.entries(x.c).filter(([k]) => !k.startsWith("+")).reduce((s, [, v]) => s + v, 0);
      return `<tr><td class="n">${esc(d)}</td><td class="v">${x.tong}</td>${used.map(c => `<td class="v">${x.c[c] || ""}</td>`).join("")}<td>${cnt === x.tong ? "✔" : `<span style="color:#b00020">thiếu ${x.tong - cnt}</span>`}</td></tr>`;
    });
    h = `<p class="hint">Bị cáo đã xét xử theo điều luật và hình phạt chính / bổ sung (chỉ hiện các cột có số).</p>` + tbl(["Điều", "Tổng bị cáo", ...used.map(c => B04NAME[c]), "Khớp"], rows);
  }
  if (bieuTab === "b10") {
    const { cols, dieus } = b10(r);
    const rows = dieus.map(d => `<tr><td class="n">${esc(d)}</td>${cols.map(c => `<td class="v">${c[1][d] ? fmt(c[1][d].v, c[1][d].b) : ""}</td>`).join("")}</tr>`);
    const tot = `<tr><th>Cộng</th>${cols.map(c => { const s = Object.values(c[1]).reduce((a, x) => ({ v: a.v + x.v, b: a.b + x.b }), { v: 0, b: 0 }); return `<th class="n">${fmt(s.v, s.b)}</th>`; }).join("")}</tr>`;
    h = `<p class="hint">Theo điều luật (vụ/bị can). "Tổng thụ lý" theo điều = H/c + giải quyết + TĐC, nên cần danh sách H/c đầy đủ. Phần phân tích bị can (tuổi, trình độ, giới tính…) lấy từ ghi chú chuyên đề.</p>` + tbl(["Điều", ...cols.map(c => c[0])], [...rows, tot]);
  }
  if (bieuTab === "b13") {
    const cd = m.chuyen_de;
    const pick = re => cd.filter(c => re.test(c.loai));
    const dc91 = [...r.DT.L.map(x => ["ĐT", x]), ...r.TT.L.map(x => ["TT", x])].filter(([, x]) => x.nhom === "DC" && /91/.test(x.can_cu));
    h = `<h3>Biểu 13 – Người dưới 18 tuổi phạm tội</h3>${listCd(pick(/CTN/i))}
      ${dc91.length ? `<p class="hint">Đình chỉ K2 Đ91 (phải có ở Biểu 13, cột đình chỉ – miễn TNHS): ${dc91.map(([s, x]) => `${s}: ${esc(x.ten)} ${esc(x.dieu)} ${fmt(x.vu, x.bc)}`).join("; ")}</p>` : ""}
      <h3>Biểu 13.2 – Xử lý chuyển hướng</h3>${listCd(pick(/CH/i))}
      <h3>Biểu 14 – Bị hại dưới 18 tuổi</h3>${listCd(pick(/BH/i))}`;
  }
  $("#bieu").innerHTML = h;
}
const listCd = l => l.length ? `<ul>${l.map(c => `<li>${esc(c.noi_dung)}</li>`).join("")}</ul>` : `<p class="hint">Sổ không có ghi chú loại này.</p>`;

/* ---------------- Bản ghi chép chuẩn ---------------- */
function transcript(m, r) {
  const g = Object.fromEntries(m.giai_doan.map(x => [x.ma, x]));
  const L = [];
  L.push(`BẢN GHI CHÉP SỔ SỐ LIỆU THEO QUY ƯỚC VKSND KV3 – THÁNG ${m.thang}`);
  L.push(`(Tạo bằng công cụ Ghi chép sổ thống kê; dùng để điền Biểu 02, 03, 04, 10, 13, 13.2, 14 – QĐ 358. Dạng số: vụ/bị can.)`);
  L.push("");
  const item = x => {
    let s = `  [${CODE[x.nhom]}${x.can_cu ? " " + x.can_cu : ""}] ${x.stt ? x.stt + ". " : ""}${x.ten} ${x.dieu}: ${fmt(x.vu, x.bc)}`;
    if (x.hinh_phat) s += ` (${x.hinh_phat})`;
    if (x.nhom === "TRA_DT" || x.nhom === "TA_TRA") s += x.chua_nhan_lai ? " (cuối kỳ chưa nhận lại)" : " (đã nhận lại trong kỳ)";
    if (x.toa_tra) s += " (vụ Tòa trả)";
    if (x.ghi_chu) s += ` — ${x.ghi_chu}`;
    if (x.nghi_van) s += ` ⚠ ${x.nghi_van}`;
    if (x.gach_bo) s = "  (GẠCH BỎ, không tính)" + s;
    return s;
  };
  const block = (title, list) => { if (!list.length) return; L.push(`- ${title}`); list.forEach(x => L.push(item(x))); };
  const parts = (ma, ord) => ord.forEach(([t, codes]) => block(t, g[ma].muc.filter(x => codes.includes(x.nhom))));
  const hdr = td => ["ts","cu","moi","gq","hc"].filter(k => td[k]).map(k => `${{ts:"TS",cu:"Cũ",moi:"Mới",gq:"gq",hc:"H/c"}[k]} ${td[k]}`).join("; ");

  const D = r.DT; L.push("1. ĐIỀU TRA");
  L.push(`- Sổ ghi: ${hdr(g.DT.tieu_de) || "(không có)"}`);
  L.push(`- TS (tính): ${fmt(D.ts.v, D.ts.b)} = C ${fmt(D.cu.v, D.cu.b)} + M ${fmt(D.m.v, D.m.b)} + M-bc 0/${D.mbc.b} + ĐTBS ${fmt(D.dtbs.v, D.dtbs.b)} + ĐTL ${fmt(D.dtl.v, D.dtl.b)} + PH ${fmt(D.ph.v, D.ph.b)} + T ${fmt(D.tach.v, D.tach.b)} + CĐ ${fmt(D.cd.v, D.cd.b)} − N ${fmt(D.nhap.v, D.nhap.b)} − CĐi ${fmt(D.cdi.v, D.cdi.b)}`);
  parts("DT", [["Tăng:", ["M","M_BC","DTBS","DTL","PH","TACH","CD"]], ["Giảm (không phải gq):", ["NHAP","CDI"]]]);
  L.push(`- GQ: ${fmt(D.gq.v, D.gq.b)} = KTĐT ${fmt(D.ktdt.v, D.ktdt.b)} (KTĐT-L ${fmt(D.ktdtl.v, D.ktdtl.b)}) + ĐC ${fmt(D.dc.v, D.dc.b)}`);
  parts("DT", [["Danh sách GQ:", ["KTDT","KTDT_L","DC"]], ["TĐC:", ["TDC"]]]);
  L.push(`- TĐC: ${fmt(D.tdc.v, D.tdc.b)}`);
  L.push(`- H/c (tính): ${fmt(D.hc.v, D.hc.b)}; danh sách H/c cộng: ${fmt(D.hcList.v, D.hcList.b)}`);
  { const t = m.giai_doan.find(x => x.ma === "DT").tieu_de.tdc_ck; L.push(`- TĐC tính đến cuối kỳ (dòng ${TDC_CK.DT[0]}, bắt buộc): ${vb(t) ? t : "CHƯA NHẬP"}`); }
  parts("DT", [["Danh sách H/c:", ["HC"]], ["Khác:", ["KHAC"]]]);
  L.push("");

  const T = r.TT; L.push("2. TRUY TỐ");
  L.push(`- Sổ ghi: ${hdr(g.TT.tieu_de) || "(không có)"}`);
  L.push(`- TS (tính): ${fmt(T.ts.v, T.ts.b)} = C ${fmt(T.cu.v, T.cu.b)} + M ${fmt(T.m.v, T.m.b)} + HL ${fmt(T.hl.v, T.hl.b)} + ĐTBS-TA ${fmt(T.dtbsta.v, T.dtbsta.b)} + PH ${fmt(T.ph.v, T.ph.b)} + T ${fmt(T.tach.v, T.tach.b)} + CĐ ${fmt(T.cd.v, T.cd.b)} − N ${fmt(T.nhap.v, T.nhap.b)} − CĐi ${fmt(T.cdi.v, T.cdi.b)} − TRẢ-ĐT chưa nhận lại ${fmt(T.traChua.v, T.traChua.b)}`);
  parts("TT", [["Tăng:", ["M","HL","DTBS_TA","PH","TACH","CD"]], ["Giảm:", ["NHAP","CDI"]]]);
  L.push(`- GQ: ${fmt(T.gq.v, T.gq.b)} = TT ${fmt(T.tt.v, T.tt.b)} (TT-L ${fmt(T.ttl.v, T.ttl.b)}; TT-TC ${fmt(T.tttc.v, T.tttc.b)}) + ĐC ${fmt(T.dc.v, T.dc.b)}`);
  parts("TT", [["Danh sách GQ:", ["TT","TT_L","TT_TC","DC"]], ["TĐC:", ["TDC"]]]);
  L.push(`- TRẢ-ĐT (VKS trả CQĐT, không phải gq): ${fmt(T.tra.v, T.tra.b)}`);
  parts("TT", [["Danh sách trả hồ sơ:", ["TRA_DT"]]]);
  L.push(`- H/c (tính): ${fmt(T.hc.v, T.hc.b)}; danh sách H/c cộng: ${fmt(T.hcList.v, T.hcList.b)}`);
  { const t = m.giai_doan.find(x => x.ma === "TT").tieu_de.tdc_ck; L.push(`- TĐC tính đến cuối kỳ (dòng ${TDC_CK.TT[0]}, bắt buộc): ${vb(t) ? t : "CHƯA NHẬP"}`); }
  parts("TT", [["Danh sách H/c:", ["HC"]], ["Khác:", ["KHAC"]]]);
  L.push("");

  const X = r.XX; L.push("3. XÉT XỬ");
  L.push(`- Sổ ghi: ${hdr(g.XX.tieu_de) || "(không có)"}`);
  L.push(`- TS (tính): ${fmt(X.ts.v, X.ts.b)} = C ${fmt(X.cu.v, X.cu.b)} + M ${fmt(X.m.v, X.m.b)} + TC ${fmt(X.tc.v, X.tc.b)} + ĐTBS ${fmt(X.dtbs.v, X.dtbs.b)} + HX ${fmt(X.hx.v, X.hx.b)} + PH ${fmt(X.ph.v, X.ph.b)} − TA-TRẢ chưa nhận lại ${fmt(X.traChua.v, X.traChua.b)}`);
  parts("XX", [["Tăng:", ["M","TC","DTBS","HX","PH"]], ["Giảm:", ["CDI"]]]);
  L.push(`- XX (đã xét xử): ${fmt(X.xx.v, X.xx.b)}`);
  parts("XX", [["Danh sách XX (hình phạt từng bị cáo):", ["XX"]], ["ĐC:", ["DC"]], ["TĐC:", ["TDC"]]]);
  L.push(`- TA-TRẢ (Tòa trả hồ sơ ĐTBS, không phải XX): ${fmt(X.tra.v, X.tra.b)}`);
  parts("XX", [["Danh sách Tòa trả:", ["TA_TRA"]]]);
  L.push(`- H/c (tính): ${fmt(X.hc.v, X.hc.b)}; danh sách H/c cộng: ${fmt(X.hcList.v, X.hcList.b)}`);
  { const t = m.giai_doan.find(x => x.ma === "XX").tieu_de.tdc_ck; L.push(`- TĐC tính đến cuối kỳ (dòng ${TDC_CK.XX[0]}, bắt buộc): ${vb(t) ? t : "CHƯA NHẬP"}`); }
  parts("XX", [["Danh sách H/c:", ["HC"]], ["Khác:", ["KHAC"]]]);
  L.push("");

  L.push("4. GHI CHÚ CHUYÊN ĐỀ");
  if (m.chuyen_de.length) m.chuyen_de.forEach(c => L.push(`- [${c.loai}] ${c.noi_dung}`)); else L.push("- (không có)");
  L.push("");
  ensureHd(m); L.push("4b. HOẠT ĐỘNG ĐIỀU TRA & GIA HẠN" + (m.hd_xac_nhan ? "" : " (CHƯA KIỂM TRA)"));
  HD.forEach(([k, ten, a]) => { const h = m.hoat_dong[k]; if (h.so || h.kt) L.push(`- ${ten} (dòng ${a}): ${h.so} lần${h.kt ? `, không tham gia ${h.kt}` : ""}`); });
  L.push(`- Tổng (dòng 167): ${hdTotal(m)}`);
  L.push(`- Gia hạn điều tra: lần 1 ${m.gia_han.l1 === "" ? "CHƯA NHẬP" : m.gia_han.l1}; lần 2 ${m.gia_han.l2 === "" ? "CHƯA NHẬP" : m.gia_han.l2}; lần 3 ${m.gia_han.l3 === "" ? "CHƯA NHẬP" : m.gia_han.l3}; gia hạn truy tố ${m.gia_han.tt === "" ? "CHƯA NHẬP" : m.gia_han.tt}`);
  L.push("");
  ensureDb(m); L.push("4c. ÁN TRỌNG ĐIỂM, PHIÊN TÒA RKN, XÉT XỬ TRỰC TUYẾN");
  DB.forEach(([k, b, ma, ten]) => L.push(`- ${ten.trim()} (Biểu ${b} dòng ${ma}): ${numOrNull(m.dac_biet[k]) ?? "CHƯA NHẬP"}`));
  L.push("");
  L.push("5. KIỂM TRA KHỚP SỐ");
  checks(m, r).forEach(c => L.push(`- ${c.ok === "warn" ? "LƯU Ý" : c.ok ? "OK" : "XEM LẠI"}: ${c.msg.replace(/<[^>]+>/g, "")}`));
  L.push("");
  L.push("6. QUY ĐỔI DÒNG BIỂU (vụ/bị can)");
  L.push("Biểu 02:");
  const vs = v => v && typeof v === "object" && "v" in v ? fmt(v.v, v.b) : String(v);
  b02Lines(r).forEach(l => { if (Array.isArray(l)) L.push("  " + l[0]); else if (!l.z) L.push(`  dòng ${l.ma}: ${vs(l.val)} – ${l.ten}`); });
  L.push("Biểu 03:");
  b03Lines(r).forEach(l => { if (!l.z) L.push(`  dòng ${l.ma}: ${vs(l.val)} – ${l.ten}`); });
  L.push("Biểu 04 (bị cáo theo điều luật):");
  Object.entries(b04(r)).forEach(([d, x]) => L.push(`  Điều ${d}: tổng ${x.tong}; ` + Object.entries(x.c).map(([k, v]) => `${B04NAME[k]} ${v}`).join(", ")));
  L.push("Biểu 10 (theo điều luật):");
  const { cols, dieus } = b10(r);
  dieus.forEach(d => L.push(`  Điều ${d}: ` + cols.filter(c => c[1][d]).map(c => `${c[0]} ${fmt(c[1][d].v, c[1][d].b)}`).join("; ")));
  if (m.nghi_van_chung.length) { L.push(""); L.push("7. CHỖ AI ĐỌC CHƯA CHẮC"); m.nghi_van_chung.forEach(s => L.push("- " + s)); }
  return L.join("\n");
}

/* ---------------- Xuất ---------------- */
$("#btnCopy").onclick = async () => {
  try { await navigator.clipboard.writeText($("#transcript").value); $("#btnCopy").textContent = "Đã chép ✔"; }
  catch (e) { $("#transcript").select(); document.execCommand("copy"); $("#btnCopy").textContent = "Đã chép ✔"; }
  setTimeout(() => $("#btnCopy").textContent = "Sao chép", 1800);
};
function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const fileMonth = () => (M().thang || "").replace("/", "-");
$("#btnTxt").onclick = () => download(`Ghi chép sổ thống kê tháng ${fileMonth()}.txt`, $("#transcript").value, "text/plain;charset=utf-8");
$("#btnJson").onclick = () => M()?.nhap_tay
  ? download(`Số liệu thống kê nhập trực tiếp (sao lưu ${new Date().toLocaleDateString("vi-VN").replace(/\//g, "-")}).json`, JSON.stringify({ cac_thang: Object.values(soLuu()).sort((a, b) => thangKey(normThang(a.thang)) - thangKey(normThang(b.thang))) }, null, 2), "application/json")
  : download(`Ghi chép sổ thống kê tháng ${fileMonth()}.json`, JSON.stringify(data, null, 2), "application/json");
$("#fileJson").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const j = JSON.parse(await f.text()), ms = Array.isArray(j?.cac_thang) ? j.cac_thang : [];
    if (ms.length && ms.every(m => m.nhap_tay)) { const st = soLuu(); ms.forEach(m => st[normThang(m.thang)] = m); localStorage.setItem(SO_KEY, JSON.stringify(st)); cheDoBuoc1("tay"); moThang(ms[ms.length - 1].thang); status("Đã khôi phục " + ms.length + " tháng nhập trực tiếp từ " + esc(f.name)); }
    else { setData(normalize(j)); status("Đã mở " + esc(f.name)); } } catch (err) { status("File JSON không hợp lệ: " + esc(err.message), true); }
  e.target.value = "";
};
$("#btnDemo").onclick = () => { setData(normalize(JSON.parse(JSON.stringify(window.DEMO_DATA)))); status("Đang xem dữ liệu mẫu tháng 11/2026."); };

/* ---------------- Nhập trực tiếp theo tháng (không cần ảnh) ---------------- */
const NHAP_HINT = {
  DT: "Mỗi vụ một dòng. Chỉ nhập những gì <b>phát sinh trong tháng</b>: khởi tố mới, khởi tố bổ sung bị can, đề nghị truy tố, đình chỉ (chọn căn cứ), tạm đình chỉ (chọn lý do), phục hồi, nhận lại ĐTBS, chuyển đi… Còn lại (H/c) trang tự tính.",
  TT: "Mới thụ lý <b>tự lấy bằng số đề nghị truy tố của Điều tra</b> – chỉ thêm dòng “Mới thụ lý” khi khác (vụ cấp trên phân công…). Nhập: truy tố, đình chỉ, trả hồ sơ ĐTBS (tích “chưa nhận lại” nếu cuối tháng CQĐT chưa chuyển lại), CQĐT hoàn lại…",
  XX: "Mới thụ lý <b>tự lấy bằng số truy tố của Truy tố</b>. Nhập: đã xét xử (ghi hình phạt từng bị cáo, cách nhau “;”), Tòa trả hồ sơ, Tòa đình chỉ/tạm đình chỉ, vụ VKS tỉnh phân công…"
};
const NHAP_NHANH = {
  DT: [["M", "Khởi tố mới"], ["M_BC", "Khởi tố bổ sung bị can"], ["KTDT", "Đề nghị truy tố"], ["DC", "Đình chỉ"], ["TDC", "Tạm đình chỉ"], ["PH", "Phục hồi"], ["DTBS", "Nhận lại ĐTBS"], ["KTDT_L", "Đề nghị truy tố lại"], ["CDI", "Chuyển đi"], ["KHAC", "Loại khác…"]],
  TT: [["TT", "Truy tố"], ["DC", "Đình chỉ"], ["TDC", "Tạm đình chỉ"], ["TRA_DT", "Trả hồ sơ ĐTBS"], ["HL", "CQĐT hoàn lại"], ["DTBS_TA", "Nhận lại do Tòa trả"], ["TT_L", "Truy tố lại"], ["M", "Mới thụ lý (khác ĐT)"], ["KHAC", "Loại khác…"]],
  XX: [["XX", "Đã xét xử"], ["TA_TRA", "Tòa trả hồ sơ"], ["DTBS", "VKS chuyển lại sau ĐTBS"], ["DC", "Tòa đình chỉ"], ["TDC", "Tòa tạm đình chỉ"], ["TC", "VKS tỉnh phân công"], ["M", "Mới thụ lý (khác TT)"], ["KHAC", "Loại khác…"]]
};
const SO_KEY = "stk_kv3_so";
function soLuu() { try { return JSON.parse(localStorage.getItem(SO_KEY) || "{}"); } catch (e) { return {}; } }
function luuThang(m) {
  const k = normThang(m.thang); if (!k) return;
  try { const st = soLuu(); st[k] = m; localStorage.setItem(SO_KEY, JSON.stringify(st)); saveHc(m); } catch (e) { console.warn(e); }
}
function thangRong(thang) {
  return { thang, nhap_tay: true, giai_doan: Object.keys(STAGES).map(ma => ({ ma, tieu_de: {}, muc: [] })), chuyen_de: [], nghi_van_chung: [] };
}
const thangKey = k => { const [a, b] = k.split("/").map(Number); return b * 100 + a; };
function moThang(thang) {
  const st = soLuu(), k = normThang(thang);
  if (!st[k]) st[k] = thangRong(k);
  // các tháng nhập trực tiếp đã lưu, xếp theo thời gian
  const keys = Object.keys(st).sort((a, b) => thangKey(a) - thangKey(b));
  const d = normalize({ cac_thang: keys.map(x => JSON.parse(JSON.stringify(st[x]))) });
  data = d; cur = keys.indexOf(k);
  // Cũ = H/c tháng trước (trừ khi đã sửa tay)
  d.cac_thang.forEach(m => m.giai_doan.forEach(g => { if (!g.tieu_de.cu_tay) { const p = prevHc(m, g.ma); if (p) g.tieu_de.cu = fmt(p.v, p.b); } }));
  const pick = $("#monthPick");
  pick.hidden = keys.length < 2;
  pick.innerHTML = d.cac_thang.map((m, i) => `<option value="${i}">Tháng ${esc(m.thang)}</option>`).join("");
  pick.value = cur;
  pick.onchange = () => { cur = +pick.value; $("#nhapThang").value = String(+M().thang.split("/")[0]); $("#nhapNam").value = M().thang.split("/")[1]; renderAll(); dsThang(); };
  $("#result").hidden = false;
  renderAll(); dsThang();
}
function dsThang() {
  const keys = Object.keys(soLuu()).sort((a, b) => thangKey(a) - thangKey(b));
  $("#dsThang").innerHTML = keys.length ? "Đã nhập: " + keys.map(k => `<button class="chip ${data && M()?.nhap_tay && normThang(M().thang) === k ? "on" : ""}" data-mt="${k}">${k}</button>`).join(" ") : "Chưa có tháng nào – chọn tháng rồi bấm “Mở / tạo tháng”.";
  $$("#dsThang [data-mt]").forEach(b => b.onclick = () => { const [a, y] = b.dataset.mt.split("/"); $("#nhapThang").value = String(+a); $("#nhapNam").value = y; moThang(b.dataset.mt); });
}
function cheDoNhap(tay) {
  const s = $("#soatLai"), bb = $("#batbuoc");
  if (tay) {
    s.open = true; s.classList.add("tay");
    s.querySelector("summary").textContent = "Danh sách vụ phát sinh trong tháng";
    if (s.nextElementSibling !== bb) bb.parentNode.insertBefore(s, bb);
    $("#soatHint").hidden = true;
    $("#buoc2Ten").textContent = "Nhập số liệu tháng";
    $("#buoc2Hint").innerHTML = "Thêm từng vụ bằng các nút “+” ở mỗi phần, rồi điền các ô đỏ bên dưới. Trang tự lưu trên máy này sau mỗi lần sửa; tháng sau tự lấy H/c tháng này làm số Cũ.";
  } else {
    s.classList.remove("tay"); s.open = false; $("#soatHint").hidden = false;
    s.querySelector("summary").textContent = "Xem / sửa từng dòng AI đọc (chỉ mở khi cần sửa)";
    if (bb.nextElementSibling !== s) bb.parentNode.insertBefore(s, bb.nextElementSibling);
    $("#buoc2Ten").textContent = "Mục bắt buộc nhập";
    $("#buoc2Hint").textContent = "Những số sổ không ghi hoặc phải chọn – ô đỏ là chưa nhập. Không có thì nhập 0.";
  }
}
function cheDoBuoc1(mode) {
  $$("#modeSw button").forEach(b => b.classList.toggle("on", b.dataset.mode === mode));
  $("#panelTay").hidden = mode !== "tay"; $("#panelAnh").hidden = mode !== "anh";
  try { localStorage.setItem("stk_kv3_buoc1", mode); } catch (e) {}
}
$$("#modeSw button").forEach(b => b.onclick = () => cheDoBuoc1(b.dataset.mode));
{
  const now = new Date(); const sel = $("#nhapThang");
  sel.innerHTML = Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">Tháng ${i + 1}</option>`).join("");
  sel.value = String(now.getMonth() + 1); $("#nhapNam").value = now.getFullYear();
  $("#btnMoThang").onclick = () => moThang(`${String($("#nhapThang").value).padStart(2, "0")}/${$("#nhapNam").value}`);
  $("#btnXoaThang").onclick = () => {
    const k = `${String($("#nhapThang").value).padStart(2, "0")}/${$("#nhapNam").value}`, st = soLuu();
    if (!st[k]) { status("Tháng " + k + " chưa có số liệu nhập trực tiếp."); return; }
    if (!confirm(`Xóa toàn bộ số liệu đã nhập của tháng ${k} trên máy này?`)) return;
    delete st[k]; localStorage.setItem(SO_KEY, JSON.stringify(st));
    if (data && normThang(M()?.thang) === k) $("#result").hidden = true;
    dsThang(); status("Đã xóa tháng " + k + ".");
  };
  let md = "tay"; try { md = localStorage.getItem("stk_kv3_buoc1") || "tay"; } catch (e) {}
  cheDoBuoc1(md); dsThang();
}

/* ---------------- Quy ước tóm tắt ---------------- */
$("#quyuocBox").innerHTML = `
<h2>Quy ước ghi sổ số liệu tháng (tóm tắt)</h2>
<p>Mỗi tháng một trang <b>"Số liệu tháng MM/YYYY"</b>, 3 phần <b>Điều tra – Truy tố – Xét xử</b>, cuối trang là ghi chú chuyên đề. Số ghi dạng <code>vụ/bị can</code>; vụ chưa xác định bị can ghi <code>1/0</code>. Mỗi vụ một dòng: <code>STT. Tên Điều: vụ/bc [MÃ] (ghi chú)</code>.</p>
<p>Mỗi giai đoạn ghi đúng 5 khối: <b>TS</b> = Cũ + nguồn tăng − rút; <b>GQ</b> (chỉ những gì phần mềm tính là giải quyết); <b>TĐC</b>; <b>Rút</b> (chuyển đi, trả hồ sơ chưa nhận lại); <b>H/c</b> = TS − GQ − TĐC.</p>
<h3>Những điểm hay ghi lệch</h3>
<ul>
<li>GQ điều tra chỉ gồm <b>đề nghị truy tố + đình chỉ</b> (dòng 83/86). Chuyển tỉnh → dòng 75/76; TĐC → 134/141.</li>
<li><b>Trả hồ sơ không phải giải quyết.</b> VKS trả CQĐT: truy tố ghi TRẢ-ĐT (352/367, chưa nhận lại → 278/279); điều tra ghi ĐTBS (59/66), không ghi vào "Mới".</li>
<li>CQĐT hoàn lại sau ĐTBS: điều tra KTĐT-L (92/95 và 93/96); truy tố HL (272/273).</li>
<li>Tòa trả VKS: xét xử TA-TRẢ (Biểu 03 88/111; chưa chuyển lại → 15/16); truy tố ĐTBS-TA (262/267); truy tố lại TT-L (293/297); Tòa nhận lại ĐTBS (3/7, xét xử ghi thêm 34).</li>
<li>Khởi tố bổ sung bị can vào vụ cũ: <code>M-bc</code>, chỉ cộng bị can (dòng 72).</li>
<li>Phục hồi: <code>PH</code> (62/69), không cộng vào mới khởi tố.</li>
<li>Vụ do VKS tỉnh phân công xét xử: <code>TC</code> (9/12 và 10/13).</li>
<li>Xử lý chuyển hướng: <code>ĐC-91K2</code> + biện pháp (GDX, KT, XL…), phải có ở cả Biểu 13 và 13.2.</li>
</ul>
<h3>Quy chuẩn rút từ đối chiếu 11 tháng (sổ ↔ phần mềm, T01–T11/2026)</h3>
<ol>
<li><b>Cũ = H/c tháng trước</b> của chính phần đó (đúng cả 11 tháng ở Điều tra và Truy tố). Sổ ghi khác thì sửa theo H/c tháng trước trên phần mềm.</li>
<li><b>Truy tố – Mới (270/271) = Điều tra – đề nghị truy tố (92/95)</b> cùng tháng (đúng 11/11 tháng).</li>
<li><b>Xét xử – Mới (9/12) = Truy tố – truy tố (292/296, không kể truy tố lại 293/297) + vụ tỉnh chuyển về (10/13)</b>.</li>
<li><b>gq Điều tra (83/86) = đề nghị truy tố + đình chỉ</b>. TĐC (134/141) và chuyển đi (75/76) tách riêng; sổ thường gộp cả vào gq.</li>
<li><b>TS sổ ghi thường chưa trừ chuyển đi / trả hồ sơ chưa nhận lại</b>; phần mềm trừ (77 trừ 75; 280 trừ 278; 17 trừ 15).</li>
<li><b>TĐC tính đến cuối kỳ (151/153) = cuối kỳ trước + TĐC trong kỳ (134/141) − phục hồi (62/69) − đình chỉ vụ đang TĐC (115/132)</b> – khớp 10/10 tháng. Vụ đang TĐC mà đình chỉ (hết thời hiệu…) ghi dòng 115/116/132, <b>không</b> cộng vào 100/117.</li>
<li><b>TĐC trong kỳ</b>: chọn lý do (điểm a/b/c K1 Đ229…) hoặc "chưa xác định bị can" (chỉ dòng 135) – các tháng trước phần mềm ghi không thống nhất (T02 ghi 136, T01/T03/T04/T08 ghi 135).</li>
<li><b>Tòa trả hồ sơ</b>: 88/111; cuối tháng Tòa chưa nhận lại thì trừ ở 15/16. Tòa trả và VKS chuyển lại ngay trong tháng: không ghi 88, 15, 3 – chỉ ghi 34.</li>
<li><b>Phục hồi vụ chưa xác định bị can</b>: phục hồi 62/69 tính 0 bị can; bị can khởi tố sau phục hồi tính dòng 72 (T11 phần mềm ghi 62/69 = 2/1, 72 = 24).</li>
<li><b>Đình chỉ</b> phải ghi cả dòng chi tiết theo căn cứ (102–114 / 119–131); T05, T07, T09 phần mềm thiếu dòng 109/126 (K2 Đ91).</li>
</ol>
<h3>Hình phạt (Biểu 04)</h3>
<p>Ghi từng bị cáo, cách nhau "<code>;</code>": <code>12th CTKGG</code>, <code>18th treo</code>, <code>27th tù</code>, <code>8n6th tù</code>, <code>PT 20tr</code>, <code>CC</code>, <code>MHP</code>, <code>KPT</code>; bổ sung <code>+PT 15tr</code>, <code>+cấm</code>… Mốc tù: ≤3 năm (gồm đúng 3 năm), >3–7, >7–15, >15.</p>
<h3>Ghi chú chuyên đề</h3>
<p><code>CTN</code> người dưới 18 tuổi phạm tội [tuổi; trình độ; nữ; DTTS; hoàn cảnh…] · <code>CH</code> xử lý chuyển hướng + biện pháp · <code>BH18</code> bị hại dưới 18 tuổi [giới; tuổi; quan hệ; hậu quả] · <code>TĐ</code> án trọng điểm · <code>PTRKN</code> phiên tòa rút kinh nghiệm · <code>KN</code> kiến nghị.</p>
<h3>Kiểm tra trước khi Lưu</h3>
<p>ĐT: 77 = 57+58+59+60−61+62+71+73−75; 154 = 77−83−134 · TT: 280 = 260+261+262+263−264+270+272+274−276−278; 344 = 280−282−326 · XX: 17 = 1+2+3+4+9−15; 84 = 17−22−52−70 · Cũ tháng này = H/c tháng trước · Tổng Biểu 04 = Biểu 03 dòng 35.</p>`;

loadSettings(); updateReadBtn(); showQuota();
try { const md = localStorage.getItem("stk_kv3_mode"); if (md) $("#readMode").value = md; } catch (e) {}
// móc kiểm thử (bộ đối chiếu 11 tháng)
window.__stk = { moThang, soLuu, goiYTdcCk, normalize, compute, b02Lines, b03Lines, checks, use: d => { data = d; cur = 0; return M(); } };
})();
