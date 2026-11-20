/* ================================================================
   modelnight.js —— 「是好模型吗？（夜）」主题背景
   深海军蓝暗色渐变 + 缓慢漂浮的幽蓝气泡与微光点
   ================================================================ */
'use strict';

const ModelNightBG = (() => {
    let blobs = [];
    let sparks = [];
    let W = 0;
    let H = 0;

    function rand(a, b) { return a + Math.random() * (b - a); }

    function build(w, h) {
        W = w; H = h;
        blobs = [];
        for (let i = 0; i < 9; i++) {
            blobs.push({
                x: Math.random() * W,
                y: Math.random() * H,
                r: rand(60, 220),
                vx: rand(-0.12, 0.12),
                vy: rand(-0.08, 0.08),
                hue: rand(205, 225),
                sat: rand(50, 70),
                light: rand(30, 45),
                alpha: rand(0.10, 0.20),
                phase: Math.random() * Math.PI * 2,
            });
        }
        sparks = [];
        for (let i = 0; i < 36; i++) {
            sparks.push({
                x: Math.random() * W,
                y: Math.random() * H,
                r: rand(1, 2.6),
                vx: rand(-0.06, 0.06),
                vy: rand(-0.16, -0.05),
                phase: Math.random() * Math.PI * 2,
                speed: rand(0.0006, 0.0016),
            });
        }
    }

    function draw(ctx, w, h, time) {
        // 底色：深海军蓝纵向渐变
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#0b1220');
        g.addColorStop(0.55, '#0d1626');
        g.addColorStop(1, '#101d33');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        // 漂浮幽蓝气泡
        for (const b of blobs) {
            b.x += b.vx; b.y += b.vy;
            if (b.x < -b.r) b.x = w + b.r;
            if (b.x > w + b.r) b.x = -b.r;
            if (b.y < -b.r) b.y = h + b.r;
            if (b.y > h + b.r) b.y = -b.r;
            const breathe = 0.75 + 0.25 * Math.sin(time * 0.0005 + b.phase);
            const rg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
            rg.addColorStop(0, `hsla(${b.hue}, ${b.sat}%, ${b.light}%, ${b.alpha * breathe})`);
            rg.addColorStop(1, 'hsla(215, 60%, 10%, 0)');
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fill();
        }

        // 上浮微光点
        for (const s of sparks) {
            s.y += s.vy; s.x += s.vx;
            if (s.y < -6) { s.y = h + 6; s.x = Math.random() * w; }
            if (s.x < -6) s.x = w + 6;
            if (s.x > w + 6) s.x = -6;
            const tw = 0.5 + 0.5 * Math.sin(time * s.speed * 6 + s.phase);
            ctx.fillStyle = `rgba(170, 205, 255, ${0.18 + 0.38 * tw})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r * (0.8 + 0.3 * tw), 0, Math.PI * 2);
            ctx.fill();
        }
    }

    return { build, draw };
})();
