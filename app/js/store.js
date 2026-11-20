/* ================================================================
   store.js —— Cookie 存储工具（统一管理设置项的持久化）
   ================================================================ */
'use strict';

const cookieStore = {
    /**
     * 写入 cookie
     * @param {string} name  - 键名
     * @param {string} value - 值
     * @param {number} days  - 有效天数，默认 365
     */
    set(name, value, days = 365) {
        const expires = new Date(Date.now() + days * 864e5).toUTCString();
        document.cookie =
            `${encodeURIComponent(name)}=${encodeURIComponent(value)}; ` +
            `expires=${expires}; path=/; SameSite=Lax`;
    },

    /**
     * 读取 cookie，不存在返回 null
     */
    get(name) {
        const key = encodeURIComponent(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const match = document.cookie.match(new RegExp('(?:^|; )' + key + '=([^;]*)'));
        return match ? decodeURIComponent(match[1]) : null;
    },

    /**
     * 删除 cookie
     */
    remove(name) {
        document.cookie =
            `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    }
};

// 通用设置读写封装（方便未来扩展更多设置项）
const settingsStore = {
    save(key, value) {
        cookieStore.set(key, String(value), 365);
    },
    load(key, fallback = null) {
        const v = cookieStore.get(key);
        return v === null ? fallback : v;
    },
    clear(key) {
        cookieStore.remove(key);
    }
};
