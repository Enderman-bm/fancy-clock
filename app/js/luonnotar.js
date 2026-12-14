/* ================================================================
   luonnotar.js —— 月灵主题的三维场景控制器
   仅在「月灵 · 努昂诺塔」主题启用时才动态加载 three.js 与模型，
   平时不产生任何 WebGL / 网络开销。
   ================================================================ */
'use strict';

const LuonnotarStage = (() => {
    const scriptSrc = (document.currentScript && document.currentScript.src) || window.location.href;
    const viewerUrl = new URL('luonnotar/viewer.js', scriptSrc).href;
    const modelUrl = new URL('../assets/luonnotar.glb', scriptSrc).href;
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
        // 根因修复：缓存命中路径必须同步激活状态。
        // 否则切走再切回时渲染循环永不重启，被清空的 WebGL 画布再也画不回来。
        if (viewer) {
            viewer.setActive(wanted);
            return Promise.resolve(viewer);
        }
        if (loading) return loading;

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

    function prewarm() {
        if (viewer || loading) return;
        // 只预热模块解析与模型下载（进浏览器缓存），不创建 WebGL 上下文，
        // 保持「非月灵主题零 WebGL 开销」的设计约束。
        import(viewerUrl).catch(() => {});
        fetch(modelUrl).catch(() => {});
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

    return {
        setActive, sync, prewarm,
        // 诊断入口：返回三维查看器内部状态（预热/渲染排障用）
        debugState: () => (viewer ? viewer.getState() : { viewer: null, wanted }),
    };
})();
