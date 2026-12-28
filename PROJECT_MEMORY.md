# PROJECT_MEMORY.md — Học Cụ Vũ Khí 3D - BĐBP

## 1. Mục tiêu dự án
Ứng dụng Android **Học Cụ Vũ Khí 3D - BĐBP** (`vn.bdbp.vukhi3d`), cung cấp mô hình vũ khí 3D 360° hoạt động 100% ngoại tuyến phục vụ huấn luyện Bộ đội Biên phòng, đồng bộ hệ sinh thái và chuẩn cập nhật OTA GitHub với **Học Liệu Số BĐBP**.

## 2. Công nghệ & Kiến trúc
- **Ngôn ngữ & UI:** Kotlin, Jetpack Compose (Material 3), `minSdk = 26`, `targetSdk = 34`.
- **3D Engine 100% Offline:** `WebView` + `WebViewAssetLoader` (`https://appassets.androidplatform.net/assets/...` và `/custom_models/...`) + Three.js r128 UMD (`three.min.js`, `OrbitControls.js`, `GLTFLoader.js`) lưu cục bộ trong `assets/js/`.
- **Mô hình 3D:** Hỗ trợ nạp `.glb` thật từ `assets/models/` hoặc nhập từ bộ nhớ ngoài vào `filesDir/custom_models/`, kèm **bộ dựng khối 3D chi tiết dự phòng** cho 4 loại vũ khí (Súng tiểu liên AK, Súng ngắn K54, Lựu đạn F1, Súng chống tăng B41) hỗ trợ tách rời chi tiết theo đúng hướng tháo lắp (Exploded View) và chạm từng bộ phận (Raycasting).
- **Cập nhật OTA GitHub:** Đồng bộ `1.0.0` (`versionCode = 1`) với `https://raw.githubusercontent.com/truong787833/HocCuVuKhi3DBDBP/main/version.json`, chống lặp cập nhật và tự dọn cache APK cũ.
- **Tích hợp hệ sinh thái:** Hỗ trợ Deep Link `bdbp://vukhi3d` và cấu trúc package sạch để dễ dàng gộp thành Gradle module trong siêu ứng dụng BĐBP về sau.

## 3. Nhật ký & Trạng thái
- **2026-12-06:** Khởi tạo dự án độc lập v1.0.0 (`HocCuVuKhi3DBDBP`):
  - Hoàn thành toàn bộ mã nguồn Kotlin/Compose + Three.js r128 offline (`viewer.html`, `weapon_engine.js`) + dữ liệu 4 vũ khí (AK, K54, Lựu đạn F1, B41) + nhập file `.glb` ngoài + Đố vui 3D + Trắc nghiệm + OTA GitHub.
  - Kiểm thử trực quan trên máy ảo Android (`HocLieuSo_Test`): xác nhận màn hình chính, mô hình 3D AK-47, các điểm đánh số `1..8`, thanh trượt tách rời chi tiết (Exploded View) hoạt động mượt mà.
  - Đẩy mã nguồn lên `https://github.com/truong787833/HocCuVuKhi3DBDBP` và tạo Release `v1.0.0`.
- **Nâng cấp v1.1.0 (Build 2):**
  - Bổ sung **Súng trường STV-215** (`stv215`) với 7 cụm chi tiết, thông số kỹ chiến thuật, thứ tự tháo lắp và 5 câu hỏi trắc nghiệm.
  - Bổ sung cơ chế **Nạp mô hình `.glb` thật theo nhu cầu trực tiếp từ thư mục tải về** (`takePersistableUriPermission` + `/linked_models/` `PathHandler`, không copy đúp) và **tự động giải phóng 100% RAM/GPU (`disposeAll()` + `WebView.destroy()`)** khi thoát màn hình 3D hoặc chuyển về chế độ tách lớp.
  - Đồng bộ phiên bản `1.1.0` (`Build 2`), phát hành OTA lên GitHub Release `v1.1.0`.
- **Nâng cấp v1.1.1 (Build 3):**
  - Chuẩn hóa toàn bộ số liệu kỹ chiến thuật, thứ tự tháo lắp (AK 7 bước, STV-215 5 bước, K54 5 bước, B41 4 bước, F1), lưu ý an toàn và bộ câu hỏi – đáp án trắc nghiệm theo tài liệu chuẩn của đơn vị.
  - Phát hành OTA lên GitHub Release `v1.1.1`.
- **Nâng cấp v1.2.0 (Build 4):**
  - Mở rộng kho học cụ lên **15 loại** (`WeaponCatalogExtra.kt` + `weapon_engine.js`): thêm Súng trường CKC, Trung liên RPK, Đại liên K57, Súng cối 60mm, Bọc phá, Mìn chống tăng & Mìn định hướng, Bom phá FAB-250, Súng máy phòng không 12,7mm, Xe tăng T-54/T-55, Máy bay Su-30MK2.
  - Bổ sung thanh tìm kiếm không dấu và bộ lọc danh mục binh chủng trên `HomeScreen.kt`.
  - Phát hành OTA lên GitHub Release `v1.2.0`.
- **Nâng cấp v1.2.1 (Build 5):** Chuẩn hóa số liệu, quy trình tháo lắp & lưu ý an toàn cho CKC (5 bước), RPK (7 bước), Bọc phá, Mìn ĐH-10 và Súng máy 12,7mm. Phát hành OTA `v1.2.1`.

