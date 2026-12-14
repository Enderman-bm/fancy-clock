/* ================================================================
   profile-themes.cjs —— 用 CDP 实测每次主题切换的 longtask 与帧率
   依赖：仅 Node 内置模块（fetch / WebSocket），无 npm 安装
   用法：node profile-themes.cjs
   ================================================================ */
'use strict';

const CDP_PORT = 9333;
const PAGE_URL = 'http://127.0.0.1:8137/index.html';

function connect(wsUrl) {
    return new Promise((resolve, reject) => {
        const ws = new WebSocket(wsUrl);
        let seq = 0;
        const pending = new Map();
        ws.addEventListener('open', () => {
            resolve({
                send(method, params = {}) {
                    return new Promise((res, rej) => {
                        const id = ++seq;
                        pending.set(id, { res, rej });
                        ws.send(JSON.stringify({ id, method, params }));
                    });
                },
                close: () => ws.close(),
            });
        });
        ws.addEventListener('error', reject);
        ws.addEventListener('message', (ev) => {
            const msg = JSON.parse(ev.data);
            if (msg.id && pending.has(msg.id)) {
                const { res, rej } = pending.get(msg.id);
                pending.delete(msg.id);
                if (msg.error) rej(new Error(msg.error.message));
                else res(msg.result);
            }
        });
    });
}

async function evaluate(cdp, expression) {
    const result = await cdp.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
    });
    if (result.exceptionDetails) {
        throw new Error('页面脚本异常: ' + JSON.stringify(result.exceptionDetails.exception?.description || result.exceptionDetails.text));
    }
    return result.result.value;
}

async function screenshot(cdp, path) {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    require('fs').writeFileSync(path, Buffer.from(data, 'base64'));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    // 找到页面 target
    let target = null;
    for (let i = 0; i < 40; i++) {
        try {
            const list = await fetch(`http://127.0.0.1:${CDP_PORT}/json`).then((r) => r.json());
            target = list.find((t) => t.type === 'page');
            if (target) break;
        } catch (e) { /* 浏览器还没起来 */ }
        await sleep(250);
    }
    if (!target) throw new Error('找不到 CDP 页面 target');

    const cdp = await connect(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    // 固定视口，排除窗口尺寸随机变化的干扰
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });

    console.log('[1/4] 打开页面…');
    await cdp.send('Page.navigate', { url: PAGE_URL });
    await sleep(3500);

    console.log('[2/4] 采集 14 个主题逐个切换的 longtask / 帧率…');
    const perfReport = await evaluate(cdp, `(async () => {
        const themes = ['geo','star','cyber','light','rain','delta','night','hill','luonnotar','model','modelnight','cat','fox','blackhole'];
        const longtasks = [];
        new PerformanceObserver((list) => {
            for (const e of list.getEntries()) longtasks.push({ dur: e.duration, start: e.startTime });
        }).observe({ entryTypes: ['longtask'] });
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const report = {};
        let prev = document.body.className.includes('theme-') ? 'cookie-init' : 'init';
        for (const t of themes) {
            const mark = performance.now();
            const btn = document.querySelector('.theme-option[data-theme="' + t + '"]');
            if (!btn) { report[t] = 'MISSING'; continue; }
            btn.click();
            await sleep(500);
            // 稳态 2 秒帧率
            let frames = 0;
            const count = () => { frames++; requestAnimationFrame(count); };
            requestAnimationFrame(count);
            await sleep(2000);
            const tasks = longtasks.filter((e) => e.start >= mark && e.start < mark + 2500)
                                   .map((e) => Math.round(e.dur));
            report[prev + '->' + t] = { longTasksMs: tasks, steadyFps: Math.round(frames / 2) };
            prev = t;
        }
        return report;
    })()`);
    console.log(JSON.stringify(perfReport, null, 2));

    console.log('[3/4] 验证月灵 3D 模型二次进入状态…');
    const bugReport = await evaluate(cdp, `(async () => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const stage = document.getElementById('luonnotarStage');
        document.querySelector('.theme-option[data-theme="luonnotar"]').click();
        await sleep(5000);
        const firstEntry = { isReady: stage.classList.contains('is-ready') };
        document.querySelector('.theme-option[data-theme="geo"]').click();
        await sleep(1500);
        document.querySelector('.theme-option[data-theme="luonnotar"]').click();
        await sleep(3000);
        const c = document.querySelector('#luonnotarCanvas canvas');
        return {
            firstEntry,
            secondEntry: {
                isReady: stage.classList.contains('is-ready'),
                isActive: stage.classList.contains('is-active'),
                canvasSize: c ? [c.width, c.height] : null,
            },
        };
    })()`);
    console.log(JSON.stringify(bugReport, null, 2));

    console.log('[4/4] 截图取证（二次进入月灵后）…');
    await screenshot(cdp, __dirname + '\\shot-luonnotar-reentry.png');

    cdp.close();
    console.log('DONE');
    process.exit(0);
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
