/* ================================================================
   verify-reentry.cjs —— 专项验证：月灵 3D 模型二次进入后是否正常渲染
   用 Emulation 固定 1600×900 视口，逐步截图取证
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    const list = await fetch(`http://127.0.0.1:${CDP_PORT}/json`).then((r) => r.json());
    const target = list.find((t) => t.type === 'page');
    if (!target) throw new Error('找不到页面 target');
    const cdp = await connect(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    // 固定视口，排除窗口尺寸干扰
    await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1600, height: 900, deviceScaleFactor: 1, mobile: false,
    });

    await cdp.send('Page.navigate', { url: PAGE_URL });
    await sleep(3000);

    async function shot(name) {
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
        require('fs').writeFileSync(`${__dirname}\\${name}`, Buffer.from(data, 'base64'));
        console.log('saved', name);
    }

    // 第一次进入月灵，等模型就绪
    await cdp.send('Runtime.evaluate', { expression: `document.querySelector('.theme-option[data-theme="luonnotar"]').click()` });
    await sleep(6000);
    await shot('verify-1-first-entry.png');

    // 切到几何
    await cdp.send('Runtime.evaluate', { expression: `document.querySelector('.theme-option[data-theme="geo"]').click()` });
    await sleep(1500);

    // 第二次进入月灵
    await cdp.send('Runtime.evaluate', { expression: `document.querySelector('.theme-option[data-theme="luonnotar"]').click()` });
    await sleep(3000);
    await shot('verify-2-second-entry.png');

    const state = await cdp.send('Runtime.evaluate', {
        expression: `(() => {
            const stage = document.getElementById('luonnotarStage');
            const c = document.querySelector('#luonnotarCanvas canvas');
            return JSON.stringify({
                isActive: stage.classList.contains('is-active'),
                isReady: stage.classList.contains('is-ready'),
                canvas: c ? [c.width, c.height] : null,
            });
        })()`,
        returnByValue: true,
    });
    console.log('state:', state.result.value);

    cdp.close();
    process.exit(0);
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
