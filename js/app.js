/**
 * TOÁN HÌNH KHÔNG GIAN 11 - MAIN APP CONTROLLER
 * Điều phối Tab, Sub-tab, Chế độ Dark/Light và Trợ lý Sư phạm MATH-SAFE AI
 */

document.addEventListener('DOMContentLoaded', () => {
    App.init();
});

const App = {
    currentLesson: 'bai10',
    currentSubTab: 'theory',
    chatHistory: [],
    currentMathStep: 'Nhận diện',
    currentSupportLevel: 'M1',
    activeProofTopic: null,
    hintStepIndex: 0,
    detectedClues: [],

    // Dữ liệu cho tính năng Chụp ảnh và Giọng nói Chatbot
    chatAttachedImage: null,
    chatMediaStream: null,
    chatCameraFacing: 'environment',
    voiceRecognition: null,
    isListeningVoice: false,
    shouldListenVoice: false,
    voiceBaseText: '',
    voiceRestartTimer: null,

    init() {
        this.setupTheme();
        this.setupApiSettings();
        this.setupMainTabs();
        this.setupSubTabs();
        this.setupChatbot();
        this.hideLoadingScreen();

        // Khởi tạo bài học đầu tiên (Bài 10 - Lý thuyết 3D)
        this.activateLesson('bai10');
    },

    // Ẩn màn hình loading
    hideLoadingScreen() {
        const loader = document.getElementById('loading-screen');
        if (loader) {
            setTimeout(() => {
                loader.classList.add('hidden');
                setTimeout(() => loader.remove(), 600);
            }, 600);
        }
    },

    // =========================================================================
    // THEME (DARK / LIGHT)
    // =========================================================================
    setupTheme() {
        const themeBtn = document.getElementById('theme-toggle');
        const savedTheme = localStorage.getItem('app_theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        this.updateThemeIcon(savedTheme);

        if (themeBtn) {
            themeBtn.onclick = () => {
                const current = document.documentElement.getAttribute('data-theme');
                const target = (current === 'dark') ? 'light' : 'dark';
                document.documentElement.setAttribute('data-theme', target);
                localStorage.setItem('app_theme', target);
                this.updateThemeIcon(target);
            };
        }
    },

    updateThemeIcon(theme) {
        const icon = document.querySelector('#theme-toggle i');
        if (!icon) return;
        if (theme === 'dark') {
            icon.className = 'fas fa-sun';
            icon.style.color = '#f59e0b';
        } else {
            icon.className = 'fas fa-moon';
            icon.style.color = '';
        }
    },

    // =========================================================================
    // CẬP NHẬT API KEY / MODEL / ENDPOINT (GÓC PHẢI TRÊN CÙNG)
    // =========================================================================
    setupApiSettings() {
        const btnOpen = document.getElementById('btn-api-settings');
        const modal = document.getElementById('api-settings-modal');
        if (!btnOpen || !modal || !window.CONFIG) return;

        const btnClose = document.getElementById('btn-close-api-modal');
        const btnSave = document.getElementById('btn-save-api');
        const btnReset = document.getElementById('btn-reset-api');
        const btnTest = document.getElementById('btn-test-api');
        const btnToggleVis = document.getElementById('btn-toggle-api-key');

        const providerSelect = document.getElementById('api-provider-select');
        const keyInput = document.getElementById('api-key-input');
        const modelInput = document.getElementById('api-model-input');
        const baseUrlInput = document.getElementById('api-baseurl-input');
        const testStatus = document.getElementById('api-test-status');

        const closeModal = () => {
            modal.style.display = 'none';
            if (testStatus) testStatus.style.display = 'none';
        };

        const openModal = () => {
            const custom = window.CONFIG.getCustomConfig();
            const provider = window.CONFIG.getEffectiveProvider();
            providerSelect.value = provider;
            keyInput.value = custom.apiKey || '';
            keyInput.type = 'password';
            if (btnToggleVis) btnToggleVis.innerHTML = '<i class="fas fa-eye"></i>';
            modelInput.value = window.CONFIG.getEffectiveModel();
            baseUrlInput.value = window.CONFIG.getEffectiveBaseUrl();
            if (testStatus) testStatus.style.display = 'none';

            this.renderApiModelChips(provider, modelInput.value);
            this.updateApiCurrentSummary();
            modal.style.display = 'flex';
        };

        // Cho phép nơi khác (như thông báo lỗi chấm điểm) mở thẳng modal
        window.openApiSettingsModal = openModal;

        btnOpen.onclick = openModal;
        if (btnClose) btnClose.onclick = closeModal;
        modal.onclick = (e) => {
            if (e.target === modal) closeModal();
        };
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modal.style.display === 'flex') closeModal();
        });

        if (btnToggleVis) {
            btnToggleVis.onclick = () => {
                const isPwd = keyInput.type === 'password';
                keyInput.type = isPwd ? 'text' : 'password';
                btnToggleVis.innerHTML = isPwd ? '<i class="fas fa-eye-slash"></i>' : '<i class="fas fa-eye"></i>';
            };
        }

        if (providerSelect) {
            providerSelect.onchange = () => {
                const preset = window.CONFIG.PRESETS && window.CONFIG.PRESETS[providerSelect.value];
                if (preset) {
                    if (preset.baseUrl) baseUrlInput.value = preset.baseUrl;
                    if (preset.defaultModel) modelInput.value = preset.defaultModel;
                }
                this.renderApiModelChips(providerSelect.value, modelInput.value);
                if (testStatus) testStatus.style.display = 'none';
            };
        }

        if (modelInput) {
            modelInput.oninput = () => {
                this.renderApiModelChips(providerSelect.value, modelInput.value);
            };
        }

        if (btnSave) {
            btnSave.onclick = () => {
                const baseUrl = baseUrlInput.value.trim();
                const model = modelInput.value.trim();
                const apiKey = keyInput.value.trim();
                const provider = providerSelect.value;

                if (!baseUrl) {
                    if (typeof window.showToast === 'function') window.showToast('Vui lòng nhập Base URL hợp lệ!', 'error');
                    return;
                }
                if (!model) {
                    if (typeof window.showToast === 'function') window.showToast('Vui lòng nhập tên Model AI!', 'error');
                    return;
                }

                window.CONFIG.saveCustomConfig({ apiKey, model, baseUrl, provider });
                if (window.Grading) {
                    window.Grading.apiKey = window.CONFIG.getEffectiveApiKey();
                }
                this.updateApiHeaderBadge();
                closeModal();
                if (typeof window.showToast === 'function') {
                    window.showToast(`Đã cập nhật API (${model}) thành công!`, 'info');
                }
            };
        }

        if (btnReset) {
            btnReset.onclick = () => {
                window.CONFIG.resetCustomConfig();
                if (window.Grading) {
                    window.Grading.apiKey = window.CONFIG.getEffectiveApiKey();
                }
                providerSelect.value = window.CONFIG.getEffectiveProvider();
                keyInput.value = '';
                modelInput.value = window.CONFIG.getEffectiveModel();
                baseUrlInput.value = window.CONFIG.getEffectiveBaseUrl();
                this.renderApiModelChips(providerSelect.value, modelInput.value);
                this.updateApiCurrentSummary();
                this.updateApiHeaderBadge();
                if (testStatus) testStatus.style.display = 'none';
                if (typeof window.showToast === 'function') {
                    window.showToast('Đã khôi phục cấu hình API mặc định!', 'info');
                }
            };
        }

        if (btnTest) {
            btnTest.onclick = async () => {
                const testKey = keyInput.value.trim() || window.CONFIG.getEffectiveApiKey();
                const testModel = modelInput.value.trim() || window.CONFIG.getEffectiveModel();
                const testBase = baseUrlInput.value.trim() || window.CONFIG.getEffectiveBaseUrl();

                if (!testKey) {
                    this.showApiTestStatus('error', 'Chưa có API Key để kiểm tra.');
                    return;
                }

                btnTest.disabled = true;
                this.showApiTestStatus('testing', `<i class="fas fa-spinner fa-spin"></i> Đang kiểm tra kết nối tới <strong>${testModel}</strong>...`);

                try {
                    const isGoogle = testBase.includes('generativelanguage.googleapis.com');
                    let resp;
                    if (isGoogle) {
                        const nativeBase = window.CONFIG.GEMINI_NATIVE_BASE || 'https://generativelanguage.googleapis.com/v1beta';
                        const url = `${nativeBase.replace(/\/+$/, '')}/models/${encodeURIComponent(testModel)}:generateContent?key=${encodeURIComponent(testKey)}`;
                        resp = await fetch(url, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                contents: [{ role: 'user', parts: [{ text: 'Reply OK' }] }],
                                generationConfig: { maxOutputTokens: 8 }
                            })
                        });
                    } else {
                        const url = `${testBase.replace(/\/+$/, '')}/chat/completions`;
                        resp = await fetch(url, {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'Authorization': `Bearer ${testKey}`
                            },
                            body: JSON.stringify({
                                model: testModel,
                                messages: [{ role: 'user', content: 'Reply OK' }],
                                max_tokens: 8
                            })
                        });
                    }

                    if (resp.ok) {
                        this.showApiTestStatus('success', `<i class="fas fa-check-circle"></i> Kết nối thành công! Model <strong>${testModel}</strong> sẵn sàng hoạt động.`);
                    } else {
                        const errText = await resp.text();
                        let hint = '';
                        if (resp.status === 429) hint = ' (Hết quota / quá giới hạn lượt gọi)';
                        else if (resp.status === 401 || resp.status === 403) hint = ' (API Key không hợp lệ hoặc không có quyền)';
                        else if (resp.status === 404) hint = ' (Không tìm thấy tên model này)';
                        this.showApiTestStatus('error', `<i class="fas fa-exclamation-triangle"></i> Lỗi HTTP ${resp.status}${hint}: ${errText.replace(/</g, '&lt;').slice(0, 180)}`);
                    }
                } catch (err) {
                    this.showApiTestStatus('error', `<i class="fas fa-exclamation-triangle"></i> Lỗi mạng / CORS: ${(err.message || err).toString().replace(/</g, '&lt;')}`);
                } finally {
                    btnTest.disabled = false;
                }
            };
        }

        this.updateApiHeaderBadge();
    },

    renderApiModelChips(provider, activeModel) {
        const container = document.getElementById('api-model-chips');
        const modelInput = document.getElementById('api-model-input');
        if (!container || !window.CONFIG || !window.CONFIG.PRESETS) return;
        const preset = window.CONFIG.PRESETS[provider];
        const models = (preset && Array.isArray(preset.models)) ? preset.models : [];
        if (models.length === 0) {
            container.innerHTML = '';
            return;
        }
        container.innerHTML = models.map(m =>
            `<button type="button" class="api-model-chip ${m === activeModel ? 'active' : ''}" data-model="${m}">${m}</button>`
        ).join('');
        container.querySelectorAll('.api-model-chip').forEach(chip => {
            chip.onclick = () => {
                if (modelInput) modelInput.value = chip.dataset.model;
                this.renderApiModelChips(provider, chip.dataset.model);
            };
        });
    },

    updateApiCurrentSummary() {
        const summary = document.getElementById('api-current-summary');
        if (!summary || !window.CONFIG) return;
        const isCustom = window.CONFIG.isUsingCustomConfig();
        const model = window.CONFIG.getEffectiveModel();
        const key = window.CONFIG.getEffectiveApiKey();
        const masked = key ? `${key.slice(0, 6)}••••${key.slice(-4)}` : 'Chưa có key';
        summary.innerHTML = isCustom
            ? `Đang dùng <strong>API tùy chỉnh</strong> · Model: <code>${model}</code> · Key: <code>${masked}</code>`
            : `Đang dùng <strong>API mặc định</strong> · Model: <code>${model}</code> · Key: <code>${masked}</code>`;
    },

    updateApiHeaderBadge() {
        const btn = document.getElementById('btn-api-settings');
        if (!btn || !window.CONFIG) return;
        const isCustom = window.CONFIG.isUsingCustomConfig();
        const model = window.CONFIG.getEffectiveModel();
        btn.classList.toggle('is-custom', isCustom);
        btn.title = isCustom
            ? `API tùy chỉnh đang bật (${model}) — Bấm để thay đổi`
            : `Đang dùng API mặc định (${model}) — Bấm để cập nhật`;
    },

    showApiTestStatus(type, html) {
        const el = document.getElementById('api-test-status');
        if (!el) return;
        el.className = `api-test-status ${type}`;
        el.innerHTML = html;
        el.style.display = 'block';
    },

    // =========================================================================
    // MAIN LESSON TABS (Bài 10 -> Bài 14)
    // =========================================================================
    setupMainTabs() {
        const tabBtns = document.querySelectorAll('.nav-tab');
        tabBtns.forEach(btn => {
            btn.onclick = () => {
                const lessonId = btn.dataset.tab;
                if (lessonId === this.currentLesson) return;

                tabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                this.activateLesson(lessonId);
            };
        });
    },

    activateLesson(lessonId) {
        this.currentLesson = lessonId;

        // Ẩn/Hiện panel bài học
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
        const targetPanel = document.getElementById(`panel-${lessonId}`);
        if (targetPanel) targetPanel.classList.add('active');

        // Kích hoạt subtab hiện tại của bài
        this.activateSubTab(this.currentSubTab);
    },

    // =========================================================================
    // SUB TABS (Lý thuyết, Trò chơi, Chấm điểm)
    // =========================================================================
    setupSubTabs() {
        const subTabBtns = document.querySelectorAll('.sub-tab');
        subTabBtns.forEach(btn => {
            btn.onclick = () => {
                const subType = btn.dataset.subtab;
                subTabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.activateSubTab(subType);
            };
        });
    },

    activateSubTab(subType) {
        this.currentSubTab = subType;
        const panel = document.getElementById(`panel-${this.currentLesson}`);
        if (!panel) return;

        // Ẩn/Hiện sub-panel
        panel.querySelectorAll('.sub-panel').forEach(sp => {
            sp.classList.toggle('active', sp.dataset.content === subType);
        });

        // Khởi tạo thành phần tương ứng
        if (subType === 'theory') {
            ThreeScenes.activeLesson = this.currentLesson;
            setTimeout(() => {
                ThreeScenes.init(this.currentLesson);
            }, 50);
        } else if (subType === 'game') {
            Games.init(this.currentLesson);
        } else if (subType === 'grading') {
            Grading.init(this.currentLesson);
        } else if (subType === 'bilingual') {
            if (window.Bilingual && typeof window.Bilingual.init === 'function') {
                Bilingual.init(this.currentLesson);
            }
        }
    },

    // =========================================================================
    // TRỢ LÝ SƯ PHẠM MATH-SAFE AI CHATBOT (CHỤP ẢNH & GIỌNG NÓI)
    // =========================================================================
    setupChatbot() {
        const toggleBtn = document.getElementById('chatbot-toggle-btn');
        const panel = document.getElementById('chatbot-panel');
        const closeBtn = document.getElementById('btn-close-chatbot');
        const resetBtn = document.getElementById('btn-reset-chatbot');
        const input = document.getElementById('chat-input');
        const sendBtn = document.getElementById('btn-send-chat');
        const chips = document.querySelectorAll('.chip-btn');

        // Các nút Chụp ảnh & Tải ảnh & Giọng nói
        const btnCamera = document.getElementById('btn-camera-chat');
        const btnUploadImg = document.getElementById('btn-upload-img-chat');
        const chatFileInput = document.getElementById('chat-file-input');
        const btnMic = document.getElementById('btn-mic-chat');

        // Khay xem trước ảnh đính kèm
        const previewTray = document.getElementById('chat-image-preview-tray');
        const previewThumb = document.getElementById('chat-preview-thumb');
        const previewName = document.getElementById('chat-preview-name');
        const btnRemoveImg = document.getElementById('btn-remove-chat-img');

        // Modal Camera
        const cameraModal = document.getElementById('chat-camera-modal');
        const cameraVideo = document.getElementById('chat-camera-video');
        const cameraCanvas = document.getElementById('chat-camera-canvas');
        const btnCloseCam = document.getElementById('btn-close-camera');
        const btnCancelCam = document.getElementById('btn-cancel-camera');
        const btnSnapCam = document.getElementById('btn-snap-camera');
        const btnSwitchCam = document.getElementById('btn-switch-camera');

        if (toggleBtn && panel) {
            toggleBtn.onclick = () => {
                panel.classList.toggle('open');
                if (panel.classList.contains('open')) {
                    input.focus();
                }
            };
        }

        if (closeBtn && panel) {
            closeBtn.onclick = () => {
                panel.classList.remove('open');
                this.stopChatCamera();
                this.stopVoiceRecognition();
            };
        }

        if (resetBtn) {
            resetBtn.onclick = () => {
                this.resetChatSession();
            };
        }

        // Gửi tin nhắn
        const handleSend = () => {
            const query = input.value.trim();
            const attachedImg = this.chatAttachedImage ? this.chatAttachedImage.dataUrl : null;
            if (!query && !attachedImg) return;

            // Nếu micro đang bật, tắt micro khi người dùng bấm gửi
            if (this.shouldListenVoice) {
                this.stopVoiceRecognition(true);
            }

            input.value = '';
            this.clearChatImageAttachment();
            this.sendChatMessage(query, attachedImg);
        };

        if (sendBtn) sendBtn.onclick = handleSend;
        if (input) {
            input.onkeydown = (e) => {
                if (e.key === 'Enter') handleSend();
            };
        }

        chips.forEach(chip => {
            chip.onclick = () => {
                const prompt = chip.dataset.prompt;
                this.sendChatMessage(prompt);
            };
        });

        // --- 1. TẢI ẢNH TỪ MÁY CHO CHATBOT ---
        if (btnUploadImg && chatFileInput) {
            btnUploadImg.onclick = () => chatFileInput.click();
            chatFileInput.onchange = (e) => {
                if (e.target.files && e.target.files[0]) {
                    const file = e.target.files[0];
                    if (!file.type.startsWith('image/')) {
                        if (typeof window.showToast === 'function') window.showToast('Vui lòng chọn tệp hình ảnh!', 'error');
                        return;
                    }
                    const reader = new FileReader();
                    reader.onload = (evt) => {
                        this.chatAttachedImage = {
                            dataUrl: evt.target.result,
                            name: file.name
                        };
                        if (previewThumb) previewThumb.src = evt.target.result;
                        if (previewName) previewName.innerText = file.name;
                        if (previewTray) previewTray.style.display = 'block';
                    };
                    reader.readAsDataURL(file);
                }
            };
        }

        // Gỡ ảnh đính kèm
        if (btnRemoveImg) {
            btnRemoveImg.onclick = () => {
                this.clearChatImageAttachment();
            };
        }

        // --- 2. CHỤP ẢNH TỪ CAMERA TRỰC TIẾP ---
        if (btnCamera) {
            btnCamera.onclick = () => {
                this.openChatCamera();
            };
        }

        if (btnCloseCam) btnCloseCam.onclick = () => this.stopChatCamera();
        if (btnCancelCam) btnCancelCam.onclick = () => this.stopChatCamera();

        if (btnSwitchCam) {
            btnSwitchCam.onclick = () => {
                this.chatCameraFacing = this.chatCameraFacing === 'environment' ? 'user' : 'environment';
                this.startCameraStream();
            };
        }

        if (btnSnapCam) {
            btnSnapCam.onclick = () => {
                this.captureCameraSnapshot();
            };
        }

        // --- 3. NHẬP BẰNG GIỌNG NÓI (SPEECH-TO-TEXT) ---
        if (btnMic) {
            btnMic.onclick = () => {
                this.toggleVoiceRecognition(btnMic, input);
            };
        }

        // Cửa sổ toàn cục hỗ trợ mở từ bên ngoài
        window.openMathSafeChatbot = (initialQuestion = '') => {
            panel.classList.add('open');
            if (initialQuestion) {
                this.appendChatBubble('user', initialQuestion);
                this.generateMathSafeResponse(initialQuestion);
            }
        };
    },

    clearChatImageAttachment() {
        this.chatAttachedImage = null;
        const previewTray = document.getElementById('chat-image-preview-tray');
        const chatFileInput = document.getElementById('chat-file-input');
        if (previewTray) previewTray.style.display = 'none';
        if (chatFileInput) chatFileInput.value = '';
    },

    // Quản lý Camera Chatbot
    async openChatCamera() {
        const cameraModal = document.getElementById('chat-camera-modal');
        if (cameraModal) cameraModal.style.display = 'flex';
        await this.startCameraStream();
    },

    async startCameraStream() {
        const video = document.getElementById('chat-camera-video');
        if (!video) return;

        // Dừng stream cũ nếu có
        if (this.chatMediaStream) {
            this.chatMediaStream.getTracks().forEach(t => t.stop());
            this.chatMediaStream = null;
        }

        try {
            const constraints = {
                video: {
                    facingMode: this.chatCameraFacing,
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                },
                audio: false
            };
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.chatMediaStream = stream;
            video.srcObject = stream;
            await video.play();
        } catch (err) {
            console.warn('Lỗi mở camera:', err);
            // Thử lại không cần facingMode
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
                this.chatMediaStream = stream;
                video.srcObject = stream;
                await video.play();
            } catch (fallbackErr) {
                alert('Không thể mở camera thiết bị: ' + (fallbackErr.message || 'Chưa cấp quyền truy cập camera!'));
                this.stopChatCamera();
            }
        }
    },

    stopChatCamera() {
        const cameraModal = document.getElementById('chat-camera-modal');
        if (cameraModal) cameraModal.style.display = 'none';
        if (this.chatMediaStream) {
            this.chatMediaStream.getTracks().forEach(t => t.stop());
            this.chatMediaStream = null;
        }
    },

    captureCameraSnapshot() {
        const video = document.getElementById('chat-camera-video');
        const canvas = document.getElementById('chat-camera-canvas');
        const previewTray = document.getElementById('chat-image-preview-tray');
        const previewThumb = document.getElementById('chat-preview-thumb');
        const previewName = document.getElementById('chat-preview-name');

        if (!video || !canvas) return;

        const w = video.videoWidth || 640;
        const h = video.videoHeight || 480;
        canvas.width = w;
        canvas.height = h;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, w, h);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        const fileName = `chup_camera_${Date.now().toString().slice(-4)}.jpg`;

        this.chatAttachedImage = {
            dataUrl: dataUrl,
            name: fileName
        };

        if (previewThumb) previewThumb.src = dataUrl;
        if (previewName) previewName.innerText = fileName;
        if (previewTray) previewTray.style.display = 'block';

        this.stopChatCamera();
    },

    // Quản lý Nhận diện giọng nói (Speech-to-Text) - Chủ động Bật / Tắt theo người dùng
    toggleVoiceRecognition(btnMic, input) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            alert('Trình duyệt hiện tại chưa hỗ trợ Web Speech API nhận diện giọng nói. Bạn vui lòng sử dụng Google Chrome, Edge hoặc Safari!');
            return;
        }

        if (this.shouldListenVoice) {
            // Người dùng chủ động bấm TẮT micro
            this.stopVoiceRecognition(true);
            if (typeof window.showToast === 'function') {
                window.showToast('Đã tắt micro nhận diện giọng nói.', 'info');
            }
        } else {
            // Người dùng chủ động bấm BẬT micro
            this.shouldListenVoice = true;
            this.voiceBaseText = input.value.trim() ? input.value.trim() + ' ' : '';
            this.startVoiceRecognition(btnMic, input);
            if (typeof window.showToast === 'function') {
                window.showToast('Đã bật micro. Bạn có thể nói liên tục, bấm lại nút micro khi muốn tắt.', 'info');
            }
        }
    },

    startVoiceRecognition(btnMic, input) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition || !this.shouldListenVoice) return;

        // Dọn dẹp session nhận diện cũ nếu đang chạy dở
        if (this.voiceRecognition) {
            try {
                this.voiceRecognition.onend = null;
                this.voiceRecognition.onerror = null;
                this.voiceRecognition.stop();
            } catch (e) {}
            this.voiceRecognition = null;
        }

        try {
            const recognition = new SpeechRecognition();
            recognition.lang = 'vi-VN';         // Nhận diện tiếng Việt
            recognition.continuous = true;      // Tiếp tục lắng nghe nhiều câu, không tự ngắt sau 1 câu
            recognition.interimResults = true;   // Trả về kết quả trực tiếp khi đang nói

            recognition.onstart = () => {
                this.isListeningVoice = true;
                if (btnMic) {
                    btnMic.classList.add('listening');
                    btnMic.title = 'Micro đang BẬT - Nhấn để TẮT micro';
                    btnMic.innerHTML = '<i class="fas fa-microphone-lines"></i>';
                }
                if (input) {
                    input.placeholder = 'Đang bật micro... Bấm lại vào nút micro để tắt';
                }
            };

            recognition.onresult = (event) => {
                let interimTranscript = '';
                for (let i = event.resultIndex; i < event.results.length; ++i) {
                    const trans = event.results[i][0].transcript;
                    if (event.results[i].isFinal) {
                        this.voiceBaseText += trans + ' ';
                    } else {
                        interimTranscript += trans;
                    }
                }
                if (input) {
                    input.value = (this.voiceBaseText + interimTranscript).trim();
                }
            };

            recognition.onerror = (event) => {
                console.warn('Thông báo nhận diện giọng nói:', event.error);
                // Các lỗi không do người dùng (như tạm im lặng no-speech hoặc gián đoạn mạng) sẽ KHÔNG tự tắt micro
                if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
                    alert('Quyền truy cập micro bị từ chối. Vui lòng cấp quyền micro trên trình duyệt để sử dụng!');
                    this.stopVoiceRecognition(false);
                }
            };

            recognition.onend = () => {
                this.isListeningVoice = false;
                // QUAN TRỌNG: Nếu người dùng CHƯA bấm tắt, tự động duy trì kết nối lại để micro không tự tắt
                if (this.shouldListenVoice) {
                    if (input) {
                        this.voiceBaseText = input.value.trim() ? input.value.trim() + ' ' : '';
                    }
                    clearTimeout(this.voiceRestartTimer);
                    this.voiceRestartTimer = setTimeout(() => {
                        if (this.shouldListenVoice) {
                            this.startVoiceRecognition(btnMic, input);
                        }
                    }, 200);
                } else {
                    this.cleanupVoiceUI(btnMic, input);
                }
            };

            this.voiceRecognition = recognition;
            recognition.start();

        } catch (err) {
            console.error('Không thể kích hoạt nhận diện giọng nói:', err);
            if (this.shouldListenVoice) {
                clearTimeout(this.voiceRestartTimer);
                this.voiceRestartTimer = setTimeout(() => {
                    if (this.shouldListenVoice) {
                        this.startVoiceRecognition(btnMic, input);
                    }
                }, 500);
            }
        }
    },

    stopVoiceRecognition(userInitiated = true) {
        this.shouldListenVoice = false;
        this.isListeningVoice = false;
        clearTimeout(this.voiceRestartTimer);

        if (this.voiceRecognition) {
            try {
                this.voiceRecognition.onend = null;
                this.voiceRecognition.onerror = null;
                this.voiceRecognition.stop();
            } catch (e) {}
            this.voiceRecognition = null;
        }

        const btnMic = document.getElementById('btn-mic-chat');
        const input = document.getElementById('chat-input');
        this.cleanupVoiceUI(btnMic, input);
    },

    cleanupVoiceUI(btnMic, input) {
        if (btnMic) {
            btnMic.classList.remove('listening');
            btnMic.title = 'Bật micro để nói (Voice Speech-to-Text)';
            btnMic.innerHTML = '<i class="fas fa-microphone"></i>';
        }
        if (input) {
            input.placeholder = 'Nhập câu hỏi hoặc nói vào micro...';
        }
    },

    resetChatSession() {
        this.chatHistory = [];
        this.activeProofTopic = null;
        this.hintStepIndex = 0;
        this.detectedClues = [];
        this.currentMathStep = 'Nhận diện';
        this.currentSupportLevel = 'M1';

        const container = document.getElementById('chat-messages');
        if (container) {
            container.innerHTML = `
                <div class="chat-bubble bot">
                    <span class="math-tag">Khởi động tư duy (M1)</span>
                    <p>Chào bạn! Mình là <strong>MATH-SAFE AI</strong> - trợ lý gợi mở chứng minh Toán Hình không gian 11.</p>
                    <p style="margin-top:6px;">Mình sẽ <strong>không giải hộ ngay</strong> mà gợi ý từng bước để bạn tự chứng minh. Hãy nhập đề bài hoặc chụp ảnh bài toán bạn đang làm nhé!</p>
                </div>
            `;
        }
        if (typeof window.showToast === 'function') {
            window.showToast('Đã làm mới hội thoại để bắt đầu bài toán mới!', 'info');
        }
    },

    formatChatMarkdown(text) {
        if (!text) return '';
        // Nếu đã có thẻ HTML cơ bản từ rule-based thì giữ nguyên
        if (/<(strong|br|em|ul|li|p)\b/i.test(text)) return text;
        let cleaned = text
            .replace(/\$\$([\s\S]+?)\$\$/g, '$1')
            .replace(/\$([^$\n]+?)\$/g, '$1')
            .replace(/\\not\\subset/g, '⊄')
            .replace(/\\nsubseteq/g, '⊄')
            .replace(/\\subset(eq)?/g, '⊂')
            .replace(/\\notin/g, '∉')
            .replace(/\\in\b/g, '∈')
            .replace(/\\parallel/g, '//')
            .replace(/\\cap/g, '∩')
            .replace(/\\cup/g, '∪')
            .replace(/\\alpha/g, 'α')
            .replace(/\\beta/g, 'β')
            .replace(/\\gamma/g, 'γ')
            .replace(/\\Rightarrow/g, '⇒')
            .replace(/\\Leftrightarrow/g, '⇔')
            .replace(/\\triangle/g, '△')
            .replace(/\\perp/g, '⊥');
        const escaped = cleaned
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        return escaped
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>')
            .replace(/\n/g, '<br>');
    },

    sendChatMessage(text, imageDataUrl = null) {
        this.appendChatBubble('user', text, '', imageDataUrl);
        this.generateMathSafeResponse(text, imageDataUrl);
    },

    appendChatBubble(sender, text, tag = '', imageDataUrl = null) {
        const container = document.getElementById('chat-messages');
        if (!container) return;

        const bubble = document.createElement('div');
        bubble.className = `chat-bubble ${sender}`;

        let imgHtml = '';
        if (imageDataUrl) {
            imgHtml = `<img src="${imageDataUrl}" class="chat-msg-img" alt="Ảnh bài tập" onclick="window.open('${imageDataUrl}')" title="Nhấn để phóng to">`;
        }

        if (sender === 'bot') {
            const tagHtml = tag ? `<span class="math-tag">${tag}</span>` : '';
            const ttsBtn = `<button class="btn-tts-speak" title="Nghe đọc gợi ý"><i class="fas fa-volume-up"></i></button>`;
            const formattedText = this.formatChatMarkdown(text);
            bubble.innerHTML = `${tagHtml}${ttsBtn}${imgHtml}<p>${formattedText}</p>`;

            // Xử lý đọc phát âm khi bấm loa
            const ttsElem = bubble.querySelector('.btn-tts-speak');
            if (ttsElem) {
                ttsElem.onclick = () => {
                    const cleanText = formattedText.replace(/<[^>]*>?/gm, '');
                    if ('speechSynthesis' in window) {
                        window.speechSynthesis.cancel();
                        const utter = new SpeechSynthesisUtterance(cleanText);
                        utter.lang = 'vi-VN';
                        utter.rate = 1.0;
                        window.speechSynthesis.speak(utter);
                    }
                };
            }
        } else {
            const safeUserText = (text || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
            bubble.innerHTML = `${imgHtml}<div>${safeUserText || '<i>[Đã gửi ảnh bài toán]</i>'}</div>`;
        }

        container.appendChild(bubble);
        container.scrollTop = container.scrollHeight;
    },

    // Phản hồi sư phạm theo chuẩn MATH-SAFE AI (KHÔNG trả lời ngay, luôn gợi mở từng bước chứng minh)
    async generateMathSafeResponse(userInput, imageDataUrl = null) {
        const container = document.getElementById('chat-messages');
        const typingBubble = document.createElement('div');
        typingBubble.className = 'chat-bubble bot';
        typingBubble.innerHTML = '<span class="math-tag">Đang suy nghĩ gợi mở...</span><p><i class="fas fa-spinner fa-spin"></i> MATH-SAFE AI đang phân tích hướng gợi ý cho bạn...</p>';
        container.appendChild(typingBubble);
        container.scrollTop = container.scrollHeight;

        const cleanInput = (userInput || '').trim();
        this.chatHistory.push({
            role: 'user',
            text: cleanInput || '[Học sinh gửi ảnh bài toán hình học không gian 11]',
            hasImage: !!imageDataUrl
        });
        // Giữ tối đa 16 lượt gần nhất
        if (this.chatHistory.length > 16) {
            this.chatHistory = this.chatHistory.slice(-16);
        }

        // Lấy API Key hiệu lực (ưu tiên key người dùng nhập trong trình duyệt)
        const apiKey = (window.CONFIG && typeof window.CONFIG.getEffectiveApiKey === 'function')
            ? window.CONFIG.getEffectiveApiKey()
            : ((localStorage.getItem('gemini_api_key') || localStorage.getItem('ai_api_key') || (window.CONFIG && (window.CONFIG.API_KEY || window.CONFIG.GEMINI_API_KEY)) || '').trim());

        if (apiKey) {
            try {
                const aiResponse = await this.callAIChat(cleanInput, apiKey, imageDataUrl);
                typingBubble.remove();
                this.chatHistory.push({ role: 'model', text: aiResponse });
                const stepNum = Math.min(5, Math.max(1, Math.ceil(this.chatHistory.length / 2)));
                this.appendChatBubble('bot', aiResponse, `Gợi mở chứng minh (M${stepNum})`);
                return;
            } catch (err) {
                console.warn('Lỗi gọi AI cho chatbot, chuyển sang bộ gợi ý sư phạm nội bộ:', err);
            }
        }

        // Chế độ gợi ý sư phạm nội bộ theo tiến trình M1 -> M5 (KHÔNG đưa lời giải ngay)
        setTimeout(() => {
            typingBubble.remove();
            let response = null;
            if (imageDataUrl && !cleanInput) {
                this.activeProofTopic = 'custom_proof';
                this.hintStepIndex = 0;
                response = {
                    stage: 'Gợi mở Bước 1 - Đọc hình (M1)',
                    text: 'Mình đã nhận được ảnh bài toán của bạn! Để cùng chứng minh từng bước (không giải vội), trước hết bạn hãy cho mình biết: <strong>Đề bài cho hình gì</strong> (hình chóp, tứ diện, lăng trụ...) và <strong>yêu cầu chứng minh điều gì</strong>?'
                };
            } else {
                response = this.getRuleBasedMathResponse(cleanInput);
            }
            this.chatHistory.push({ role: 'model', text: response.text.replace(/<[^>]*>?/gm, '') });
            this.appendChatBubble('bot', response.text, response.stage);
        }, 650);
    },

    // Gọi Google Gemini API (ưu tiên Native REST API, có dự phòng model & OpenAI-compatible)
    async callAIChat(userText, key, imageDataUrl = null) {
        const lessonMap = {
            'bai10': 'Bài 10: Đường thẳng và mặt phẳng trong không gian',
            'bai11': 'Bài 11: Hai đường thẳng song song',
            'bai12': 'Bài 12: Đường thẳng và mặt phẳng song song',
            'bai13': 'Bài 13: Hai mặt phẳng song song',
            'bai14': 'Bài 14: Phép chiếu song song'
        };
        const currentLessonName = lessonMap[this.currentLesson] || 'Hình học không gian 11 - Chương IV';

        const systemInstruction = `
Bạn là MATH-SAFE AI - trợ lý sư phạm chuyên hướng dẫn CHỨNG MINH Hình học không gian lớp 11 (Chương IV: Quan hệ song song trong không gian - SGK Kết nối tri thức).
Bài học hiện tại học sinh đang xem: ${currentLessonName}.

QUY TẮC BẮT BUỘC (TUYỆT ĐỐI KHÔNG VI PHẠM):
1. KHÔNG BAO GIỜ đưa ra lời giải hoàn chỉnh, bài chứng minh đầy đủ hay đáp án cuối cùng ngay lập tức — kể cả khi học sinh năn nỉ "giải hộ em luôn đi", "cho em đáp án" hay gửi ảnh đề bài hoàn chỉnh.
2. Nhiệm vụ của bạn là GỢI Ý TỪNG BƯỚC NHỎ để học sinh tự suy nghĩ và tự chứng minh hình không gian 11:
   - Mức M1 (Nhận diện): Hỏi học sinh đề cho hình gì, giả thiết đặc biệt nào (trung điểm, trọng tâm, hình bình hành, tỉ số...) và đích cần chứng minh.
   - Mức M2 (Chọn định lí): Gợi ý học sinh nhớ lại dấu hiệu/định lí cần dùng (ví dụ: muốn chứng minh d // (α) cần tìm đường nào trong (α)? muốn chứng minh (α) // (β) cần mấy đường cắt nhau? muốn tìm giao tuyến cần tìm gì?).
   - Mức M3 (Tìm yếu tố trung gian): Gợi ý học sinh xét một mặt phẳng/tam giác cụ thể chứa yếu tố đó (dùng đường trung bình, Thales, hình bình hành, tính chất bắc cầu...) nhưng KHÔNG viết hộ bước suy ra.
   - Mức M4 (Kiểm tra điều kiện): Nhắc học sinh tự kiểm tra điều kiện dễ quên (như d ⊄ (α), hai đường phải cắt nhau trong mặt phẳng, điểm chung phân biệt, nét đứt/nét liền).
   - Mức M5 (Tổng hợp): Khi học sinh đã nêu đủ các ý chính, khen ngợi và yêu cầu học sinh tự ghép lại thành lời chứng minh hoàn chỉnh; nếu sai bước nào thì chỉ ra chỗ sai để học sinh tự sửa.
3. Mỗi câu trả lời CHỈ gồm:
   - Nhận xét ngắn (1 câu) về câu trả lời/đề bài của học sinh (nếu có).
   - 1 gợi ý nhỏ đúng bước hiện tại (KHÔNG làm thay bước tiếp theo).
   - 1 câu hỏi gợi mở cụ thể để học sinh tự trả lời.
4. Độ dài gọn gàng (khoảng 45 - 85 từ), tiếng Việt chuẩn sư phạm, thân thiện.
5. Nếu học sinh hỏi "ai tạo ra bạn", trả lời: "Tôi được tạo ra bởi nhóm nghiên cứu".
        `.trim();

        const modelsToTry = (window.CONFIG && typeof window.CONFIG.getEffectiveFallbackModels === 'function')
            ? window.CONFIG.getEffectiveFallbackModels()
            : ((window.CONFIG && Array.isArray(window.CONFIG.FALLBACK_MODELS) && window.CONFIG.FALLBACK_MODELS.length > 0)
                ? window.CONFIG.FALLBACK_MODELS
                : [(window.CONFIG && (window.CONFIG.MODEL || window.CONFIG.GEMINI_MODEL)) || 'gemini-2.5-flash', 'gemini-2.0-flash']);

        const nativeBase = (window.CONFIG && window.CONFIG.GEMINI_NATIVE_BASE) || 'https://generativelanguage.googleapis.com/v1beta';
        const apiBase = (window.CONFIG && typeof window.CONFIG.getEffectiveBaseUrl === 'function')
            ? window.CONFIG.getEffectiveBaseUrl()
            : ((window.CONFIG && (window.CONFIG.BASE_URL || window.CONFIG.GEMINI_ENDPOINT)) || 'https://generativelanguage.googleapis.com/v1beta/openai');
        const isGoogleEndpoint = apiBase.includes('generativelanguage.googleapis.com');

        // Chuẩn bị lịch sử hội thoại cho Gemini Native REST API
        if (isGoogleEndpoint) {
            const contents = [];
            const historyWithoutLast = this.chatHistory.slice(0, -1);
            historyWithoutLast.forEach(msg => {
                contents.push({
                    role: msg.role === 'model' ? 'model' : 'user',
                    parts: [{ text: msg.text }]
                });
            });

            const currentParts = [{
                text: userText || 'Hãy xem ảnh bài toán hình không gian 11 này và chỉ đưa ra 1 gợi ý nhỏ kèm 1 câu hỏi gợi mở bước đầu tiên (không giải hộ).'
            }];
            if (imageDataUrl && imageDataUrl.includes(',')) {
                const mimeMatch = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
                const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
                const base64Data = imageDataUrl.split(',')[1];
                currentParts.push({
                    inline_data: { mime_type: mimeType, data: base64Data }
                });
            }
            contents.push({ role: 'user', parts: currentParts });

            let lastErr = null;
            for (const modelName of modelsToTry) {
                const url = `${nativeBase.replace(/\/+$/, '')}/models/${modelName}:generateContent?key=${encodeURIComponent(key)}`;
                const resp = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        system_instruction: { parts: [{ text: systemInstruction }] },
                        contents: contents,
                        generationConfig: {
                            temperature: 0.6,
                            maxOutputTokens: 2048
                        }
                    })
                });

                if (resp.ok) {
                    const data = await resp.json();
                    const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
                    if (text) return text;
                    throw new Error('Phản hồi từ Gemini bị trống.');
                }

                const errText = await resp.text();
                lastErr = new Error(`HTTP ${resp.status}: ${errText}`);
                // Thử model dự phòng khi gặp 404/429/500/503; lỗi xác thực 401/403 thì dừng ngay
                if (![404, 429, 500, 503].includes(resp.status)) throw lastErr;
            }
            throw lastErr || new Error('Không gọi được Google Gemini API.');
        }

        // Nhánh dự phòng cho endpoint OpenAI-compatible tùy chỉnh
        const endpoint = `${apiBase.replace(/\/+$/, '')}/chat/completions`;
        const messages = [{ role: 'system', content: systemInstruction }];
        this.chatHistory.slice(0, -1).forEach(msg => {
            messages.push({
                role: msg.role === 'model' ? 'assistant' : 'user',
                content: msg.text
            });
        });

        let userContent = userText || 'Hãy xem ảnh bài toán này và chỉ gợi ý bước đầu tiên (không giải hộ).';
        if (imageDataUrl) {
            userContent = [
                { type: 'text', text: userContent },
                { type: 'image_url', image_url: { url: imageDataUrl.startsWith('data:') ? imageDataUrl : `data:image/jpeg;base64,${imageDataUrl}` } }
            ];
        }
        messages.push({ role: 'user', content: userContent });

        const resp = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${key}`
            },
            body: JSON.stringify({
                model: modelsToTry[0],
                messages: messages,
                temperature: 0.6
            })
        });

        if (!resp.ok) {
            const errText = await resp.text();
            throw new Error(`HTTP ${resp.status}: ${errText}`);
        }
        const data = await resp.json();
        return data.choices[0].message.content;
    },

    // Giữ hàm callGeminiChat để đảm bảo tương thích ngược
    async callGeminiChat(userText, key) {
        return this.callAIChat(userText, key);
    },

    // Phát hiện manh mối hình học trong đề bài học sinh nhập
    extractGeometryClues(lower) {
        const clues = [];
        if (lower.includes('trung điểm')) clues.push('trung điểm (gợi nghĩ đến <strong>đường trung bình</strong> trong tam giác hoặc hình thang)');
        if (lower.includes('trọng tâm')) clues.push('trọng tâm (gợi nghĩ đến <strong>tỉ số 2/3</strong> trên đường trung tuyến và <strong>định lí Thales</strong>)');
        if (lower.includes('hình bình hành')) clues.push('hình bình hành (có các cặp cạnh đối <strong>song song và bằng nhau</strong>, hai đường chéo cắt nhau tại trung điểm)');
        if (lower.includes('hình thang')) clues.push('hình thang (có <strong>hai cạnh đáy song song</strong>, hai cạnh bên kéo dài cắt nhau)');
        if (lower.includes('tỉ số') || lower.includes('1/3') || lower.includes('2/3') || lower.includes('thales') || lower.includes('ta-lét')) clues.push('tỉ số đoạn thẳng (gợi nghĩ đến <strong>định lí Thales đảo</strong>)');
        if (lower.includes('lăng trụ') || lower.includes('hình hộp')) clues.push('lăng trụ / hình hộp (có <strong>hai mặt đáy song song</strong> và các <strong>mặt bên là hình bình hành</strong>)');
        return clues;
    },

    // Bộ gợi ý sư phạm nội bộ theo tiến trình chứng minh Hình không gian 11 (M1 -> M5)
    // Tuyệt đối KHÔNG trả lời ngay lời giải hoàn chỉnh!
    getRuleBasedMathResponse(text) {
        const lower = (text || '').toLowerCase();

        // 1. Khi được hỏi ai tạo ra
        if (lower.includes('ai tạo') || lower.includes('ai sinh') || lower.includes('tác giả') || lower.includes('nguồn gốc')) {
            return {
                stage: 'Giới thiệu',
                text: 'Mình được phát triển bởi <strong>nhóm nghiên cứu</strong> nhằm giúp học sinh tự rèn luyện tư duy chứng minh hình học không gian 11 qua các gợi ý từng bước thay vì chép lời giải có sẵn.'
            };
        }

        // Ghi nhận manh mối mới nếu học sinh đưa đề bài cụ thể
        const newClues = this.extractGeometryClues(lower);
        if (newClues.length > 0) {
            this.detectedClues = newClues;
        }

        // Kiểm tra xem học sinh có đang đòi giải hộ / cho đáp án ngay không
        const askingDirectAnswer = lower.includes('giải hộ') || lower.includes('giải giúp') || lower.includes('cho đáp án') || lower.includes('trả lời luôn') || lower.includes('làm hộ') || lower.includes('đáp án luôn');

        // Nhận diện chủ đề chứng minh mới (nếu học sinh đổi dạng toán)
        let detectedTopic = null;
        if ((lower.includes('hai mặt phẳng') || lower.includes('2 mặt phẳng') || lower.includes('mp // mp') || (lower.includes('(') && lower.includes(')//('))) && lower.includes('song song')) {
            detectedTopic = 'two_planes_parallel';
        } else if ((lower.includes('đường') && lower.includes('mặt') && (lower.includes('song song') || lower.includes('//'))) || (lower.includes('//') && lower.includes('('))) {
            detectedTopic = 'line_parallel_plane';
        } else if ((lower.includes('hai đường thẳng') || lower.includes('2 đường thẳng') || lower.includes('đường // đường')) && (lower.includes('song song') || lower.includes('//'))) {
            detectedTopic = 'two_lines_parallel';
        } else if (lower.includes('giao tuyến')) {
            detectedTopic = 'plane_intersection';
        } else if (lower.includes('giao điểm') || lower.includes('intersection of a line')) {
            detectedTopic = 'line_plane_intersection';
        } else if (lower.includes('chéo nhau')) {
            detectedTopic = 'skew_lines';
        } else if (lower.includes('chiếu')) {
            detectedTopic = 'parallel_projection';
        } else if (lower.includes('đồng phẳng') || lower.includes('thẳng hàng') || lower.includes('đồng quy')) {
            detectedTopic = 'collinear_coplanar';
        } else if (lower.includes('thiết diện')) {
            detectedTopic = 'cross_section';
        } else if (lower.includes('thuật ngữ') || lower.includes('song ngữ') || lower.includes('bilingual') || lower.includes('point') || lower.includes('belong')) {
            detectedTopic = 'bilingual_terms';
        } else if (lower.includes('quan hệ') || lower.includes('relationship')) {
            detectedTopic = 'point_line_plane_rel';
        } else if (lower.includes('chứng minh') || lower.includes('hình chóp') || lower.includes('tứ diện') || lower.includes('lăng trụ')) {
            detectedTopic = 'custom_proof';
        }

        // Nếu phát hiện chủ đề mới -> bắt đầu lại từ bước 0 (M1) và chỉ giữ manh mối của đề mới
        if (detectedTopic && detectedTopic !== this.activeProofTopic) {
            this.activeProofTopic = detectedTopic;
            this.hintStepIndex = 0;
            this.detectedClues = newClues;
        } else if (this.activeProofTopic) {
            this.hintStepIndex = Math.min(this.hintStepIndex + 1, 4);
        } else {
            this.activeProofTopic = 'custom_proof';
            this.hintStepIndex = 0;
            this.detectedClues = newClues;
        }

        const clueHint = this.detectedClues.length > 0
            ? `<br>💡 <em>Manh mối từ đề bài của bạn:</em> có yếu tố ${this.detectedClues[0]}.`
            : '';
        const noSpoilPrefix = askingDirectAnswer
            ? 'Mình sẽ <strong>không viết sẵn lời giải ngay</strong> để bạn tự làm chủ cách chứng minh nhé! '
            : '';

        // Kho kịch bản gợi mở từng bước M1 -> M5 cho từng dạng chứng minh Hình không gian 11
        const tracks = {
            line_parallel_plane: [
                {
                    stage: 'Gợi mở Chứng minh d // (α) — Bước 1 (M1)',
                    text: `${noSpoilPrefix}Để chứng minh đường thẳng <em>d</em> song song với mặt phẳng <em>(α)</em>, trước hết bạn thử nhớ lại Định lí 1 (Bài 12): Ta cần tìm một đường thẳng <strong>d'</strong> nằm ở đâu và có quan hệ gì với <strong>d</strong>?${clueHint}`
                },
                {
                    stage: 'Gợi mở Chứng minh d // (α) — Bước 2 (M2)',
                    text: `Đúng hướng rồi! Ta cần tìm đường thẳng <strong>d' ⊂ (α)</strong> sao cho <strong>d // d'</strong>. Bây giờ bạn hãy nhìn vào hình vẽ: Trong mặt phẳng đích <em>(α)</em>, cạnh hoặc đoạn thẳng nào có vẻ "song song" với đường <em>d</em>?${clueHint}`
                },
                {
                    stage: 'Gợi mở Chứng minh d // (α) — Bước 3 (M3)',
                    text: `Để chứng minh <strong>d // d'</strong>, bạn hãy đưa hai đường thẳng này vào cùng một <strong>mặt phẳng phụ</strong> (thường là một mặt tam giác hoặc tứ giác). Trong mặt phẳng đó, bạn có thể dùng công cụ hình phẳng nào (đường trung bình, Thales đảo, hay hình bình hành)?`
                },
                {
                    stage: 'Gợi mở Chứng minh d // (α) — Bước 4 (M4)',
                    text: `Rất tốt! Trước khi kết luận <em>d // (α)</em>, rất nhiều bạn lớp 11 bị trừ điểm vì quên <strong>1 điều kiện bắt buộc</strong> về vị trí của đường thẳng <em>d</em> đối với <em>(α)</em>. Theo bạn đó là điều kiện nào?`
                },
                {
                    stage: 'Tổng hợp chứng minh (M5)',
                    text: `Bạn đã có đủ 3 mắt xích: (1) <em>d // d'</em>, (2) <em>d' ⊂ (α)</em>, (3) <em>d ⊄ (α)</em>! Hãy thử tự viết gọn lại 3 dòng chứng minh hoàn chỉnh của bài bạn gửi lên đây để mình kiểm tra giúp nhé.`
                }
            ],
            two_lines_parallel: [
                {
                    stage: 'Gợi mở Chứng minh a // b — Bước 1 (M1)',
                    text: `${noSpoilPrefix}Để chứng minh hai đường thẳng <em>a</em> và <em>b</em> song song trong không gian, bạn hãy kiểm tra xem <em>a</em> và <em>b</em> có <strong>cùng nằm trong một mặt phẳng</strong> dễ thấy nào không?${clueHint}`
                },
                {
                    stage: 'Gợi mở Chứng minh a // b — Bước 2 (M2)',
                    text: `Nếu <em>a</em> và <em>b</em> cùng thuộc một mặt phẳng, ta dùng kiến thức hình phẳng (đường trung bình, Thales, hình bình hành). Còn nếu chúng nằm ở hai mặt khác nhau, bạn nghĩ đến cách nào: <strong>bắc cầu qua đường thứ 3</strong> (cùng song song với <em>c</em>) hay <strong>giao tuyến của hai mặt phẳng chứa hai đường song song</strong>?`
                },
                {
                    stage: 'Gợi mở Chứng minh a // b — Bước 3 (M3)',
                    text: `Hãy kiểm tra giả thiết bài toán của bạn: Có cạnh nào đóng vai trò trung gian song song với cả <em>a</em> và <em>b</em>, hoặc có hai mặt phẳng nào lần lượt chứa hai đường song song và cắt nhau theo giao tuyến chính là đường cần chứng minh không?`
                },
                {
                    stage: 'Gợi mở Chứng minh a // b — Bước 4 (M4)',
                    text: `Lưu ý nhỏ để không mất điểm: Khi dùng tính chất bắc cầu <em>a // c</em> và <em>b // c</em>, ta cần chắc chắn thêm điều gì giữa <em>a</em> và <em>b</em> để kết luận <em>a // b</em> (không bị trùng nhau)?`
                },
                {
                    stage: 'Tổng hợp chứng minh (M5)',
                    text: `Tuyệt vời! Bây giờ bạn hãy xâu chuỗi các giả thiết vừa tìm được thành lời chứng minh hoàn chỉnh rồi gõ vào đây để mình rà soát lỗi lập luận nhé.`
                }
            ],
            two_planes_parallel: [
                {
                    stage: 'Gợi mở Chứng minh (α) // (β) — Bước 1 (M1)',
                    text: `${noSpoilPrefix}Để chứng minh hai mặt phẳng <em>(α)</em> và <em>(β)</em> song song (Bài 13), theo định lí điều kiện song song, ta cần chọn trong <em>(α)</em> bao nhiêu đường thẳng và chúng phải có quan hệ gì với nhau?${clueHint}`
                },
                {
                    stage: 'Gợi mở Chứng minh (α) // (β) — Bước 2 (M2)',
                    text: `Chính xác là cần <strong>hai đường thẳng cắt nhau</strong> trong <em>(α)</em> cùng song song với <em>(β)</em>! Trong bài của bạn, bạn chọn hai đường thẳng cắt nhau nào nằm trong mặt phẳng thứ nhất?`
                },
                {
                    stage: 'Gợi mở Chứng minh (α) // (β) — Bước 3 (M3)',
                    text: `Với mỗi đường thẳng vừa chọn (gọi là <em>a</em> và <em>b</em>), hãy lần lượt chứng minh <em>a // (β)</em> và <em>b // (β)</em> bằng cách tìm hai đường tương ứng nằm trong <em>(β)</em> song song với chúng. Bạn tìm được cặp đường song song đầu tiên chưa?`
                },
                {
                    stage: 'Gợi mở Chứng minh (α) // (β) — Bước 4 (M4)',
                    text: `Kiểm tra điều kiện chặt chẽ trước khi kết luận: Bạn đã ghi rõ <strong>a ⊂ (α), b ⊂ (α)</strong> và <strong>a cắt b</strong> chưa? Nếu <em>a // b</em> thì có suy ra <em>(α) // (β)</em> được không?`
                },
                {
                    stage: 'Tổng hợp chứng minh (M5)',
                    text: `Rất chắc chắn! Bạn hãy thử tự trình bày lại toàn bộ phần chứng minh <em>(α) // (β)</em> từ đầu đến cuối để mình kiểm tra giúp nhé.`
                }
            ],
            plane_intersection: [
                {
                    stage: 'Gợi mở Tìm giao tuyến — Bước 1 (M1)',
                    text: `${noSpoilPrefix}Để tìm giao tuyến của hai mặt phẳng phân biệt <em>(P)</em> và <em>(Q)</em>, ta có 2 hướng chính: tìm <strong>2 điểm chung phân biệt</strong>, hoặc tìm <strong>1 điểm chung + phương song song</strong>. Trong bài của bạn, hai mặt phẳng đã có sẵn điểm chung hiển nhiên nào rồi?${clueHint}`
                },
                {
                    stage: 'Gợi mở Tìm giao tuyến — Bước 2 (M2)',
                    text: `Để tìm điểm chung thứ hai (khi chưa thấy ngay), ta cần chọn một đường nằm trong <em>(P)</em> và một đường nằm trong <em>(Q)</em> sao cho chúng <strong>cắt nhau</strong>. Theo bạn, điều kiện để hai đường thẳng trong không gian cắt được nhau là gì?`
                },
                {
                    stage: 'Gợi mở Tìm giao tuyến — Bước 3 (M3)',
                    text: `Đúng rồi, chúng phải <strong>cùng nằm trong một mặt phẳng</strong> và không song song! Hãy nhìn xuống mặt đáy hoặc các mặt bên của hình: có cặp cạnh nào (1 thuộc <em>(P)</em>, 1 thuộc <em>(Q)</em>) cùng nằm trong một mặt phẳng không?`
                },
                {
                    stage: 'Gợi mở Tìm giao tuyến — Bước 4 (M4)',
                    text: `Nếu không thấy cặp đường cắt nhau, hãy kiểm tra xem <em>(P)</em> và <em>(Q)</em> có lần lượt chứa hai đường thẳng <strong>song song</strong> với nhau không (Định lí giao tuyến Bài 11). Nếu có, giao tuyến đi qua điểm chung và có phương như thế nào?`
                },
                {
                    stage: 'Tổng hợp chứng minh (M5)',
                    text: `Bạn đã nắm rõ chìa khóa tìm giao tuyến rồi! Hãy thử nêu rõ từng điểm chung (hoặc phương song song) và kết luận giao tuyến của bài bạn nhé.`
                }
            ],
            line_plane_intersection: [
                {
                    stage: 'Gợi mở Tìm giao điểm d ∩ (α) — Bước 1 (M1)',
                    text: `${noSpoilPrefix}Để tìm giao điểm của đường thẳng <em>d</em> và mặt phẳng <em>(α)</em>, trước hết bạn kiểm tra xem trong <em>(α)</em> có sẵn đường thẳng nào <strong>đồng phẳng và cắt trực tiếp</strong> với <em>d</em> không? Nếu chưa có, bước đầu tiên ta cần chọn một <strong>mặt phẳng phụ (β)</strong> thỏa mãn điều kiện gì?`
                },
                {
                    stage: 'Gợi mở Tìm giao điểm d ∩ (α) — Bước 2 (M2)',
                    text: `Ta chọn mặt phẳng phụ <strong>(β) chứa đường thẳng d</strong> sao cho dễ tìm giao tuyến với <em>(α)</em>. Trong bài toán của bạn, mặt phẳng phụ nào chứa <em>d</em> và có nhiều điểm chung với <em>(α)</em> nhất?`
                },
                {
                    stage: 'Gợi mở Tìm giao điểm d ∩ (α) — Bước 3 (M3)',
                    text: `Sau khi chọn được <em>(β) ⊃ d</em>, bước tiếp theo bạn cần tìm đối tượng nào giữa <em>(β)</em> và <em>(α)</em>? (Gợi ý: giao của hai mặt phẳng là gì?)`
                },
                {
                    stage: 'Gợi mở Tìm giao điểm d ∩ (α) — Bước 4 (M4)',
                    text: `Khi đã có giao tuyến <em>a = (α) ∩ (β)</em>, cả <em>d</em> và <em>a</em> đều cùng nằm trong mặt phẳng phụ <em>(β)</em>. Vậy giao điểm <em>I = d ∩ a</em> có thuộc cả <em>d</em> và <em>(α)</em> không? Vì sao?`
                },
                {
                    stage: 'Tổng hợp chứng minh (M5)',
                    text: `Chuẩn 3 bước SGK rồi! Bây giờ bạn hãy tự áp dụng 3 bước đó vào tên điểm cụ thể trong bài của bạn và gửi lên để mình nhận xét nhé.`
                }
            ],
            skew_lines: [
                {
                    stage: 'Gợi mở Hai đường thẳng chéo nhau — Bước 1 (M1)',
                    text: `${noSpoilPrefix}Để chứng minh hai đường thẳng <em>a</em> và <em>b</em> chéo nhau, ta thường dùng phương pháp <strong>phản chứng</strong>. Theo định nghĩa, bước đầu tiên ta sẽ giả sử điều ngược lại là gì?`
                },
                {
                    stage: 'Gợi mở Hai đường thẳng chéo nhau — Bước 2 (M2)',
                    text: `Đúng rồi! Ta giả sử <em>a</em> và <em>b</em> <strong>đồng phẳng</strong> (cùng nằm trong một mặt phẳng <em>(P)</em>). Từ đó, các điểm thuộc <em>a</em> và <em>b</em> đều phải nằm trong <em>(P)</em> — bạn hãy thử xem có <strong>4 điểm không đồng phẳng</strong> nào (như 4 đỉnh của tứ diện/hình chóp) bị rơi vào cùng <em>(P)</em> không?`
                },
                {
                    stage: 'Gợi mở Hai đường thẳng chéo nhau — Bước 3 (M3)',
                    text: `Hoặc nhanh hơn: có thể kiểm tra xem một đường nằm trong mặt phẳng <em>(α)</em>, còn đường kia cắt <em>(α)</em> tại một điểm <strong>không thuộc</strong> đường thứ nhất hay không. Bài của bạn hợp với cách nào hơn?`
                },
                {
                    stage: 'Tổng hợp chứng minh (M4)',
                    text: `Khi chỉ ra được điều mâu thuẫn với giả thiết hình không gian, ta kết luận điều gì? Hãy thử viết đoạn chứng minh phản chứng ngắn của bạn nhé!`
                },
                {
                    stage: 'Mở rộng (M5)',
                    text: `Bạn làm rất tốt! Nếu muốn luyện thêm bài khác, hãy bấm nút làm mới ở góc trên hoặc gửi đề bài tiếp theo nhé.`
                }
            ],
            parallel_projection: [
                {
                    stage: 'Gợi mở Phép chiếu song song — Bước 1 (M1)',
                    text: `${noSpoilPrefix}Trong bài toán về phép chiếu song song (Bài 14), trước hết bạn hãy xác định: <strong>Mặt phẳng chiếu</strong> là mặt nào và <strong>phương chiếu</strong> song song với đường nào?`
                },
                {
                    stage: 'Gợi mở Phép chiếu song song — Bước 2 (M2)',
                    text: `Phép chiếu song song <strong>bảo toàn</strong> tính song song và tỉ số độ dài các đoạn thẳng song song (hoặc thẳng hàng), nhưng <strong>không bảo toàn</strong> độ lớn góc và độ dài đoạn thẳng. Trong bài của bạn, tính chất nào được dùng để suy ra kết luận?`
                },
                {
                    stage: 'Gợi mở Phép chiếu song song — Bước 3 (M3)',
                    text: `Từ tính chất bảo toàn đó, ví dụ hình bình hành khi chiếu song song sẽ biến thành hình gì? Trung điểm đoạn thẳng sẽ biến thành điểm nào của đoạn ảnh?`
                },
                {
                    stage: 'Tổng hợp chứng minh (M4)',
                    text: `Hãy thử viết ngắn gọn lập luận từ giả thiết ban đầu qua phép chiếu song song để suy ra hình ảnh/tỉ số cần chứng minh nhé!`
                },
                {
                    stage: 'Mở rộng (M5)',
                    text: `Rất tốt! Bạn có thể đối chiếu lại bằng mô hình 3D ở tab Lý thuyết Bài 14 để thấy trực quan hơn.`
                }
            ],
            collinear_coplanar: [
                {
                    stage: 'Gợi mở Chứng minh thẳng hàng / đồng quy — Bước 1 (M1)',
                    text: `${noSpoilPrefix}Để chứng minh <strong>3 điểm thẳng hàng</strong> trong không gian, ta thường chứng minh cả 3 điểm đó cùng là <strong>điểm chung</strong> của hai mặt phẳng phân biệt nào đó! Trong bài của bạn, 3 điểm cần chứng minh cùng thuộc hai mặt phẳng nào?`
                },
                {
                    stage: 'Gợi mở Chứng minh thẳng hàng / đồng quy — Bước 2 (M2)',
                    text: `Còn với bài toán chứng minh <strong>3 đường thẳng đồng quy</strong>, ta thường lấy giao điểm <em>I</em> của 2 đường đầu tiên, rồi chứng minh <em>I</em> cũng nằm trên đường thứ ba (thường là giao tuyến của 2 mặt phẳng). Bài của bạn đang thuộc dạng nào?`
                },
                {
                    stage: 'Gợi mở Chứng minh thẳng hàng / đồng quy — Bước 3 (M3)',
                    text: `Hãy kiểm tra từng điểm một: vì sao mỗi điểm đó vừa thuộc mặt phẳng thứ nhất, vừa thuộc mặt phẳng thứ hai? (Gợi ý: điểm nằm trên đường thẳng nào thuộc mỗi mặt phẳng?)`
                },
                {
                    stage: 'Tổng hợp chứng minh (M4)',
                    text: `Khi cả 3 điểm đều là điểm chung của hai mặt phẳng phân biệt, chúng phải cùng nằm trên đường nào? Hãy thử tự hoàn thiện lời giải nhé!`
                },
                {
                    stage: 'Mở rộng (M5)',
                    text: `Xuất sắc! Gửi lời trình bày của bạn lên nếu muốn mình kiểm tra độ chặt chẽ nhé.`
                }
            ],
            cross_section: [
                {
                    stage: 'Gợi mở Tìm thiết diện — Bước 1 (M1)',
                    text: `${noSpoilPrefix}Thiết diện là đa giác tạo bởi các <strong>đoạn giao tuyến</strong> của mặt phẳng cắt <em>(α)</em> với các mặt của hình chóp/lăng trụ. Trước hết, mặt phẳng <em>(α)</em> đã cắt sẵn mặt nào của hình rồi?`
                },
                {
                    stage: 'Gợi mở Tìm thiết diện — Bước 2 (M2)',
                    text: `Từ các giao tuyến có sẵn (hoặc yếu tố song song với đường/mặt), bạn hãy mở rộng <em>(α)</em> để cắt các cạnh còn lại. Đề bài của bạn có yếu tố <strong>song song</strong> nào để kẻ giao tuyến song song không?${clueHint}`
                },
                {
                    stage: 'Gợi mở Tìm thiết diện — Bước 3 (M3)',
                    text: `Khi đã có các giao điểm nằm trên các cạnh của hình chóp/lăng trụ, hãy nối liên tiếp các giao điểm cùng nằm trên một mặt để khép kín thành đa giác thiết diện. Đa giác bạn tìm được có mấy cạnh?`
                },
                {
                    stage: 'Tổng hợp (M4)',
                    text: `Để xác định hình dạng thiết diện (hình thang, hình bình hành...), bạn hãy kiểm tra xem có cặp đoạn giao tuyến nào song song với nhau không nhé!`
                },
                {
                    stage: 'Mở rộng (M5)',
                    text: `Rất tốt! Hãy thử liệt kê tên các đỉnh của thiết diện theo đúng thứ tự vòng khép kín xem nào.`
                }
            ],
            bilingual_terms: [
                {
                    stage: 'Gợi mở Thuật ngữ Song ngữ (M1)',
                    text: `Thay vì liệt kê hết ngay, bạn thử đoán nhanh trước nhé: Trong hình học không gian, các từ tiếng Anh <strong>Point</strong>, <strong>Line</strong>, <strong>Plane</strong> tương ứng với 3 đối tượng cơ bản nào trong tiếng Việt?`
                },
                {
                    stage: 'Gợi mở Thuật ngữ Song ngữ (M2)',
                    text: `Đúng rồi (Điểm, Đường thẳng, Mặt phẳng)! Tiếp theo nhé: Vậy <strong>Intersection</strong> (kí hiệu ∩) và <strong>Belong to</strong> (kí hiệu ∈) dùng để chỉ quan hệ gì? Bạn có thể mở thêm tab <strong>Song ngữ (Bilingual)</strong> ở Bài 10 để luyện nghe phát âm nhé.`
                },
                {
                    stage: 'Thực hành Song ngữ (M3)',
                    text: `Thử vận dụng ngay: Nếu đề ghi <em>"Point M belongs to line SA"</em> và <em>"Intersection of (SAB) and (SCD)"</em>, bạn sẽ viết lại bằng kí hiệu toán học như thế nào?`
                },
                {
                    stage: 'Kiểm tra (M4)',
                    text: `Chuẩn luôn: <strong>M ∈ SA</strong> và <strong>(SAB) ∩ (SCD)</strong>! Bạn muốn luyện thêm câu hỏi chứng minh hình không gian nào nữa không?`
                },
                {
                    stage: 'Hoàn thành (M5)',
                    text: `Tuyệt vời! Hãy bấm nút làm mới ở góc trên hoặc gửi một bài toán chứng minh cụ thể để chúng ta cùng giải từng bước nhé.`
                }
            ],
            point_line_plane_rel: [
                {
                    stage: 'Gợi mở Quan hệ Điểm - Đường - Mặt (M1)',
                    text: `${noSpoilPrefix}Trước hết bạn thử phân biệt giúp mình: Giữa một <strong>điểm</strong> và một <strong>mặt phẳng</strong> có mấy khả năng vị trí xảy ra, và ta dùng kí hiệu nào (∈, ∉ hay ⊂)?`
                },
                {
                    stage: 'Gợi mở Quan hệ Điểm - Đường - Mặt (M2)',
                    text: `Chuẩn xác (thuộc ∈ hoặc không thuộc ∉)! Còn giữa một <strong>đường thẳng d</strong> và một <strong>mặt phẳng (α)</strong>, nếu đếm theo số điểm chung (0, 1 hay vô số) thì có những vị trí tương đối nào?`
                },
                {
                    stage: 'Gợi mở Quan hệ Điểm - Đường - Mặt (M3)',
                    text: `Giỏi lắm: 0 điểm chung là song song (//), 1 điểm chung là cắt nhau (∩), vô số điểm chung là nằm trong (⊂). Trong bài toán của bạn, bạn đang cần xác định quan hệ giữa cặp đối tượng cụ thể nào?`
                },
                {
                    stage: 'Kiểm tra (M4)',
                    text: `Để chứng minh một đường thẳng nằm trong mặt phẳng (d ⊂ (α)), theo tính chất thừa nhận T2 ta chỉ cần chỉ ra tối thiểu mấy điểm phân biệt của d thuộc (α)?`
                },
                {
                    stage: 'Tổng hợp (M5)',
                    text: `Chính xác là 2 điểm phân biệt! Bạn có thể vào tab <strong>Song ngữ (Bilingual)</strong> ở Bài 10 để thực hành thêm trên hình chóp 3D nhé.`
                }
            ],
            custom_proof: [
                {
                    stage: 'Gợi mở Chứng minh — Bước 1 (M1)',
                    text: `${noSpoilPrefix}Để cùng bạn chứng minh bài hình không gian 11 này từng bước (không giải vội), trước hết bạn hãy cho mình biết: <strong>Đề bài yêu cầu chứng minh điều gì</strong> (ví dụ: đường // mặt, hai đường //, hai mặt //, hay tìm giao tuyến/giao điểm)?${clueHint}`
                },
                {
                    stage: 'Gợi mở Chứng minh — Bước 2 (M2)',
                    text: `Rất rõ rồi! Từ các giả thiết đề cho, bạn hãy xác định xem mình cần dùng <strong>định lí hoặc dấu hiệu nào</strong> trong Chương IV (Bài 10 – Bài 14) để nối giả thiết tới điều phải chứng minh?${clueHint}`
                },
                {
                    stage: 'Gợi mở Chứng minh — Bước 3 (M3)',
                    text: `Mẹo giải hình không gian 11 là <strong>quy về hình học phẳng</strong>: Hãy chọn một mặt phẳng phụ (một mặt bên, mặt đáy hoặc mặt chéo) chứa các yếu tố liên quan. Trong mặt phẳng đó bạn nhìn thấy tam giác hay tứ giác đặc biệt nào?`
                },
                {
                    stage: 'Gợi mở Chứng minh — Bước 4 (M4)',
                    text: `Trước khi chốt kết luận, hãy tự kiểm tra xem mình đã nêu <strong>đủ hết các điều kiện của định lí</strong> chưa (ví dụ: đường không nằm trong mặt, hai đường cắt nhau trong mặt phẳng, nét đứt/nét liền trên hình vẽ).`
                },
                {
                    stage: 'Tổng hợp chứng minh (M5)',
                    text: `Bạn đã đi qua đủ các bước suy luận rồi! Hãy thử tự viết lại phần chứng minh hoàn chỉnh của bạn vào đây để mình nhận xét và góp ý nhé.`
                }
            ]
        };

        const track = tracks[this.activeProofTopic] || tracks.custom_proof;
        const step = track[Math.min(this.hintStepIndex, track.length - 1)];
        return step;
    }
};
