/* ================================================================
   settings.js —— 设置面板：主题切换（Cookie 持久化）
   依赖：store.js、background.js
   ================================================================ */
'use strict';

(function settings() {
    const btn = document.getElementById('settingsBtn');
    const panel = document.getElementById('settingsPanel');
    const options = panel.querySelectorAll('.theme-option');

    const THEME_KEY = 'flipclock-theme';
    const THEME_COOKIE_DAYS = 365;
    const THEMES = ['geo', 'star', 'cyber', 'light', 'rain', 'delta', 'night', 'hill', 'luonnotar', 'model', 'modelnight', 'cat', 'fox', 'blackhole'];
    const DEFAULT_THEME = 'geo';

    function applyTheme(theme) {
        document.body.classList.toggle('theme-geo', theme === 'geo');
        document.body.classList.toggle('theme-cyber', theme === 'cyber');
        document.body.classList.toggle('theme-light', theme === 'light');
        document.body.classList.toggle('theme-rain', theme === 'rain');
        document.body.classList.toggle('theme-delta', theme === 'delta');
        document.body.classList.toggle('theme-night', theme === 'night');
        document.body.classList.toggle('theme-moonhill', theme === 'hill');
        document.body.classList.toggle('theme-luonnotar', theme === 'luonnotar');
        document.body.classList.toggle('theme-model', theme === 'model');
        document.body.classList.toggle('theme-modelnight', theme === 'modelnight');
        document.body.classList.toggle('theme-cat', theme === 'cat');
        document.body.classList.toggle('theme-fox', theme === 'fox');
        document.body.classList.toggle('theme-blackhole', theme === 'blackhole');
        options.forEach(o => o.classList.toggle('is-active', o.dataset.theme === theme));

        Background.setMode(theme);

        // 写入 cookie（失败也不影响运行）
        try {
            cookieStore.set(THEME_KEY, theme, THEME_COOKIE_DAYS);
        } catch (e) {
            console.warn('主题保存失败：', e);
        }
    }

    options.forEach(o => {
        o.addEventListener('click', () => applyTheme(o.dataset.theme));
    });

    function setPanel(open) {
        panel.classList.toggle('open', open);
        btn.classList.toggle('active', open);
        if (open) {
            // 打开设置面板 = 用户可能要切主题，趁机预热两个重量级场景
            try { LuonnotarBG.prebuild(window.innerWidth, window.innerHeight); } catch (e) { /* 预热失败不影响运行 */ }
            try { BlackHoleBG.preload(); } catch (e) { /* 预热失败不影响运行 */ }
            try { LuonnotarStage.prewarm(); } catch (e) { /* 预热失败不影响运行 */ }
        }
    }

    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setPanel(!panel.classList.contains('open'));
    });

    panel.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', () => setPanel(false));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') setPanel(false);
    });

    // 初始化读取 cookie，读不到则用默认值
    let saved = DEFAULT_THEME;
    try {
        saved = settingsStore.load(THEME_KEY, DEFAULT_THEME);
    } catch (e) {
        saved = DEFAULT_THEME;
    }
    if (!THEMES.includes(saved)) saved = DEFAULT_THEME;
    applyTheme(saved);
})();
