/* ================================================================
   bg/blackhole.js —— 「宇宙黑洞」主题背景渲染器
   底部超大质量黑洞 + 引力透镜光子环 + 倾斜吸积盘 + 深空星云

   性能策略：
   - 星云 / 远景星场 / 黑洞本体 / 吸积盘柔光 全部预渲染到离屏 canvas
   - 主循环只做离屏 blit + 预计算轨道粒子，不逐帧创建渐变
   - 未选中该主题时不构建任何离屏层，避免拖慢首屏
   ================================================================ */
'use strict';

const BlackHoleBG = (() => {
    const TAU = Math.PI * 2;

    // 内圈白热 → 中圈琥珀 → 外圈余烬
    const DISK_COLORS = [
        { head: '255, 236, 214', line: '255, 206, 158' },
        { head: '255, 186, 116', line: '255, 156, 82' },
        { head: '255, 124, 66',  line: '238, 96, 44'  },
    ];

    let layout = null;       // { W, H, cx, cy, R, rx, ry, tilt }
    let layersReady = false;
    let active = false;      // 当前是否为激活主题（避免未展示时重建离屏层）

    let bgLayer = null;      // 静态深空（星云 + 远景星场）
    let holeLayer = null;    // 黑洞本体（阴影 + 光子环 + 透镜弧）
    let holeRect = null;
    let diskHaze = null;     // 吸积盘柔光带
    let stars = [];          // 动态闪烁星
    let disk = [];           // 吸积盘轨道粒子
    let embers = [];         // 逃逸光尘
    let sprites = [];        // 缓存的辉光贴图

    let lastTime = 0;

    // ---------- 小工具 ----------
    function makeCanvas(w, h) {
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.floor(w));
        c.height = Math.max(1, Math.floor(h));
        return c;
    }

    function makeGlowSprite(rgb) {
        const size = 64;
        const c = makeCanvas(size, size);
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
        grad.addColorStop(0.18, `rgba(${rgb}, 0.95)`);
        grad.addColorStop(0.48, `rgba(${rgb}, 0.32)`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        g.fillStyle = grad;
        g.fillRect(0, 0, size, size);
        return c;
    }

    // ---------- 布局：黑洞贴着底部，时钟浮在上方 ----------
    function makeLayout(W, H) {
        const portrait = W < 720;
        const R = portrait
            ? Math.min(W * 0.55, H * 0.24)
            : Math.min(W * 0.24, H * 0.25);

        return {
            W,
            H,
            portrait,
            R,
            cx: W * 0.5,
            cy: H * 0.94,
            rx: R * (portrait ? 2.55 : 2.4),
            ry: R * 0.58,
            tilt: -0.06,
        };
    }

    // ================================================================
    //  静态深空层
    // ================================================================
    function buildSky(W, H) {
        const c = makeCanvas(W, H);
        const g = c.getContext('2d');

        const base = g.createLinearGradient(0, 0, 0, H);
        base.addColorStop(0, '#030309');
        base.addColorStop(0.45, '#05040d');
        base.addColorStop(0.78, '#0a0611');
        base.addColorStop(1, '#0d060b');
        g.fillStyle = base;
        g.fillRect(0, 0, W, H);

        // ---- 星云瘴气 ----
        const clouds = [
            { x: 0.20, y: 0.24, r: 0.52, c: '58, 84, 170', a: 0.110 },
            { x: 0.80, y: 0.16, r: 0.42, c: '132, 70, 168', a: 0.085 },
            { x: 0.62, y: 0.54, r: 0.50, c: '190, 82, 90', a: 0.045 },
            { x: 0.14, y: 0.68, r: 0.42, c: '42, 92, 120', a: 0.050 },
            { x: 0.50, y: 0.88, r: 0.62, c: '255, 128, 54', a: 0.075 },
        ];
        for (const n of clouds) {
            const rad = Math.max(W, H) * n.r;
            const grad = g.createRadialGradient(W * n.x, H * n.y, 0, W * n.x, H * n.y, rad);
            grad.addColorStop(0, `rgba(${n.c}, ${n.a})`);
            grad.addColorStop(0.45, `rgba(${n.c}, ${n.a * 0.38})`);
            grad.addColorStop(1, `rgba(${n.c}, 0)`);
            g.fillStyle = grad;
            g.fillRect(0, 0, W, H);
        }

        // ---- 极淡银河带 ----
        g.save();
        g.translate(W * 0.46, H * 0.30);
        g.rotate(-0.55);
        const bandH = H * 0.075;
        const band = g.createLinearGradient(0, -bandH, 0, bandH);
        band.addColorStop(0, 'rgba(90, 110, 190, 0)');
        band.addColorStop(0.5, 'rgba(120, 140, 220, 0.035)');
        band.addColorStop(1, 'rgba(90, 110, 190, 0)');
        g.fillStyle = band;
        g.fillRect(-W * 0.85, -bandH, W * 1.7, bandH * 2);
        g.restore();

        // ---- 远景暗星 ----
        const count = Math.max(90, Math.min(340, Math.floor(W * H / 5600)));
        for (let i = 0; i < count; i++) {
            const x = Math.random() * W;
            const y = Math.random() * H;
            const r = Math.random() * 1.2 + 0.25;
            const a = Math.random() * 0.55 + 0.12;
            const warm = Math.random() < 0.18;
            g.beginPath();
            g.arc(x, y, r, 0, TAU);
            g.fillStyle = warm
                ? `rgba(255, 225, 195, ${a})`
                : `rgba(205, 222, 255, ${a})`;
            g.fill();
        }

        // ---- 亮星 + 十字光芒 ----
        for (let i = 0; i < 12; i++) {
            const x = Math.random() * W;
            const y = Math.random() * H * 0.72;
            const r = 1.2 + Math.random() * 1.6;
            const a = 0.5 + Math.random() * 0.4;

            const glow = g.createRadialGradient(x, y, 0, x, y, r * 6);
            glow.addColorStop(0, `rgba(220, 235, 255, ${a * 0.5})`);
            glow.addColorStop(1, 'rgba(220, 235, 255, 0)');
            g.fillStyle = glow;
            g.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);

            g.beginPath();
            g.arc(x, y, r, 0, TAU);
            g.fillStyle = `rgba(240, 247, 255, ${a})`;
            g.fill();

            g.strokeStyle = `rgba(220, 235, 255, ${a * 0.45})`;
            g.lineWidth = 0.7;
            g.beginPath();
            g.moveTo(x - r * 3.4, y);
            g.lineTo(x + r * 3.4, y);
            g.moveTo(x, y - r * 3.4);
            g.lineTo(x, y + r * 3.4);
            g.stroke();
        }

        // ---- 远方星系 ----
        g.save();
        g.translate(W * 0.78, H * 0.20);
        g.rotate(-0.5);
        g.scale(1, 0.32);
        const gr = W * 0.10;
        const galaxy = g.createRadialGradient(0, 0, 0, 0, 0, gr);
        galaxy.addColorStop(0, 'rgba(220, 205, 255, 0.20)');
        galaxy.addColorStop(0.18, 'rgba(180, 170, 255, 0.12)');
        galaxy.addColorStop(0.5, 'rgba(140, 130, 220, 0.045)');
        galaxy.addColorStop(1, 'rgba(140, 130, 220, 0)');
        g.fillStyle = galaxy;
        g.beginPath();
        g.arc(0, 0, gr, 0, TAU);
        g.fill();
        g.beginPath();
        g.arc(0, 0, gr * 0.12, 0, TAU);
        g.fillStyle = 'rgba(245, 240, 255, 0.35)';
        g.fill();
        g.restore();

        bgLayer = c;
    }

    // ================================================================
    //  黑洞本体层（阴影 / 光子环 / 透镜弧）
    // ================================================================
    function buildHole(W, H) {
        const { cx, cy, R, tilt } = layout;
        const pad = R * 2.35;
        const left = Math.max(0, Math.floor(cx - pad));
        const top = Math.max(0, Math.floor(cy - pad));
        const right = Math.min(W, Math.ceil(cx + pad));
        const bottom = Math.min(H, Math.ceil(cy + pad));
        const w = Math.max(1, right - left);
        const h = Math.max(1, bottom - top);

        const c = makeCanvas(w, h);
        const g = c.getContext('2d');
        const x = cx - left;
        const y = cy - top;

        // ---- 引力透镜外晕 ----
        const halo = g.createRadialGradient(x, y, R * 0.85, x, y, pad);
        halo.addColorStop(0, 'rgba(255, 150, 78, 0.20)');
        halo.addColorStop(0.22, 'rgba(255, 118, 62, 0.10)');
        halo.addColorStop(0.5, 'rgba(150, 88, 150, 0.04)');
        halo.addColorStop(1, 'rgba(80, 60, 140, 0)');
        g.fillStyle = halo;
        g.fillRect(0, 0, w, h);

        // ---- 被引力弯折到阴影上方的远侧吸积盘 ----
        g.save();
        g.translate(x, y);
        g.rotate(tilt);
        g.globalCompositeOperation = 'lighter';

        g.beginPath();
        g.ellipse(0, 0, R * 1.62, R * 1.34, 0, Math.PI * 1.04, Math.PI * 1.96);
        g.strokeStyle = 'rgba(255, 156, 92, 0.18)';
        g.lineWidth = R * 0.055;
        g.stroke();

        g.beginPath();
        g.ellipse(0, 0, R * 1.32, R * 1.20, 0, Math.PI * 1.06, Math.PI * 1.94);
        g.strokeStyle = 'rgba(255, 190, 132, 0.46)';
        g.lineWidth = R * 0.024;
        g.shadowColor = 'rgba(255, 150, 80, 0.60)';
        g.shadowBlur = R * 0.11;
        g.stroke();

        g.beginPath();
        g.ellipse(0, 0, R * 1.14, R * 1.10, 0, Math.PI * 1.08, Math.PI * 1.92);
        g.strokeStyle = 'rgba(255, 236, 210, 0.52)';
        g.lineWidth = Math.max(1, R * 0.009);
        g.stroke();
        g.restore();

        // ---- 事件视界阴影 ----
        g.beginPath();
        g.arc(x, y, R, 0, TAU);
        g.fillStyle = '#000';
        g.fill();

        // ---- 黑洞边缘的暖色内盘辉光 ----
        const rim = g.createRadialGradient(x, y, R * 0.98, x, y, R * 1.42);
        rim.addColorStop(0, 'rgba(255, 170, 100, 0)');
        rim.addColorStop(0.10, 'rgba(255, 200, 150, 0.10)');
        rim.addColorStop(0.26, 'rgba(255, 170, 100, 0.17)');
        rim.addColorStop(0.55, 'rgba(255, 120, 60, 0.055)');
        rim.addColorStop(1, 'rgba(255, 100, 50, 0)');
        g.fillStyle = rim;
        g.beginPath();
        g.arc(x, y, R * 1.42, 0, TAU);
        g.fill();

        // 左侧（迎面侧）更宽更亮的盘缘
        g.save();
        g.beginPath();
        g.arc(x, y, R * 1.13, Math.PI * 0.48, Math.PI * 1.52);
        g.strokeStyle = 'rgba(255, 205, 155, 0.24)';
        g.lineWidth = R * 0.11;
        g.shadowColor = 'rgba(255, 150, 80, 0.75)';
        g.shadowBlur = R * 0.18;
        g.stroke();
        g.restore();

        // ---- 光子环（内暗外亮，左侧多普勒增亮）----
        const ring = g.createRadialGradient(x, y, R * 0.95, x, y, R * 1.13);
        ring.addColorStop(0, 'rgba(0, 0, 0, 0)');
        ring.addColorStop(0.34, 'rgba(255, 136, 60, 0.10)');
        ring.addColorStop(0.62, 'rgba(255, 190, 120, 0.75)');
        ring.addColorStop(0.72, 'rgba(255, 244, 225, 0.95)');
        ring.addColorStop(0.82, 'rgba(255, 170, 90, 0.34)');
        ring.addColorStop(1, 'rgba(255, 100, 40, 0)');
        g.fillStyle = ring;
        g.beginPath();
        g.arc(x, y, R * 1.13, 0, TAU);
        g.fill();

        g.save();
        g.beginPath();
        g.arc(x, y, R * 1.035, Math.PI * 0.55, Math.PI * 1.45);
        g.strokeStyle = 'rgba(255, 245, 230, 0.85)';
        g.lineWidth = Math.max(1.2, R * 0.011);
        g.shadowColor = 'rgba(255, 180, 110, 0.9)';
        g.shadowBlur = R * 0.12;
        g.stroke();

        g.beginPath();
        g.arc(x, y, R * 1.03, -Math.PI * 0.45, Math.PI * 0.45);
        g.strokeStyle = 'rgba(255, 186, 124, 0.35)';
        g.lineWidth = Math.max(1, R * 0.007);
        g.shadowBlur = R * 0.06;
        g.stroke();
        g.restore();

        // ---- 时空拖曳的极淡椭圆 ----
        g.save();
        g.translate(x, y);
        g.rotate(tilt);
        g.beginPath();
        g.ellipse(0, 0, R * 1.46, R * 0.80, 0, 0, TAU);
        g.strokeStyle = 'rgba(190, 150, 255, 0.07)';
        g.lineWidth = 1;
        g.stroke();
        g.restore();

        holeLayer = c;
        holeRect = { x: left, y: top };
    }

    // ================================================================
    //  吸积盘柔光层：让盘面不是纯粒子，而是有连续辉光
    // ================================================================
    function buildDiskHaze(W, H) {
        const { cx, cy, rx, ry, tilt } = layout;
        const padX = rx * 2.7;
        const padY = ry * 3.2;
        const left = Math.max(0, Math.floor(cx - padX));
        const right = Math.min(W, Math.ceil(cx + padX));
        const top = Math.max(0, Math.floor(cy - padY));
        const bottom = Math.min(H, Math.ceil(cy + padY));
        const w = Math.max(1, right - left);
        const h = Math.max(1, bottom - top);

        const c = makeCanvas(w, h);
        const g = c.getContext('2d');
        const x = cx - left;
        const y = cy - top;

        g.save();
        g.translate(x, y);
        g.rotate(tilt);
        g.scale(1, ry / rx);

        const maxR = rx * 2.7;
        const grad = g.createRadialGradient(0, 0, maxR * 0.40, 0, 0, maxR);
        grad.addColorStop(0, 'rgba(255, 150, 80, 0)');
        grad.addColorStop(0.40, 'rgba(255, 150, 80, 0)');
        grad.addColorStop(0.45, 'rgba(255, 190, 130, 0.035)');
        grad.addColorStop(0.47, 'rgba(255, 220, 180, 0.14)');
        grad.addColorStop(0.50, 'rgba(255, 185, 120, 0.24)');
        grad.addColorStop(0.55, 'rgba(255, 160, 92, 0.20)');
        grad.addColorStop(0.63, 'rgba(255, 135, 70, 0.13)');
        grad.addColorStop(0.74, 'rgba(255, 110, 55, 0.07)');
        grad.addColorStop(0.86, 'rgba(255, 90, 45, 0.025)');
        grad.addColorStop(1, 'rgba(255, 90, 40, 0)');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(0, 0, maxR, 0, TAU);
        g.fill();

        const inner = g.createRadialGradient(0, 0, maxR * 0.44, 0, 0, maxR * 0.80);
        inner.addColorStop(0, 'rgba(255, 220, 180, 0)');
        inner.addColorStop(0.36, 'rgba(255, 220, 185, 0.07)');
        inner.addColorStop(0.46, 'rgba(255, 210, 160, 0.22)');
        inner.addColorStop(0.58, 'rgba(255, 180, 110, 0.12)');
        inner.addColorStop(0.78, 'rgba(255, 150, 80, 0.05)');
        inner.addColorStop(1, 'rgba(255, 150, 80, 0)');
        g.fillStyle = inner;
        g.beginPath();
        g.arc(0, 0, maxR * 0.80, 0, TAU);
        g.fill();

        // 多普勒增亮：左侧迎面更亮，与粒子方向保持一致
        g.globalCompositeOperation = 'source-atop';
        const beam = g.createLinearGradient(-maxR, 0, maxR, 0);
        beam.addColorStop(0, 'rgba(255, 228, 192, 0.30)');
        beam.addColorStop(0.38, 'rgba(255, 195, 140, 0.10)');
        beam.addColorStop(0.62, 'rgba(255, 110, 60, 0)');
        beam.addColorStop(1, 'rgba(255, 90, 50, 0)');
        g.fillStyle = beam;
        g.fillRect(-maxR, -maxR, maxR * 2, maxR * 2);
        g.restore();

        diskHaze = { canvas: c, x: left, y: top };
    }

    // ================================================================
    //  动态星 / 吸积盘粒子 / 光尘
    // ================================================================
    function buildStars(W, H) {
        stars = [];
        const count = W < 720 ? 40 : 64;
        for (let i = 0; i < count; i++) {
            stars.push({
                x: Math.random() * W,
                y: Math.random() * H * 0.78,
                r: Math.random() * 1.15 + 0.35,
                a: Math.random() * 0.5 + 0.12,
                speed: 0.0004 + Math.random() * 0.0012,
                phase: Math.random() * TAU,
                warm: Math.random() < 0.18,
            });
        }
    }

    function buildDisk(W, H) {
        const { R } = layout;
        const scale = Math.max(0.7, R / 285);
        const area = W * H;
        const count = area > 2400000 ? 190 : area > 900000 ? 150 : 110;

        disk = [];
        for (let i = 0; i < count; i++) {
            const t = 1.26 + Math.pow(Math.random(), 0.72) * 1.02;
            const hot = 1 - (t - 1.26) / 1.02;
            disk.push({
                t,
                theta: Math.random() * TAU,
                speed: (0.00018 + 0.00034 / t) * (0.86 + Math.random() * 0.26),
                size: (1.0 + Math.random() * 2.6) * scale,
                alpha: 0.24 + Math.random() * 0.58,
                kind: hot > 0.66 ? 0 : hot > 0.30 ? 1 : 2,
                streak: (18 + Math.random() * 34) * scale,
                phase: Math.random() * TAU,
            });
        }

        // 更亮的高光结
        for (let i = 0; i < 15; i++) {
            const t = 1.28 + Math.random() * 0.95;
            disk.push({
                t,
                theta: Math.random() * TAU,
                speed: (0.00018 + 0.00034 / t) * (0.9 + Math.random() * 0.2),
                size: (2.4 + Math.random() * 2.0) * scale,
                alpha: 0.65 + Math.random() * 0.30,
                kind: Math.random() < 0.5 ? 0 : 1,
                streak: (40 + Math.random() * 60) * scale,
                phase: Math.random() * TAU,
            });
        }
    }

    function buildEmbers(W, H) {
        embers = [];
        const count = W < 720 ? 10 : 18;
        for (let i = 0; i < count; i++) {
            embers.push({ life: 0 });
            resetEmber(embers[i], true);
        }
    }

    function resetEmber(e, randomLife) {
        const { cx, cy, R, rx, ry, W } = layout;
        const side = Math.random() < 0.5 ? -1 : 1;
        const maxDist = Math.min(rx * 0.85, W * 0.46);
        const minDist = Math.min(R * 1.18, maxDist);
        e.x = cx + side * (minDist + Math.random() * Math.max(0, maxDist - minDist));
        e.y = cy + (Math.random() - 0.5) * ry * 1.1;
        e.vx = (Math.random() - 0.5) * 0.010;
        e.vy = -(0.008 + Math.random() * 0.020);
        e.r = 0.5 + Math.random() * 1.3;
        e.life = randomLife ? Math.random() : 1;
    }

    // ---------- 组装离屏层（延迟到首次使用时）----------
    function ensureLayers() {
        if (layersReady || !layout) return;
        const { W, H } = layout;
        sprites = DISK_COLORS.map(c => makeGlowSprite(c.head));
        buildSky(W, H);
        buildStars(W, H);
        buildHole(W, H);
        buildDiskHaze(W, H);
        buildDisk(W, H);
        buildEmbers(W, H);
        layersReady = true;
    }

    // ================================================================
    //  绘制
    // ================================================================
    function build(W, H) {
        W = Math.max(1, W);
        H = Math.max(1, H);
        const rebuild = active && layersReady;
        layout = makeLayout(W, H);
        layersReady = false;
        lastTime = 0;
        // 正在展示：resize 时同步重建，避免闪一帧空白
        // 未展示：只更新布局，等切回主题时再按新尺寸构建
        if (rebuild) ensureLayers();
    }

    // 切入主题时预构建，避免第一帧卡顿
    function onEnter() {
        active = true;
        ensureLayers();
    }

    function onLeave() {
        active = false;
    }

    function drawTwinkle(ctx, time) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const s of stars) {
            const tw = 0.5 + 0.5 * Math.sin(time * s.speed + s.phase);
            const a = s.a * tw;
            if (a < 0.02) continue;
            ctx.globalAlpha = a;
            ctx.fillStyle = s.warm ? 'rgb(255, 225, 190)' : 'rgb(210, 228, 255)';
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, TAU);
            ctx.fill();
        }
        ctx.restore();
    }

    function drawHaze(ctx, near) {
        if (!diskHaze) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        if (near) {
            ctx.beginPath();
            ctx.rect(0, layout.cy, layout.W, layout.H - layout.cy);
            ctx.clip();
        }
        ctx.globalAlpha = near ? 1.0 : 0.85;
        ctx.drawImage(diskHaze.canvas, diskHaze.x, diskHaze.y);
        ctx.restore();
    }

    function updateDisk(dt) {
        const { cx, cy, rx, ry, tilt } = layout;
        const cosT = Math.cos(tilt);
        const sinT = Math.sin(tilt);

        for (const p of disk) {
            p.theta = (p.theta + p.speed * dt) % TAU;
            const c = Math.cos(p.theta);
            const s = Math.sin(p.theta);
            const ex = c * rx * p.t;
            const ey = s * ry * p.t;

            p.x = cx + ex * cosT - ey * sinT;
            p.y = cy + ex * sinT + ey * cosT;
            p.sin = s;

            const tx = -s * rx * p.t;
            const ty = c * ry * p.t;
            const len = Math.hypot(tx, ty) || 1;
            p.tx = (tx * cosT - ty * sinT) / len;
            p.ty = (tx * sinT + ty * cosT) / len;

            // 多普勒增亮：左半边迎面更亮
            p.beam = 0.52 + 0.48 * (0.5 - 0.5 * c);
        }
    }

    function drawDisk(ctx, near, time) {
        if (!disk.length) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';

        for (const p of disk) {
            const isNear = p.sin >= 0;
            if (isNear !== near) continue;

            const tw = 0.85 + 0.15 * Math.sin(time * 0.0015 + p.phase);
            const depth = near ? 1 : 0.62;
            const alpha = Math.min(1, p.alpha * p.beam * depth * tw);
            if (alpha < 0.02) continue;

            const color = DISK_COLORS[p.kind];
            const streak = p.streak * (0.72 + p.t * 0.24);

            ctx.globalAlpha = alpha * 0.78;
            ctx.strokeStyle = `rgb(${color.line})`;
            ctx.lineWidth = Math.max(0.8, p.size * 0.72);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.tx * streak, p.y - p.ty * streak);
            ctx.stroke();

            const hs = p.size * (near ? 6.2 : 4.8);
            ctx.globalAlpha = alpha;
            ctx.drawImage(sprites[p.kind], p.x - hs, p.y - hs, hs * 2, hs * 2);
        }
        ctx.restore();
    }

    function drawEmbers(ctx, dt) {
        if (!embers.length) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgb(255, 185, 120)';

        for (const e of embers) {
            e.x += e.vx * dt;
            e.y += e.vy * dt;
            e.life -= 0.00018 * dt;

            if (e.life <= 0 || e.y < -24) resetEmber(e, false);

            const a = Math.min(1, e.life * 1.6) * 0.55;
            if (a <= 0) continue;

            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.arc(e.x, e.y, e.r, 0, TAU);
            ctx.fill();
        }
        ctx.restore();
    }

    function draw(ctx, W, H, time) {
        if (!layout || layout.W !== W || layout.H !== H) build(W, H);
        ensureLayers();

        if (!lastTime) {
            lastTime = time;
        }
        let dt = time - lastTime;
        lastTime = time;
        if (dt <= 0) dt = 0;
        if (dt > 48) dt = 16; // 切回主题/掉帧时不跳变

        // 1) 静态深空
        ctx.drawImage(bgLayer, 0, 0, W, H);

        // 2) 闪烁星
        drawTwinkle(ctx, time);

        // 3) 吸积盘柔光（整层在黑洞后）
        drawHaze(ctx, false);

        // 4) 更新一次，分远/近两遍绘制
        updateDisk(dt);
        drawDisk(ctx, false, time);

        // 5) 黑洞本体
        if (holeLayer && holeRect) {
            ctx.drawImage(holeLayer, holeRect.x, holeRect.y);
        }

        // 6) 近侧吸积盘（穿过阴影前方）
        drawHaze(ctx, true);
        drawDisk(ctx, true, time);

        // 7) 逃逸光尘
        drawEmbers(ctx, dt);
    }

    return { build, draw, onEnter, onLeave };
})();
