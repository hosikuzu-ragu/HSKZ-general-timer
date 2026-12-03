// @ts-check
/**
 * HSKZ Timer Wrapper
 *
 * これは HSKZ-general-timer を他のアドオンから scriptEvent 経由で利用するためのラッパーです。
 * 利用するアドオンの scripts フォルダに配置して使ってください。
 *
 * ── 使い方 ──
 *
 * ```js
 * import { HSKZTimer } from './HSKZ-timer-wrapper.js'
 *
 * // インスタンス作成（caller は自アドオンの一意な識別名）
 * const timer = new HSKZTimer('my_timer', 6000, 'MyAddon')
 *
 * // イベントリスナー
 * timer.onStart(() => console.log('開始！'))
 * timer.onComplete(() => console.log('完了！'))
 * timer.onPause((data) => console.log(`一時停止 残り: ${data.remainingTime}`))
 *
 * // 操作
 * await timer.create()       // タイマーを HSKZ-general-timer 側に登録
 * await timer.start()        // 開始
 * await timer.pause()        // 一時停止
 * await timer.resume()       // 再開
 * await timer.addTime(100)   // 100tick 延長
 * await timer.addTime(-50)   // 50tick 短縮
 *
 * const remaining = await timer.getRemainingTime()
 * const active = await timer.isActive()
 *
 * await timer.reset()        // リセット
 *
 * // 不要になったら削除（タイマー削除 & リソース解放）
 * await timer.delete()
 * // またはローカルリスナーのみ破棄
 * timer.dispose()
 * ```
 *
 * for v2.0.0
 */

import { system } from "@minecraft/server"

// ── 内部: レスポンス・イベントの受信管理 ──

/**
 * @typedef {object} ResponsePayload
 * @property {string} requestId
 * @property {string} caller
 * @property {boolean} success
 * @property {any} [data]
 * @property {string} [error]
 */

/**
 * @typedef {object} EventPayload
 * @property {string} caller
 * @property {string} timerId
 * @property {string} event
 * @property {number} remainingTime
 * @property {string} previousState
 * @property {number} [addedTicks]
 */

/**
 * @typedef {'start' | 'pause' | 'resume' | 'reset' | 'complete' | 'addTime'} TimerEventType
 */

/**
 * @typedef {(data: EventPayload) => void} TimerEventListener
 */

/** @type {Map<string, (res: ResponsePayload) => void>} requestId → resolve */
const pendingRequests = new Map()

/** @type {Map<string, Map<string, TimerEventListener[]>>} timerId → event → listeners */
const eventListeners = new Map()

let subscribed = false

/** scriptEvent 受信の購読を初期化 */
function ensureSubscribed() {
    if (subscribed) return
    subscribed = true

    system.afterEvents.scriptEventReceive.subscribe((ev) => {
        if (ev.id === 'HSKZTIMER:response') {
            try {
                /** @type {ResponsePayload} */
                const res = JSON.parse(ev.message)
                const resolve = pendingRequests.get(res.requestId)
                if (resolve) {
                    pendingRequests.delete(res.requestId)
                    resolve(res)
                }
            } catch { }
            return
        }

        if (ev.id === 'HSKZTIMER:event') {
            try {
                /** @type {EventPayload} */
                const payload = JSON.parse(ev.message)
                const timerListeners = eventListeners.get(payload.timerId)
                if (!timerListeners) return
                const listeners = timerListeners.get(payload.event)
                if (!listeners) return
                for (const listener of [...listeners]) {
                    try {
                        listener(payload)
                    } catch { }
                }
            } catch { }
            return
        }
    })
}

let requestCounter = 0

/**
 * リクエストを送信し、レスポンスを待機する
 * @param {string} caller
 * @param {string} action
 * @param {string} [id]
 * @param {Record<string, any>} [params]
 * @param {number} [timeoutTicks=100] 応答待ちタイムアウト（tick数、デフォルト約5秒）
 * @returns {Promise<ResponsePayload>}
 */
function sendRequest(caller, action, id, params, timeoutTicks = 100) {
    ensureSubscribed()

    const requestId = `${caller}_${Date.now()}_${requestCounter++}_${Math.floor(Math.random() * 10000)}`
    const payload = { requestId, caller, action, id, params }

    return new Promise((resolve) => {
        /** @type {number | null} */
        let timeoutRunId = null

        const cleanupAndResolve = (/** @type {ResponsePayload} */ res) => {
            if (timeoutRunId !== null) {
                system.clearRun(timeoutRunId)
            }
            pendingRequests.delete(requestId)
            resolve(res)
        }

        pendingRequests.set(requestId, cleanupAndResolve)

        // タイムアウト設定
        if (timeoutTicks > 0) {
            timeoutRunId = system.runTimeout(() => {
                if (pendingRequests.has(requestId)) {
                    cleanupAndResolve({
                        requestId,
                        caller,
                        success: false,
                        error: `Request timeout after ${timeoutTicks} ticks`
                    })
                }
            }, timeoutTicks)
        }

        try {
            system.sendScriptEvent('HSKZTIMER:request', JSON.stringify(payload))
        } catch (e) {
            cleanupAndResolve({
                requestId,
                caller,
                success: false,
                error: `Failed to send scriptEvent: ${e}`
            })
        }
    })
}

