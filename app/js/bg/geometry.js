/* ================================================================
   bg/geometry.js —— 动态几何背景渲染器
   层级：点阵 → 中央同心圆 → 实心几何体 → 粒子连线
   ================================================================ */
'use strict';

const GeometryBG = (() => {
    let dots = [];       // 背景点阵
    let shapes = [];     // 实心几何体
    let floaters = [];   // 浮动粒子
    let rings = [];      // 中央同心圆

    // 色调池
    const PALETTE = [
        { r: 107, g: 140, b: 199 },   // 冷蓝
        { r: 139, g: 127, b: 212 },   // 紫罗兰
        { r: 95,  g: 184, b: 184 },   // 青
        { r: 160, g: 184, b: 240 },   // 淡蓝
        { r: 180, g: 130, b: 200 },   // 淡紫
        { r: 130, g: 170, b: 220 },   // 蓝灰
    ];
    const SIDES_LIST = [3, 4, 5, 6, 8];

    function build(W, H) {
        // ---- 1) 点阵（交错）----
        dots = [];
        const spacing = 60;
        const cols = Math.ceil(W / spacing) + 2;
        const rows = Math.ceil(H / spacing * 1.16) + 2;
        for (let i = 0; i < cols; i++) {
            for (let j = 0; j < rows; j++) {
                dots.push({
                    x: i * spacing + (j % 2 ? spacing * 0.5 : 0),
                    y: j * spacing * 0.86,
                    ph: Math.random() * Math.PI * 2,
                });
            }
        }

        // ---- 2) 实心几何体 ----
        shapes = [];
        const shapeCount = Math.max(8, Math.min(14, Math.floor(W * H / 170000)));
        for (let i = 0; i < shapeCount; i++) {
            const pal = PALETTE[i % PALETTE.length];
            const size = 40 + Math.random() * 95;
            const speed = 0.18 + Math.random() * 0.45;
            const ang = Math.random() * Math.PI * 2;

            shapes.push({
                x: Math.random() * W,
                y: Math.random() * H,
                vx: Math.cos(ang) * speed,
                vy: Math.sin(ang) * speed,
                rot: Math.random() * Math.PI * 2,
                rotSpd: (Math.random() - 0.5) * 0.010,
                sides: SIDES_LIST[i % SIDES_LIST.length],
                size: size,
                r: pal.r, g: pal.g, b: pal.b,
                alpha: 0.07 + Math.random() * 0.10,
                breathePh: Math.random() * Math.PI * 2,
                breatheSpd: 0.0006 + Math.random() * 0.0009,
                wobblePh: Math.random() * Math.PI * 2,
                wobbleAmp: 0.12 + Math.random() * 0.28,
            });
        }

        // ---- 3) 浮动粒子 ----
        floaters = [];
        const fCount = Math.min(60, Math.floor(W * H / 20000));
        for (let i = 0; i < fCount; i++) {
            floaters.push({
                x: Math.random() * W,
                y: Math.random() * H,
                vx: (Math.random() - 0.5) * 0.35,
                vy: (Math.random() - 0.5) * 0.35,
                r: 0.9 + Math.random() * 1.0,
                a: 0.35 + Math.random() * 0.4,
                ph: Math.random() * Math.PI * 2,
            });
        }

        // ---- 4) 中央同心圆 ----
        rings = [];
        for (let i = 0; i < 3; i++) {
            rings.push({
                ratio: 0.34 + i * 0.13,
                ph: Math.random() * Math.PI * 2,
                spd: 0.0004 + Math.random() * 0.0005,
            });
        }
    }

    function draw(ctx, W, H, time) {
        // ---- 1) 背景径向渐变 ----
        const bgGrad = ctx.createRadialGradient(
            W * 0.5, H * 0.5, 0,
            W * 0.5, H * 0.5, Math.max(W, H) * 0.85
        );
        bgGrad.addColorStop(0, '#0f0f1a');
        bgGrad.addColorStop(1, '#07070d');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // ---- 2) 点阵（呼吸波动）----
        for (const d of dots) {
            const wave = Math.sin(
                time * 0.0006 +
                d.x * 0.009 +
                d.y * 0.011 +
                d.ph
            ) * 0.5 + 0.5;

            const alpha = 0.05 + wave * 0.18;
            const r = 0.9 + wave * 0.8;

            ctx.beginPath();
            ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(107, 140, 199, ${alpha})`;
            ctx.fill();
        }

        // ---- 3) 中央同心圆环 ----
        const cx = W * 0.5;
        const cy = H * 0.5;
        for (let i = 0; i < rings.length; i++) {
            const ring = rings[i];
            const rr = Math.min(W, H) * ring.ratio;
            const a = 0.025 + 0.018 * Math.sin(time * ring.spd + ring.ph);

            ctx.beginPath();
            ctx.arc(cx, cy, rr, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(107, 140, 199, ${a})`;
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        // ---- 4) 实心几何体（光效叠加）----
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        for (const s of shapes) {
            // 位置更新：匀速 + 正弦扰动
            s.x += s.vx + Math.sin(time * 0.0006 + s.wobblePh) * s.wobbleAmp;
            s.y += s.vy + Math.cos(time * 0.0007 + s.wobblePh) * s.wobbleAmp;
            s.rot += s.rotSpd;

            // 边界回绕
            const pad = s.size * 1.5;
            if (s.x < -pad) s.x = W + pad;
            if (s.x > W + pad) s.x = -pad;
            if (s.y < -pad) s.y = H + pad;
            if (s.y > H + pad) s.y = -pad;

            // 呼吸缩放
            const breathe = 1 + 0.18 * Math.sin(time * s.breatheSpd + s.breathePh);
            const r = s.size * breathe;

            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.rot);

            // --- 主多边形路径 ---
            ctx.beginPath();
            for (let i = 0; i < s.sides; i++) {
                const a = (i / s.sides) * Math.PI * 2 - Math.PI / 2;
                const x = Math.cos(a) * r;
                const y = Math.sin(a) * r;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();

            // 径向渐变实心填充
            const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
            grad.addColorStop(0,    `rgba(${s.r}, ${s.g}, ${s.b}, ${s.alpha * 1.8})`);
            grad.addColorStop(0.55, `rgba(${s.r}, ${s.g}, ${s.b}, ${s.alpha * 0.85})`);
            grad.addColorStop(1,    `rgba(${s.r}, ${s.g}, ${s.b}, 0)`);
            ctx.fillStyle = grad;
            ctx.fill();

            // 内部实心小多边形（密度更高的核心）
            const innerR = r * 0.42;
            ctx.beginPath();
            for (let i = 0; i < s.sides; i++) {
                const a = (i / s.sides) * Math.PI * 2 - Math.PI / 2;
                const x = Math.cos(a) * innerR;
                const y = Math.sin(a) * innerR;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fillStyle = `rgba(${s.r}, ${s.g}, ${s.b}, ${s.alpha * 2.4})`;
            ctx.fill();

            // 轮廓线
            ctx.strokeStyle = `rgba(${s.r}, ${s.g}, ${s.b}, ${s.alpha * 2.2})`;
            ctx.lineWidth = 1.1;
            ctx.stroke();

            // 顶点光点
            for (let i = 0; i < s.sides; i++) {
                const a = (i / s.sides) * Math.PI * 2 - Math.PI / 2;
                const x = Math.cos(a) * r;
                const y = Math.sin(a) * r;

                ctx.beginPath();
                ctx.arc(x, y, 2.0, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(${s.r}, ${s.g}, ${s.b}, ${Math.min(1, s.alpha * 4)})`;
                ctx.fill();
            }

            ctx.restore();
        }

        // ---- 5) 浮动粒子 + 邻近连线 ----
        for (const f of floaters) {
            f.x += f.vx;
            f.y += f.vy;
            if (f.x < 0) { f.x = 0; f.vx *= -1; }
            if (f.x > W) { f.x = W; f.vx *= -1; }
            if (f.y < 0) { f.y = 0; f.vy *= -1; }
            if (f.y > H) { f.y = H; f.vy *= -1; }
        }

        const LINK_DIST = 150;
        const LINK_DIST2 = LINK_DIST * LINK_DIST;

        ctx.lineWidth = 0.7;
        for (let i = 0; i < floaters.length; i++) {
            const a = floaters[i];
            for (let j = i + 1; j < floaters.length; j++) {
                const b = floaters[j];
                const dx = a.x - b.x;
                const dy = a.y - b.y;
                const d2 = dx * dx + dy * dy;
                if (d2 > LINK_DIST2) continue;

                const t = 1 - Math.sqrt(d2) / LINK_DIST;
                const alpha = t * t * 0.30;

                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.strokeStyle = `rgba(107, 140, 199, ${alpha})`;
                ctx.stroke();
            }
        }

        // 粒子本体（带外发光）
        for (const f of floaters) {
            const flick = 0.55 + 0.45 * Math.sin(time * 0.0018 + f.ph);
            const alpha = f.a * flick;

            const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 3.5);
            grad.addColorStop(0, `rgba(160, 190, 240, ${alpha * 0.55})`);
            grad.addColorStop(1, `rgba(160, 190, 240, 0)`);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r * 3.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r * 0.6, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(220, 232, 255, ${alpha})`;
            ctx.fill();
        }

        ctx.restore();
    }

    return { build, draw };
})();
