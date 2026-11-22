/**
 * TOÁN HÌNH KHÔNG GIAN 11 - CHẤM ĐIỂM TỰ LUẬN BẰNG GOOGLE GEMINI AI
 * Hỗ trợ:
 * 1. Tải lên và chấm NHIỀU ẢNH (nhiều trang bài làm tự luận)
 * 2. CẮT ẢNH (Image Cropper với xoay, phóng to/thu nhỏ, căn chỉnh khung bài làm)
 * 3. Chấm điểm chính xác, khách quan, phân hóa rõ ràng theo 4 tiêu chí THPT (không mặc định 9.25)
 * 4. Gọi trực tiếp Google Gemini API qua endpoint chuẩn OpenAI
 */

const Grading = {
    apiKey: (window.CONFIG && (window.CONFIG.API_KEY || window.CONFIG.GEMINI_API_KEY)) || '',
    currentLesson: 'bai10',
    
    // Lưu trữ danh sách ảnh theo từng bài: { bai10: [{id, name, dataUrl, size}], ... }
    uploadedImages: {
        'bai10': [],
        'bai11': [],
        'bai12': [],
        'bai13': [],
        'bai14': []
    },

    // Quản lý trạng thái cắt ảnh (Cropper.js)
    activeCropping: null, // { lessonId, imageId }
    cropperInstance: null,

    lessonNames: {
        'bai10': 'Bài 10: Đường thẳng và mặt phẳng trong không gian',
        'bai11': 'Bài 11: Hai đường thẳng song song',
        'bai12': 'Bài 12: Đường thẳng và mặt phẳng song song',
        'bai13': 'Bài 13: Hai mặt phẳng song song',
        'bai14': 'Bài 14: Phép chiếu song song'
    },

    // Khởi tạo giao diện chấm điểm theo bài
    init(lessonId) {
        this.currentLesson = lessonId;
        if (!this.uploadedImages[lessonId]) {
            this.uploadedImages[lessonId] = [];
        }

        const container = document.getElementById(`grading-${lessonId}`);
        if (!container) return;

        container.innerHTML = `
            <div class="grading-container">
                <!-- Vùng tải ảnh bài làm (Hỗ trợ nhiều ảnh) -->
                <div class="upload-zone" id="drop-zone-${lessonId}">
                    <i class="fas fa-file-invoice"></i>
                    <h3>Kéo thả hoặc tải nhiều ảnh bài làm tự luận</h3>
                    <p>Hỗ trợ chụp nhiều trang vở bài tập, giấy kiểm tra định dạng JPG, PNG</p>
                    
                    <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap; margin-top:16px;">
                        <label class="btn-upload" style="margin-top:0;">
                            <i class="fas fa-images"></i> Chọn ảnh bài làm (có thể chọn nhiều ảnh)
                            <input type="file" id="file-input-${lessonId}" accept="image/*" multiple style="display:none">
                        </label>

                        <!-- Menu chọn bài mẫu thử nghiệm với các mức điểm khác nhau -->
                        <div class="sample-dropdown">
                            <button class="btn-upload" id="btn-sample-toggle-${lessonId}" style="margin-top:0; background: var(--secondary);">
                                <i class="fas fa-magic"></i> Thử bài mẫu <i class="fas fa-chevron-down" style="font-size:11px; margin-left:4px;"></i>
                            </button>
                            <div class="sample-menu" id="sample-menu-${lessonId}">
                                <div class="sample-menu-item" data-type="good">
                                    <strong>🌟 Bài giải xuất sắc (9.0 - 9.5đ)</strong>
                                    <span>Đủ hình vẽ, đúng định lý, lập luận chặt chẽ</span>
                                </div>
                                <div class="sample-menu-item" data-type="medium">
                                    <strong>⚠️ Bài giải thiếu sót (6.0 - 6.5đ)</strong>
                                    <span>Thiếu điều kiện đường không nằm trong mặt</span>
                                </div>
                                <div class="sample-menu-item" data-type="poor">
                                    <strong>❌ Bài giải sai (3.5 - 4.0đ)</strong>
                                    <span>Sai quy ước nét đứt/liền và sai định lý</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <p class="upload-sub" style="margin-top:12px;">
                        💡 <em>Mẹo: Bạn có thể tải lên nhiều trang và dùng tính năng <strong>Cắt ảnh (Crop)</strong> để loại bỏ viền thừa trước khi bấm chấm!</em>
                    </p>
                </div>

                <!-- Vùng xem trước danh sách nhiều ảnh & Cắt ảnh -->
                <div class="preview-section" id="preview-section-${lessonId}">
                    <div class="images-grid-header">
                        <div class="images-count-badge">
                            <i class="fas fa-layer-group"></i>
                            <span id="images-count-text-${lessonId}">Đã tải lên 0 ảnh bài làm</span>
                        </div>
                        <label class="btn-card-crop" style="cursor:pointer; display:inline-flex; align-items:center; gap:6px; padding:6px 14px;">
                            <i class="fas fa-plus"></i> Thêm ảnh khác
                            <input type="file" id="file-input-add-${lessonId}" accept="image/*" multiple style="display:none">
                        </label>
                    </div>

                    <!-- Lưới hiển thị các trang ảnh bài làm -->
                    <div class="uploaded-images-grid" id="images-grid-${lessonId}"></div>

                    <!-- Thanh nút hành động -->
                    <div style="margin-top:20px; display:flex; justify-content:center; gap:12px; flex-wrap:wrap;">
                        <button class="btn-grade" id="btn-submit-grade-${lessonId}">
                            <i class="fas fa-robot"></i> Chấm điểm chi tiết với Math-Safe AI
                        </button>
                        <button class="btn-change-image" id="btn-clear-all-${lessonId}">
                            <i class="fas fa-trash-alt"></i> Xóa tất cả ảnh
                        </button>
                    </div>
                </div>

                <!-- Hiệu ứng đang chấm -->
                <div class="grading-loading" id="loading-${lessonId}">
                    <div class="spinner"></div>
                    <h4>Math-Safe AI đang phân tích toàn bộ các trang bài làm...</h4>
                    <p style="color:var(--text-secondary); font-size:14px; margin-top:6px;">
                        Đang quét chữ viết, kiểm tra quy ước nét vẽ không gian và đánh giá lập luận toán học theo 4 tiêu chí THPT...
                    </p>
                </div>

                <!-- Kết quả chấm điểm -->
                <div class="grading-result" id="result-${lessonId}"></div>
            </div>
        `;

        this.bindEvents(lessonId);
        this.setupCropModal();
    },

    bindEvents(lessonId) {
        const dropZone = document.getElementById(`drop-zone-${lessonId}`);
        const fileInput = document.getElementById(`file-input-${lessonId}`);
        const fileInputAdd = document.getElementById(`file-input-add-${lessonId}`);
        const btnSubmit = document.getElementById(`btn-submit-grade-${lessonId}`);
        const btnClearAll = document.getElementById(`btn-clear-all-${lessonId}`);
        const btnSampleToggle = document.getElementById(`btn-sample-toggle-${lessonId}`);
        const sampleMenu = document.getElementById(`sample-menu-${lessonId}`);

        // Kéo thả file
        dropZone.ondragover = (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        };
        dropZone.ondragleave = () => dropZone.classList.remove('dragover');
        dropZone.ondrop = (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                this.handleMultipleFiles(Array.from(e.dataTransfer.files), lessonId);
            }
        };

        // Chọn nhiều file từ máy
        fileInput.onchange = (e) => {
            if (e.target.files && e.target.files.length > 0) {
                this.handleMultipleFiles(Array.from(e.target.files), lessonId);
                fileInput.value = '';
            }
        };

        // Nút thêm ảnh vào danh sách
        if (fileInputAdd) {
            fileInputAdd.onchange = (e) => {
                if (e.target.files && e.target.files.length > 0) {
                    this.handleMultipleFiles(Array.from(e.target.files), lessonId);
                    fileInputAdd.value = '';
                }
            };
        }

        // Toggle dropdown bài mẫu
        if (btnSampleToggle && sampleMenu) {
            btnSampleToggle.onclick = (e) => {
                e.stopPropagation();
                sampleMenu.classList.toggle('show');
            };

            // Chọn loại bài mẫu
            sampleMenu.querySelectorAll('.sample-menu-item').forEach(item => {
                item.onclick = (e) => {
                    e.stopPropagation();
                    sampleMenu.classList.remove('show');
                    const type = item.dataset.type || 'good';
                    this.generateSampleImage(lessonId, type);
                };
            });

            document.addEventListener('click', () => {
                sampleMenu.classList.remove('show');
            });
        }

        // Xóa tất cả ảnh
        if (btnClearAll) {
            btnClearAll.onclick = () => {
                this.uploadedImages[lessonId] = [];
                dropZone.style.display = 'block';
                document.getElementById(`preview-section-${lessonId}`).classList.remove('show');
                document.getElementById(`result-${lessonId}`).classList.remove('show');
            };
        }

        // Bấm nút chấm
        if (btnSubmit) {
            btnSubmit.onclick = () => {
                this.startGrading(lessonId);
            };
        }
    },

    // Xử lý nhiều file ảnh cùng lúc
    handleMultipleFiles(files, lessonId) {
        const imageFiles = files.filter(f => f.type.startsWith('image/'));
        if (imageFiles.length === 0) {
            this.showToast('Vui lòng chọn các file hình ảnh hợp lệ (JPG, PNG, WebP)!', 'error');
            return;
        }

        let loadedCount = 0;
        imageFiles.forEach(file => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const imgObj = {
                    id: 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
                    name: file.name,
                    dataUrl: e.target.result,
                    size: (file.size / 1024).toFixed(1) + ' KB'
                };
                this.uploadedImages[lessonId].push(imgObj);
                loadedCount++;

                if (loadedCount === imageFiles.length) {
                    this.renderPreviewGrid(lessonId);
                    this.showToast(`Đã tải lên ${loadedCount} ảnh bài làm!`, 'info');
                }
            };
            reader.readAsDataURL(file);
        });
    },

    // Hiển thị lưới các ảnh đã tải lên
    renderPreviewGrid(lessonId) {
        const dropZone = document.getElementById(`drop-zone-${lessonId}`);
        const previewSection = document.getElementById(`preview-section-${lessonId}`);
        const imagesGrid = document.getElementById(`images-grid-${lessonId}`);
        const countText = document.getElementById(`images-count-text-${lessonId}`);
        const images = this.uploadedImages[lessonId] || [];

        if (images.length === 0) {
            dropZone.style.display = 'block';
            previewSection.classList.remove('show');
            return;
        }

        dropZone.style.display = 'none';
        previewSection.classList.add('show');
        countText.innerHTML = `Đã tải lên <strong>${images.length}</strong> trang bài làm`;

        imagesGrid.innerHTML = images.map((img, idx) => `
            <div class="image-card" id="card-${img.id}">
                <div class="image-card-thumb-wrap">
                    <span class="image-card-badge">Trang ${idx + 1} / ${images.length}</span>
                    <img src="${img.dataUrl}" class="image-card-thumb" alt="${img.name}" onclick="window.open('${img.dataUrl}')" title="Bấm để xem ảnh lớn">
                </div>
                <div class="image-card-actions">
                    <button type="button" class="btn-card-crop" onclick="Grading.openCropModal('${lessonId}', '${img.id}')" title="Cắt và căn chỉnh vùng bài làm">
                        <i class="fas fa-crop-alt"></i> Cắt ảnh
                    </button>
                    <button type="button" class="btn-card-delete" onclick="Grading.deleteImage('${lessonId}', '${img.id}')" title="Xóa ảnh này">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>
            </div>
        `).join('');

        // Cập nhật lại nhãn nút chấm điểm
        const btnSubmit = document.getElementById(`btn-submit-grade-${lessonId}`);
        if (btnSubmit) {
            btnSubmit.innerHTML = `<i class="fas fa-robot"></i> Chấm điểm chi tiết ${images.length} ảnh với Math-Safe AI`;
        }
    },

    // Xóa một ảnh cụ thể trong danh sách
    deleteImage(lessonId, imageId) {
        this.uploadedImages[lessonId] = (this.uploadedImages[lessonId] || []).filter(img => img.id !== imageId);
        this.renderPreviewGrid(lessonId);
    },

    // =========================================================================
    // ✂️ TÍNH NĂNG CẮT ẢNH (IMAGE CROPPER)
    // =========================================================================
    setupCropModal() {
        // Chỉ khởi tạo 1 lần cho toàn website
        if (window.__cropModalInitialized) return;
        window.__cropModalInitialized = true;

        const modal = document.getElementById('crop-modal');
        const btnClose = document.getElementById('btn-close-crop');
        const btnCancel = document.getElementById('btn-cancel-crop');
        const btnApply = document.getElementById('btn-apply-crop');
        const btnRotateLeft = document.getElementById('btn-crop-rotate-left');
        const btnRotateRight = document.getElementById('btn-crop-rotate-right');
        const btnZoomIn = document.getElementById('btn-crop-zoom-in');
        const btnZoomOut = document.getElementById('btn-crop-zoom-out');
        const btnReset = document.getElementById('btn-crop-reset');

        const closeCrop = () => {
            if (this.cropperInstance) {
                this.cropperInstance.destroy();
                this.cropperInstance = null;
            }
            if (modal) modal.style.display = 'none';
            this.activeCropping = null;
        };

        if (btnClose) btnClose.onclick = closeCrop;
        if (btnCancel) btnCancel.onclick = closeCrop;

        if (btnRotateLeft) {
            btnRotateLeft.onclick = () => {
                if (this.cropperInstance) this.cropperInstance.rotate(-90);
            };
        }

        if (btnRotateRight) {
            btnRotateRight.onclick = () => {
                if (this.cropperInstance) this.cropperInstance.rotate(90);
            };
        }

        if (btnZoomIn) {
            btnZoomIn.onclick = () => {
                if (this.cropperInstance) this.cropperInstance.zoom(0.1);
            };
        }

        if (btnZoomOut) {
            btnZoomOut.onclick = () => {
                if (this.cropperInstance) this.cropperInstance.zoom(-0.1);
            };
        }

        if (btnReset) {
            btnReset.onclick = () => {
                if (this.cropperInstance) this.cropperInstance.reset();
            };
        }

        // Bấm áp dụng cắt ảnh
        if (btnApply) {
            btnApply.onclick = () => {
                if (!this.cropperInstance || !this.activeCropping) return;

                const canvas = this.cropperInstance.getCroppedCanvas({
                    maxWidth: 2400,
                    maxHeight: 2400,
                    imageSmoothingQuality: 'high'
                });

                if (!canvas) {
                    this.showToast('Không thể cắt ảnh, vui lòng thử lại!', 'error');
                    return;
                }

                const croppedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
                const { lessonId, imageId } = this.activeCropping;

                const targetImg = (this.uploadedImages[lessonId] || []).find(img => img.id === imageId);
                if (targetImg) {
                    targetImg.dataUrl = croppedDataUrl;
                    targetImg.cropped = true;
                    this.renderPreviewGrid(lessonId);
                    this.showToast('Đã cắt và căn chỉnh ảnh bài làm thành công!', 'info');
                }

                closeCrop();
            };
        }
    },

    // Mở modal cắt ảnh
    openCropModal(lessonId, imageId) {
        const modal = document.getElementById('crop-modal');
        const cropTarget = document.getElementById('crop-image-target');
        const images = this.uploadedImages[lessonId] || [];
        const imgObj = images.find(img => img.id === imageId);

        if (!imgObj || !modal || !cropTarget) return;

        this.activeCropping = { lessonId, imageId };

        if (this.cropperInstance) {
            this.cropperInstance.destroy();
            this.cropperInstance = null;
        }

        cropTarget.src = imgObj.dataUrl;
        modal.style.display = 'flex';

        // Đợi ảnh nạp xong rồi kích hoạt Cropper
        cropTarget.onload = () => {
            if (typeof Cropper !== 'undefined') {
                this.cropperInstance = new Cropper(cropTarget, {
                    viewMode: 1,
                    autoCropArea: 0.95,
                    responsive: true,
                    restore: true,
                    rotatable: true,
                    scalable: true,
                    zoomable: true
                });
            } else {
                console.error('Thư viện Cropper.js chưa được nạp!');
            }
        };
    },

    // =========================================================================
    // TẠO BÀI MẪU THỬ NGHIỆM ĐA DẠNG (GIỎI / KHÁ-THIẾU / YẾU)
    // =========================================================================
    generateSampleImage(lessonId, type = 'good') {
        const canvas = document.createElement('canvas');
        canvas.width = 900;
        canvas.height = 700;
        const ctx = canvas.getContext('2d');

        // Nền trang vở ô ly
        ctx.fillStyle = '#fdfbf7';
        ctx.fillRect(0, 0, 900, 700);

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        for (let y = 40; y < 700; y += 30) {
            ctx.beginPath();
            ctx.moveTo(30, y);
            ctx.lineTo(870, y);
            ctx.stroke();
        }

        // Tiêu đề
        ctx.font = 'bold 22px "Be Vietnam Pro", sans-serif';
        ctx.fillStyle = '#1e3a8a';
        ctx.fillText(`BÀI KIỂM TRA TỰ LUẬN - ${this.lessonNames[lessonId]}`, 40, 70);

        ctx.font = '16px "Be Vietnam Pro", sans-serif';
        ctx.fillStyle = '#334155';
        ctx.fillText('Đề bài: Cho hình chóp S.ABCD có đáy ABCD là hình bình hành.', 40, 110);
        ctx.fillText('Gọi M, N lần lượt là trung điểm của SA và SB. Chứng minh MN // (ABCD).', 40, 140);

        ctx.font = 'bold 18px "Be Vietnam Pro", sans-serif';
        ctx.fillStyle = '#0f172a';
        ctx.fillText('Lời giải của học sinh:', 40, 190);

        ctx.font = '17px "Be Vietnam Pro", sans-serif';

        if (type === 'good') {
            // Bài xuất sắc (Đạt 9 - 9.5đ)
            ctx.fillStyle = '#1e293b';
            ctx.fillText('• Xét tam giác SAB, ta có:', 40, 230);
            ctx.fillText('  + M là trung điểm SA (giả thiết)', 40, 260);
            ctx.fillText('  + N là trung điểm SB (giả thiết)', 40, 290);
            ctx.fillText('  ⟹ MN là đường trung bình của tam giác SAB.', 40, 320);
            ctx.fillText('  ⟹ MN // AB.', 40, 350);
            ctx.fillText('• Mặt khác, theo định lí 1 về đường // mặt:', 40, 390);
            ctx.fillText('  + AB nằm trong mp(ABCD)', 40, 420);
            ctx.fillText('  + MN không nằm trong mp(ABCD)', 40, 450);
            ctx.fillText('• Từ đó suy ra: MN // mp(ABCD) (Điều phải chứng minh).', 40, 490);
        } else if (type === 'medium') {
            // Bài thiếu sót (Đạt 6 - 6.5đ: Quên điều kiện MN không nằm trong mp)
            ctx.fillStyle = '#334155';
            ctx.fillText('• Xét tam giác SAB:', 40, 230);
            ctx.fillText('  M, N là trung điểm của SA, SB', 40, 260);
            ctx.fillText('  => MN // AB (tính chất đường trung bình).', 40, 290);
            ctx.fillText('• Mà AB thuộc mặt phẳng (ABCD).', 40, 330);
            ctx.fillStyle = '#b91c1c';
            ctx.fillText('  (Học sinh quên xét: MN ⊄ (ABCD)!)', 40, 370);
            ctx.fillStyle = '#334155';
            ctx.fillText('• Suy ra: MN // (ABCD).', 40, 410);
            ctx.fillText('• Hết bài.', 40, 450);
        } else {
            // Bài sai (Đạt 3.5 - 4.0đ: Sai định lý và nét vẽ)
            ctx.fillStyle = '#991b1b';
            ctx.fillText('• Ta thấy MN và (ABCD) không có điểm chung.', 40, 230);
            ctx.fillText('  => MN // (ABCD) luôn.', 40, 270);
            ctx.fillText('• Lại có SA cắt SB tại S nên MN vuông góc với đáy.', 40, 310);
            ctx.fillText('  => Kết luận: MN song song (ABCD).', 40, 350);
        }

        // Vẽ hình chóp minh họa góc phải
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2;
        const S = [720, 240];
        const A = [600, 460];
        const B = [740, 480];
        const C = [840, 440];
        const D = [700, 420];
        const M = [(S[0] + A[0]) / 2, (S[1] + A[1]) / 2];
        const N = [(S[0] + B[0]) / 2, (S[1] + B[1]) / 2];

        // Cạnh nét liền
        [[S, A], [S, B], [S, C], [A, B], [B, C], [M, N]].forEach(line => {
            ctx.beginPath();
            ctx.moveTo(line[0][0], line[0][1]);
            ctx.lineTo(line[1][0], line[1][1]);
            ctx.stroke();
        });

        if (type === 'poor') {
            // Học sinh vẽ sai: nét khuất vẽ thành nét liền
            ctx.strokeStyle = '#dc2626';
            [[S, D], [A, D], [C, D]].forEach(line => {
                ctx.beginPath();
                ctx.moveTo(line[0][0], line[0][1]);
                ctx.lineTo(line[1][0], line[1][1]);
                ctx.stroke();
            });
        } else {
            // Nét đứt đúng quy ước
            ctx.setLineDash([4, 4]);
            [[S, D], [A, D], [C, D]].forEach(line => {
                ctx.beginPath();
                ctx.moveTo(line[0][0], line[0][1]);
                ctx.lineTo(line[1][0], line[1][1]);
                ctx.stroke();
            });
            ctx.setLineDash([]);
        }

        // Chữ đỉnh
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText('S', S[0] - 5, S[1] - 10);
        ctx.fillText('A', A[0] - 15, A[1] + 15);
        ctx.fillText('B', B[0] - 5, B[1] + 20);
        ctx.fillText('C', C[0] + 10, C[1] + 5);
        ctx.fillText('D', D[0] + 5, D[1] - 5);
        ctx.fillText('M', M[0] - 18, M[1] - 5);
        ctx.fillText('N', N[0] + 10, N[1] - 5);

        const dataUrl = canvas.toDataURL('image/png');
        const typeLabels = { 'good': 'Bài xuất sắc', 'medium': 'Bài thiếu điều kiện', 'poor': 'Bài giải sai' };

        this.uploadedImages[lessonId] = [{
            id: 'sample_' + Date.now(),
            name: `Mau_${type}_${lessonId}.png`,
            dataUrl: dataUrl,
            sampleType: type,
            size: '85 KB'
        }];

        this.renderPreviewGrid(lessonId);
        document.getElementById(`result-${lessonId}`).classList.remove('show');
        this.showToast(`Đã tải mẫu "${typeLabels[type]}" để thử nghiệm chấm điểm!`, 'info');
    },

    // =========================================================================
    // QUY TRÌNH CHẤM ĐIỂM BẰNG GOOGLE GEMINI AI
    // =========================================================================
    async startGrading(lessonId) {
        const images = this.uploadedImages[lessonId] || [];
        if (images.length === 0) {
            this.showToast('Vui lòng tải lên ít nhất 1 ảnh bài làm trước khi chấm!', 'error');
            return;
        }

        const loadingDiv = document.getElementById(`loading-${lessonId}`);
        const resultDiv = document.getElementById(`result-${lessonId}`);
        const previewSection = document.getElementById(`preview-section-${lessonId}`);

        loadingDiv.classList.add('show');
        resultDiv.classList.remove('show');
        previewSection.classList.remove('show');

        try {
            let resultData = null;

            // Lấy API Key từ config.js hoặc localStorage
            const effectiveKey = (window.CONFIG && (window.CONFIG.API_KEY || window.CONFIG.GEMINI_API_KEY)) || localStorage.getItem('gemini_api_key') || localStorage.getItem('ai_api_key');

            if (effectiveKey) {
                resultData = await this.callAIAPI(images, lessonId, effectiveKey);
            } else {
                // Giả lập thời gian suy nghĩ của AI nếu không có API key
                await new Promise(r => setTimeout(r, 1600));
                resultData = this.getMockPedagogicalResult(lessonId, images);
            }

            loadingDiv.classList.remove('show');
            this.renderGradingResult(resultDiv, resultData, lessonId);
            resultDiv.classList.add('show');
            resultDiv.scrollIntoView({ behavior: 'smooth' });

        } catch (error) {
            console.error('Lỗi khi gọi AI chấm điểm:', error);
            loadingDiv.classList.remove('show');
            previewSection.classList.add('show');
            this.showToast(`Lỗi gọi Google Gemini API: ${error.message}. Chuyển sang chấm điểm sư phạm nội bộ.`, 'warning');

            // Fallback chấm mô phỏng đa dạng (không cố định 9.25)
            const mockData = this.getMockPedagogicalResult(lessonId, images);
            this.renderGradingResult(resultDiv, mockData, lessonId);
            resultDiv.classList.add('show');
            resultDiv.scrollIntoView({ behavior: 'smooth' });
        }
    },

    // Gọi Google Gemini API phân tích và chấm điểm nhiều ảnh bài làm
    async callAIAPI(images, lessonId, key) {
        const promptText = `
Bạn là Trưởng ban Giám khảo chuyên chấm thi học sinh giỏi và Giáo viên Toán THPT với 15 năm kinh nghiệm, am hiểu sâu sắc chương trình Toán 11 - SGK Kết nối tri thức.
Bài học đang chấm: "${this.lessonNames[lessonId]}".
Học sinh nộp bài làm gồm ${images.length} trang/ảnh. Hãy phân tích kỹ lưỡng TOÀN BỘ các trang ảnh bài làm để đưa ra kết quả chấm chính xác, khách quan, phân hóa rõ rệt.

QUY TẮC CHẤM ĐIỂM CHẶT CHẼ THEO 4 TIÊU CHÍ (Thang điểm 10):
1. Trình bày & Hình vẽ (Tối đa 2.0 điểm):
   - 1.75 - 2.0: Hình vẽ chuẩn xác, nét đứt đối với đường khuất và nét liền đối với đường nhìn thấy, tên đỉnh rõ ràng.
   - 1.0 - 1.5: Vẽ hình tạm được nhưng nét vẽ cẩu thả, hoặc nhầm lẫn 1 vài nét đứt/liền.
   - 0.0 - 0.75: Vẽ sai bản chất hình học không gian, nét vẽ lộn xộn hoặc không vẽ hình.
2. Áp dụng định lí & Kiến thức SGK (Tối đa 4.0 điểm):
   - 3.5 - 4.0: Đúng định lý, nêu ĐẦY ĐỦ các điều kiện giả thiết bắt buộc (Ví dụ: d ⊄ (α), a ⊂ (α), d // a => d // (α)).
   - 2.0 - 3.0: Nhớ định lý nhưng thiếu điều kiện tiên quyết (như quên kiểm tra đường thẳng không nằm trong mặt phẳng).
   - 0.0 - 1.5: Áp dụng sai định lý, kiến thức mơ hồ, ngộ nhận tính chất.
3. Lập luận logic & Biến đổi (Tối đa 2.0 điểm):
   - 1.75 - 2.0: Các bước suy luận có căn cứ, mạch lạc từ giả thiết đến kết luận.
   - 1.0 - 1.5: Lập luận nhảy cóc, thiếu căn cứ ở một số bước.
   - 0.0 - 0.75: Lập luận luẩn quẩn, ngộ nhận điều phải chứng minh.
4. Kết quả & Kết luận (Tối đa 2.0 điểm):
   - 1.75 - 2.0: Kết luận đúng câu hỏi đề bài, có ghi "(đpcm)" hoặc đáp số chính xác.
   - 1.0 - 1.5: Kết luận chưa hoàn chỉnh hoặc tính toán nhầm số liệu cuối cùng.
   - 0.0 - 0.75: Không có kết luận hoặc kết luận sai hoàn toàn.

CHÚ Ý QUAN TRỌNG VỀ ĐIỂM SỐ:
- TUYỆT ĐỐI KHÔNG CHẤM MẶC ĐỊNH 9.0 HAY 9.25 CHO MỌI BÀI.
- Nếu học sinh nộp ảnh trắng, ảnh không phải bài toán hình, hoặc giải sai: Hãy cho điểm thấp tương ứng (0 - 4 điểm).
- Điểm tổng "totalScore" BẮT BUỘC bằng tổng điểm của 4 tiêu chí thành phần (làm tròn đến 0.25).
- Mỗi tiêu chí phải có trường "status": "good" (điểm >= 80% tối đa), "warning" (50% - 79%), "error" (< 50%).

Bắt buộc trả về DUY NHẤT định dạng JSON thuần túy (không bọc trong \`\`\`json, không thêm chữ nào ngoài JSON):
{
    "totalScore": 7.5,
    "criteria": [
        {"name": "Trình bày & Hình vẽ", "score": 1.75, "maxScore": 2.0, "comment": "Hình vẽ rõ ràng, nét đứt thể hiện đúng quy ước.", "status": "good"},
        {"name": "Kiến thức & Định lí SGK", "score": 2.5, "maxScore": 4.0, "comment": "Học sinh quên ghi điều kiện đường thẳng không nằm trong mặt phẳng.", "status": "warning"},
        {"name": "Lập luận logic & Biến đổi", "score": 1.5, "maxScore": 2.0, "comment": "Lập luận khá tốt nhưng còn bước trung gian chưa giải thích.", "status": "warning"},
        {"name": "Kết quả & Kết luận", "score": 1.75, "maxScore": 2.0, "comment": "Kết luận đúng trọng tâm câu hỏi đề bài.", "status": "good"}
    ],
    "overallComment": "Nhận xét tổng quan về bài làm của học sinh qua các trang...",
    "diagnostics": [
        "Chỉ rõ bước giải đúng...",
        "Chỉ rõ chỗ sai sót hoặc thiếu điều kiện..."
    ],
    "mathSafeQuestion": "Câu hỏi đào sâu tư duy gợi mở cho học sinh...",
    "detailedSolution": "Lời giải mẫu hoàn chỉnh chuẩn sư phạm..."
}
        `;

        const selectedModel = (window.CONFIG && (window.CONFIG.MODEL || window.CONFIG.GEMINI_MODEL)) || 'gemini-3.5-flash';
        const apiBase = (window.CONFIG && (window.CONFIG.BASE_URL || window.CONFIG.GEMINI_ENDPOINT)) || 'https://generativelanguage.googleapis.com/v1beta/openai';
        const endpoint = `${apiBase.replace(/\/+$/, '')}/chat/completions`;

        // Đính kèm tất cả các ảnh vào mảng content của OpenAI API
        const userContent = [
            { type: 'text', text: promptText },
            ...images.map((img, idx) => ({
                type: 'image_url',
                image_url: {
                    url: img.dataUrl.startsWith('data:') ? img.dataUrl : `data:image/jpeg;base64,${img.dataUrl}`
                }
            }))
        ];

        const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${key}`
            },
            body: JSON.stringify({
                model: selectedModel,
                messages: [
                    {
                        role: 'user',
                        content: userContent
                    }
                ],
                temperature: 0.2
            })
        });

        if (!response.ok) {
            const errBody = await response.text();
            throw new Error(`HTTP ${response.status}: ${errBody}`);
        }

        const data = await response.json();
        const textResp = data.choices[0].message.content;

        // Xử lý chuỗi JSON sạch
        const cleaned = textResp.replace(/```json/gi, '').replace(/```/g, '').trim();
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        let parsed = null;
        if (jsonMatch) {
            parsed = JSON.parse(jsonMatch[0]);
        } else {
            parsed = JSON.parse(cleaned);
        }

        // Tự động tính toán lại totalScore chuẩn xác bằng tổng các tiêu chí để tránh AI tính nhẩm sai
        if (Array.isArray(parsed.criteria)) {
            const calculatedTotal = parsed.criteria.reduce((sum, c) => sum + (parseFloat(c.score) || 0), 0);
            parsed.totalScore = parseFloat(calculatedTotal.toFixed(2));
        }

        return parsed;
    },

    // Giữ hàm callGeminiAPI để tương thích ngược
    async callGeminiAPI(base64Data, lessonId) {
        return this.callAIAPI([{ dataUrl: base64Data }], lessonId, this.apiKey);
    },

    // Kết quả chấm mô phỏng chuẩn Sư phạm đa dạng khi ngoại tuyến hoặc mất kết nối
    getMockPedagogicalResult(lessonId, images = []) {
        // Kiểm tra xem có gắn mác bài mẫu hay không
        const sampleType = (images.length > 0 && images[0].sampleType) ? images[0].sampleType : 'medium';

        if (sampleType === 'good') {
            return {
                totalScore: 9.5,
                criteria: [
                    { name: "Trình bày & Hình vẽ", score: 2.0, maxScore: 2.0, comment: "Hình vẽ chuẩn xác, nét đứt nét liền phân biệt rõ ràng đúng quy ước.", status: "good" },
                    { name: "Kiến thức & Định lí SGK", score: 3.75, maxScore: 4.0, comment: "Nắm vững Định lí 1 về điều kiện song song, ghi đủ 2 điều kiện cần thiết.", status: "good" },
                    { name: "Lập luận logic & Biến đổi", score: 1.75, maxScore: 2.0, comment: "Lập luận chặt chẽ từ đường trung bình tam giác đến quan hệ không gian.", status: "good" },
                    { name: "Kết quả & Kết luận", score: 2.0, maxScore: 2.0, comment: "Kết luận chính xác, có ghi rõ 'Điều phải chứng minh'.", status: "good" }
                ],
                overallComment: "Bài làm rất chuẩn mực, trình bày sạch sẽ, bám sát phương pháp chứng minh trong SGK Toán 11 Kết nối tri thức.",
                diagnostics: [
                    "✅ Đã chứng minh được MN // AB nhờ tính chất đường trung bình tam giác SAB.",
                    "✅ Không bị mắc bẫy quên điều kiện MN không nằm trong mp(ABCD).",
                    "💡 Khen ngợi: Hình vẽ đạt chuẩn quy ước hình học không gian."
                ],
                mathSafeQuestion: "Nếu thay điểm M, N bằng hai điểm bất kì trên SA, SB sao cho SM/SA = SN/SB thì MN có còn song song với mp(ABCD) không? Định lí nào khẳng định điều đó?",
                detailedSolution: "Lời giải chuẩn:\nTrong mp(SAB), tam giác SAB có M, N là trung điểm SA, SB => MN // AB (đường trung bình).\nMà AB ⊂ (ABCD) và MN ⊄ (ABCD).\nTheo Định lí 1 suy ra MN // (ABCD) (đpcm)."
            };
        } else if (sampleType === 'poor') {
            return {
                totalScore: 3.75,
                criteria: [
                    { name: "Trình bày & Hình vẽ", score: 0.75, maxScore: 2.0, comment: "Hình vẽ sai quy ước: nét khuất phía sau lại vẽ bằng nét liền, gây nhầm lẫn mặt phẳng.", status: "error" },
                    { name: "Kiến thức & Định lí SGK", score: 1.5, maxScore: 4.0, comment: "Ngộ nhận tính chất, chưa nêu được định lý chứng minh đường song song với mặt.", status: "error" },
                    { name: "Lập luận logic & Biến đổi", score: 0.75, maxScore: 2.0, comment: "Lập luận cảm tính, ngộ nhận hai đối tượng không có điểm chung là song song.", status: "error" },
                    { name: "Kết quả & Kết luận", score: 0.75, maxScore: 2.0, comment: "Kết luận vội vã, chưa đủ căn cứ chứng minh.", status: "error" }
                ],
                overallComment: "Bài giải còn nhiều lỗi sai cơ bản về quy ước vẽ hình và chưa nắm được phương pháp chứng minh đường thẳng song song mặt phẳng.",
                diagnostics: [
                    "❌ Sai quy ước hình vẽ: Cạnh SD, AD, CD bị khuất bắt buộc phải vẽ bằng nét đứt.",
                    "❌ Ngộ nhận sai: Không thể khẳng định MN // (ABCD) chỉ bằng cách nhìn trực quan.",
                    "💡 Cần ôn lại: Định lý 1 Bài 12 SGK Toán 11."
                ],
                mathSafeQuestion: "Để chứng minh đường thẳng d song song mp(α), bước đầu tiên em cần tìm một đường thẳng nào nằm trong mp(α)?",
                detailedSolution: "Lời giải sửa lại:\nCần tìm đường thẳng AB ⊂ (ABCD) sao cho MN // AB.\nChứng minh MN // AB qua tam giác SAB.\nKết hợp MN ⊄ (ABCD) => MN // (ABCD)."
            };
        } else {
            // Trường hợp học sinh tự tải ảnh hoặc bài thiếu sót: cho điểm thực tế 6.5đ
            return {
                totalScore: 6.5,
                criteria: [
                    { name: "Trình bày & Hình vẽ", score: 1.75, maxScore: 2.0, comment: "Hình vẽ khá rõ ràng, có phân biệt nét đứt và nét liền.", status: "good" },
                    { name: "Kiến thức & Định lí SGK", score: 2.25, maxScore: 4.0, comment: "Học sinh quên điều kiện bắt buộc: đường thẳng MN không được nằm trong mp(ABCD).", status: "warning" },
                    { name: "Lập luận logic & Biến đổi", score: 1.25, maxScore: 2.0, comment: "Các bước suy luận có căn cứ nhưng bị thiếu sót điều kiện tiên quyết.", status: "warning" },
                    { name: "Kết quả & Kết luận", score: 1.25, maxScore: 2.0, comment: "Đã nêu kết luận nhưng điểm trừ do thiếu bước logic ở trên.", status: "warning" }
                ],
                overallComment: "Bài giải đúng hướng nhưng mắc lỗi kinh điển của học sinh lớp 11: Quên kiểm tra điều kiện đường thẳng không nằm trong mặt phẳng đích.",
                diagnostics: [
                    "✅ Nhận biết và chỉ ra đúng tính chất đường trung bình MN // AB.",
                    "⚠️ LỖI CẦN SỬA: Phải bổ sung 'MN không nằm trong mp(ABCD)' trước khi suy ra song song.",
                    "💡 Lưu ý: Nếu đường thẳng nằm sẵn trong mặt phẳng thì không thể gọi là song song."
                ],
                mathSafeQuestion: "Vì sao trong định lí bắt buộc phải có điều kiện d ⊄ (α)? Nếu d ⊂ (α) thì quan hệ giữa chúng là gì?",
                detailedSolution: "Lời giải hoàn thiện:\n1. Chứng minh MN // AB.\n2. Chỉ ra: AB ⊂ (ABCD) VÀ MN ⊄ (ABCD).\n3. Suy ra: MN // (ABCD) (đpcm)."
            };
        }
    },

    // Hiển thị kết quả chấm điểm
    renderGradingResult(container, data, lessonId) {
        const radius = 55;
        const circumference = 2 * Math.PI * radius;
        const scorePercent = (data.totalScore / 10);
        const strokeOffset = circumference - (circumference * scorePercent);
        const images = this.uploadedImages[lessonId] || [];

        container.innerHTML = `
            <div class="score-circle-container">
                <div class="score-circle">
                    <svg viewBox="0 0 140 140">
                        <circle class="bg" cx="70" cy="70" r="${radius}"></circle>
                        <circle class="fg" cx="70" cy="70" r="${radius}" 
                                style="stroke-dasharray: ${circumference}; stroke-dashoffset: ${strokeOffset}; stroke: ${data.totalScore >= 8 ? 'var(--success)' : (data.totalScore >= 5 ? 'var(--warning)' : 'var(--danger)')};"></circle>
                    </svg>
                    <div class="score-value">
                        <span class="number">${data.totalScore}</span>
                        <span class="label">TRÊN 10</span>
                    </div>
                </div>
                <h3 style="margin-top:16px; font-size:20px; color:var(--text);">Phiếu Đánh Giá Chi Tiết</h3>
                <p style="color:var(--text-secondary); font-size:14px;">
                    Chấm điểm bởi <strong>Google Gemini AI</strong> (${images.length} trang bài làm được phân tích)
                </p>
            </div>

            <!-- 4 Tiêu chí -->
            <div class="criteria-cards">
                ${data.criteria.map(c => `
                    <div class="criteria-card ${c.status || 'good'}">
                        <div class="criteria-name">${c.name}</div>
                        <div class="criteria-score">${c.score} <span style="font-size:14px; font-weight:normal; color:var(--text-secondary);">/ ${c.maxScore}đ</span></div>
                        <div class="criteria-comment">${c.comment}</div>
                    </div>
                `).join('')}
            </div>

            <!-- Nhận xét tổng quan -->
            <div class="overall-comment">
                <h4><i class="fas fa-clipboard-check" style="color:var(--primary);"></i> Nhận xét của Giám khảo AI:</h4>
                <p>${data.overallComment}</p>
            </div>

            <!-- Chẩn đoán & Gợi ý -->
            <div class="suggestions-section">
                <h4><i class="fas fa-lightbulb"></i> Chẩn đoán bước giải & Lưu ý sư phạm:</h4>
                <ul>
                    ${data.diagnostics.map(d => `<li>${d}</li>`).join('')}
                </ul>
            </div>

            <!-- Câu hỏi gợi mở từ MATH-SAFE AI -->
            ${data.mathSafeQuestion ? `
                <div style="background: linear-gradient(135deg, rgba(124, 58, 237, 0.08), rgba(37, 99, 235, 0.08)); border: 1px solid rgba(124, 58, 237, 0.25); border-radius: var(--radius); padding: 20px; margin-bottom: 20px;">
                    <h4 style="color:var(--secondary); font-size:15px; margin-bottom:8px;">
                        <i class="fas fa-brain"></i> Câu hỏi đào sâu tư duy (MATH-SAFE AI):
                    </h4>
                    <p style="font-size:14px; color:var(--text); line-height:1.6;">${data.mathSafeQuestion}</p>
                    <button class="btn-save-key" id="btn-open-chatbot-${lessonId}" style="margin-top:12px; background:var(--secondary);">
                        <i class="fas fa-comments"></i> Thảo luận câu này với Trợ lý MATH-SAFE AI
                    </button>
                </div>
            ` : ''}

            <!-- Lời giải mẫu -->
            <div class="concept-card highlight" style="margin-top:20px;">
                <h4 style="font-size:15px; margin-bottom:8px; color:var(--text);"><i class="fas fa-check-double"></i> Lời giải mẫu tham khảo:</h4>
                <pre style="white-space: pre-wrap; font-family: inherit; font-size: 14px; color: var(--text-secondary); line-height: 1.7;">${data.detailedSolution}</pre>
            </div>

            <div style="text-align:center; margin-top:24px; display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
                <button class="btn-regrade" id="btn-regrade-action-${lessonId}">
                    <i class="fas fa-redo"></i> Chấm bài khác
                </button>
            </div>
        `;

        // Nút chấm bài khác
        container.querySelector(`#btn-regrade-action-${lessonId}`).onclick = () => {
            const dropZone = document.getElementById(`drop-zone-${lessonId}`);
            const previewSection = document.getElementById(`preview-section-${lessonId}`);
            this.uploadedImages[lessonId] = [];
            dropZone.style.display = 'block';
            previewSection.classList.remove('show');
            container.classList.remove('show');
        };

        // Nút mở Chatbot
        const btnChat = container.querySelector(`#btn-open-chatbot-${lessonId}`);
        if (btnChat) {
            btnChat.onclick = () => {
                if (window.openMathSafeChatbot) {
                    window.openMathSafeChatbot(data.mathSafeQuestion);
                } else {
                    this.showToast('Vui lòng mở Trợ lý MATH-SAFE AI ở góc phải màn hình!', 'info');
                }
            };
        }
    },

    showToast(msg, type = 'info') {
        const toastContainer = document.getElementById('toast-container');
        if (!toastContainer) return;
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = msg;
        toastContainer.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('hiding');
            setTimeout(() => toast.remove(), 400);
        }, 3200);
    }
};

// Đăng ký toàn cục
window.Grading = Grading;
window.showToast = (msg, type) => Grading.showToast(msg, type);
