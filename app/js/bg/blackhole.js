/* ================================================================
   bg/blackhole.js —— 「宇宙黑洞」主题入口
   按需加载 WebGL 光线弯曲场景；加载期间与失败时使用 NASA 静帧。
   保持与 Background 总控一致的 build / draw / onEnter / onLeave 接口。
   ================================================================ */
'use strict';

const BlackHoleBG = (() => {
    let width = 1;
    let height = 1;
    let active = false;
    let loading = false;
    let failed = false;
    let stage = null;
    let canvas = null;
    let scene = null;

    function ensureStage() {
        if (stage) return;

        stage = document.createElement('div');
        stage.className = 'blackhole-stage';
        stage.setAttribute('aria-hidden', 'true');
        stage.innerHTML = `
            <img class="blackhole-poster" src="assets/blackhole-nasa.jpg" alt="" />
            <canvas class="blackhole-canvas"></canvas>
        `;
        document.body.appendChild(stage);
        canvas = stage.querySelector('.blackhole-canvas');
    }

    function showFallback(error) {
        failed = true;
        stage?.classList.add('is-fallback');
        stage?.classList.remove('is-rendered');
        console.warn('黑洞场景已切换为静态兜底：', error?.message || error);
    }

    async function loadScene() {
        if (loading || scene || failed) return;
        loading = true;

        try {
            const { BlackHoleScene } = await import('./blackhole-scene.js');
            scene = new BlackHoleScene(canvas, {
                onReady() {
                    stage?.classList.add('is-rendered');
                    stage?.classList.remove('is-fallback');
                },
                onError: showFallback,
            });
            scene.resize(width, height);
            scene.setActive(active);
        } catch (error) {
            showFallback(error);
        } finally {
            loading = false;
        }
    }

    function build(w, h) {
        width = Math.max(1, w);
        height = Math.max(1, h);
        scene?.resize(width, height);
    }

    function onEnter() {
        active = true;
        ensureStage();
        stage.classList.add('is-active');
        scene?.setActive(true);
        loadScene();
    }

    function onLeave() {
        active = false;
        stage?.classList.remove('is-active');
        scene?.setActive(false);
    }

    function preload() {
        if (failed || scene || loading) return;
        ensureStage();
        // 空闲时构建渲染器并预编译三个着色器程序，
        // 把约 1.4s 的构建/编译成本移出主题切换的点击路径。
        Promise.resolve(loadScene()).then(() => {
            scene?.precompile?.();
        }).catch(() => {});
    }

    function draw(ctx, w, h, time) {
        if (w !== width || h !== height) build(w, h);
        if (active && scene && !failed) scene.render(time);
    }

    function getDebugInfo() {
        return {
            status: failed ? 'fallback' : scene ? 'webgl' : loading ? 'loading' : 'idle',
            active,
            ...scene?.getDebugInfo(),
        };
    }

    return { build, draw, onEnter, onLeave, preload, getDebugInfo };
})();
