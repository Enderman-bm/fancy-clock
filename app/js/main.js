/* ================================================================
   main.js —— 入口：加载完成后隐藏闪屏
   ================================================================ */
'use strict';

window.addEventListener('load', () => {
    setTimeout(() => {
        const shimmer = document.getElementById('loadingShimmer');
        shimmer.classList.add('hide');
        setTimeout(() => {
            shimmer.style.display = 'none';
        }, 900);
    }, 400);
});
