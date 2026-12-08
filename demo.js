// Dữ liệu mẫu: dựng từ sổ số liệu tháng 11/2026 (để xem thử cách công cụ hoạt động).
// Danh sách "H/c" được gom theo điều luật cho gọn.
(() => {
const r = (nhom, ten, dieu, vu, bc, extra = {}) => ({ nhom, ten, dieu, vu, bc, ...extra });
window.DEMO_DATA = { cac_thang: [{
  thang: "11/2026",
  giai_doan: [
    { ma: "DT", tieu_de: { ts: "33/55", cu: "23/30", moi: "8/23", gq: "9/16", hc: "24/39" }, muc: [
      r("M", "Phong", "318", 1, 5, { stt: "1" }), r("M", "Nam", "260", 1, 1, { stt: "2" }), r("M", "Hùng", "260", 1, 1, { stt: "3" }),
      r("M", "Lâm", "249", 1, 1, { stt: "4" }), r("M", "Bốn", "321", 1, 4, { stt: "5" }), r("M", "Đông", "321", 1, 4, { stt: "6" }),
      r("M", "Lụ", "174", 1, 1, { stt: "7" }), r("M", "Hoài", "318", 1, 3, { stt: "8" }),
      r("M_BC", "Bình", "251", 0, 2, { ghi_chu: "*2bc" }), r("M_BC", "Vĩ", "249", 0, 1, { ghi_chu: "*1bc" }),
      r("PH", "Thủy", "321", 1, 1), r("PH", "Thanh", "318", 1, 1),
      r("KTDT", "Bình", "249", 1, 2), r("KTDT", "Vương", "251", 1, 2), r("KTDT", "Huê", "201", 1, 2), r("KTDT", "Tuấn", "249", 1, 1),
      r("KTDT", "Phú", "318", 1, 4), r("KTDT", "Thủy", "249", 1, 1), r("KTDT", "Tuấn", "249", 1, 1, { nghi_van: "Biểu 10 đã nhập 1 vụ Điều 180 thay vì 249 – kiểm tra lại tội danh" }), r("KTDT", "Phượng", "260", 1, 2),
      r("DC", "Phát", "173", 1, 1, { can_cu: "91K2", ghi_chu: "Xử lý chuyển hướng" }),
      r("HC", "Còn lại", "134", 1, 1), r("HC", "Còn lại", "145", 1, 1), r("HC", "Còn lại", "174", 2, 2), r("HC", "Còn lại", "178", 1, 0),
      r("HC", "Còn lại", "249", 3, 5), r("HC", "Còn lại", "251", 1, 3), r("HC", "Còn lại", "260", 5, 3), r("HC", "Còn lại", "318", 4, 10),
      r("HC", "Còn lại", "319", 1, 0), r("HC", "Còn lại", "321", 5, 14)
    ]},
    { ma: "TT", tieu_de: { ts: "13/26", cu: "5/11", moi: "8/15", gq: "11/23", hc: "2/3" }, muc: [
      r("M", "Bình", "249", 1, 2), r("M", "Vương", "251", 1, 2), r("M", "Huê", "201", 1, 2), r("M", "Tuấn", "249", 1, 1),
      r("M", "Phú", "318", 1, 4), r("M", "Thủy", "249", 1, 1), r("M", "Tuấn", "249", 1, 1), r("M", "Phượng", "260", 1, 2),
      r("TT", "Vượng", "322", 1, 7, { stt: "1" }), r("TT", "Tuấn", "260", 1, 1, { stt: "2" }), r("TT", "Nam", "260", 1, 1, { stt: "3" }),
      r("TT", "Sơn", "145", 1, 1, { stt: "4" }), r("TT", "Tịnh", "260", 1, 1, { stt: "5" }), r("TT", "Vương", "251", 1, 2, { stt: "6" }),
      r("TT", "Tuấn", "249", 1, 1, { stt: "7" }), r("TT", "Thủy", "249", 1, 1, { stt: "8" }), r("TT", "Phú", "318", 1, 4, { stt: "9" }),
      r("TT", "Bình", "249", 1, 2, { stt: "10" }), r("TT", "Huê", "201", 1, 2, { stt: "11" }),
      r("HC", "Còn lại", "249", 1, 1), r("HC", "Còn lại", "260", 1, 2)
    ]},
    { ma: "XX", tieu_de: { ts: "29/60", cu: "17/30", moi: "11/23", gq: "14/23", hc: "15/37", khac: "Tỉnh chuyển về: 1/7" }, muc: [
      r("M", "Vượng", "322", 1, 7), r("M", "Tuấn", "260", 1, 1), r("M", "Nam", "260", 1, 1), r("M", "Sơn", "145", 1, 1),
      r("M", "Tuấn", "249", 1, 1), r("M", "Thủy", "249", 1, 1), r("M", "Phú", "318", 1, 4), r("M", "Bình", "249", 1, 2),
      r("M", "Huê", "201", 1, 2), r("M", "Vương", "251", 1, 2), r("M", "Tịnh", "260", 1, 1),
      r("TC", "Thịnh", "321", 1, 7, { ghi_chu: "Tỉnh chuyển về" }),
      r("XX", "Thanh", "321", 1, 2, { stt: "1", hinh_phat: "12th CTKGG; 15th CTKGG" }),
      r("XX", "Nam", "321", 1, 4, { stt: "2", hinh_phat: "24th CTKGG +PT 20tr; 18th CTKGG; 15th CTKGG; 18th CTKGG +PT 15tr" }),
      r("XX", "Hảo", "304", 1, 1, { stt: "3", hinh_phat: "18th treo" }),
      r("XX", "Vinh", "173", 1, 1, { stt: "4", hinh_phat: "27th tù" }),
      r("XX", "Lực", "146", 1, 1, { stt: "5", hinh_phat: "20th tù" }),
      r("XX", "Tuấn", "260", 1, 1, { stt: "6", hinh_phat: "36th treo" }),
      r("XX", "Dũng", "255", 1, 4, { stt: "7", hinh_phat: "8n6th tù; 3n3th tù; 3n tù; 3n treo" }),
      r("XX", "Quân", "348", 1, 1, { stt: "8", hinh_phat: "13th tù" }),
      r("XX", "Linh", "251", 1, 2, { stt: "9", hinh_phat: "16n6th tù; 15n5th tù" }),
      r("XX", "Hùng", "249", 1, 2, { stt: "10", hinh_phat: "14n6th tù; 3n9th tù" }),
      r("XX", "Tuấn", "260", 1, 1, { stt: "11", hinh_phat: "24th CTKGG" }),
      r("XX", "Thêm", "134", 1, 1, { stt: "12", hinh_phat: "5n tù" }),
      r("XX", "Minh", "173", 1, 1, { stt: "13", hinh_phat: "12th tù" }),
      r("XX", "Hải", "260", 1, 1, { stt: "14", hinh_phat: "1n6th CTKGG" }),
      r("HC", "Còn lại", "145", 1, 1), r("HC", "Còn lại", "173", 1, 1), r("HC", "Còn lại", "201", 1, 2), r("HC", "Còn lại", "249", 4, 5),
      r("HC", "Còn lại", "250", 1, 1), r("HC", "Còn lại", "251", 1, 2), r("HC", "Còn lại", "255", 1, 5), r("HC", "Còn lại", "260", 2, 2),
      r("HC", "Còn lại", "318", 1, 4), r("HC", "Còn lại", "321", 1, 7), r("HC", "Còn lại", "322", 1, 7)
    ]}
  ],
  chuyen_de: [
    { loai: "CTN", noi_dung: "Người chưa thành niên phạm tội: 01 bị can tội 318 (16 tuổi) – khởi tố mới; trình độ THPT" },
    { loai: "CH", noi_dung: "Phát 173: 1/1 – đình chỉ K2 Đ91, xử lý chuyển hướng, biện pháp: giáo dục tại xã (GĐ điều tra)" }
  ],
  nghi_van_chung: []
}]};
})();
