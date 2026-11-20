/* ================================================================
   clock.js —— 时钟逻辑 + 翻牌动画
   ================================================================ */
'use strict';

(function clock() {
    const FLIP_MS = 560; // 与 CSS transition 0.55s 对齐

    const cards = [];
    const fronts = [];
    const backs = [];

    for (let i = 0; i < 6; i++) {
        cards[i] = document.getElementById(`card${i}`);
        fronts[i] = document.getElementById(`digit${i}-front`);
        backs[i] = document.getElementById(`digit${i}-back`);
    }

    const dateDisplay = document.getElementById('dateDisplay');
    const currentDigits = [0, 0, 0, 0, 0, 0];
    const isFlipping = [false, false, false, false, false, false];

    function formatDate(date) {
        const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        const w = weekdays[date.getDay()];
        return `${y} 年 ${m} 月 ${d} 日 · 星期${w}`;
    }

    function updateDate() {
        dateDisplay.textContent = formatDate(new Date());
    }
    updateDate();

    function flipDigit(index, newVal) {
        if (isFlipping[index]) return;

        const card = cards[index];
        const frontEl = fronts[index];
        const backEl = backs[index];
        const oldVal = currentDigits[index];

        if (oldVal === newVal) return;

        // 背面预置新数字
        backEl.textContent = String(newVal);

        isFlipping[index] = true;
        card.classList.add('flipping');
        card.style.transform = 'rotateX(180deg)';

        setTimeout(() => {
            // 先禁用过渡并移除翻转态，再瞬间归位，
            // 避免“回弹 + 亮度跳变”造成的闪亮
            card.style.transition = 'none';
            card.classList.remove('flipping');

            frontEl.textContent = String(newVal);
            backEl.textContent = String(newVal);
            card.style.transform = 'rotateX(0deg)';

            // 强制重排，确保无过渡归位立即生效
            void card.offsetWidth;

            // 恢复由 CSS 接管
            card.style.transition = '';

            currentDigits[index] = newVal;
            isFlipping[index] = false;
        }, FLIP_MS);
    }

    function updateClock() {
        const now = new Date();
        const h = String(now.getHours()).padStart(2, '0');
        const m = String(now.getMinutes()).padStart(2, '0');
        const s = String(now.getSeconds()).padStart(2, '0');

        const digits = [
            parseInt(h[0]), parseInt(h[1]),
            parseInt(m[0]), parseInt(m[1]),
            parseInt(s[0]), parseInt(s[1])
        ];

        for (let i = 0; i < 6; i++) {
            if (currentDigits[i] !== digits[i]) {
                flipDigit(i, digits[i]);
            }
        }

        if (now.getSeconds() === 0) updateDate();
    }

    setInterval(updateClock, 1000);

    function initClock() {
        const now = new Date();
        const h = String(now.getHours()).padStart(2, '0');
        const m = String(now.getMinutes()).padStart(2, '0');
        const s = String(now.getSeconds()).padStart(2, '0');
        const digits = [
            parseInt(h[0]), parseInt(h[1]),
            parseInt(m[0]), parseInt(m[1]),
            parseInt(s[0]), parseInt(s[1])
        ];
        for (let i = 0; i < 6; i++) {
            currentDigits[i] = digits[i];
            fronts[i].textContent = String(digits[i]);
            backs[i].textContent = String(digits[i]);
        }
        updateDate();
    }
    initClock();

    setInterval(() => {
        if (new Date().getSeconds() % 15 === 0) updateDate();
    }, 1000);
})();
