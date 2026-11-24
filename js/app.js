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
            bubble.innerHTML = `${tagHtml}${ttsBtn}${imgHtml}<p>${text}</p>`;

            // Xử lý đọc phát âm khi bấm loa
            const ttsElem = bubble.querySelector('.btn-tts-speak');
            if (ttsElem) {
                ttsElem.onclick = () => {
                    const cleanText = text.replace(/<[^>]*>?/gm, '');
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
            bubble.innerHTML = `${imgHtml}<div>${text || '<i>[Đã gửi ảnh bài toán]</i>'}</div>`;
        }

        container.appendChild(bubble);
        container.scrollTop = container.scrollHeight;
    },

    // Phản hồi sư phạm theo chuẩn MATH-SAFE AI
    async generateMathSafeResponse(userInput, imageDataUrl = null) {
        const container = document.getElementById('chat-messages');
        const typingBubble = document.createElement('div');
        typingBubble.className = 'chat-bubble bot';
        typingBubble.innerHTML = '<span class="math-tag">Đang suy nghĩ gợi mở...</span><p><i class="fas fa-spinner fa-spin"></i> MATH-SAFE AI đang đọc câu hỏi của bạn...</p>';
        container.appendChild(typingBubble);
        container.scrollTop = container.scrollHeight;

        // Lấy API Key từ config.js (ưu tiên tối cao) hoặc localStorage
        const apiKey = (window.CONFIG && (window.CONFIG.API_KEY || window.CONFIG.GEMINI_API_KEY)) || localStorage.getItem('gemini_api_key') || localStorage.getItem('ai_api_key');

        if (apiKey) {
            try {
                const aiResponse = await this.callAIChat(userInput, apiKey, imageDataUrl);
                typingBubble.remove();
                this.appendChatBubble('bot', aiResponse, 'Gợi mở MATH-SAFE AI');
                return;
            } catch (err) {
                console.warn('Lỗi gọi AI cho chatbot, chuyển sang luật sư phạm cục bộ:', err);
            }
        }

        // Chế độ sư phạm cục bộ chuẩn hóa
        setTimeout(() => {
            typingBubble.remove();
            let response = null;
            if (imageDataUrl) {
                response = {
                    stage: 'Nhận diện ảnh (M1)',
                    text: 'Mình đã nhận được hình ảnh bài toán của bạn! Trước hết hãy cho mình biết: Đề bài yêu cầu chứng minh đường song song mặt phẳng hay tìm giao tuyến/giao điểm?'
                };
            } else {
                response = this.getRuleBasedMathResponse(userInput || '');
            }
            this.appendChatBubble('bot', response.text, response.stage);
        }, 800);
    },

    // Gọi AI API (Google Gemini qua chuẩn OpenAI) kèm system prompt MATH-SAFE AI
    async callAIChat(userText, key, imageDataUrl = null) {
        const systemInstruction = `
Bạn là MATH-SAFE AI - trợ lý môn Toán THPT chuyên hình học không gian 11 SGK Kết nối tri thức.
Mục tiêu của bạn KHÔNG PHẢI LÀM BÀI THAY người dùng, mà giúp người dùng từng bước phát triển tư duy giải quyết vấn đề toán học qua câu hỏi gợi mở, phản hồi chẩn đoán và tự kiểm chứng.
NGUYÊN TẮC:
1. Tuyệt đối KHÔNG đưa ngay lời giải hoàn chỉnh. Trước tiên chỉ dùng DUY NHẤT 1 câu hỏi gợi mở để học sinh tư duy.
2. Ưu tiên quá trình tư duy; yêu cầu học sinh giải thích "vì sao", nêu căn cứ và tự làm bước tiếp theo.
3. Bám sát Quy trình phản hồi MATH:
- Nhận diện: Đề cho gì? Cần tìm/chứng minh gì?
- Kết nối: Bài này liên quan kiến thức nào?
- Lựa chọn: Chúng ta định bắt đầu từ đâu? Vì sao?
- Thực hiện: Bước tiếp theo người dùng làm gì?
- Kiểm tra: Kết quả có thỏa điều kiện không?
- Mở rộng: Có cách khác không? Rút ra điều gì?
4. Nếu học sinh gửi hình ảnh chụp bài toán hoặc hình vẽ: Hãy quan sát kỹ các đỉnh, đường nét đứt nét liền trong hình để đặt câu hỏi gợi ý phù hợp.
5. Khi được hỏi "ai tạo ra bạn", hãy trả lời: "Tôi được tạo ra bởi nhóm nghiên cứu".
6. Ngôn ngữ ngắn, rõ, chuẩn sư phạm Việt Nam. Mỗi câu trả lời dưới 80 từ, tập trung vào 1 câu hỏi gợi mở.
        `;

        const selectedModel = (window.CONFIG && (window.CONFIG.MODEL || window.CONFIG.GEMINI_MODEL)) || 'gemini-3.5-flash';
        const apiBase = (window.CONFIG && (window.CONFIG.BASE_URL || window.CONFIG.GEMINI_ENDPOINT)) || 'https://generativelanguage.googleapis.com/v1beta/openai';
        const endpoint = `${apiBase.replace(/\/+$/, '')}/chat/completions`;

        // Chuẩn bị nội dung gửi đi (có thể kèm ảnh)
        let userContent = null;
        if (imageDataUrl) {
            userContent = [
                {
                    type: 'text',
                    text: userText || 'Hãy xem hình ảnh bài toán này và đưa ra 1 câu hỏi gợi mở sư phạm giúp mình tự tìm ra hướng giải.'
                },
                {
                    type: 'image_url',
                    image_url: {
                        url: imageDataUrl.startsWith('data:') ? imageDataUrl : `data:image/jpeg;base64,${imageDataUrl}`
                    }
                }
            ];
        } else {
            userContent = userText;
        }

        const resp = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${key}`
            },
            body: JSON.stringify({
                model: selectedModel,
                messages: [
                    { role: 'system', content: systemInstruction },
                    { role: 'user', content: userContent }
                ],
                temperature: 0.7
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

    // Logic sư phạm dựa trên luật bám sát tài liệu
    getRuleBasedMathResponse(text) {
        const lower = text.toLowerCase();

        // 1. Khi được hỏi ai tạo ra
        if (lower.includes('ai tạo') || lower.includes('ai sinh') || lower.includes('tác giả') || lower.includes('nguồn gốc')) {
            return {
                stage: 'Giới thiệu',
                text: 'Mình được phát triển bởi <strong>nhóm nghiên cứu</strong> nhằm giúp các bạn học sinh rèn luyện tư duy tự giải toán hình không gian thay vì chép lời giải có sẵn.'
            };
        }

        // 2. Chứng minh đường thẳng song song mặt phẳng
        if (lower.includes('đường') && lower.includes('mặt') && lower.includes('song song')) {
            return {
                stage: 'Kết nối (M2)',
                text: 'Để chứng minh đường thẳng d song song với mp(α), theo em chúng ta cần tìm một đường thẳng d\' thỏa mãn 2 điều kiện nào? (Gợi ý: Vị trí của d\' đối với mp(α) và quan hệ giữa d với d\').'
            };
        }

        // 3. Tìm giao tuyến
        if (lower.includes('giao tuyến')) {
            return {
                stage: 'Nhận diện (M1)',
                text: 'Để tìm giao tuyến của hai mặt phẳng phân biệt, nhiệm vụ cốt lõi của chúng ta là tìm bao nhiêu điểm chung phân biệt? Hai mặt phẳng trong bài của em hiện đã có sẵn điểm chung nào rồi?'
            };
        }

        // 4. Đường thẳng chéo nhau
        if (lower.includes('chéo nhau')) {
            return {
                stage: 'Kết nối (M2)',
                text: 'Hai đường thẳng gọi là chéo nhau khi nào? Giả sử hai đường thẳng đó cùng nằm trong một mặt phẳng thì có thể xảy ra những vị trí tương đối nào mà ta đã học ở lớp dưới?'
            };
        }

        // 5. Phép chiếu song song
        if (lower.includes('chiếu')) {
            return {
                stage: 'Lựa chọn (M3)',
                text: 'Phép chiếu song song bảo toàn tính chất nào của các đoạn thẳng: độ lớn góc hay tính song song và tỉ số? Hãy đối chiếu với bài toán của em nhé.'
            };
        }

        // 6. Thuật ngữ song ngữ (Point, Line, Plane, Space geometry, Intersection, Belong to)
        if (lower.includes('thuật ngữ') || lower.includes('song ngữ') || lower.includes('bilingual') || lower.includes('point') || lower.includes('belong')) {
            return {
                stage: 'Thuật ngữ Song ngữ',
                text: '6 thuật ngữ nền tảng bằng tiếng Anh:<br>• <strong>Point</strong> (/pɔɪnt/): Điểm (A, B, C...)<br>• <strong>Line</strong> (/laɪn/): Đường thẳng (d, AB...)<br>• <strong>Plane</strong> (/pleɪn/): Mặt phẳng ((P), (α)...)<br>• <strong>Space geometry</strong>: Hình học không gian (3D)<br>• <strong>Intersection</strong>: Giao điểm (d ∩ (P) = {I}) / Giao tuyến ((P) ∩ (Q) = a)<br>• <strong>Belong to</strong>: Thuộc (∈, ∉, ⊂).<br>Em có thể mở tab <strong>Song ngữ (Bilingual)</strong> ở Bài 10 để nghe đọc mẫu và luyện tập nhé!'
            };
        }

        // 7. Xác định mối quan hệ giữa điểm, đường thẳng và mặt phẳng
        if (lower.includes('quan hệ') || lower.includes('relationship')) {
            return {
                stage: 'Khám phá (M1 - M2)',
                text: 'Để xác định mối quan hệ (Identify relationship):<br>1. Giữa <strong>Điểm và Đường/Mặt</strong>: Ta dùng quan hệ thuộc (∈) hoặc không thuộc (∉).<br>2. Giữa <strong>Đường thẳng và Mặt phẳng</strong>: Đường thẳng có thể nằm trong (⊂), cắt nhau có 1 điểm chung (∩), hoặc song song (//).<br>Trong bài toán của em, điểm hay đường thẳng nào cần xác định vị trí?'
            };
        }

        // 8. Xác định giao điểm của đường thẳng và mặt phẳng (Determine the intersection of a line and a plane)
        if (lower.includes('giao điểm') || lower.includes('intersection of a line')) {
            return {
                stage: 'Phương pháp 3 bước (M2 - M3)',
                text: 'Quy tắc 3 bước xác định giao điểm của đường thẳng d và mp(α):<br>• <strong>Bước 1:</strong> Chọn mp phụ (β) chứa d.<br>• <strong>Bước 2:</strong> Tìm giao tuyến a = (α) ∩ (β).<br>• <strong>Bước 3:</strong> Trong (β), tìm I = d ∩ a ⟹ I = d ∩ (α).<br>Em đã tìm được mặt phẳng phụ nào chứa d chưa?'
            };
        }

        // 9. Trả lời chung bám theo quy trình MATH
        return {
            stage: 'Nhận diện (M1)',
            text: 'Một câu hỏi rất hay! Để giải quyết vấn đề này, trước hết em hãy cho thầy/cô biết: <strong>Đề bài đã cho giả thiết gì</strong> và <strong>mục tiêu cần chứng minh/tìm kiếm</strong> là gì?'
        };
    }
};
