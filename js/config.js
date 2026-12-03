/**
 * =========================================================================
 * 🔑 CẤU HÌNH API AI TOÀN BỘ WEBSITE (GOOGLE GEMINI API)
 * =========================================================================
 * Cấu hình endpoint, model và API key cho toàn bộ website (MATH-SAFE Chat & Chấm điểm tự luận)
 */

const DEFAULT_CONFIG = {
    API_KEY: "AQ.Ab8RN6LhJePC1iG7PloEV5mm_wOXzhNGtMA_LIPGk1pKi_Dcrg",
    MODEL: "gemini-3-flash-preview",
    FALLBACK_MODELS: [
        "gemini-3-flash-preview",
        "gemini-3.1-flash-lite-preview",
        "gemini-flash-latest",
        "gemini-flash-lite-latest"
    ],
    GEMINI_NATIVE_BASE: "https://generativelanguage.googleapis.com/v1beta",
    BASE_URL: "https://generativelanguage.googleapis.com/v1beta/openai",
    PROVIDER: "gemini"
};

const STORAGE_KEYS = {
    API_KEY: "custom_ai_api_key",
    MODEL: "custom_ai_model",
    BASE_URL: "custom_ai_base_url",
    PROVIDER: "custom_ai_provider"
};

const API_PRESETS = {
    gemini: {
        label: "Google Gemini (Native)",
        baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
        defaultModel: "gemini-2.5-flash",
        models: [
            "gemini-2.5-flash",
            "gemini-2.5-flash-lite",
            "gemini-3-flash-preview",
            "gemini-3.1-flash-lite-preview",
            "gemini-flash-latest"
        ]
    },
    openrouter: {
        label: "OpenRouter (OpenAI-compatible)",
        baseUrl: "https://openrouter.ai/api/v1",
        defaultModel: "google/gemini-2.5-flash",
        models: [
            "google/gemini-2.5-flash",
            "google/gemini-2.0-flash-001",
            "qwen/qwen2.5-vl-72b-instruct:free",
            "meta-llama/llama-3.3-70b-instruct:free"
        ]
    },
    groq: {
        label: "Groq (Tốc độ cao)",
        baseUrl: "https://api.groq.com/openai/v1",
        defaultModel: "meta-llama/llama-4-scout-17b-16e-instruct",
        models: [
            "meta-llama/llama-4-scout-17b-16e-instruct",
            "llama-3.3-70b-versatile",
            "llama-3.1-8b-instant"
        ]
    },
    custom: {
        label: "Custom OpenAI-compatible",
        baseUrl: "",
        defaultModel: "",
        models: []
    }
};

