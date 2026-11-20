/* ================================================================
   bg/rain.js —— 「夜雨」主题背景渲染器
   分层雨丝 + 阵风 + 落地水花 + 玻璃水珠 + 远景灯火 + 闷雷闪电
   ================================================================ */
'use strict';

const RainBG = (() => {
    // ---- 雨丝三层景深 ----
    let layers = [];        // {drops:[], slant, speedRange, lenRange, width, alpha}
    let splashes = [];      // 落地水花
    let skyline = [];       // 远景楼群
    let bokehLights = [];   // 失焦灯火
    let trickles = [];      // 玻璃上滑落的水珠
    let mistDrops = [];     // 玻璃上静止的小雾珠

    // ---- 闪电状态 ----
    let flashStart = -1;    // 本轮闪电开始时刻（ms），-1 表示无
    let nextFlashAt = 6000 + Math.random() * 8000;

    const GROUND_RATIO = 0.94; // 地面线位置

    function build(W, H) {
        const area = W * H;
        const scale = Math.max(0.5, Math.min(1.6, area / 1400000));

        // ---- 雨丝：远 / 中 / 近 ----
        layers = [
            makeLayer(Math.floor(130 * scale), {   // 远：细、短、慢、淡
                speed: [5.5, 8], len: [8, 16], width: 0.7, alpha: 0.16,
            }, W, H),
            makeLayer(Math.floor(75 * scale), {    // 中
                speed: [9, 12], len: [16, 28], width: 1.0, alpha: 0.30,
            }, W, H),
            makeLayer(Math.floor(32 * scale), {    // 近：粗、长、快、亮
                speed: [13, 17], len: [30, 48], width: 1.5, alpha: 0.48,
            }, W, H),
        ];

        splashes = [];

        // ---- 远景楼群剪影 ----
        skyline = [];
        const horizon = H * 0.78;
        let x = -30;
        while (x < W + 40) {
            const w = 30 + Math.random() * 90;
            const h = 25 + Math.random() * 110;
            const b = { x, w, h, wins: [] };
            const cols = Math.max(1, Math.floor(w / 18));
            const rows = Math.max(1, Math.floor(h / 24));
            for (let c = 0; c < cols; c++) {
                for (let r = 0; r < rows; r++) {
                    if (Math.random() > 0.10) continue; // 雨夜亮窗很少
                    b.wins.push({
                        x: x + 6 + c * 18,
                        y: horizon - h + 8 + r * 24,
                        a: 0.25 + Math.random() * 0.5,
                        ph: Math.random() * Math.PI * 2,
                    });
                }
            }
            skyline.push(b);
            x += w + 4 + Math.random() * 14;
        }

        // ---- 失焦灯火（街灯 / 车灯散景）----
        bokehLights = [];
        const lightColors = [
            '255, 190, 110',  // 暖黄路灯
            '255, 190, 110',
            '190, 215, 255',  // 冷白
            '255, 150, 90',   // 橙
            '140, 190, 255',  // 蓝
        ];
        const lCount = Math.floor(10 * scale) + 5;
        for (let i = 0; i < lCount; i++) {
            bokehLights.push({
                x: Math.random() * W,
                y: H * (0.55 + Math.random() * 0.35),
                r: 6 + Math.random() * 18,
                hue: lightColors[i % lightColors.length],
                a: 0.10 + Math.random() * 0.22,
                ph: Math.random() * Math.PI * 2,
                drift: (Math.random() - 0.5) * 0.05,
            });
        }

        // ---- 玻璃水珠（滑落的）----
        trickles = [];
        for (let i = 0; i < 7; i++) {
            trickles.push(newTrickle(W, H, true));
        }

        // ---- 玻璃雾珠（静止的小水滴）----
        mistDrops = [];
        for (let i = 0; i < Math.floor(46 * scale); i++) {
            mistDrops.push({
                x: Math.random() * W,
                y: Math.random() * H,
                r: 0.8 + Math.random() * 2.2,
                grow: 0.0015 + Math.random() * 0.003,
                maxR: 2.5 + Math.random() * 2.5,
                ph: Math.random() * Math.PI * 2,
            });
        }
    }

    function makeLayer(count, opt, W, H) {
        const drops = [];
        for (let i = 0; i < count; i++) {
            drops.push({
                x: Math.random() * (W + 200) - 100,
                y: Math.random() * H,
                speed: opt.speed[0] + Math.random() * (opt.speed[1] - opt.speed[0]),
                len: opt.len[0] + Math.random() * (opt.len[1] - opt.len[0]),
                aJit: 0.7 + Math.random() * 0.6,   // 每滴透明度抖动
            });
        }
        return { drops, ...opt };
    }

    function newTrickle(W, H, randomY = false) {
        return {
            x: Math.random() * W,
            y: randomY ? Math.random() * H : -10 - Math.random() * 60,
            r: 1.4 + Math.random() * 1.2,
            vy: 0,
            sliding: false,
            wobblePh: Math.random() * Math.PI * 2,
            trail: [],   // {x, y, life}
            wait: 0,
        };
    }

    // 闪电包络：三连闪衰减
    function flashAlpha(time) {
        if (flashStart < 0) return 0;
        const t = time - flashStart;
        const pulses = [
            { at: 0, dur: 90, amp: 1.0 },
            { at: 150, dur: 130, amp: 0.65 },
            { at: 340, dur: 460, amp: 0.32 },
        ];
        let a = 0;
        for (const p of pulses) {
            const dt = t - p.at;
            if (dt >= 0 && dt < p.dur) {
                a = Math.max(a, p.amp * (1 - dt / p.dur));
            }
        }
        if (t > 900) {
            flashStart = -1;
            nextFlashAt = time + 9000 + Math.random() * 14000;
        }
        return a;
    }

    function draw(ctx, W, H, time) {
        const gy = H * GROUND_RATIO;

        // ---- 1) 夜空渐变 ----
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#070b16');
        sky.addColorStop(0.55, '#0d1524');
        sky.addColorStop(0.8, '#14203a');
        sky.addColorStop(1, '#0a1020');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // 触发闪电
        if (flashStart < 0 && time > nextFlashAt) flashStart = time;
        const flash = flashAlpha(time);

        // 地平线微光（城市光污染）
        const horizonGlow = ctx.createLinearGradient(0, H * 0.6, 0, H * 0.85);
        horizonGlow.addColorStop(0, 'rgba(90, 120, 180, 0)');
        horizonGlow.addColorStop(1, `rgba(110, 140, 200, ${0.10 + flash * 0.10})`);
        ctx.fillStyle = horizonGlow;
        ctx.fillRect(0, H * 0.6, W, H * 0.25);

        // ---- 2) 远景楼群 ----
        const horizon = H * 0.78;
        for (const b of skyline) {
            ctx.fillStyle = '#05080f';
            ctx.fillRect(b.x, horizon - b.h, b.w, b.h);
            for (const wn of b.wins) {
                const flick = 0.7 + 0.3 * Math.sin(time * 0.0009 + wn.ph);
                ctx.fillStyle = `rgba(255, 200, 130, ${wn.a * flick * (1 + flash)})`;
                ctx.fillRect(wn.x, wn.y, 3, 4);
            }
        }
        // 楼群薄雾
        const haze = ctx.createLinearGradient(0, horizon - 120, 0, horizon);
        haze.addColorStop(0, 'rgba(20, 32, 58, 0)');
        haze.addColorStop(1, 'rgba(20, 32, 58, 0.55)');
        ctx.fillStyle = haze;
        ctx.fillRect(0, horizon - 120, W, 120);

        // ---- 3) 失焦灯火 + 湿地反光 ----
        for (const L of bokehLights) {
            L.x += L.drift;
            if (L.x < -30) L.x = W + 30;
            if (L.x > W + 30) L.x = -30;

            const breathe = 0.75 + 0.25 * Math.sin(time * 0.0008 + L.ph);
            const a = L.a * breathe * (1 + flash * 0.8);

            const bg = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
            bg.addColorStop(0, `rgba(${L.hue}, ${a})`);
            bg.addColorStop(1, `rgba(${L.hue}, 0)`);
            ctx.fillStyle = bg;
            ctx.beginPath();
            ctx.arc(L.x, L.y, L.r, 0, Math.PI * 2);
            ctx.fill();

            // 湿地倒影：向下拖一条垂直光痕
            if (L.y > gy - 40) {
                const rg = ctx.createLinearGradient(0, gy, 0, H);
                rg.addColorStop(0, `rgba(${L.hue}, ${a * 0.5})`);
                rg.addColorStop(1, `rgba(${L.hue}, 0)`);
                ctx.fillStyle = rg;
                ctx.fillRect(L.x - L.r * 0.22, gy, L.r * 0.44, H - gy);
            }
        }

        // ---- 4) 地面：湿滑的深色反光带 ----
        const ground = ctx.createLinearGradient(0, gy, 0, H);
        ground.addColorStop(0, 'rgba(16, 24, 44, 0.85)');
        ground.addColorStop(1, 'rgba(6, 9, 18, 0.95)');
        ctx.fillStyle = ground;
        ctx.fillRect(0, gy, W, H - gy);

        // ---- 5) 雨丝（阵风影响倾斜角）----
        const gust = Math.sin(time * 0.00025) * 0.5 + Math.sin(time * 0.00007) * 0.5; // -1..1
        const wind = 0.10 + gust * 0.09;   // 水平/垂直速度比

        for (const layer of layers) {
            for (const d of layer.drops) {
                d.y += d.speed;
                d.x += d.speed * wind;

                if (d.y > gy) {
                    // 近、中层落地溅水花
                    if (layer.width >= 1.0 && splashes.length < 46 && Math.random() < 0.5) {
                        splashes.push({ x: d.x, y: gy, r: 1, life: 1 });
                    }
                    d.y = -20 - Math.random() * 60;
                    d.x = Math.random() * (W + 200) - 100;
                }
                if (d.x > W + 60) d.x -= W + 120;

                const alpha = layer.alpha * d.aJit;
                // 沿运动方向的渐变拖尾：头亮尾淡
                const tx = d.x - d.speed * wind * (d.len / d.speed);
                const ty = d.y - d.len;
                const grad = ctx.createLinearGradient(d.x, d.y, tx, ty);
                grad.addColorStop(0, `rgba(185, 210, 240, ${alpha})`);
                grad.addColorStop(1, `rgba(185, 210, 240, 0)`);
                ctx.beginPath();
                ctx.moveTo(d.x, d.y);
                ctx.lineTo(tx, ty);
                ctx.strokeStyle = grad;
                ctx.lineWidth = layer.width;
                ctx.lineCap = 'round';
                ctx.stroke();
            }
        }

        // ---- 6) 落地水花 ----
        for (let i = splashes.length - 1; i >= 0; i--) {
            const s = splashes[i];
            s.r += 0.55;
            s.life -= 0.055;
            if (s.life <= 0) {
                splashes.splice(i, 1);
                continue;
            }
            // 上半椭圆弧 + 中心小跳点
            ctx.beginPath();
            ctx.ellipse(s.x, s.y, s.r, s.r * 0.32, 0, Math.PI, 0);
            ctx.strokeStyle = `rgba(190, 215, 245, ${s.life * 0.45})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(s.x, s.y - s.r * 0.5, 0.9, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(200, 220, 250, ${s.life * 0.5})`;
            ctx.fill();
        }

        // ---- 7) 闪电照亮 ----
        if (flash > 0) {
            ctx.fillStyle = `rgba(205, 222, 250, ${flash * 0.13})`;
            ctx.fillRect(0, 0, W, H);
        }

        // ---- 8) 玻璃雾珠（静止小水滴）----
        for (const m of mistDrops) {
            if (m.r < m.maxR) m.r += m.grow;
            const tw = 0.7 + 0.3 * Math.sin(time * 0.0006 + m.ph);
            // 水滴体
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(170, 200, 240, ${0.07 * tw})`;
            ctx.fill();
            // 高光点
            ctx.beginPath();
            ctx.arc(m.x - m.r * 0.3, m.y - m.r * 0.35, m.r * 0.28, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(230, 242, 255, ${0.30 * tw})`;
            ctx.fill();
        }

        // ---- 9) 玻璃水珠（蜿蜒滑落 + 水痕）----
        for (const t of trickles) {
            if (!t.sliding) {
                // 凝结长大，到阈值开始滑落
                t.r += 0.004;
                if (t.r > 3.2) t.sliding = true;
            } else {
                // 加速下滑 + 左右蜿蜒
                t.vy = Math.min(t.vy + 0.012, 1.5);
                t.y += t.vy;
                t.x += Math.sin(t.y * 0.045 + t.wobblePh) * 0.45;

                // 记录水痕
                t.trail.push({ x: t.x, y: t.y, life: 1 });
                if (t.trail.length > 90) t.trail.shift();

                // 滑出屏幕后重生
                if (t.y > H + 12) {
                    Object.assign(t, newTrickle(W, H));
                }
            }

            // 水痕渐隐
            for (const p of t.trail) p.life -= 0.006;
            while (t.trail.length && t.trail[0].life <= 0) t.trail.shift();

            if (t.trail.length > 1) {
                ctx.beginPath();
                ctx.moveTo(t.trail[0].x, t.trail[0].y);
                for (const p of t.trail) ctx.lineTo(p.x, p.y);
                ctx.strokeStyle = 'rgba(180, 205, 240, 0.10)';
                ctx.lineWidth = t.r * 0.9;
                ctx.lineCap = 'round';
                ctx.stroke();
            }

            // 水珠本体：体 + 底部亮边 + 顶部高光
            ctx.beginPath();
            ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(175, 205, 245, 0.14)';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(t.x, t.y + t.r * 0.25, t.r * 0.72, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.strokeStyle = 'rgba(215, 232, 255, 0.40)';
            ctx.lineWidth = 0.9;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.35, t.r * 0.26, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(235, 245, 255, 0.55)';
            ctx.fill();
        }
    }

    return { build, draw };
})();
