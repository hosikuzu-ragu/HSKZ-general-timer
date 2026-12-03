// @ts-check
import { system } from "@minecraft/server"
import { Logger } from "../../utils/logger.js"
import { TimerManager } from "./timerManager.js"

/**
 * scriptEvent 経由で他のアドオンからのタイマー操作リクエストを受け取り、
 * 結果やライフサイクルイベントを scriptEvent で通知するハンドラ
 *
 * ── プロトコル ──
 *
 * リクエスト (受信):
 *   scriptEvent ID: HSKZTIMER:request
 *   message: JSON {
 *     requestId: string,      // リクエスト識別子（レスポンスの紐づけ用）
 *     caller: string,         // 呼び出し元の namespace（レスポンス送信先）
 *     action: string,         // 操作種別
 *     id?: string,            // タイマーID
 *     params?: object         // アクション固有パラメータ
 *   }
 *
 * レスポンス (送信):
 *   scriptEvent ID: HSKZTIMER:response
 *   message: JSON {
 *     requestId: string,
 *     caller: string,
 *     success: boolean,
 *     data?: any,
 *     error?: string
 *   }
 *
 * イベント通知 (送信):
 *   scriptEvent ID: HSKZTIMER:event
 *   message: JSON {
 *     caller: string,
 *     timerId: string,
 *     event: string,          // start | pause | resume | reset | complete | addTime
 *     remainingTime: number,
 *     previousState: string,
 *     addedTicks?: number
 *   }
 */

/** @type {Map<string, string>} timerId → caller namespace のマッピング */
const timerCallerMap = new Map()

/**
 * @param {string} requestId
 * @param {string} caller
 * @param {boolean} success
 * @param {any} [data]
 * @param {string} [error]
 */
function sendResponse(requestId, caller, success, data, error) {
    const payload = { requestId, caller, success, data, error }
    try {
        system.sendScriptEvent('HSKZTIMER:response', JSON.stringify(payload))
    } catch (e) {
        Logger.error('ScriptEventHandler', `failed to send response for '${requestId}':`, e)
    }
}

/**
 * @param {string} caller
 * @param {import("./timerClass.js").TimerEventData} eventData
 */
function sendEvent(caller, eventData) {
    const payload = {
        caller,
        timerId: eventData.timer.name,
        event: eventData.event,
        remainingTime: eventData.remainingTime,
        previousState: eventData.previousState,
        addedTicks: eventData.addedTicks,
    }
    try {
        system.sendScriptEvent('HSKZTIMER:event', JSON.stringify(payload))
    } catch (e) {
        Logger.error('ScriptEventHandler', `failed to send event '${eventData.event}' for '${eventData.timer.name}':`, e)
    }
}

/**
 * @param {import("./timerClass.js").TimerClass} timer
 * @param {string} caller
 */
function attachEventListeners(timer, caller) {
    /** @type {import("./timerClass.js").TimerEvent[]} */
    const events = ['start', 'pause', 'resume', 'reset', 'complete', 'addTime']
    for (const event of events) {
        timer.on(event, (data) => {
            sendEvent(caller, data)
            // タイマー完了時に caller マップを自動クリーンアップ
            if (event === 'complete') {
                timerCallerMap.delete(timer.name)
            }
        })
    }
}

// ── アクションハンドラ ──

/**
 * @typedef {object} RequestPayload
 * @property {string} requestId
 * @property {string} caller
 * @property {string} action
 * @property {string} [id]
 * @property {Record<string, any>} [params]
 */

