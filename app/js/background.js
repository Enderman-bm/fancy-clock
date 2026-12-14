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

    // ---------- 空闲预热 ----------
    // 实测（profiling/profile-themes.cjs）：切入月灵约 1.3s、切入黑洞约
    // 1.4s 的主线程长任务，全部发生在首次点击路径上。空闲时段提前构建，
    // 切换即可瞬时完成；预热完成前点击则走原有懒加载路径，无回归。
    const prewarmTasks = [
        () => LuonnotarBG.prebuild(W, H),
        () => BlackHoleBG.preload(),
        () => LuonnotarStage.prewarm(),
    ];
    let prewarmScheduled = false;
    function schedulePrewarm() {
        if (prewarmScheduled) return;
        prewarmScheduled = true;
        prewarmTasks.forEach((fn, i) => {
            const timeout = 3000 + i * 2000;
            if (typeof window.requestIdleCallback === 'function') {
                window.requestIdleCallback(() => { try { fn(); } catch (e) { /* 预热失败不影响运行 */ } }, { timeout });
            } else {
                window.setTimeout(() => { try { fn(); } catch (e) { /* 预热失败不影响运行 */ } }, Math.min(timeout, 2000));
            }
        });
    }
    if (document.readyState === 'complete') schedulePrewarm();
    else window.addEventListener('load', schedulePrewarm, { once: true });
    // 兜底：个别环境 load 事件不可靠，3s 后若仍未调度则强制执行
    window.setTimeout(schedulePrewarm, 3000);

    return { setMode, getMode };
})();