// ── HSKZTimer クラス ──

class HSKZTimer {
    /**
     * @param {string} id タイマーの一意識別子
     * @param {number} durationTick タイマーの長さ（tick）
     * @param {string} caller 呼び出し元アドオンの識別名
     */
    constructor(id, durationTick, caller) {
        this.id = id
        this.duration = Math.max(0, durationTick)
        this.caller = caller

        /** @type {Map<string, TimerEventListener[]>} */
        this._listeners = new Map()

        // グローバルのイベントリスナーマップに登録
        eventListeners.set(id, this._listeners)
    }

    // ── イベント登録 ──

    /**
     * イベントリスナーを登録
     * @param {TimerEventType} event
     * @param {TimerEventListener} listener
     * @returns {this}
     */
    on(event, listener) {
        if (!this._listeners.has(event)) {
            this._listeners.set(event, [])
        }
        this._listeners.get(event)?.push(listener)
        return this
    }

    /**
     * イベントリスナーを解除
     * @param {TimerEventType} event
     * @param {TimerEventListener} listener
     * @returns {this}
     */
    off(event, listener) {
        const listeners = this._listeners.get(event)
        if (listeners) {
            const idx = listeners.indexOf(listener)
            if (idx !== -1) listeners.splice(idx, 1)
        }
        return this
    }

    /**
     * 指定したイベントまたは全イベントのリスナーを解除
     * @param {TimerEventType} [event]
     * @returns {this}
     */
    removeAllListeners(event) {
        if (event) {
            this._listeners.delete(event)
        } else {
            this._listeners.clear()
        }
        return this
    }

    /** @param {TimerEventListener} listener */
    onStart(listener) { return this.on('start', listener) }
    /** @param {TimerEventListener} listener */
    onPause(listener) { return this.on('pause', listener) }
    /** @param {TimerEventListener} listener */
    onResume(listener) { return this.on('resume', listener) }
    /** @param {TimerEventListener} listener */
    onReset(listener) { return this.on('reset', listener) }
    /** @param {TimerEventListener} listener */
    onComplete(listener) { return this.on('complete', listener) }
    /** @param {TimerEventListener} listener */
    onAddTime(listener) { return this.on('addTime', listener) }

    // ── 操作 ──

    /**
     * タイマーを HSKZ-general-timer 側に登録
     * @param {{ autoStart?: boolean, timeoutTicks?: number }} [options]
     * @returns {Promise<ResponsePayload>}
     */
    async create(options = {}) {
        return sendRequest(this.caller, 'create', this.id, {
            duration: this.duration,
            autoStart: options.autoStart ?? false,
        }, options.timeoutTicks)
    }

    /**
     * @param {number} [timeoutTicks]
     * @returns {Promise<ResponsePayload>}
     */
    async start(timeoutTicks) {
        return sendRequest(this.caller, 'start', this.id, undefined, timeoutTicks)
    }

    /**
     * @param {number} [timeoutTicks]
     * @returns {Promise<ResponsePayload>}
     */
    async pause(timeoutTicks) {
        return sendRequest(this.caller, 'pause', this.id, undefined, timeoutTicks)
    }

    /**
     * @param {number} [timeoutTicks]
     * @returns {Promise<ResponsePayload>}
     */
    async resume(timeoutTicks) {
        return sendRequest(this.caller, 'resume', this.id, undefined, timeoutTicks)
    }

    /**
     * @param {number} [timeoutTicks]
     * @returns {Promise<ResponsePayload>}
     */
    async reset(timeoutTicks) {
        return sendRequest(this.caller, 'reset', this.id, undefined, timeoutTicks)
    }

    /**
     * タイマーを削除し、ローカルのリスナーも解放
     * @param {number} [timeoutTicks]
     * @returns {Promise<ResponsePayload>}
     */
    async delete(timeoutTicks) {
        const res = await sendRequest(this.caller, 'delete', this.id, undefined, timeoutTicks)
        this.dispose()
        return res
    }

    /**
     * @param {number} ticks 正の値で延長、負の値で短縮
     * @param {number} [timeoutTicks]
     * @returns {Promise<ResponsePayload>}
     */
    async addTime(ticks, timeoutTicks) {
        return sendRequest(this.caller, 'addTime', this.id, { ticks }, timeoutTicks)
    }

    /**
     * @param {number} [timeoutTicks]
     * @returns {Promise<number | null>}
     */
    async getRemainingTime(timeoutTicks) {
        const res = await sendRequest(this.caller, 'getRemainingTime', this.id, undefined, timeoutTicks)
        return res.success ? res.data.remaining : null
    }

    /**
     * @param {number} [timeoutTicks]
     * @returns {Promise<boolean>}
     */
    async isActive(timeoutTicks) {
        const res = await sendRequest(this.caller, 'isActive', this.id, undefined, timeoutTicks)
        return res.success ? res.data.active : false
    }

    /**
     * リソースを解放（イベントリスナーの購読解除）
     */
    dispose() {
        this._listeners.clear()
        eventListeners.delete(this.id)
    }
}

export { HSKZTimer }