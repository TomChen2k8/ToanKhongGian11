/**
 * =========================================================================
 * 🔑 CẤU HÌNH API AI TOÀN BỘ WEBSITE (GOOGLE GEMINI API)
 * =========================================================================
 * Cấu hình endpoint, model và API key cho toàn bộ website (MATH-SAFE Chat & Chấm điểm tự luận)
 */

const CONFIG = {
    // 👉 1. API KEY (Google Gemini API):
    API_KEY: "AQ.Ab8RN6LhJePC1iG7PloEV5mm_wOXzhNGtMA_LIPGk1pKi_Dcrg",

    // 👉 2. TÊN MÔ HÌNH AI CHÍNH & DỰ PHÒNG (Google Gemini):
    MODEL: "gemini-3-flash-preview",
    FALLBACK_MODELS: [
        "gemini-3-flash-preview",
        "gemini-3.1-flash-lite-preview",
        "gemini-flash-latest",
        "gemini-flash-lite-latest"
    ],

    // 👉 3. ĐỊA CHỈ BASE URL API:
    GEMINI_NATIVE_BASE: "https://generativelanguage.googleapis.com/v1beta",
    BASE_URL: "https://generativelanguage.googleapis.com/v1beta/openai",

    // Các trường tương thích ngược:
    GEMINI_API_KEY: "AQ.Ab8RN6LhJePC1iG7PloEV5mm_wOXzhNGtMA_LIPGk1pKi_Dcrg",
    GEMINI_MODEL: "gemini-3-flash-preview",
    GEMINI_ENDPOINT: "https://generativelanguage.googleapis.com/v1beta/openai",

    // Lấy API Key trực tiếp từ cấu hình hệ thống
    getEffectiveApiKey() {
        return (this.API_KEY || this.GEMINI_API_KEY || '').trim();
    }
};

// Xuất ra phạm vi toàn cục
window.CONFIG = CONFIG;
