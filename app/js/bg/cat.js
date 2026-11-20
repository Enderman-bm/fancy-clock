/* ================================================================
   cat.js —— 「喵喵」主题背景
   暗色底 + 斜向规律排列的喵喵 emoji 图案，灰白单色、50% 不透明度
   静态画面：build() 时一次性预渲染到离屏画布，draw() 仅做整图拷贝
   ================================================================ */
'use strict';

const CatBG = (() => {
    const GAP = 96;          // 图案间距（含留白）
    const EMOJI = 44;        // 字号
    const ALPHA = 0.5;

    let W = 0;
    let H = 0;
    let layer = null;        // 预渲染的背景层

    function build(w, h) {
        W = w; H = h;

        layer = document.createElement('canvas');
        layer.width = w;
        layer.height = h;
        const lc = layer.getContext('2d');

        // 暗色底
        const g = lc.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#141419');
        g.addColorStop(0.6, '#101015');
        g.addColorStop(1, '#0b0b10');
        lc.fillStyle = g;
        lc.fillRect(0, 0, w, h);

        // 静态喵喵 emoji 阵列（固定排列，不滚动）
        lc.save();
        lc.font = `${EMOJI}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        lc.textAlign = 'center';
        lc.textBaseline = 'middle';
        // 单色灰白 + 50% 不透明度
        lc.globalAlpha = ALPHA;
        lc.filter = 'grayscale(1) brightness(1.6)';
        lc.fillStyle = '#b9b9c2';

        const cols = Math.ceil(w / GAP) + 3;
        const rows = Math.ceil(h / (GAP * 0.72)) + 3;
        for (let r = -1; r < rows; r++) {
            for (let c = -1; c < cols; c++) {
                const x = c * GAP + (r % 2 === 0 ? 0 : GAP / 2);
                const y = r * (GAP * 0.72);
                lc.fillText('🐱', x, y);
            }
        }
        lc.restore();
    }

    function draw(ctx, w, h, time) {
        // 尺寸变化（如旋转屏幕/缩放窗口）时重建预渲染层
        if (!layer || layer.width !== w || layer.height !== h) {
            build(w, h);
        }
        ctx.drawImage(layer, 0, 0);
    }

    return { build, draw };
})();
