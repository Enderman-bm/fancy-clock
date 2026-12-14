/* ================================================================
   bg/luonnotar.js —— 「月灵 · 努昂诺塔」主题背景
   深空渐变 + 星云 + 银河尘埃带 + 月轮 + 星座 + 双层星光
   + 上浮月尘 + 流星，为左侧月灵铺出完整的月夜舞台
   ================================================================ */
'use strict';

const LuonnotarBG = (() => {
    const TAU = Math.PI * 2;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0;
    let H = 0;
    let staticLayer = null;
    let moon = null;
    let twinkles = [];
    let motes = [];
    let shootingStars = [];
    let nextShootAt = 0;
    let lastTime = 0;
    let sprites = null;

    function rand(a, b) { return a + Math.random() * (b - a); }

    function makeGlowSprite(tint) {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
        gradient.addColorStop(0, `rgba(${tint},1)`);
        gradient.addColorStop(0.24, `rgba(${tint},0.52)`);
        gradient.addColorStop(0.56, `rgba(${tint},0.14)`);
        gradient.addColorStop(1, `rgba(${tint},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);
        return canvas;
    }

    function makeSparkleSprite(tint) {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const center = size / 2;

        const glow = ctx.createRadialGradient(center, center, 0, center, center, center);
        glow.addColorStop(0, `rgba(${tint},0.95)`);
        glow.addColorStop(0.2, `rgba(${tint},0.3)`);
        glow.addColorStop(0.6, `rgba(${tint},0.05)`);
        glow.addColorStop(1, `rgba(${tint},0)`);
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, size, size);

        ctx.strokeStyle = `rgba(${tint},0.88)`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(center - size * 0.42, center);
        ctx.lineTo(center + size * 0.42, center);
        ctx.moveTo(center, center - size * 0.42);
        ctx.lineTo(center, center + size * 0.42);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${tint},0.34)`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(center - size * 0.17, center - size * 0.17);
        ctx.lineTo(center + size * 0.17, center + size * 0.17);
        ctx.moveTo(center + size * 0.17, center - size * 0.17);
        ctx.lineTo(center - size * 0.17, center + size * 0.17);
        ctx.stroke();
        return canvas;
    }

    function softGlow(ctx, x, y, radius, color) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
        g.addColorStop(0, color);
        g.addColorStop(0.42, color.replace(/[\d.]+\)$/, '0.045)'));
        g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TAU);
        ctx.fill();
    }

    function drawSparkle(ctx, x, y, size, alpha, tint) {
        const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 3.4);
        glow.addColorStop(0, `rgba(${tint},${alpha * 0.9})`);
        glow.addColorStop(0.32, `rgba(${tint},${alpha * 0.26})`);
        glow.addColorStop(1, `rgba(${tint},0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, size * 3.4, 0, TAU);
        ctx.fill();

        ctx.strokeStyle = `rgba(${tint},${alpha * 0.78})`;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(x - size * 3.1, y);
        ctx.lineTo(x + size * 3.1, y);
        ctx.moveTo(x, y - size * 3.1);
        ctx.lineTo(x, y + size * 3.1);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${tint},${alpha * 0.28})`;
        ctx.beginPath();
        ctx.moveTo(x - size * 1.35, y - size * 1.35);
        ctx.lineTo(x + size * 1.35, y + size * 1.35);
        ctx.moveTo(x + size * 1.35, y - size * 1.35);
        ctx.lineTo(x - size * 1.35, y + size * 1.35);
        ctx.stroke();
    }

    function drawMoon(ctx, x, y, radius) {        const halo = ctx.createRadialGradient(x, y, radius * 0.55, x, y, radius * 7.4);
        halo.addColorStop(0, 'rgba(198,216,255,0.22)');
        halo.addColorStop(0.24, 'rgba(168,192,248,0.09)');
        halo.addColorStop(0.62, 'rgba(130,158,228,0.025)');
        halo.addColorStop(1, 'rgba(130,158,228,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(x - radius * 7.4, y - radius * 7.4, radius * 14.8, radius * 14.8);

        ctx.strokeStyle = 'rgba(188,208,250,0.11)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, radius * 1.72, 0, TAU);
        ctx.stroke();

        const body = ctx.createRadialGradient(
            x - radius * 0.34, y - radius * 0.38, radius * 0.12,
            x, y, radius
        );
        body.addColorStop(0, '#f8faff');
        body.addColorStop(0.56, '#e8eefc');
        body.addColorStop(0.86, '#cfdbf3');
        body.addColorStop(1, '#b6c7e6');
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TAU);
        ctx.fillStyle = body;
        ctx.fill();

        const craters = [
            [-0.34, -0.18, 0.16], [0.26, 0.12, 0.12], [0.04, -0.38, 0.09],
            [-0.14, 0.32, 0.13], [0.42, -0.28, 0.07],
        ];
        for (const [cx, cy, cr] of craters) {
            ctx.beginPath();
            ctx.arc(x + cx * radius, y + cy * radius, cr * radius, 0, TAU);
            ctx.fillStyle = 'rgba(146,166,205,0.26)';
            ctx.fill();
        }

        // 月面边缘的一小弯高光
        ctx.beginPath();
        ctx.arc(x, y, radius * 0.965, -Math.PI * 0.72, Math.PI * 0.28);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
    }

    function drawFilament(ctx, curve, width, tint, alpha) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.filter = 'blur(26px)';
        ctx.strokeStyle = `rgba(${tint},${alpha})`;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(curve[0][0], curve[0][1]);
        ctx.bezierCurveTo(
            curve[1][0], curve[1][1],
            curve[2][0], curve[2][1],
            curve[3][0], curve[3][1]
        );
        ctx.stroke();
        ctx.filter = 'none';
        ctx.restore();
    }

    function drawPlanet(ctx, x, y, radius, alpha) {
        const halo = ctx.createRadialGradient(x, y, radius * 0.6, x, y, radius * 6.2);
        halo.addColorStop(0, `rgba(190,212,255,${alpha * 0.5})`);
        halo.addColorStop(0.4, `rgba(150,180,240,${alpha * 0.16})`);
        halo.addColorStop(1, 'rgba(150,180,240,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(x - radius * 6.2, y - radius * 6.2, radius * 12.4, radius * 12.4);

        const ringTilt = -0.4;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ringTilt);
        ctx.scale(1, 0.27);
        ctx.strokeStyle = `rgba(204,220,255,${alpha * 0.5})`;
        ctx.lineWidth = Math.max(1, radius * 0.13);
        ctx.beginPath();
        ctx.arc(0, 0, radius * 1.9, 0, TAU);
        ctx.stroke();
        ctx.restore();

        const body = ctx.createRadialGradient(
            x - radius * 0.36, y - radius * 0.38, radius * 0.08,
            x, y, radius
        );
        body.addColorStop(0, `rgba(242,247,255,${alpha * 1.2})`);
        body.addColorStop(0.52, `rgba(168,190,235,${alpha})`);
        body.addColorStop(0.85, `rgba(90,114,175,${alpha})`);
        body.addColorStop(1, `rgba(46,62,110,${alpha})`);
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TAU);
        ctx.fillStyle = body;
        ctx.fill();

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ringTilt);
        ctx.scale(1, 0.27);
        ctx.strokeStyle = `rgba(226,236,255,${alpha * 0.7})`;
        ctx.lineWidth = Math.max(1, radius * 0.13);
        ctx.beginPath();
        ctx.arc(0, 0, radius * 1.9, 0, Math.PI);
        ctx.stroke();
        ctx.restore();
    }

    function drawStarCluster(ctx, x, y, spreadX, spreadY, count, tint) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * TAU;
            const distance = Math.pow(Math.random(), 1.6);
            const px = x + Math.cos(angle) * spreadX * distance;
            const py = y + Math.sin(angle) * spreadY * distance;
            ctx.fillStyle = `rgba(${tint},${rand(0.06, 0.42)})`;
            ctx.beginPath();
            ctx.arc(px, py, rand(0.25, 0.75), 0, TAU);
            ctx.fill();
        }
        softGlow(ctx, x, y, Math.max(spreadX, spreadY) * 1.2, `rgba(${tint},0.035)`);
    }

    function drawGalaxy(ctx, x, y, radius, squash, angle, tint, alpha) {        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(1, squash);

        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
        halo.addColorStop(0, `rgba(${tint},${alpha})`);
        halo.addColorStop(0.24, `rgba(${tint},${alpha * 0.48})`);
        halo.addColorStop(0.62, `rgba(${tint},${alpha * 0.1})`);
        halo.addColorStop(1, `rgba(${tint},0)`);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, TAU);
        ctx.fill();

        const core = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.24);
        core.addColorStop(0, `rgba(255,255,255,${alpha * 1.15})`);
        core.addColorStop(1, `rgba(${tint},0)`);
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.24, 0, TAU);
        ctx.fill();
        ctx.restore();
    }

    function buildStatic(w, h) {
        const layer = document.createElement('canvas');
        layer.width = w;
        layer.height = h;
        const ctx = layer.getContext('2d');

        // ---- 1. 深空底色 ----
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#04060f');
        sky.addColorStop(0.34, '#070c1e');
        sky.addColorStop(0.7, '#0a102a');
        sky.addColorStop(1, '#04060f');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // ---- 2. 星云团 ----
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        softGlow(ctx, w * 0.16, h * 0.26, Math.max(w, h) * 0.35, 'rgba(63,82,170,0.28)');
        softGlow(ctx, w * 0.58, h * 0.63, Math.max(w, h) * 0.31, 'rgba(92,60,146,0.19)');
        softGlow(ctx, w * 0.87, h * 0.22, Math.max(w, h) * 0.24, 'rgba(38,112,138,0.14)');
        softGlow(ctx, w * 0.71, h * 0.89, Math.max(w, h) * 0.27, 'rgba(126,102,66,0.08)');
        softGlow(ctx, w * 0.35, h * 0.79, Math.max(w, h) * 0.25, 'rgba(54,76,152,0.11)');
        softGlow(ctx, w * 0.93, h * 0.62, Math.max(w, h) * 0.19, 'rgba(66,74,150,0.1)');
        softGlow(ctx, w * 0.07, h * 0.72, Math.max(w, h) * 0.2, 'rgba(92,58,120,0.075)');
        ctx.restore();

        // ---- 2.2 星云纤维 ----
        drawFilament(ctx, [
            [w * 0.01, h * 0.53], [w * 0.2, h * 0.22],
            [w * 0.48, h * 0.17], [w * 0.67, h * 0.44],
        ], 66, '96,112,208', 0.09);
        drawFilament(ctx, [
            [w * 0.17, h * 0.8], [w * 0.4, h * 0.55],
            [w * 0.66, h * 0.5], [w * 0.87, h * 0.63],
        ], 52, '66,128,164', 0.06);
        drawFilament(ctx, [
            [w * 0.52, h * 0.05], [w * 0.68, h * 0.07],
            [w * 0.85, h * 0.19], [w * 1.01, h * 0.16],
        ], 42, '132,98,186', 0.07);
        drawFilament(ctx, [
            [w * 0.04, h * 0.9], [w * 0.24, h * 0.87],
            [w * 0.46, h * 0.96], [w * 0.6, h * 0.92],
        ], 72, '128,108,74', 0.05);
        drawFilament(ctx, [
            [w * 0.55, h * 0.99], [w * 0.68, h * 0.82],
            [w * 0.86, h * 0.78], [w * 1.01, h * 0.88],
        ], 58, '148,92,150', 0.048);

        // ---- 2.5 远处星系 ----
        drawGalaxy(ctx, w * 0.9, h * 0.075, Math.min(w, h) * 0.085, 0.34, -0.42, '178,198,255', 0.24);
        drawGalaxy(ctx, w * 0.64, h * 0.94, Math.min(w, h) * 0.07, 0.4, 0.28, '170,190,245', 0.15);

        // ---- 2.6 带环的远星 ----
        drawPlanet(ctx, w * 0.79, h * 0.187, Math.max(5, Math.min(w, h) * 0.0145), 0.72);

        // ---- 3. 银河尘埃带 ----
        ctx.save();
        ctx.translate(w * 0.55, h * 0.42);
        ctx.rotate(-0.52);
        const bandW = Math.max(w, h) * 1.05;
        const bandH = h * 0.31;
        const band = ctx.createLinearGradient(0, -bandH * 0.5, 0, bandH * 0.5);
        band.addColorStop(0, 'rgba(158,182,255,0)');
        band.addColorStop(0.3, 'rgba(158,182,255,0.03)');
        band.addColorStop(0.5, 'rgba(208,222,255,0.085)');
        band.addColorStop(0.7, 'rgba(158,182,255,0.03)');
        band.addColorStop(1, 'rgba(158,182,255,0)');
        ctx.fillStyle = band;
        ctx.fillRect(-bandW * 0.5, -bandH * 0.5, bandW, bandH);

        // 银河里的细碎星尘
        for (let i = 0; i < 520; i++) {
            const x = rand(-bandW * 0.5, bandW * 0.5);
            const y = (rand(-1, 1) + rand(-1, 1) + rand(-1, 1)) / 3 * bandH * 0.44;
            const alpha = rand(0.03, 0.26);
            const size = rand(0.25, 0.85);
            ctx.fillStyle = `rgba(205,220,255,${alpha})`;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, TAU);
            ctx.fill();
        }
        ctx.restore();

        // ---- 4. 星座（一根月光羽翼）----
        const constellation = [
            [0.435, 0.085], [0.488, 0.124], [0.535, 0.172],
            [0.503, 0.214], [0.447, 0.255], [0.397, 0.224], [0.376, 0.168],
        ];
        ctx.save();
        ctx.strokeStyle = 'rgba(170,196,248,0.11)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        constellation.forEach(([px, py], i) => {
            if (i === 0) ctx.moveTo(px * w, py * h);
            else ctx.lineTo(px * w, py * h);
        });
        ctx.stroke();
        constellation.forEach(([px, py], i) => {
            const x = px * w;
            const y = py * h;
            const r = i === 2 ? 2.1 : 1.25;
            ctx.fillStyle = i === 2 ? 'rgba(240,235,205,0.9)' : 'rgba(205,222,255,0.72)';
            ctx.beginPath();
            ctx.arc(x, y, r, 0, TAU);
            ctx.fill();
            if (i === 2) drawSparkle(ctx, x, y, 1.1, 0.45, '236,232,205');
        });
        ctx.restore();

        // ---- 5. 静态星野 ----
        const tints = [
            '220,233,255', '194,212,255', '255,235,197',
            '236,216,255', '255,214,225', '220,233,255',
        ];
        for (let i = 0; i < 620; i++) {
            const x = Math.random() * w;
            const y = Math.pow(Math.random(), 1.35) * h;
            const size = Math.pow(Math.random(), 2.4) * 1.1 + 0.28;
            const alpha = rand(0.14, 0.74);
            const tint = tints[(Math.random() * tints.length) | 0];
            ctx.fillStyle = `rgba(${tint},${alpha})`;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, TAU);
            ctx.fill();
        }

        // 星团：几处更密的碎星，增加深空的层次
        drawStarCluster(ctx, w * 0.18, h * 0.075, w * 0.036, h * 0.05, 34, '210,225,255');
        drawStarCluster(ctx, w * 0.66, h * 0.125, w * 0.04, h * 0.06, 28, '220,232,255');
        drawStarCluster(ctx, w * 0.84, h * 0.8, w * 0.048, h * 0.065, 30, '200,215,250');

        // 柔和光星：没有十字星芒，只留一团朦胧的光
        for (let i = 0; i < 10; i++) {
            const x = Math.random() * w;
            const y = Math.pow(Math.random(), 1.3) * h * 0.9;
            const r = rand(1.1, 2.4);
            softGlow(ctx, x, y, r * 7, 'rgba(190,214,255,0.11)');
            ctx.fillStyle = 'rgba(232,242,255,0.7)';
            ctx.beginPath();
            ctx.arc(x, y, r * 0.65, 0, TAU);
            ctx.fill();
        }

        // ---- 6. 亮星与十字星芒 ----
        for (let i = 0; i < 16; i++) {
            const x = Math.random() * w;
            const y = Math.pow(Math.random(), 1.6) * h * 0.75;
            const gold = Math.random() < 0.22;
            drawSparkle(
                ctx, x, y,
                gold ? rand(0.7, 1.0) : rand(0.55, 0.9),
                gold ? rand(0.3, 0.5) : rand(0.25, 0.48),
                gold ? '244,228,186' : '205,223,255'
            );
        }

        // 右侧固定几颗亮星，平衡时钟一侧的留白
        drawSparkle(ctx, w * 0.815, h * 0.11, 0.8, 0.4, '244,228,186');
        drawSparkle(ctx, w * 0.93, h * 0.285, 0.62, 0.32, '205,223,255');
        drawSparkle(ctx, w * 0.885, h * 0.46, 0.5, 0.24, '205,223,255');
        drawSparkle(ctx, w * 0.305, h * 0.115, 1.0, 0.46, '255,206,168');
        drawSparkle(ctx, w * 0.545, h * 0.72, 0.72, 0.3, '240,214,235');

        // ---- 7. 月轮 ----
        moon = {
            x: w * 0.112,
            y: h * 0.155,
            r: Math.max(22, Math.min(48, Math.min(w, h) * 0.043)),
        };
        drawMoon(ctx, moon.x, moon.y, moon.r);

        // ---- 8. 地平线月雾 ----
        const haze = ctx.createRadialGradient(
            w * 0.28, h * 1.04, 0,
            w * 0.28, h * 1.04, Math.max(w, h) * 0.46
        );
        haze.addColorStop(0, 'rgba(110,150,235,0.14)');
        haze.addColorStop(0.45, 'rgba(90,120,200,0.05)');
        haze.addColorStop(1, 'rgba(90,120,200,0)');
        ctx.fillStyle = haze;
        ctx.fillRect(0, h * 0.52, w, h * 0.48);

        // ---- 9. 细颗粒，压住大面积渐变的色带 ----
        const grain = document.createElement('canvas');
        grain.width = 160;
        grain.height = 160;
        const grainCtx = grain.getContext('2d');
        const grainData = grainCtx.createImageData(160, 160);
        for (let i = 0; i < grainData.data.length; i += 4) {
            const value = 96 + Math.random() * 64;
            grainData.data[i] = value;
            grainData.data[i + 1] = value;
            grainData.data[i + 2] = value;
            grainData.data[i + 3] = 255;
        }
        grainCtx.putImageData(grainData, 0, 0);
        ctx.save();
        ctx.globalAlpha = 0.032;
        ctx.fillStyle = ctx.createPattern(grain, 'repeat');
        ctx.fillRect(0, 0, w, h);
        ctx.restore();

        // ---- 10. 静态暗角 ----
        const vignette = ctx.createRadialGradient(
            w * 0.48, h * 0.47, Math.min(w, h) * 0.3,
            w * 0.5, h * 0.5, Math.max(w, h) * 0.78
        );
        vignette.addColorStop(0, 'rgba(2,3,8,0)');
        vignette.addColorStop(1, 'rgba(2,3,8,0.38)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, w, h);

        return layer;
    }

    function build(w, h) {
        // 只记录尺寸并标记重建，真正的星野在主题激活后的首帧才生成，
        // 避免在其它主题下为隐藏的月灵背景做无谓计算。
        // 例外：空闲时可能已用 prebuild() 预生成同尺寸静态层，保留之。
        if (staticLayer && w === W && h === H) return;
        W = w;
        H = h;
        staticLayer = null;
    }

    function prebuild(w, h) {
        if (!w || !h) return;
        if (staticLayer && w === W && h === H) return;
        buildScene(w, h);
    }

    function buildScene(w, h) {
        W = w;
        H = h;
        staticLayer = buildStatic(w, h);
        lastTime = 0;

        sprites = {
            blueMote: makeGlowSprite('190,218,255'),
            goldMote: makeGlowSprite('244,226,178'),
            blueFlare: makeSparkleSprite('208,225,255'),
            goldFlare: makeSparkleSprite('242,228,190'),
        };

        // 闪烁星：点缀在静态星野之上的呼吸光
        twinkles = [];
        for (let i = 0; i < 78; i++) {
            const flare = i < 12;
            twinkles.push({
                x: Math.random() * W,
                y: Math.pow(Math.random(), 1.4) * H * 0.88,
                r: flare ? rand(1.0, 1.7) : rand(0.4, 1.15),
                base: flare ? rand(0.34, 0.6) : rand(0.18, 0.55),
                speed: rand(0.0007, 0.0021),
                phase: Math.random() * TAU,
                flare,
                tint: Math.random() < 0.2 ? '242,228,190' : '208,225,255',
            });
        }

        // 月尘：向上升起的光点，偏向左侧月灵
        motes = [];
        for (let i = 0; i < 28; i++) {
            motes.push({
                baseX: Math.pow(Math.random(), 1.45) * W * 0.72,
                y: Math.random() * H,
                r: rand(0.7, 2.1),
                vy: rand(0.08, 0.32),
                sway: rand(6, 26),
                phase: Math.random() * TAU,
                alpha: rand(0.18, 0.5),
                gold: Math.random() < 0.26,
            });
        }

        shootingStars = [];
        nextShootAt = 2600 + Math.random() * 4200;
    }

    function updateShootingStars(dt, time) {
        if (time > nextShootAt && shootingStars.length < 2) {
            const leftToRight = Math.random() < 0.22;
            shootingStars.push({
                x: leftToRight ? W * rand(0.12, 0.38) : W * rand(0.5, 0.94),
                y: H * rand(0.04, 0.2),
                vx: (leftToRight ? 1 : -1) * rand(4.4, 8.2),
                vy: rand(2.0, 3.8),
                life: 1,
                decay: rand(0.011, 0.017),
                len: rand(9, 17),
            });
            nextShootAt = time + rand(4200, 9200);
        }

        for (let i = shootingStars.length - 1; i >= 0; i--) {
            const star = shootingStars[i];
            star.x += star.vx * dt;
            star.y += star.vy * dt;
            star.life -= star.decay * dt;
            if (star.life <= 0 || star.x < -120 || star.x > W + 120 || star.y > H + 80) {
                shootingStars.splice(i, 1);
            }
        }
    }

    function drawShootingStars(ctx) {
        for (const star of shootingStars) {
            const tx = star.x - star.vx * star.len;
            const ty = star.y - star.vy * star.len;
            const grad = ctx.createLinearGradient(star.x, star.y, tx, ty);
            grad.addColorStop(0, `rgba(240,246,255,${star.life * 0.82})`);
            grad.addColorStop(0.28, `rgba(198,218,255,${star.life * 0.3})`);
            grad.addColorStop(1, 'rgba(180,205,255,0)');
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.35;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(star.x, star.y);
            ctx.lineTo(tx, ty);
            ctx.stroke();

            ctx.fillStyle = `rgba(250,252,255,${star.life * 0.9})`;
            ctx.beginPath();
            ctx.arc(star.x, star.y, 1.45, 0, TAU);
            ctx.fill();
        }
    }

    function drawMotes(ctx, dt, time) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const mote of motes) {
            mote.y -= mote.vy * dt;
            if (mote.y < -16) {
                mote.y = H + 16;
                mote.baseX = Math.pow(Math.random(), 1.45) * W * 0.72;
            }
            const x = mote.baseX + Math.sin(time * 0.00045 + mote.phase) * mote.sway;
            const breathe = 0.62 + 0.38 * Math.sin(time * 0.0011 + mote.phase);
            const sprite = mote.gold ? sprites.goldMote : sprites.blueMote;
            const size = mote.r * 12;
            ctx.globalAlpha = mote.alpha * breathe;
            ctx.drawImage(sprite, x - size / 2, mote.y - size / 2, size, size);
        }
        ctx.restore();
    }

    function draw(ctx, w, h, time) {
        if (!staticLayer || w !== W || h !== H) {
            buildScene(w, h);
        }

        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(staticLayer, 0, 0);

        // 月轮呼吸光
        if (moon) {
            const pulse = reduceMotion ? 0.9 : 0.72 + 0.28 * Math.sin(time * 0.00046);
            const glow = ctx.createRadialGradient(
                moon.x, moon.y, moon.r * 0.6,
                moon.x, moon.y, moon.r * 5.6
            );
            glow.addColorStop(0, `rgba(196,216,255,${0.1 * pulse})`);
            glow.addColorStop(0.5, `rgba(150,178,242,${0.035 * pulse})`);
            glow.addColorStop(1, 'rgba(150,178,242,0)');
            ctx.fillStyle = glow;
            ctx.fillRect(
                moon.x - moon.r * 5.6, moon.y - moon.r * 5.6,
                moon.r * 11.2, moon.r * 11.2
            );
        }

        if (reduceMotion) {
            return;
        }

        const dt = lastTime ? Math.min(2.6, Math.max(0, (time - lastTime) / 16.667)) : 1;
        lastTime = time;

        // 漂浮的星云薄雾，让背景缓慢流动
        const driftX = w * 0.32 + Math.sin(time * 0.00005) * w * 0.035;
        const driftY = h * 0.4 + Math.cos(time * 0.000043) * h * 0.028;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const drift = ctx.createRadialGradient(driftX, driftY, 0, driftX, driftY, Math.max(w, h) * 0.3);
        drift.addColorStop(0, 'rgba(74,96,186,0.03)');
        drift.addColorStop(1, 'rgba(74,96,186,0)');
        ctx.fillStyle = drift;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();

        // 呼吸星
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const star of twinkles) {
            const tw = 0.5 + 0.5 * Math.sin(time * star.speed + star.phase);
            const alpha = star.base * (0.36 + 0.64 * tw);
            if (star.flare) {
                const sprite = star.tint === '242,228,190' ? sprites.goldFlare : sprites.blueFlare;
                const size = star.r * 9.5;
                ctx.globalAlpha = alpha;
                ctx.drawImage(sprite, star.x - size / 2, star.y - size / 2, size, size);
            } else {
                ctx.globalAlpha = 1;
                ctx.fillStyle = `rgba(${star.tint},${alpha})`;
                ctx.beginPath();
                ctx.arc(star.x, star.y, star.r, 0, TAU);
                ctx.fill();
            }
        }
        ctx.restore();

        drawMotes(ctx, dt, time);
        updateShootingStars(dt, time);
        drawShootingStars(ctx);
    }

    return { build, draw, prebuild };
})();
