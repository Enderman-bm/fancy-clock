/* ================================================================
   bg/delta.js —— 「三角洲」主题背景渲染器
   战术 HUD 徽章：三角标 + 旋转刻度环 + 雷达扫描 + 准星 + 实时读数
   配色：深绿黑底 / 军绿 / 琥珀警示色
   ================================================================ */
'use strict';

const DeltaBG = (() => {
    const AMBER = '240, 178, 69';    // 琥珀主色
    const OLIVE = '138, 154, 91';    // 军绿
    const WHITE = '216, 220, 210';   // 军白

    let camoBlobs = [];   // 迷彩斑块
    let dust = [];        // 漂浮沙尘
    let bootTime = -1;    // 任务计时起点

    function build(W, H) {
        // ---- 迷彩斑块（低透明，不规则圆团）----
        camoBlobs = [];
        const count = Math.max(10, Math.floor(W * H / 90000));
        for (let i = 0; i < count; i++) {
            camoBlobs.push({
                x: Math.random() * W,
                y: Math.random() * H,
                r: 40 + Math.random() * 130,
                hue: Math.random() < 0.6 ? '34, 44, 26' : '22, 28, 20',
                a: 0.25 + Math.random() * 0.30,
                ph: Math.random() * Math.PI * 2,
            });
        }

        // ---- 漂浮沙尘 ----
        dust = [];
        const dCount = Math.min(50, Math.floor(W * H / 30000));
        for (let i = 0; i < dCount; i++) {
            dust.push({
                x: Math.random() * W,
                y: Math.random() * H,
                vx: 0.08 + Math.random() * 0.22,
                vy: (Math.random() - 0.5) * 0.06,
                r: 0.6 + Math.random() * 1.2,
                a: 0.10 + Math.random() * 0.25,
                ph: Math.random() * Math.PI * 2,
            });
        }
    }

    // 主图布局：桌面端居左，移动端居上
    function emblemLayout(W, H) {
        if (W <= 720) {
            return { cx: W * 0.5, cy: H * 0.30, R: Math.min(W, H) * 0.19 };
        }
        return { cx: W * 0.27, cy: H * 0.5, R: Math.min(W, H) * 0.22 };
    }

    // 等边三角形顶点（朝上）
    function trianglePath(ctx, cx, cy, r, rot = 0) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
            const a = rot + (-Math.PI / 2) + i * (Math.PI * 2 / 3);
            const x = cx + Math.cos(a) * r;
            const y = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
    }

    function draw(ctx, W, H, time) {
        if (bootTime < 0) bootTime = time;

        // ---- 1) 深绿黑渐变底 ----
        const bg = ctx.createRadialGradient(W * 0.3, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H));
        bg.addColorStop(0, '#10150c');
        bg.addColorStop(0.55, '#0b0e09');
        bg.addColorStop(1, '#060805');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // ---- 2) 迷彩斑块 ----
        for (const c of camoBlobs) {
            const breathe = 0.8 + 0.2 * Math.sin(time * 0.0002 + c.ph);
            const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
            g.addColorStop(0, `rgba(${c.hue}, ${c.a * breathe})`);
            g.addColorStop(1, `rgba(${c.hue}, 0)`);
            ctx.fillStyle = g;
            ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
        }

        // ---- 3) 战术网格 ----
        const grid = 56;
        ctx.strokeStyle = `rgba(${OLIVE}, 0.07)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= W; x += grid) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
        for (let y = 0; y <= H; y += grid) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
        ctx.stroke();
        // 网格十字节点
        ctx.fillStyle = `rgba(${OLIVE}, 0.10)`;
        for (let x = 0; x <= W; x += grid * 2) {
            for (let y = 0; y <= H; y += grid * 2) {
                ctx.fillRect(x - 2, y - 0.5, 4, 1);
                ctx.fillRect(x - 0.5, y - 2, 1, 4);
            }
        }

        // ============================================================
        //  4) 主图：三角洲战术 HUD 徽章
        // ============================================================
        const { cx, cy, R } = emblemLayout(W, H);
        const ringR = R * 1.45;   // 外环半径

        // ---- 4a) 雷达扫描扇面（拖尾衰减）----
        const sweepA = time * 0.0009;
        for (let i = 0; i < 42; i++) {
            const a = sweepA - i * 0.022;
            const alpha = 0.16 * (1 - i / 42);
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a) * ringR, cy + Math.sin(a) * ringR);
            ctx.strokeStyle = `rgba(${AMBER}, ${alpha})`;
            ctx.lineWidth = 1.4;
            ctx.stroke();
        }
        // 扫描主束
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(sweepA) * ringR, cy + Math.sin(sweepA) * ringR);
        ctx.strokeStyle = `rgba(${AMBER}, 0.55)`;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // ---- 4b) 双向旋转虚线环 ----
        ctx.save();
        ctx.setLineDash([4, 7]);
        ctx.lineDashOffset = -time * 0.012;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${AMBER}, 0.50)`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.lineDashOffset = time * 0.008;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR * 0.86, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${OLIVE}, 0.45)`;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();

        // ---- 4c) 刻度 + 方位字母 ----
        ctx.save();
        ctx.font = `${Math.max(10, R * 0.09)}px 'Courier New', monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const letters = ['N', 'E', 'S', 'W'];
        for (let i = 0; i < 48; i++) {
            const a = i * Math.PI * 2 / 48 - Math.PI / 2;
            const major = i % 12 === 0;
            const r1 = ringR * (major ? 1.10 : 1.06);
            const r2 = ringR * 1.14;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
            ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
            ctx.strokeStyle = major ? `rgba(${AMBER}, 0.75)` : `rgba(${OLIVE}, 0.45)`;
            ctx.lineWidth = major ? 1.6 : 1;
            ctx.stroke();

            if (major) {
                const lr = ringR * 1.24;
                ctx.fillStyle = `rgba(${AMBER}, 0.80)`;
                ctx.fillText(letters[i / 12], cx + Math.cos(a) * lr, cy + Math.sin(a) * lr);
            }
        }
        ctx.restore();

        // ---- 4d) 十字准星（中心留空）----
        const chR = ringR * 1.02;
        const gap = R * 0.30;
        ctx.strokeStyle = `rgba(${OLIVE}, 0.35)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx - chR, cy); ctx.lineTo(cx - gap, cy);
        ctx.moveTo(cx + gap, cy); ctx.lineTo(cx + chR, cy);
        ctx.moveTo(cx, cy - chR); ctx.lineTo(cx, cy - gap);
        ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, cy + chR);
        ctx.stroke();

        // ---- 4e) 三角标：呼吸缩放 + 故障残影 ----
        const breathe = 1 + 0.03 * Math.sin(time * 0.0011);
        const triR = R * breathe;

        // 故障残影：每 2.6 秒抖一次，持续 160ms
        const glitchCycle = time % 2600;
        if (glitchCycle < 160) {
            const off = 3 + Math.random() * 4;
            trianglePath(ctx, cx + off, cy - off * 0.4, triR);
            ctx.strokeStyle = `rgba(${AMBER}, 0.35)`;
            ctx.lineWidth = 1;
            ctx.stroke();
            trianglePath(ctx, cx - off, cy + off * 0.4, triR);
            ctx.strokeStyle = `rgba(${OLIVE}, 0.40)`;
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        // 外层军绿三角（反向微旋）
        trianglePath(ctx, cx, cy, triR * 1.22, Math.sin(time * 0.0004) * 0.05);
        ctx.strokeStyle = `rgba(${OLIVE}, 0.55)`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // 主琥珀三角（带辉光）
        ctx.save();
        ctx.shadowColor = `rgba(${AMBER}, 0.7)`;
        ctx.shadowBlur = 16;
        trianglePath(ctx, cx, cy, triR);
        ctx.strokeStyle = `rgba(${AMBER}, 0.95)`;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();

        // 内部实心小三角（Delta 核心）
        trianglePath(ctx, cx, cy, triR * 0.42);
        ctx.fillStyle = `rgba(${AMBER}, ${0.55 + 0.25 * Math.sin(time * 0.002)})`;
        ctx.fill();

        // 三角三边中点朝外的短指示线
        for (let i = 0; i < 3; i++) {
            const a = (-Math.PI / 2) + i * (Math.PI * 2 / 3) + Math.PI / 3;
            const r1 = triR * 1.32, r2 = triR * 1.44;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
            ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
            ctx.strokeStyle = `rgba(${AMBER}, 0.6)`;
            ctx.lineWidth = 1.4;
            ctx.stroke();
        }

        // ---- 4f) 角框（徽章四隅）----
        const bR = ringR * 1.34;
        const bLen = R * 0.16;
        ctx.strokeStyle = `rgba(${AMBER}, 0.55)`;
        ctx.lineWidth = 1.4;
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const bx = cx + sx * bR, by = cy + sy * bR;
            ctx.beginPath();
            ctx.moveTo(bx, by + sy * -bLen * 0); // 起点即角点
            ctx.lineTo(bx - sx * bLen, by);
            ctx.moveTo(bx, by);
            ctx.lineTo(bx, by - sy * bLen);
            ctx.stroke();
        }

        // ---- 4g) 水平扫描线（周期扫过徽章区域）----
        const scanCycle = (time * 0.00012) % 1;
        const scanY = cy - bR + scanCycle * bR * 2;
        const scanGrad = ctx.createLinearGradient(cx - bR, 0, cx + bR, 0);
        scanGrad.addColorStop(0, `rgba(${AMBER}, 0)`);
        scanGrad.addColorStop(0.5, `rgba(${AMBER}, 0.28)`);
        scanGrad.addColorStop(1, `rgba(${AMBER}, 0)`);
        ctx.fillStyle = scanGrad;
        ctx.fillRect(cx - bR, scanY, bR * 2, 1.5);

        // ---- 4h) 战术读数 ----
        const elapsed = Math.floor((time - bootTime) / 1000);
        const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
        const ss = String(elapsed % 60).padStart(2, '0');
        const hexScan = Math.floor(time / 120).toString(16).toUpperCase().slice(-6).padStart(6, '0');

        ctx.save();
        ctx.font = `${Math.max(9, R * 0.075)}px 'Courier New', monospace`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = `rgba(${AMBER}, 0.75)`;
        ctx.fillText('▲ DELTA-OPS', cx - bR, cy - bR - R * 0.16);
        ctx.fillStyle = `rgba(${WHITE}, 0.55)`;
        ctx.fillText(`T+ ${mm}:${ss}`, cx - bR, cy + bR + R * 0.20);
        ctx.textAlign = 'right';
        ctx.fillText(`SCAN 0x${hexScan}`, cx + bR, cy + bR + R * 0.20);
        ctx.fillStyle = `rgba(${OLIVE}, 0.65)`;
        ctx.fillText('GRID 39°54\'N 116°23\'E', cx + bR, cy - bR - R * 0.16);
        ctx.restore();

        // ---- 5) 漂浮沙尘 ----
        for (const d of dust) {
            d.x += d.vx;
            d.y += d.vy + Math.sin(time * 0.0008 + d.ph) * 0.05;
            if (d.x > W + 8) { d.x = -8; d.y = Math.random() * H; }
            if (d.y < -8) d.y = H + 8;
            if (d.y > H + 8) d.y = -8;

            const flick = 0.6 + 0.4 * Math.sin(time * 0.0012 + d.ph);
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${AMBER}, ${d.a * flick})`;
            ctx.fill();
        }
    }

    return { build, draw };
})();
