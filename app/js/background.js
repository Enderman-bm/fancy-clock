/* ================================================================
   background.js —— 背景总控
   统一调度 几何 / 星辉 / 赛博朋克 三个渲染器，驱动主循环
   依赖：bg/geometry.js、bg/star.js、bg/cyber.js
   ================================================================ */
'use strict';

const Background = (() => {
    const canvas = document.getElementById('bg-canvas');
    const ctx = canvas.getContext('2d');

    let W = 0;
    let H = 0;
    let mode = 'geo';

    const renderers = {
        geo: GeometryBG,
        star: StarBG,
        cyber: CyberBG,
        light: LightBG,
        rain: RainBG,
        delta: DeltaBG,
        night: NightBG,
        hill: MoonHillBG,
        luonnotar: LuonnotarBG,
        model: ModelBG,
        modelnight: ModelNightBG,
        cat: CatBG,
        fox: FoxBG,
        blackhole: BlackHoleBG,
    };

    function resize() {
        W = canvas.width = window.innerWidth;
        H = canvas.height = window.innerHeight;
        // 三个渲染器都重建，保证切换主题时画面立即完整
        for (const key in renderers) {
            renderers[key].build(W, H);
        }
    }

    function setMode(m) {
        if (!renderers[m] || m === mode) return;

        // 离开星辉时停止流星生成
        if (mode === 'star') StarBG.onLeave();
        // 离开黑洞时标记非激活，resize 不再重建离屏层
        if (mode === 'blackhole') BlackHoleBG.onLeave();

        mode = m;

        // 切入星辉时补几颗流星，保证画面不空
        if (mode === 'star') StarBG.onEnter();

        // 切入黑洞时预构建离屏层，避免首帧卡顿
        if (mode === 'blackhole') BlackHoleBG.onEnter();
    }

    function getMode() {
        return mode;
    }

    // ---------- 主循环 ----------
    function animate(time) {
        ctx.clearRect(0, 0, W, H);
        renderers[mode].draw(ctx, W, H, time);
        requestAnimationFrame(animate);
    }

    window.addEventListener('resize', resize);
    resize();
    requestAnimationFrame(animate);

    return { setMode, getMode };
})();
