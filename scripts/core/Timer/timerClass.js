// @ts-check
import { system } from "@minecraft/server"
import { Logger } from "../../utils/logger.js"

/** タイマーの状態 */
const TimerState = /** @type {const} */ ({
    IDLE: 'idle',
    RUNNING: 'running',
    PAUSED: 'paused',
})

/**
 * @typedef {typeof TimerState[keyof typeof TimerState]} TimerStateValue
 */

/**
 * @typedef {'start' | 'pause' | 'resume' | 'reset' | 'complete' | 'addTime'} TimerEvent
 */

/**
 * @typedef {object} TimerEventData
 * @property {TimerClass} timer
 * @property {TimerEvent} event
 * @property {number} remainingTime
 * @property {TimerStateValue} previousState
 * @property {number} [addedTicks] addTime イベント時のみ
 */

/**
 * @typedef {(data: TimerEventData) => void} TimerEventListener
 */

class TimerClass {
    /**
     * @param {string} name
     * @param {number} durationTick
     * @param {() => void} callback
     */
    constructor(name, durationTick, callback) {
        this.name = name
        this.duration = Math.max(0, durationTick)
        this.callback = callback

        /** @type {number | null} */
        this.startTime = null
        /** @type {number} 一時停止中に経過済みの tick 数 */
        this.elapsedBeforePause = 0
        /** @type {number | null} */
        this.timeoutId = null
        /** @type {TimerStateValue} */
        this.state = TimerState.IDLE
        /** @type {boolean} dispose済みフラグ */
        this._disposed = false

        /** @type {Map<TimerEvent, TimerEventListener[]>} */
        this._listeners = new Map()
    }

    // ── getter ──

    get isRunning() {
        return this.state === TimerState.RUNNING
    }

    get isPaused() {
        return this.state === TimerState.PAUSED
    }

    // ── イベント登録 ──

    /**
     * @param {TimerEvent} event
     * @param {TimerEventListener} listener
     * @returns {this} チェーン呼び出し用
     */
    on(event, listener) {
        if (!this._listeners.has(event)) {
            this._listeners.set(event, [])
        }
        this._listeners.get(event)?.push(listener)
        return this
    }

    /**
     * @param {TimerEvent} event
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
     * @param {TimerEvent} [event]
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

    onStart(/** @type {TimerEventListener} */ listener) { return this.on('start', listener) }
    onPause(/** @type {TimerEventListener} */ listener) { return this.on('pause', listener) }
    onResume(/** @type {TimerEventListener} */ listener) { return this.on('resume', listener) }
    onReset(/** @type {TimerEventListener} */ listener) { return this.on('reset', listener) }
    onComplete(/** @type {TimerEventListener} */ listener) { return this.on('complete', listener) }
    onAddTime(/** @type {TimerEventListener} */ listener) { return this.on('addTime', listener) }

    // ── 操作 ──

    start() {
        if (this.isRunning) {
            Logger.info(this.name, 'the timer is already running')
            return
        }
        if (this.isPaused) {
            this.resume()
            return
        }
        const prevState = this.state
        this.state = TimerState.RUNNING
        this.startTime = system.currentTick
        this.elapsedBeforePause = 0
        this._scheduleTimeout(this.duration)
        this._emit('start', prevState)
    }

    pause() {
        if (!this.isRunning) {
            Logger.info(this.name, 'the timer is not running')
            return
        }
        const prevState = this.state
        this._clearTimeout()
        this.elapsedBeforePause = this._getElapsedTicks()
        this.startTime = null
        this.state = TimerState.PAUSED
        this._emit('pause', prevState)
    }

    resume() {
        if (this.isRunning) {
            Logger.info(this.name, 'the timer is already running')
            return
        }
        if (this.state === TimerState.IDLE) {
            Logger.info(this.name, 'the timer has not been started')
            return
        }
        const remainingTicks = Math.max(0, this.duration - this.elapsedBeforePause)
        if (remainingTicks <= 0) {
            this._complete()
            return
        }
        const prevState = this.state
        this.state = TimerState.RUNNING
        this.startTime = system.currentTick
        this._scheduleTimeout(remainingTicks)
        this._emit('resume', prevState)
    }

    reset() {
        const prevState = this.state
        this._clearTimeout()
        this.state = TimerState.IDLE
        this.startTime = null
        this.elapsedBeforePause = 0
        this._emit('reset', prevState)
    }

    /**
     * タイマーに時間を追加・短縮する
     * 正の値で延長、負の値で短縮
     * @param {number} ticks 追加する tick 数
     */
    addTime(ticks) {
        const oldDuration = this.duration
        const prevState = this.state
        this.duration = Math.max(0, this.duration + ticks)

        if (this.isRunning) {
            this._clearTimeout()
            const remaining = this.getRemainingTime()
            if (remaining <= 0) {
                this._emit('addTime', prevState, ticks)
                this._complete()
                return
            } else {
                this._scheduleTimeout(remaining)
            }
        } else if (this.isPaused) {
            if (this.getRemainingTime() <= 0) {
                this._emit('addTime', prevState, ticks)
                this._complete()
                return
            }
        }
        // IDLE 状態の場合は duration の変更のみ

        this._emit('addTime', prevState, ticks)
        Logger.info(this.name, `duration changed: ${oldDuration} => ${this.duration} (${ticks >= 0 ? '+' : ''}${ticks})`)
    }

    // ── 参照 ──

    getRemainingTime() {
        if (this.isRunning) {
            return Math.max(0, this.duration - this._getElapsedTicks())
        }
        return Math.max(0, this.duration - this.elapsedBeforePause)
    }

    isActive() {
        return this.state !== TimerState.IDLE
    }

    /**
     * タイマーを停止し、リスナーを解放する
     */
    dispose() {
        this._disposed = true
        this._clearTimeout()
        this.state = TimerState.IDLE
        this.startTime = null
        this.elapsedBeforePause = 0
        this._listeners.clear()
    }

    // ── private helpers ──

    /**
     * @param {TimerEvent} event
     * @param {TimerStateValue} previousState
     * @param {number} [addedTicks]
     */
    _emit(event, previousState, addedTicks) {
        const listeners = this._listeners.get(event)
        if (!listeners || listeners.length === 0) return

        /** @type {TimerEventData} */
        const data = {
            timer: this,
            event,
            remainingTime: this.getRemainingTime(),
            previousState,
        }
        if (addedTicks !== undefined) {
            data.addedTicks = addedTicks
        }

        for (const listener of [...listeners]) {
            try {
                listener(data)
            } catch (e) {
                Logger.error(this.name, `error in '${event}' listener:`, e)
            }
        }
    }

    _complete() {
        if (this._disposed) return
        const prevState = this.state
        this._clearTimeout()
        this.state = TimerState.IDLE
        this.startTime = null
        this.elapsedBeforePause = 0

        try {
            this.callback()
        } catch (e) {
            Logger.error(this.name, 'error in callback:', e)
        }

        this._emit('complete', prevState)
    }

    _getElapsedTicks() {
        return this.elapsedBeforePause + (system.currentTick - (this.startTime ?? system.currentTick))
    }

    /**
     * @param {number} delayTicks
     */
    _scheduleTimeout(delayTicks) {
        this.timeoutId = system.runTimeout(() => {
            if (this._disposed) return
            this._complete()
        }, Math.max(0, delayTicks))
    }

    _clearTimeout() {
        if (this.timeoutId !== null) {
            system.clearRun(this.timeoutId)
            this.timeoutId = null
        }
    }
}

export { TimerClass, TimerState }