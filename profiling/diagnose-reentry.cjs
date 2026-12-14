/* ================================================================
   diagnose-reentry.cjs —— 带内部状态探针的二次进入诊断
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
    let target = null;
    for (let i = 0; i < 40 && !target; i++) {
        try {
            const list = await fetch(`http://127.0.0.1:${CDP_PORT}/json`).then((r) => r.json());
            target = list.find((t) => t.type === 'page');
        } catch (e) {}
        if (!target) await sleep(250);
    }
    if (!target) throw new Error('找不到页面 target');
    const cdp = await connect(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });

    await cdp.send('Page.navigate', { url: PAGE_URL });
    await sleep(9000); // 等待 load + 空闲预热窗口

    const ev = async (expr) => {
        const r = await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
        if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
        return r.result.value;
    };
    const click = (t) => ev(`document.querySelector('.theme-option[data-theme="${t}"]').click()`);

    console.log('== 预热状态 ==');
    console.log('prewarm 函数存在:', await ev(`typeof LuonnotarStage.prewarm`));
    console.log('黑洞场景状态:', await ev(`JSON.stringify(BlackHoleBG.getDebugInfo())`));

    console.log('== 第一次进入月灵 ==');
    await click('luonnotar');
    await sleep(6000);
    console.log('viewer:', await ev(`JSON.stringify(LuonnotarStage.debugState())`));

    console.log('== 切到几何 ==');
    await click('geo');
    await sleep(1500);
    console.log('viewer:', await ev(`JSON.stringify(LuonnotarStage.debugState())`));

    console.log('== 第二次进入月灵 ==');
    await click('luonnotar');
    await sleep(500);
    console.log('viewer(+0.5s):', await ev(`JSON.stringify(LuonnotarStage.debugState())`));
    await sleep(2500);
    console.log('viewer(+3s):', await ev(`JSON.stringify(LuonnotarStage.debugState())`));

    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    require('fs').writeFileSync(`${__dirname}\\diag-second-entry.png`, Buffer.from(data, 'base64'));
    console.log('截图已保存 diag-second-entry.png');

    cdp.close();
    process.exit(0);
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
