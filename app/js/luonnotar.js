/* ================================================================
   luonnotar.js —— 月灵主题的三维场景控制器
   仅在「月灵 · 努昂诺塔」主题启用时才动态加载 three.js 与模型，
   平时不产生任何 WebGL / 网络开销。
   ================================================================ */
'use strict';

const LuonnotarStage = (() => {
    const scriptSrc = (document.currentScript && document.currentScript.src) || window.location.href;
    let viewer = null;
    let loading = null;
    let wanted = false;

    function getStage() {
        return document.getElementById('luonnotarStage');
    }

    function fail(message) {
        const stage = getStage();
        if (!stage) return;
        stage.classList.add('is-failed');
        const hint = stage.querySelector('.luonnotar-poster-hint');
        if (hint) hint.textContent = message;
    }

    function ensureViewer() {
        if (viewer) return Promise.resolve(viewer);
        if (loading) return loading;

        const viewerUrl = new URL('luonnotar/viewer.js', scriptSrc).href;
        loading = import(viewerUrl)
            .then((module) => module.createViewer({
                stage: getStage(),
                mount: document.getElementById('luonnotarCanvas'),
            }))
            .then((instance) => {
                viewer = instance;
                instance.setActive(wanted);
                return instance;
            })
            .catch((error) => {
                console.warn('[努昂诺塔] 三维场景初始化失败：', error);
                fail('月光暂时隐匿');
                return null;
            });

        return loading;
    }

    function setActive(next) {
        wanted = Boolean(next);
        const stage = getStage();
        if (stage) stage.classList.toggle('is-active', wanted);

        if (wanted) {
            ensureViewer();
        } else if (viewer) {
            viewer.setActive(false);
        }
    }

    function sync() {
        setActive(document.body.classList.contains('theme-luonnotar'));
    }

    function boot() {
        new MutationObserver(sync).observe(document.body, {
            attributes: true,
            attributeFilter: ['class'],
        });
        sync();
    }

    if (document.body) boot();
    else window.addEventListener('DOMContentLoaded', boot, { once: true });

    return { setActive, sync };
})();