- **2026-12-07 (v1.2.2 - Build 6):** Sửa `WeaponDetailScreen.kt` không hủy `WebView`/`Weapon3DTab` khi bật Toàn màn hình 3D (chỉ ẩn `NavigationBar` khi `isFullscreen == true`), giữ nguyên chế độ `.glb` thật hoặc mô hình ghép và mức tách mảnh đang xem; bổ sung thanh kéo `Tách rời chi tiết` + nút `Đặt lại` ngay trong chế độ Toàn màn hình.
- **2026-12-28 (v1.3.0 - Build 7 — Blender Multi-Part GLB Guns):** Dùng Blender 4.2 tạo mới 7 mô hình súng `.glb` đa bộ phận sắc nét tích hợp sẵn trong `app/src/main/assets/models/` (`ak47.glb`, `stv215.glb`, `k54.glb`, `b41.glb`, `ckc.glb`, `rpk.glb`, `pk127.glb`, tổng ~1 MB) với vát cạnh Bevel, đường cong chuẩn thực tế, vật liệu PBR (thép xanh đen, gỗ óc chó sơn bóng, Bakelite, polymer chiến thuật, đồng thau) và tách từng cụm theo đúng tên `partId`; nâng cấp `weapon_engine.js` tự động nạp `.glb` Blender, ánh xạ chuẩn vector tách rời (`BLENDER_PART_MAP`), ghim số `1..8` theo tâm từng cụm không chồng đè và tăng ánh sáng studio 4 điểm. Build & phát hành OTA `v1.3.0`.
- **2026-12-28 (v1.3.1 - Build 8 — True Left/Right Anatomy & 7 Pure-Visual Sections):** Sửa hệ trục trái/phải chuẩn góc nhìn xạ thủ (`pt(right, up, fwd) = Vector((-right, -fwd, up))`) cho toàn bộ 7 mẫu súng Blender (AK-47/STV-215/RPK/CKC tay kéo khóa nòng & khóa an toàn đúng bên phải, khoen dây AK bên trái; K54 cửa hất vỏ bên phải & nút tháo băng/chốt trượt bên trái; B41 kính PGO-7 bên trái; PK 12,7mm hộp đạn cấp băng bên trái & kính ngắm bên phải); tách `ak_selector`/`rpk_selector` có tâm xoay để gạt thật 3 nấc; bổ sung 7 mục mô phỏng 3D thuần hình ảnh (ẩn dòng chữ hướng dẫn) dựa theo 2 video `c9Cd4JZo7qA` & `fH0PeT4Z7H0`: `1. Cấu tạo`, `2. Tháo lắp`, `3. Khóa AT`, `4. Lên đạn`, `5. Phát một`, `6. Liên thanh` (đạn bay + hất vỏ đồng sang phải), `7. X-Ray` Slow-Motion. Build & phát hành OTA `v1.3.1`.
- **2026-12-28 (v1.3.2 - Build 9 — Fix Spring Protrusion, Flash & X-Ray):** Tách `ak_spring` (origin neo tại vách sau `-0.51`) và `ak_spring_guide` ra khỏi `ak_bolt` trong Blender `ak47.glb`; thu gọn hành trình `boltDist` (`0.19`) để bệ khóa nòng lùi 100% trong hộp khóa nòng và `ak_spring` nén lại (`scale.z`) chứ không bao giờ lòi ra ngoài báng súng; thay chớp lửa cầu mờ bằng tia lửa nón sắc nét; nâng vận tốc hất vỏ đạn sang phải tránh chạm tay cầm; cải thiện `setXrayVisual` với `depthWrite = false`. Build & phát hành OTA `v1.3.2`.
- **2026-12-28 (v1.3.3 - Build 10 — True Mechanical Field-Strip Procedure):** Viết lại mục `2. Tháo lắp` bằng `FIELD_STRIP_STEPS` + `applyFieldStripStep` (easing `easeInOut`, 2 pha rút khớp → nhấc ra, giữ nguyên thân súng/nòng/báng cố định): AK-47 tháo đúng trình tự hộp tiếp đạn → nắp hộp khóa nòng → bộ phận đẩy về (`ak_spring` + `ak_spring_guide`) → bệ khóa nòng → ốp lót tay, rồi lắp ngược lại đúng thứ tự. Áp dụng tương tự cho STV-215, K54, B41, CKC, RPK và PK 12,7 mm. Build & phát hành OTA `v1.3.3`.
- **2026-12-28 (v1.3.4 - Build 11 — Exact 7-Step GDQP AK-47 Template):** Đối chiếu chuẩn `tramgdqp.com/ThaoLapAKSo/` & giáo khoa GDQP 11: tách riêng `ak_tooltube` (ống đựng phụ tùng trong báng), `ak_cleaning_rod` (thông nòng rút thẳng về trước) và `ak_upper_hg` (ống dẫn thoi + ốp lót tay trên, giữ ốp lót tay dưới cố định trên súng) trong Blender `ak47.glb`; đồng bộ `FIELD_STRIP_STEPS.ak47` chạy đủ 7 bước tháo (`B1 → B7`) rồi lắp ngược lại (`B7 → B1`) theo đúng chu trình 17s. Build & phát hành OTA `v1.3.4`.
- **2026-12-28 (v1.4.0 - Build 12 — GDQP Training Table & Interactive Practice Mode):** Khảo sát trực tiếp `tramgdqp.com/ThaoLapAKSo/` và dựng không gian thao trường sáng + bàn gỗ + thảm xanh lá + 2 giá đỡ gỗ trong `weapon_engine.js` (xếp bộ phận tháo ra gọn trên thảm từ phải qua trái); bổ sung chế độ `🛠 Thực hành` (`startPractice`/`hintPractice`/`onPracticeUpdate`) tự chạm tháo/lắp trực tiếp từng bước trên mô hình 3D kèm HUD `THÁO · BƯỚC X/7`, `SAI: Y`, đồng hồ `00:00`, nháy đỏ khi chọn sai, nháy vàng gợi ý và nút `Làm lại`. Build & phát hành OTA `v1.4.0`.
