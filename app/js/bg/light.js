/* ================================================================
   bg/light.js —— 亮色「晴空」主题背景渲染器
   浅蓝渐变 + 柔光团 + 左侧旋转线框地球（经纬网 / 大陆点阵 / 轨道环）
   ================================================================ */
'use strict';

const LightBG = (() => {
    let unitPts = [];   // 大陆点阵（球面单位向量）
    let bokeh = [];     // 漂浮光斑

    function build(W, H) {
        // ---- 大陆点阵：若干随机簇，模拟大洲分布 ----
        unitPts = [];
        const clusters = 7;
        for (let c = 0; c < clusters; c++) {
            // 球面上均匀随机取一个簇中心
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
                    r: 1.2 + Math.random() * 1.6,
                });
            }
        }

        // ---- 漂浮光斑 ----
        bokeh = [];
        const count = Math.min(26, Math.floor(W * H / 60000));
        for (let i = 0; i < count; i++) {
            bokeh.push({
                x: Math.random() * W,
                y: Math.random() * H,
                r: 2 + Math.random() * 5,
                vx: (Math.random() - 0.5) * 0.08,
                vy: -(0.05 + Math.random() * 0.15),
                a: 0.15 + Math.random() * 0.3,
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
        // ---- 1) 浅蓝渐变背景 ----
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#eaf4ff');
        g.addColorStop(0.55, '#d6e9fb');
        g.addColorStop(1, '#c2dff8');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        // ---- 2) 柔光团（缓慢漂移）----
        for (let i = 0; i < 2; i++) {
            const bx = W * (0.25 + i * 0.55) + Math.sin(time * 0.00007 + i * 2.1) * 70;
            const by = H * (0.3 + i * 0.35) + Math.cos(time * 0.00005 + i * 1.3) * 55;
            const br = Math.min(W, H) * 0.42;
            const blob = ctx.createRadialGradient(bx, by, 0, bx, by, br);
            blob.addColorStop(0, i === 0
                ? 'rgba(255, 255, 255, 0.55)'
                : 'rgba(170, 205, 245, 0.35)');
            blob.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = blob;
            ctx.fillRect(bx - br, by - br, br * 2, br * 2);
        }

        // ---- 3) 旋转地球 ----
        const { cx, cy, R } = globeLayout(W, H);
        const rot = time * 0.00012;
        const tilt = 0.28;
        const cosR = Math.cos(rot), sinR = Math.sin(rot);
        const cosT = Math.cos(tilt), sinT = Math.sin(tilt);

        // 球面点 → 旋转（Y 轴自转 + Z 轴倾角）→ 正交投影
        function project(px, py, pz) {
            const x1 = px * cosR + pz * sinR;
            const z1 = -px * sinR + pz * cosR;
            const y2 = py * cosT - z1 * sinT;
            const z2 = py * sinT + z1 * cosT;
            return { sx: cx + x1, sy: cy - y2, z: z2 };
        }

        // 外部光晕
        const glow = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.6);
        glow.addColorStop(0, 'rgba(120, 175, 235, 0.20)');
        glow.addColorStop(1, 'rgba(120, 175, 235, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(cx - R * 1.6, cy - R * 1.6, R * 3.2, R * 3.2);

        // 球体底色
        const sphere = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
        sphere.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        sphere.addColorStop(0.7, 'rgba(226, 240, 253, 0.90)');
        sphere.addColorStop(1, 'rgba(196, 222, 246, 0.85)');
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fillStyle = sphere;
        ctx.fill();

        // 经纬网（正面实、背面淡）
        const SEG = 60;
        ctx.lineWidth = 1;

        // 经线：6 个大圆（每个大圆覆盖两条经线）
        for (let m = 0; m < 6; m++) {
            const phi0 = m * Math.PI / 6;
            const cPhi = Math.cos(phi0), sPhi = Math.sin(phi0);
            for (let i = 0; i < SEG; i++) {
                const t1 = i / SEG * Math.PI * 2;
                const t2 = (i + 1) / SEG * Math.PI * 2;
                const p1 = project(R * Math.sin(t1) * cPhi, R * Math.cos(t1), R * Math.sin(t1) * sPhi);
                const p2 = project(R * Math.sin(t2) * cPhi, R * Math.cos(t2), R * Math.sin(t2) * sPhi);
                const zm = (p1.z + p2.z) / 2;
                const a = zm > 0 ? 0.34 : 0.06;
                ctx.beginPath();
                ctx.moveTo(p1.sx, p1.sy);
                ctx.lineTo(p2.sx, p2.sy);
                ctx.strokeStyle = `rgba(70, 120, 190, ${a})`;
                ctx.stroke();
            }
        }

        // 纬线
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
                const a = zm > 0 ? (strong ? 0.50 : 0.32) : 0.06;
                ctx.beginPath();
                ctx.moveTo(p1.sx, p1.sy);
                ctx.lineTo(p2.sx, p2.sy);
                ctx.strokeStyle = `rgba(70, 120, 190, ${a})`;
                ctx.stroke();
            }
        }

        // 大陆点阵（仅正面）
        for (const p of unitPts) {
            const pr = project(p.x * R * 0.985, p.y * R * 0.985, p.z * R * 0.985);
            if (pr.z <= 0) continue;
            const a = 0.25 + 0.55 * (pr.z / R);
            ctx.beginPath();
            ctx.arc(pr.sx, pr.sy, p.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(45, 100, 180, ${a})`;
            ctx.fill();
        }

        // 球体轮廓
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(90, 145, 210, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 高光
        const spec = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, 0, cx - R * 0.4, cy - R * 0.45, R * 0.7);
        spec.addColorStop(0, 'rgba(255, 255, 255, 0.50)');
        spec.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = spec;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();

        // ---- 4) 轨道环 + 卫星 ----
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.32);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 1.35, R * 0.42, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(70, 120, 190, 0.25)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const sa = time * 0.00045;
        const sx = Math.cos(sa) * R * 1.35;
        const sy = Math.sin(sa) * R * 0.42;
        const satGlow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 8);
        satGlow.addColorStop(0, 'rgba(80, 140, 220, 0.65)');
        satGlow.addColorStop(1, 'rgba(80, 140, 220, 0)');
        ctx.fillStyle = satGlow;
        ctx.beginPath();
        ctx.arc(sx, sy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(50, 105, 190, 0.95)';
        ctx.fill();
        ctx.restore();

        // ---- 5) 漂浮光斑 ----
        for (const b of bokeh) {
            b.x += b.vx;
            b.y += b.vy;
            if (b.y < -12) { b.y = H + 12; b.x = Math.random() * W; }
            if (b.x < -12) b.x = W + 12;
            if (b.x > W + 12) b.x = -12;

            const flick = 0.6 + 0.4 * Math.sin(time * 0.001 + b.ph);
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${b.a * flick})`;
            ctx.fill();
        }
    }

    return { build, draw };
})();
