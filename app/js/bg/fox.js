/* ================================================================
   fox.js —— 「MC：睡觉的赤狐」主题背景
   深蓝色夜空渐变 + 稀疏星点，build() 一次预渲染，draw() 整图拷贝
   ================================================================ */
'use strict';

const FoxBG = (() => {
    let layer = null;

    function build(w, h) {
        layer = document.createElement('canvas');
        layer.width = w;
        layer.height = h;
        const lc = layer.getContext('2d');

        // 深蓝夜空渐变
        const g = lc.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#0a1630');
        g.addColorStop(0.55, '#0b1a3a');
        g.addColorStop(1, '#0d2148');
        lc.fillStyle = g;
        lc.fillRect(0, 0, w, h);

        // 稀疏星点（固定种子，预渲染一次）
        let seed = 42;
        const rand = () => {
            seed = (seed * 1103515245 + 12345) & 0x7fffffff;
            return seed / 0x7fffffff;
        };
        const count = Math.floor((w * h) / 9000);
        for (let i = 0; i < count; i++) {
            const x = rand() * w;
            const y = rand() * h * 0.75;
            const r = 0.6 + rand() * 1.4;
            const bright = 0.25 + rand() * 0.5;
            lc.fillStyle = `rgba(200, 215, 245, ${bright})`;
            lc.beginPath();
            lc.arc(x, y, r, 0, Math.PI * 2);
            lc.fill();
        }

        // 底部暗角，让狐狸更融入夜色
        const vg = lc.createRadialGradient(w / 2, h * 0.45, h * 0.2, w / 2, h * 0.5, h * 0.95);
        vg.addColorStop(0, 'rgba(4, 8, 20, 0)');
        vg.addColorStop(1, 'rgba(4, 8, 20, 0.55)');
        lc.fillStyle = vg;
        lc.fillRect(0, 0, w, h);
    }

    function draw(ctx, w, h, time) {
        if (!layer || layer.width !== w || layer.height !== h) {
            build(w, h);
        }
        ctx.drawImage(layer, 0, 0);
    }

    return { build, draw };
})();
