/* ================================================================
   bg/star.js —— 星辉夜空背景渲染器
   星星闪烁 + 长尾流星 + 极淡星云
   ================================================================ */
'use strict';

const StarBG = (() => {
    let stars = [];
    const meteors = [];
    let active = false;   // 是否为当前主题（控制流星生成）

    function build(W, H) {
        stars = [];
        const STAR_COUNT = 200;
        for (let i = 0; i < STAR_COUNT; i++) {
            stars.push({
                x: Math.random() * W,
                y: Math.random() * H,
                r: Math.random() * 1.4 + 0.3,
                a: Math.random() * 0.6 + 0.15,
                speed: Math.random() * 0.006 + 0.001,
                phase: Math.random() * Math.PI * 2,
            });
        }
    }

    // ---------- 流星 ----------
    function spawnMeteor(W, H) {
        const angle = Math.PI / 4 + (Math.random() - 0.5) * 0.5;
        const speed = 4 + Math.random() * 6;
        // 尾巴基础长度大幅加长，并从屏幕外更靠左/上处起飞
        const len = 220 + Math.random() * 260;
        const x = Math.random() * W * 0.9 + W * 0.05;
        const y = Math.random() * H * 0.35 - 60;
        meteors.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            len,
            life: 1,
            decay: 0.004 + Math.random() * 0.007,
            width: 1.0 + Math.random() * 1.3,
        });
    }

    // 周期性生成流星（仅在星辉主题激活时）
    setInterval(() => {
        if (active && Math.random() < 0.4) {
            spawnMeteor(window.innerWidth, window.innerHeight);
        }
    }, 1000);

    // 切入星辉主题时补几颗流星，保证画面不空
    function onEnter() {
        active = true;
        for (let i = 0; i < 2; i++) {
            setTimeout(() => spawnMeteor(window.innerWidth, window.innerHeight), i * 500 + 200);
        }
    }

    function onLeave() {
        active = false;
    }

    // ---------- 绘制：星星 ----------
    function drawStars(ctx, time) {
        for (const s of stars) {
            const flicker = 0.5 + 0.5 * Math.sin(time * s.speed + s.phase);
            const alpha = s.a * flicker;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(200, 220, 255, ${alpha})`;
            ctx.fill();
            if (s.r > 1.0) {
                ctx.shadowColor = `rgba(160, 200, 255, ${alpha * 0.15})`;
                ctx.shadowBlur = 6;
                ctx.fill();
                ctx.shadowBlur = 0;
            }
        }
    }

    // ---------- 绘制：流星（长尾巴） ----------
    function drawMeteors(ctx, W, H) {
        for (let i = meteors.length - 1; i >= 0; i--) {
            const m = meteors[i];
            m.x += m.vx;
            m.y += m.vy;
            m.life -= m.decay;

            if (m.life <= 0 || m.x > W + 400 || m.y > H + 400) {
                meteors.splice(i, 1);
                continue;
            }

            const sp = Math.hypot(m.vx, m.vy) || 1;
            const ux = m.vx / sp;
            const uy = m.vy / sp;

            // 尾巴沿着运动方向延伸真正的长度，随生命衰减缓慢变短
            const tailLen = m.len * (0.45 + 0.55 * Math.min(1, m.life));
            const tx = m.x - ux * tailLen;
            const ty = m.y - uy * tailLen;

            const alpha = Math.min(1, m.life * 1.4) * 0.9;

            // 主体拖尾（长渐变）
            const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
            grad.addColorStop(0,    `rgba(255, 255, 255, ${alpha})`);
            grad.addColorStop(0.08, `rgba(214, 234, 255, ${alpha * 0.85})`);
            grad.addColorStop(0.32, `rgba(160, 200, 255, ${alpha * 0.45})`);
            grad.addColorStop(0.62, `rgba(110, 165, 255, ${alpha * 0.16})`);
            grad.addColorStop(1,    `rgba(80, 130, 255, 0)`);

            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(tx, ty);
            ctx.strokeStyle = grad;
            ctx.lineWidth = m.width * (0.55 + 0.45 * Math.min(1, m.life));
            ctx.lineCap = 'round';
            ctx.stroke();

            // 外层柔和光晕拖尾
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(tx, ty);
            ctx.strokeStyle = `rgba(150, 195, 255, ${alpha * 0.10})`;
            ctx.lineWidth = m.width * 4.5 * Math.min(1, m.life);
            ctx.stroke();

            // 头部光点
            ctx.shadowColor = `rgba(190, 220, 255, ${alpha * 0.65})`;
            ctx.shadowBlur = 18;
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.width * 1.5, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(232, 244, 255, ${alpha * 0.6})`;
            ctx.fill();
            ctx.shadowBlur = 0;
        }
    }

    function draw(ctx, W, H, time) {
        const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.25, 0, W * 0.5, H * 0.25, Math.max(W, H) * 0.9);
        bgGrad.addColorStop(0, '#0a1022');
        bgGrad.addColorStop(0.5, '#050814');
        bgGrad.addColorStop(1, '#02040a');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        drawStars(ctx, time);
        drawMeteors(ctx, W, H);

        // 极淡星云
        for (let i = 0; i < 2; i++) {
            const cx = W * (0.2 + i * 0.6) + Math.sin(time * 0.00008 + i) * 60;
            const cy = H * (0.3 + i * 0.3) + Math.cos(time * 0.00006 + i * 2) * 50;
            const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 220);
            grad.addColorStop(0, `rgba(40, 100, 220, ${0.02 + 0.015 * Math.sin(time * 0.00015 + i)})`);
            grad.addColorStop(1, 'rgba(40, 100, 220, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(cx - 260, cy - 260, 520, 520);
        }
    }

    return { build, draw, onEnter, onLeave };
})();
