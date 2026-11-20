/* ================================================================
   bg/night.js —— 「星夜」主题背景渲染器（晴空的暗色姊妹版）
   深蓝夜空 + 星星 + 极光 + 月牙 + 夜晚地球（城市灯火）
   ================================================================ */
'use strict';

const NightBG = (() => {
    let unitPts = [];   // 大陆/城市点阵（球面单位向量）
    let stars = [];     // 星星
    let bokeh = [];     // 低空雾气光斑

    function build(W, H) {
        // ---- 城市灯火：若干随机簇，模拟夜间大洲 ----
        unitPts = [];
        const clusters = 7;
        for (let c = 0; c < clusters; c++) {
            const u = Math.random() * 2 - 1;
            const th = Math.random() * Math.PI * 2;
            const s = Math.sqrt(1 - u * u);
            const cv = { x: s * Math.cos(th), y: u, z: s * Math.sin(th) };

            const n = 10 + Math.floor(Math.random() * 12);
            for (let i = 0; i < n; i++) {
                const ox = (Math.random() - 0.5) * 0.7;
                const oy = (Math.random() - 0.5) * 0.7;
                const oz = (Math.random() - 0.5) * 0.7;
                const vx = cv.x + ox, vy = cv.y + oy, vz = cv.z + oz;
                const L = Math.hypot(vx, vy, vz) || 1;
                unitPts.push({
                    x: vx / L, y: vy / L, z: vz / L,
                    r: 0.9 + Math.random() * 1.4,
                    warm: Math.random() < 0.85,   // 多数是琥珀灯火，少数冷白
                    ph: Math.random() * Math.PI * 2,
                });
            }
        }

        // ---- 星星 ----
        stars = [];
        const STAR_COUNT = 160;
        for (let i = 0; i < STAR_COUNT; i++) {
            stars.push({
                x: Math.random() * W,
                y: Math.random() * H,
                r: Math.random() * 1.2 + 0.3,
                a: Math.random() * 0.55 + 0.15,
                speed: Math.random() * 0.006 + 0.001,
                phase: Math.random() * Math.PI * 2,
            });
        }

        // ---- 低空雾气光斑 ----
        bokeh = [];
        const count = Math.min(20, Math.floor(W * H / 70000));
        for (let i = 0; i < count; i++) {
            bokeh.push({
                x: Math.random() * W,
                y: H * 0.55 + Math.random() * H * 0.45,
                r: 8 + Math.random() * 22,
                vx: (Math.random() - 0.5) * 0.06,
                a: 0.04 + Math.random() * 0.08,
                ph: Math.random() * Math.PI * 2,
            });
        }
    }

    // 地球布局：桌面端居左，移动端居上
    function globeLayout(W, H) {
        if (W <= 720) {
            return { cx: W * 0.5, cy: H * 0.30, R: Math.min(W, H) * 0.24 };
        }
        return { cx: W * 0.27, cy: H * 0.5, R: Math.min(W, H) * 0.31 };
    }

    function draw(ctx, W, H, time) {
        // ---- 1) 深蓝夜空渐变 ----
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#050816');
        g.addColorStop(0.5, '#080f24');
        g.addColorStop(1, '#0b1430');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // ---- 2) 星星 ----
        for (const s of stars) {
            const flicker = 0.5 + 0.5 * Math.sin(time * s.speed + s.phase);
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(210, 225, 255, ${s.a * flicker})`;
            ctx.fill();
        }

        // ---- 3) 极光（上方流动的光带）----
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let band = 0; band < 2; band++) {
            const baseY = H * (0.10 + band * 0.10);
            const amp = H * (0.035 + band * 0.015);
            const hue = 150 + band * 90 + Math.sin(time * 0.0001 + band) * 30; // 绿 ↔ 紫 漂移

            ctx.beginPath();
            const step = 24;
            for (let x = -40; x <= W + 40; x += step) {
                const y = baseY
                    + Math.sin(x * 0.004 + time * 0.00035 + band * 2) * amp
                    + Math.sin(x * 0.011 - time * 0.00022) * amp * 0.5;
                if (x === -40) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            const grad = ctx.createLinearGradient(0, baseY - amp * 3, 0, baseY + amp * 3);
            grad.addColorStop(0, `hsla(${hue}, 80%, 60%, 0)`);
            grad.addColorStop(0.5, `hsla(${hue}, 85%, 62%, ${0.10 - band * 0.03})`);
            grad.addColorStop(1, `hsla(${hue}, 80%, 60%, 0)`);
            ctx.strokeStyle = grad;
            ctx.lineWidth = amp * 5;
            ctx.lineCap = 'round';
            ctx.stroke();
        }
        ctx.restore();

        // ---- 4) 月牙（右上角）----
        const mx = W * 0.85, my = H * 0.16, mr = Math.min(W, H) * 0.045;
        const moonGlow = ctx.createRadialGradient(mx, my, 0, mx, my, mr * 4);
        moonGlow.addColorStop(0, 'rgba(220, 230, 255, 0.25)');
        moonGlow.addColorStop(1, 'rgba(220, 230, 255, 0)');
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(mx, my, mr * 4, 0, Math.PI * 2);
        ctx.fill();
        // 月牙：亮圆 + 深色遮圆
        ctx.save();
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(225, 234, 255, 0.95)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(mx + mr * 0.45, my - mr * 0.18, mr * 0.92, 0, Math.PI * 2);
        ctx.fillStyle = '#080f24';
        ctx.fill();
        ctx.restore();

        // ============================================================
        //  5) 夜晚地球
        // ============================================================
        const { cx, cy, R } = globeLayout(W, H);
        const rot = time * 0.00012;
        const tilt = 0.28;
        const cosR = Math.cos(rot), sinR = Math.sin(rot);
        const cosT = Math.cos(tilt), sinT = Math.sin(tilt);

        function project(px, py, pz) {
            const x1 = px * cosR + pz * sinR;
            const z1 = -px * sinR + pz * cosR;
            const y2 = py * cosT - z1 * sinT;
            const z2 = py * sinT + z1 * cosT;
            return { sx: cx + x1, sy: cy - y2, z: z2 };
        }

        // 大气辉光（比白天更亮，夜间气辉明显）
        const glow = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.7);
        glow.addColorStop(0, 'rgba(90, 170, 255, 0.16)');
        glow.addColorStop(0.6, 'rgba(70, 140, 235, 0.10)');
        glow.addColorStop(1, 'rgba(70, 140, 235, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(cx - R * 1.7, cy - R * 1.7, R * 3.4, R * 3.4);

        // 夜半球底色
        const sphere = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
        sphere.addColorStop(0, '#16233f');
        sphere.addColorStop(0.65, '#0d1730');
        sphere.addColorStop(1, '#080e20');
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fillStyle = sphere;
        ctx.fill();

        // 经纬网（夜间更暗）
        const SEG = 60;
        ctx.lineWidth = 1;
        for (let m = 0; m < 6; m++) {
            const phi0 = m * Math.PI / 6;
            const cPhi = Math.cos(phi0), sPhi = Math.sin(phi0);
            for (let i = 0; i < SEG; i++) {
                const t1 = i / SEG * Math.PI * 2;
                const t2 = (i + 1) / SEG * Math.PI * 2;
                const p1 = project(R * Math.sin(t1) * cPhi, R * Math.cos(t1), R * Math.sin(t1) * sPhi);
                const p2 = project(R * Math.sin(t2) * cPhi, R * Math.cos(t2), R * Math.sin(t2) * sPhi);
                const zm = (p1.z + p2.z) / 2;
                const a = zm > 0 ? 0.20 : 0.04;
                ctx.beginPath();
                ctx.moveTo(p1.sx, p1.sy);
                ctx.lineTo(p2.sx, p2.sy);
                ctx.strokeStyle = `rgba(100, 170, 240, ${a})`;
                ctx.stroke();
            }
        }
        for (const latDeg of [-60, -30, 0, 30, 60]) {
            const lat = latDeg * Math.PI / 180;
            const y0 = R * Math.sin(lat);
            const r0 = R * Math.cos(lat);
            const strong = latDeg === 0;
            for (let i = 0; i < SEG; i++) {
                const f1 = i / SEG * Math.PI * 2;
                const f2 = (i + 1) / SEG * Math.PI * 2;
                const p1 = project(r0 * Math.cos(f1), y0, r0 * Math.sin(f1));
                const p2 = project(r0 * Math.cos(f2), y0, r0 * Math.sin(f2));
                const zm = (p1.z + p2.z) / 2;
                const a = zm > 0 ? (strong ? 0.30 : 0.18) : 0.04;
                ctx.beginPath();
                ctx.moveTo(p1.sx, p1.sy);
                ctx.lineTo(p2.sx, p2.sy);
                ctx.strokeStyle = `rgba(100, 170, 240, ${a})`;
                ctx.stroke();
            }
        }

        // 城市灯火（仅正面，带微闪）
        ctx.save();
        for (const p of unitPts) {
            const pr = project(p.x * R * 0.985, p.y * R * 0.985, p.z * R * 0.985);
            if (pr.z <= 0) continue;
            const depth = pr.z / R;
            const tw = 0.7 + 0.3 * Math.sin(time * 0.0022 + p.ph);
            const a = (0.30 + 0.60 * depth) * tw;
            const hue = p.warm ? '255, 190, 110' : '190, 220, 255';
            const rr = p.r * (0.8 + 0.4 * depth);

            const dg = ctx.createRadialGradient(pr.sx, pr.sy, 0, pr.sx, pr.sy, rr * 3);
            dg.addColorStop(0, `rgba(${hue}, ${a * 0.6})`);
            dg.addColorStop(1, `rgba(${hue}, 0)`);
            ctx.fillStyle = dg;
            ctx.beginPath();
            ctx.arc(pr.sx, pr.sy, rr * 3, 0, Math.PI * 2);
            ctx.fill();

            ctx.beginPath();
            ctx.arc(pr.sx, pr.sy, rr * 0.55, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${hue}, ${a})`;
            ctx.fill();
        }
        ctx.restore();

        // 球体轮廓（气辉边缘）
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(110, 180, 250, 0.40)';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        // 月色侧微光
        const spec = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.5, 0, cx - R * 0.45, cy - R * 0.5, R * 0.9);
        spec.addColorStop(0, 'rgba(190, 215, 255, 0.14)');
        spec.addColorStop(1, 'rgba(190, 215, 255, 0)');
        ctx.fillStyle = spec;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();

        // ---- 6) 轨道环 + 卫星（冷青光）----
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.32);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 1.35, R * 0.42, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(110, 180, 250, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const sa = time * 0.00045;
        const sx = Math.cos(sa) * R * 1.35;
        const sy = Math.sin(sa) * R * 0.42;
        const satGlow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 9);
        satGlow.addColorStop(0, 'rgba(120, 200, 255, 0.60)');
        satGlow.addColorStop(1, 'rgba(120, 200, 255, 0)');
        ctx.fillStyle = satGlow;
        ctx.beginPath();
        ctx.arc(sx, sy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(170, 220, 255, 0.95)';
        ctx.fill();
        ctx.restore();

        // ---- 7) 低空雾气光斑 ----
        for (const b of bokeh) {
            b.x += b.vx;
            if (b.x < -30) b.x = W + 30;
            if (b.x > W + 30) b.x = -30;
            const flick = 0.7 + 0.3 * Math.sin(time * 0.0005 + b.ph);
            const bg2 = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
            bg2.addColorStop(0, `rgba(120, 165, 235, ${b.a * flick})`);
            bg2.addColorStop(1, 'rgba(120, 165, 235, 0)');
            ctx.fillStyle = bg2;
            ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
        }
    }

    return { build, draw };
})();