const CONFIG = {
    DEFAULTS: DEFAULT_CONFIG,
    PRESETS: API_PRESETS,

    // 👉 1. API KEY (Google Gemini API mặc định):
    API_KEY: DEFAULT_CONFIG.API_KEY,

    // 👉 2. TÊN MÔ HÌNH AI CHÍNH & DỰ PHÒNG:
    MODEL: DEFAULT_CONFIG.MODEL,
    FALLBACK_MODELS: [...DEFAULT_CONFIG.FALLBACK_MODELS],

    // 👉 3. ĐỊA CHỈ BASE URL API:
    GEMINI_NATIVE_BASE: DEFAULT_CONFIG.GEMINI_NATIVE_BASE,
    BASE_URL: DEFAULT_CONFIG.BASE_URL,

    // Các trường tương thích ngược:
    GEMINI_API_KEY: DEFAULT_CONFIG.API_KEY,
    GEMINI_MODEL: DEFAULT_CONFIG.MODEL,
    GEMINI_ENDPOINT: DEFAULT_CONFIG.BASE_URL,

    getCustomConfig() {
        try {
            return {
                apiKey: (localStorage.getItem(STORAGE_KEYS.API_KEY) || "").trim(),
                model: (localStorage.getItem(STORAGE_KEYS.MODEL) || "").trim(),
                baseUrl: (localStorage.getItem(STORAGE_KEYS.BASE_URL) || "").trim(),
                provider: (localStorage.getItem(STORAGE_KEYS.PROVIDER) || "").trim()
            };
        } catch (e) {
            return { apiKey: "", model: "", baseUrl: "", provider: "" };
        }
    },

    isUsingCustomConfig() {
        const c = this.getCustomConfig();
        return !!(c.apiKey || c.model || c.baseUrl);
    },

    getEffectiveApiKey() {
        const custom = this.getCustomConfig().apiKey;
        if (custom) return custom;
        return (DEFAULT_CONFIG.API_KEY || "").trim();
    },

    getEffectiveBaseUrl() {
        const custom = this.getCustomConfig().baseUrl;
        if (custom) return custom;
        return (DEFAULT_CONFIG.BASE_URL || "").trim();
    },

    getEffectiveModel() {
        const custom = this.getCustomConfig().model;
        if (custom) return custom;
        return (DEFAULT_CONFIG.MODEL || "").trim();
    },

    getEffectiveProvider() {
        const custom = this.getCustomConfig().provider;
        if (custom) return custom;
        const base = this.getEffectiveBaseUrl();
        if (base.includes("generativelanguage.googleapis.com")) return "gemini";
        if (base.includes("openrouter.ai")) return "openrouter";
        if (base.includes("api.groq.com")) return "groq";
        return "custom";
    },

    getEffectiveFallbackModels() {
        const primary = this.getEffectiveModel();
        const base = this.getEffectiveBaseUrl();
        if (!base.includes("generativelanguage.googleapis.com")) {
            return [primary];
        }
        const list = [primary, ...DEFAULT_CONFIG.FALLBACK_MODELS];
        return Array.from(new Set(list.filter(Boolean)));
    },

    saveCustomConfig({ apiKey, model, baseUrl, provider }) {
        try {
            const cleanKey = (apiKey || "").trim();
            const cleanModel = (model || "").trim();
            const cleanBase = (baseUrl || "").trim();
            const cleanProvider = (provider || "").trim();

            if (cleanKey) localStorage.setItem(STORAGE_KEYS.API_KEY, cleanKey);
            else localStorage.removeItem(STORAGE_KEYS.API_KEY);

            if (cleanModel) localStorage.setItem(STORAGE_KEYS.MODEL, cleanModel);
            else localStorage.removeItem(STORAGE_KEYS.MODEL);

            if (cleanBase) localStorage.setItem(STORAGE_KEYS.BASE_URL, cleanBase);
            else localStorage.removeItem(STORAGE_KEYS.BASE_URL);

            if (cleanProvider) localStorage.setItem(STORAGE_KEYS.PROVIDER, cleanProvider);
            else localStorage.removeItem(STORAGE_KEYS.PROVIDER);
        } catch (e) {
            console.error("Không thể lưu cấu hình API vào localStorage:", e);
        }
        this.syncRuntimeFields();
    },

    resetCustomConfig() {
        try {
            Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k));
        } catch (e) {
            console.error("Không thể xóa cấu hình API:", e);
        }
        this.syncRuntimeFields();
    },

    syncRuntimeFields() {
        const key = this.getEffectiveApiKey();
        const model = this.getEffectiveModel();
        const base = this.getEffectiveBaseUrl();

        this.API_KEY = key || DEFAULT_CONFIG.API_KEY;
        this.GEMINI_API_KEY = this.API_KEY;
        this.MODEL = model;
        this.GEMINI_MODEL = model;
        this.BASE_URL = base;
        this.GEMINI_ENDPOINT = base;
        this.FALLBACK_MODELS = this.getEffectiveFallbackModels();
    }
};

// Đồng bộ cấu hình đã lưu (nếu có) ngay khi tải trang
CONFIG.syncRuntimeFields();

// Xuất ra phạm vi toàn cục
window.CONFIG = CONFIG;
