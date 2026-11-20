/* ================================================================
   bg/cyber.js —— 赛博朋克霓虹都市背景渲染器
   透视网格 + 城市天际线 + 霓虹粒子
   ================================================================ */
'use strict';

const CyberBG = (() => {
    let particles = [];
    let skyline = [];   // 城市天际线

    // ---------- 霓虹粒子 ----------
    function buildParticles(W, H) {
        particles = [];
        for (let i = 0; i < 70; i++) {
            particles.push({
                x: Math.random() * W,
                y: Math.random() * H,
                vx: (Math.random() - 0.5) * 0.4,
                vy: -0.15 - Math.random() * 0.55,
                r: Math.random() * 1.8 + 0.6,
                hue: Math.random() < 0.5 ? '0, 245, 255' : '255, 60, 215',
                a: Math.random() * 0.5 + 0.22,
                ph: Math.random() * Math.PI * 2,
            });
        }
    }

    // ---------- 城市天际线 ----------
    function buildSkyline(W, H) {
        skyline = [];
        const horizon = H * 0.60;
        let x = -40;

        while (x < W + 60) {
            const w = 26 + Math.random() * 86;
            const h = 30 + Math.random() * 170;
            const b = {
                x, w, h,
                edge: Math.random() < 0.5 ? '0, 245, 255' : '255, 0, 170',
                wins: []
            };

            const cols = Math.max(1, Math.floor((w - 12) / 16));
            const rows = Math.max(1, Math.floor((h - 16) / 20));

            for (let c = 0; c < cols; c++) {
                for (let r = 0; r < rows; r++) {
                    if (Math.random() > 0.28) continue;
                    b.wins.push({
                        x: x + 7 + c * 16,
                        y: horizon - h + 10 + r * 20,
                        a: 0.30 + Math.random() * 0.70,
                        hue: Math.random() < 0.22
                            ? '255, 214, 0'
                            : (Math.random() < 0.5 ? '0, 245, 255' : '255, 0, 170'),
                        ph: Math.random() * Math.PI * 2,
                    });
                }
            }

            skyline.push(b);
            x += w + 6 + Math.random() * 18;
        }
    }

    function build(W, H) {
        buildParticles(W, H);
        buildSkyline(W, H);
    }

    function draw(ctx, W, H, time) {
        // 深紫夜空
        const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.1, 0, W * 0.5, H * 0.1, Math.max(W, H));
        bgGrad.addColorStop(0, '#20043c');
        bgGrad.addColorStop(0.45, '#0b0119');
        bgGrad.addColorStop(1, '#030008');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        const horizon = H * 0.60;
        const vpx = W / 2;

        // 地平线光带
        const hg = ctx.createLinearGradient(0, horizon - 90, 0, H);
        hg.addColorStop(0, 'rgba(255, 0, 190, 0)');
        hg.addColorStop(0.35, 'rgba(255, 0, 190, 0.10)');
        hg.addColorStop(1, 'rgba(0, 220, 255, 0.15)');
        ctx.fillStyle = hg;
        ctx.fillRect(0, horizon - 90, W, H - horizon + 90);

        // 透视网格
        ctx.save();
        ctx.lineWidth = 1;
        ctx.shadowBlur = 8;
        ctx.shadowColor = 'rgba(0, 255, 255, 0.45)';
        ctx.strokeStyle = 'rgba(0, 235, 255, 0.20)';

        // 纵向发散线
        ctx.beginPath();
        for (let i = -24; i <= 24; i++) {
            ctx.moveTo(vpx, horizon);
            ctx.lineTo(vpx + i * (W * 0.13), H + 40);
        }
        ctx.stroke();

        // 横向滚动线
        ctx.beginPath();
        const scroll = (time * 0.00009) % 1;
        for (let i = 0; i < 16; i++) {
            const t = (i + scroll) / 16;
            const y = horizon + Math.pow(t, 3.2) * (H - horizon) * 2.6;
            if (y > H + 4) continue;
            ctx.moveTo(0, y);
            ctx.lineTo(W, y);
        }
        ctx.stroke();
        ctx.restore();

        // ---- 城市天际线剪影 ----
        for (const b of skyline) {
            const by = horizon - b.h;

            // 楼体
            ctx.fillStyle = '#04000b';
            ctx.fillRect(b.x, by, b.w, b.h);

            // 楼顶霓虹轮廓
            ctx.save();
            ctx.strokeStyle = `rgba(${b.edge}, 0.55)`;
            ctx.lineWidth = 1;
            ctx.shadowColor = `rgba(${b.edge}, 0.9)`;
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.moveTo(b.x, by + 0.5);
            ctx.lineTo(b.x + b.w, by + 0.5);
            ctx.stroke();
            ctx.restore();

            // 亮着的窗
            for (const wn of b.wins) {
                const flick = 0.6 + 0.4 * Math.sin(time * 0.0013 + wn.ph);
                ctx.fillStyle = `rgba(${wn.hue}, ${wn.a * flick * 0.8})`;
                ctx.fillRect(wn.x, wn.y, 4, 6);
            }
        }

        // 地平线霓虹亮线
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, horizon);
        ctx.lineTo(W, horizon);
        ctx.strokeStyle = 'rgba(255, 0, 200, 0.50)';
        ctx.lineWidth = 1.5;
        ctx.shadowColor = 'rgba(255, 0, 200, 0.9)';
        ctx.shadowBlur = 20;
        ctx.stroke();
        ctx.restore();

        // 霓虹粒子
        for (const p of particles) {
            p.x += p.vx;
            p.y += p.vy;

            if (p.y < -20) { p.y = H + 20; p.x = Math.random() * W; }
            if (p.x < -20) p.x = W + 20;
            if (p.x > W + 20) p.x = -20;

            const flick = 0.6 + 0.4 * Math.sin(time * 0.002 + p.ph);
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${p.hue}, ${p.a * flick})`;
            ctx.shadowColor = `rgba(${p.hue}, ${p.a})`;
            ctx.shadowBlur = 14;
            ctx.fill();
            ctx.shadowBlur = 0;
        }
    }

    return { build, draw };
})();
