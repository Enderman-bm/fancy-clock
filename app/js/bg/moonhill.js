/* ================================================================
   bg/moonhill.js —— 「月夜山景」主题背景渲染器
   四层纵深山峦（中点位移算法生成山脊线）+ 雪顶 + 山间薄雾
   + 满月 + 湖面月光倒影 + 流星
   ================================================================ */
'use strict';

const MoonHillBG = (() => {
    let stars = [];        // 星星
    let brightStars = [];  // 带十字光芒的亮星
    let ridges = [];       // 山脊层
    let clouds = [];       // 薄云
    let fogs = [];         // 山脚飘雾
    let shoot = null;      // 流星
    let nextShootAt = 5000;

    // ---- 中点位移生成山脊线 ----
    function genRidge(W, baseY, height, rough) {
        let pts = [
            { x: 0, y: baseY - height * (0.35 + Math.random() * 0.65) },
            { x: W, y: baseY - height * (0.35 + Math.random() * 0.65) },
        ];
        let amp = height * rough;
        for (let it = 0; it < 6; it++) {
            const next = [];
            for (let i = 0; i < pts.length - 1; i++) {
                const a = pts[i], b = pts[i + 1];
                next.push(a);
                next.push({
                    x: (a.x + b.x) / 2,
                    y: (a.y + b.y) / 2 + (Math.random() - 0.5) * amp,
                });
            }
            next.push(pts[pts.length - 1]);
            pts = next;
            amp *= 0.55;
        }
        return pts;
    }

    function build(W, H) {
        // ---- 星星 ----
        stars = [];
        for (let i = 0; i < 160; i++) {
            stars.push({
                x: Math.random() * W,
                y: Math.random() * H * 0.55,
                r: Math.random() * 1.1 + 0.3,
                a: Math.random() * 0.5 + 0.15,
                speed: Math.random() * 0.006 + 0.001,
                phase: Math.random() * Math.PI * 2,
            });
        }
        brightStars = [];
        for (let i = 0; i < 5; i++) {
            brightStars.push({
                x: Math.random() * W,
                y: Math.random() * H * 0.4,
                r: 1.6,
                a: 0.5 + Math.random() * 0.3,
                speed: 0.0008 + Math.random() * 0.001,
                phase: Math.random() * Math.PI * 2,
            });
        }

        // ---- 四层山脊（远 → 近，颜色渐深，雪线渐重）----
        ridges = [
            { pts: genRidge(W, H * 0.52, H * 0.14, 0.42), color: '#283450', snow: 0, mist: 0.10, baseY: H * 0.52 },
            { pts: genRidge(W, H * 0.60, H * 0.17, 0.50), color: '#1c2842', snow: 0.26, mist: 0.09, baseY: H * 0.60 },
            { pts: genRidge(W, H * 0.685, H * 0.19, 0.55), color: '#131d33', snow: 0.42, mist: 0.08, baseY: H * 0.685 },
            { pts: genRidge(W, H * 0.765, H * 0.21, 0.60), color: '#0a1120', snow: 0.58, mist: 0, baseY: H * 0.765 },
        ];

        // ---- 薄云 ----
        clouds = [];
        for (let i = 0; i < 2; i++) {
            clouds.push({
                x: Math.random() * W,
                y: H * (0.08 + Math.random() * 0.16),
                w: W * (0.3 + Math.random() * 0.3),
                h: 18 + Math.random() * 22,
                vx: 0.03 + Math.random() * 0.05,
                a: 0.08 + Math.random() * 0.06,
            });
        }

        // ---- 山脚飘雾 ----
        fogs = [];
        for (let i = 0; i < 4; i++) {
            fogs.push({
                x: Math.random() * W,
                y: H * (0.55 + Math.random() * 0.22),
                w: W * (0.18 + Math.random() * 0.2),
                h: 30 + Math.random() * 26,
                vx: (Math.random() - 0.5) * 0.08,
                a: 0.05 + Math.random() * 0.04,
                ph: Math.random() * Math.PI * 2,
            });
        }
    }

    function traceRidgePath(ctx, pts, H) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (const p of pts) ctx.lineTo(p.x, p.y);
        ctx.lineTo(pts[pts.length - 1].x, H);
        ctx.lineTo(pts[0].x, H);
        ctx.closePath();
    }

    function draw(ctx, W, H, time) {
        // ---- 1) 月夜渐变 ----
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#0a0e1f');
        sky.addColorStop(0.45, '#101a33');
        sky.addColorStop(0.78, '#1a2745');
        sky.addColorStop(1, '#0a0f1e');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // ---- 2) 星星 ----
        for (const s of stars) {
            const tw = 0.5 + 0.5 * Math.sin(time * s.speed + s.phase);
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(215, 228, 255, ${s.a * tw})`;
            ctx.fill();
        }
        // 亮星 + 十字光芒
        for (const s of brightStars) {
            const tw = 0.5 + 0.5 * Math.sin(time * s.speed + s.phase);
            const a = s.a * tw;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(230, 240, 255, ${a})`;
            ctx.fill();
            ctx.strokeStyle = `rgba(230, 240, 255, ${a * 0.5})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(s.x - s.r * 3.2, s.y); ctx.lineTo(s.x + s.r * 3.2, s.y);
            ctx.moveTo(s.x, s.y - s.r * 3.2); ctx.lineTo(s.x, s.y + s.r * 3.2);
            ctx.stroke();
        }

        // ---- 3) 满月 ----
        const mx = W * 0.30, my = H * 0.17, mr = Math.min(W, H) * 0.062;

        const moonGlow = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 5.2);
        moonGlow.addColorStop(0, 'rgba(215, 228, 255, 0.30)');
        moonGlow.addColorStop(0.4, 'rgba(190, 208, 245, 0.10)');
        moonGlow.addColorStop(1, 'rgba(190, 208, 245, 0)');
        ctx.fillStyle = moonGlow;
        ctx.fillRect(mx - mr * 5.2, my - mr * 5.2, mr * 10.4, mr * 10.4);

        // 光晕环
        ctx.beginPath();
        ctx.arc(mx, my, mr * 1.45, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(200, 216, 250, 0.14)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const moonBody = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.2, mx, my, mr);
        moonBody.addColorStop(0, '#f4f7ff');
        moonBody.addColorStop(0.8, '#dde6f8');
        moonBody.addColorStop(1, '#c3d2ee');
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fillStyle = moonBody;
        ctx.fill();

        const craters = [
            [-0.3, -0.2, 0.16], [0.25, 0.1, 0.12], [0.05, -0.35, 0.10],
            [-0.15, 0.3, 0.13], [0.4, -0.25, 0.08], [-0.45, 0.15, 0.09],
        ];
        for (const [cx, cy, cr] of craters) {
            ctx.beginPath();
            ctx.arc(mx + cx * mr, my + cy * mr, cr * mr, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(160, 178, 214, 0.45)';
            ctx.fill();
        }

        // ---- 4) 薄云 ----
        for (const c of clouds) {
            c.x += c.vx;
            if (c.x - c.w > W) c.x = -c.w;
            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.scale(1, c.h / (c.w * 0.5));
            const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, c.w * 0.5);
            cg.addColorStop(0, `rgba(18, 26, 48, ${c.a})`);
            cg.addColorStop(1, 'rgba(18, 26, 48, 0)');
            ctx.fillStyle = cg;
            ctx.beginPath();
            ctx.arc(0, 0, c.w * 0.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // ---- 5) 山峦（远 → 近）----
        for (const r of ridges) {
            traceRidgePath(ctx, r.pts, H);
            ctx.fillStyle = r.color;
            ctx.fill();

            // 雪顶：裁进山形，雪线以上填白色渐变
            if (r.snow > 0) {
                const minY = r.pts.reduce((m, p) => Math.min(m, p.y), Infinity);
                const snowY = minY + (r.baseY - minY) * r.snow;
                ctx.save();
                traceRidgePath(ctx, r.pts, H);
                ctx.clip();
                const sg = ctx.createLinearGradient(0, minY - 12, 0, snowY + (snowY - minY) * 0.9);
                sg.addColorStop(0, 'rgba(240, 246, 255, 0.96)');
                sg.addColorStop(0.55, 'rgba(205, 220, 245, 0.72)');
                sg.addColorStop(1, 'rgba(170, 195, 230, 0)');
                ctx.fillStyle = sg;
                ctx.fillRect(0, minY - 12, W, snowY - minY + (snowY - minY) * 0.9 + 12);
                ctx.restore();
            }

            // 山脚薄雾（远山之间）
            if (r.mist > 0) {
                const mg = ctx.createLinearGradient(0, r.baseY - 44, 0, r.baseY + 14);
                mg.addColorStop(0, 'rgba(140, 170, 215, 0)');
                mg.addColorStop(0.7, `rgba(140, 170, 215, ${r.mist})`);
                mg.addColorStop(1, 'rgba(140, 170, 215, 0)');
                ctx.fillStyle = mg;
                ctx.fillRect(0, r.baseY - 44, W, 58);
            }
        }

        // ---- 6) 山脚飘雾 ----
        for (const f of fogs) {
            f.x += f.vx;
            if (f.x - f.w > W) f.x = -f.w;
            if (f.x + f.w < 0) f.x = W + f.w;
            const breathe = 0.7 + 0.3 * Math.sin(time * 0.0004 + f.ph);
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.scale(1, f.h / (f.w * 0.5));
            const fg = ctx.createRadialGradient(0, 0, 0, 0, 0, f.w * 0.5);
            fg.addColorStop(0, `rgba(150, 178, 220, ${f.a * breathe})`);
            fg.addColorStop(1, 'rgba(150, 178, 220, 0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(0, 0, f.w * 0.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // ---- 7) 湖面 ----
        const lakeY = H * 0.80;
        const water = ctx.createLinearGradient(0, lakeY, 0, H);
        water.addColorStop(0, '#1c2a4a');
        water.addColorStop(0.15, '#131e38');
        water.addColorStop(1, '#080d1a');
        ctx.fillStyle = water;
        ctx.fillRect(0, lakeY, W, H - lakeY);

        // 岸线微光
        const shore = ctx.createLinearGradient(0, lakeY - 2, 0, lakeY + 14);
        shore.addColorStop(0, 'rgba(190, 210, 245, 0.20)');
        shore.addColorStop(1, 'rgba(190, 210, 245, 0)');
        ctx.fillStyle = shore;
        ctx.fillRect(0, lakeY - 2, W, 16);

        // 月光倒影（摇晃的碎光带）
        const horizonGlow = ctx.createRadialGradient(mx, lakeY, 0, mx, lakeY, mr * 3.2);
        horizonGlow.addColorStop(0, 'rgba(225, 236, 255, 0.22)');
        horizonGlow.addColorStop(1, 'rgba(225, 236, 255, 0)');
        ctx.save();
        ctx.translate(mx, lakeY);
        ctx.scale(1, 0.28);
        ctx.fillStyle = horizonGlow;
        ctx.beginPath();
        ctx.arc(0, 0, mr * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const lakeH = H - lakeY;
        for (let i = 0; i < 46; i++) {
            const t = i / 46;
            const y = lakeY + 4 + Math.pow(t, 1.5) * (lakeH - 8);
            const wobble = Math.sin(y * 0.03 + time * 0.0012) * (3 + t * 14);
            const w = (12 + 20 * (0.5 + 0.5 * Math.sin(i * 2.7 + time * 0.002))) * (1 - t * 0.8);
            const tw = 0.6 + 0.4 * Math.sin(time * 0.0022 + i * 1.3);
            ctx.fillStyle = `rgba(215, 230, 255, ${0.16 * (1 - t) * tw})`;
            ctx.fillRect(mx + wobble - w / 2, y, w, 1.6);
        }
        // 稀疏的湖面碎光
        for (let i = 0; i < 14; i++) {
            const y = lakeY + 6 + Math.pow(i / 14, 1.4) * (lakeH - 12);
            const x = ((i * 397) % W);
            const tw = 0.5 + 0.5 * Math.sin(time * 0.0018 + i * 2.1);
            ctx.fillStyle = `rgba(160, 190, 235, ${0.05 * tw})`;
            ctx.fillRect(x, y, 20 + (i % 4) * 12, 1.2);
        }

        // ---- 8) 流星 ----
        if (!shoot && time > nextShootAt) {
            shoot = {
                x: W * (0.15 + Math.random() * 0.6),
                y: H * (0.05 + Math.random() * 0.15),
                vx: 4 + Math.random() * 3,
                vy: 2 + Math.random() * 1.5,
                life: 1,
            };
        }
        if (shoot) {
            shoot.x += shoot.vx;
            shoot.y += shoot.vy;
            shoot.life -= 0.016;
            if (shoot.life <= 0 || shoot.x > W + 100) {
                shoot = null;
                nextShootAt = time + 6000 + Math.random() * 9000;
            } else {
                const tx = shoot.x - shoot.vx * 14;
                const ty = shoot.y - shoot.vy * 14;
                const grad = ctx.createLinearGradient(shoot.x, shoot.y, tx, ty);
                grad.addColorStop(0, `rgba(235, 244, 255, ${shoot.life * 0.8})`);
                grad.addColorStop(1, 'rgba(235, 244, 255, 0)');
                ctx.beginPath();
                ctx.moveTo(shoot.x, shoot.y);
                ctx.lineTo(tx, ty);
                ctx.strokeStyle = grad;
                ctx.lineWidth = 1.3;
                ctx.lineCap = 'round';
                ctx.stroke();
            }
        }
    }

    return { build, draw };
})();
