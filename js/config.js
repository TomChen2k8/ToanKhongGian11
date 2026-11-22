/**
 * =========================================================================
 * 🔑 CẤU HÌNH API AI TOÀN BỘ WEBSITE (GOOGLE GEMINI API)
 * =========================================================================
 * Cấu hình endpoint, model và API key cho toàn bộ website (MATH-SAFE Chat & Chấm điểm tự luận)
 */

const CONFIG = {
    // 👉 1. API KEY (Google Gemini API):
    API_KEY: "AQ.Ab8RN6LCeR0Jpa82T-4RQmywui8fFf8Kf3Iufef7azPDTb9zzQ",

    // 👉 2. TÊN MÔ HÌNH AI:
    MODEL: "gemini-3.5-flash",

    // 👉 3. ĐỊA CHỈ BASE URL API (Google Generative Language OpenAI Compatibility):
    BASE_URL: "https://generativelanguage.googleapis.com/v1beta/openai",

    // Các trường tương thích ngược:
    GEMINI_API_KEY: "AQ.Ab8RN6LCeR0Jpa82T-4RQmywui8fFf8Kf3Iufef7azPDTb9zzQ",
    GEMINI_MODEL: "gemini-3.5-flash",
    GEMINI_ENDPOINT: "https://generativelanguage.googleapis.com/v1beta/openai"
};

// Xuất ra phạm vi toàn cục
window.CONFIG = CONFIG;