/** @type {Record<string, (req: RequestPayload) => void>} */
const actionHandlers = {
    create(req) {
        const { id, params = {} } = req
        if (!id) return sendResponse(req.requestId, req.caller, false, undefined, 'missing timer id')

        const duration = params.duration
        if (typeof duration !== 'number' || duration < 0) {
            return sendResponse(req.requestId, req.caller, false, undefined, 'missing or invalid params.duration')
        }

        const isAlreadyExisting = TimerManager.has(id)
        const timer = TimerManager.create(id, duration, () => { })

        if (!isAlreadyExisting) {
            timerCallerMap.set(id, req.caller)
            attachEventListeners(timer, req.caller)
        }

        if (params.autoStart) {
            timer.start()
        }

        sendResponse(req.requestId, req.caller, true, { id, duration })
    },

    start(req) {
        if (!req.id) return sendResponse(req.requestId, req.caller, false, undefined, 'missing timer id')
        const success = TimerManager.start(req.id)
        if (!success) return sendResponse(req.requestId, req.caller, false, undefined, `timer '${req.id}' not found`)
        sendResponse(req.requestId, req.caller, true)
    },

    pause(req) {
        if (!req.id) return sendResponse(req.requestId, req.caller, false, undefined, 'missing timer id')
        const success = TimerManager.pause(req.id)
        if (!success) return sendResponse(req.requestId, req.caller, false, undefined, `timer '${req.id}' not found`)
        sendResponse(req.requestId, req.caller, true)
    },

    resume(req) {
        if (!req.id) return sendResponse(req.requestId, req.caller, false, undefined, 'missing timer id')
        const success = TimerManager.resume(req.id)
        if (!success) return sendResponse(req.requestId, req.caller, false, undefined, `timer '${req.id}' not found`)
        sendResponse(req.requestId, req.caller, true)
    },

    reset(req) {
        if (!req.id) return sendResponse(req.requestId, req.caller, false, undefined, 'missing timer id')
        const success = TimerManager.reset(req.id)
        if (!success) return sendResponse(req.requestId, req.caller, false, undefined, `timer '${req.id}' not found`)
        sendResponse(req.requestId, req.caller, true)
    },

    addTime(req) {
        if (!req.id) return sendResponse(req.requestId, req.caller, false, undefined, 'missing timer id')
        const ticks = req.params?.ticks
        if (typeof ticks !== 'number') {
            return sendResponse(req.requestId, req.caller, false, undefined, 'missing or invalid params.ticks')
        }
        const success = TimerManager.addTime(req.id, ticks)
        if (!success) return sendResponse(req.requestId, req.caller, false, undefined, `timer '${req.id}' not found`)
        const remaining = TimerManager.getRemainingTime(req.id)
        sendResponse(req.requestId, req.caller, true, { remaining })
    },

    getRemainingTime(req) {
        if (!req.id) return sendResponse(req.requestId, req.caller, false, undefined, 'missing timer id')
        const remaining = TimerManager.getRemainingTime(req.id)
        if (remaining === null) return sendResponse(req.requestId, req.caller, false, undefined, `timer '${req.id}' not found`)
        sendResponse(req.requestId, req.caller, true, { remaining })
    },

    isActive(req) {
        if (!req.id) return sendResponse(req.requestId, req.caller, false, undefined, 'missing timer id')
        const active = TimerManager.isActive(req.id)
        sendResponse(req.requestId, req.caller, true, { active })
    },

    getAll(req) {
        const all = TimerManager.getAll()
        sendResponse(req.requestId, req.caller, true, { timers: all })
    },

    getCount(req) {
        const count = TimerManager.getCount()
        sendResponse(req.requestId, req.caller, true, { count })
    },

    delete(req) {
        if (!req.id) return sendResponse(req.requestId, req.caller, false, undefined, 'missing timer id')
        const success = TimerManager.delete(req.id)
        timerCallerMap.delete(req.id)
        if (!success) return sendResponse(req.requestId, req.caller, false, undefined, `timer '${req.id}' not found`)
        sendResponse(req.requestId, req.caller, true)
    },
}

// ── scriptEvent 受信 ──

system.afterEvents.scriptEventReceive.subscribe((ev) => {
    if (ev.id !== 'HSKZTIMER:request') return

    /** @type {RequestPayload} */
    let req
    try {
        req = JSON.parse(ev.message)
    } catch (e) {
        Logger.error('ScriptEventHandler', 'failed to parse request:', e)
        return
    }

    if (!req.requestId || !req.caller || !req.action) {
        Logger.error('ScriptEventHandler', 'invalid request: missing requestId, caller, or action')
        return
    }

    const handler = actionHandlers[req.action]
    if (!handler) {
        sendResponse(req.requestId, req.caller, false, undefined, `unknown action '${req.action}'`)
        return
    }

    try {
        handler(req)
    } catch (e) {
        Logger.error('ScriptEventHandler', `error handling action '${req.action}':`, e)
        sendResponse(req.requestId, req.caller, false, undefined, `internal error: ${e}`)
    }
})