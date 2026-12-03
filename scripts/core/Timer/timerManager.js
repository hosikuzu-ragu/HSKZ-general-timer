// @ts-check
import { Logger } from "../../utils/logger.js"
import { TimerClass } from "./timerClass.js"

class TimerManagerClass {
    constructor() {
        /** @type {Map<string, TimerClass>} */
        this.timers = new Map()
    }

    /**
     * タイマーを取得（未登録の場合は null）
     * @param {string} id
     * @returns {TimerClass | null}
     */
    get(id) {
        return this.timers.get(id) ?? null
    }

    /**
     * タイマーが存在するかどうか
     * @param {string} id
     * @returns {boolean}
     */
    has(id) {
        return this.timers.has(id)
    }

    /**
     * 内部取得用（見つからない場合にログ出力）
     * @param {string} id
     * @returns {TimerClass | null}
     */
    _getTimer(id) {
        const timer = this.get(id)
        if (!timer) {
            Logger.warn('TimerManager', `timer '${id}' not found`)
            return null
        }
        return timer
    }

    /**
     * タイマーを生成して登録
     * @param {string} id
     * @param {number} durationTick
     * @param {() => void} callback
     * @returns {TimerClass}
     */
    create(id, durationTick, callback) {
        const existing = this.timers.get(id)
        if (existing) {
            Logger.warn('TimerManager', `timer '${id}' already exists`)
            return existing
        }

        const timer = new TimerClass(id, durationTick, () => {
            try {
                callback()
            } finally {
                this.timers.delete(id)
            }
        })

        this.timers.set(id, timer)
        return timer
    }

    /**
     * タイマーを破棄・削除
     * @param {string} id
     * @returns {boolean} 削除できたかどうか
     */
    delete(id) {
        const timer = this.timers.get(id)
        if (timer) {
            timer.dispose()
            this.timers.delete(id)
            return true
        }
        return false
    }

    /**
     * 条件に合致するタイマーを削除
     * @param {(id: string, timer: TimerClass) => boolean} predicate
     */
    deleteWhere(predicate) {
        /** @type {string[]} */
        const toDelete = []
        this.timers.forEach((timer, id) => {
            if (predicate(id, timer)) {
                toDelete.push(id)
            }
        })
        toDelete.forEach(id => this.delete(id))
    }

    /**
     * 全てのタイマーを破棄・削除
     */
    deleteAll() {
        this.timers.forEach(timer => timer.dispose())
        this.timers.clear()
    }

    // ── 個別操作 ──

    /**
     * タイマーを開始
     * @param {string} id
     * @returns {boolean} 成功したかどうか
     */
    start(id) {
        const timer = this._getTimer(id)
        if (!timer) return false
        timer.start()
        return true
    }

    /**
     * タイマーを一時停止
     * @param {string} id
     * @returns {boolean} 成功したかどうか
     */
    pause(id) {
        const timer = this._getTimer(id)
        if (!timer) return false
        timer.pause()
        return true
    }

    /**
     * タイマーを再開
     * @param {string} id
     * @returns {boolean} 成功したかどうか
     */
    resume(id) {
        const timer = this._getTimer(id)
        if (!timer) return false
        timer.resume()
        return true
    }

    /**
     * タイマーをリセット（インスタンスは保持）
     * @param {string} id
     * @returns {boolean} 成功したかどうか
     */
    reset(id) {
        const timer = this._getTimer(id)
        if (!timer) return false
        timer.reset()
        return true
    }

    /**
     * タイマーの時間を調整
     * @param {string} id
     * @param {number} ticks
     * @returns {boolean} 成功したかどうか
     */
    addTime(id, ticks) {
        const timer = this._getTimer(id)
        if (!timer) return false
        timer.addTime(ticks)
        return true
    }

    // ── 参照系 ──

    /**
     * 残り tick 数を取得（存在しない場合は null）
     * @param {string} id
     * @returns {number | null}
     */
    getRemainingTime(id) {
        const timer = this._getTimer(id)
        if (!timer) return null
        return timer.getRemainingTime()
    }

    /**
     * タイマーがアクティブ（IDLE以外）かどうか
     * @param {string} id
     * @returns {boolean}
     */
    isActive(id) {
        const timer = this.timers.get(id)
        return timer ? timer.isActive() : false
    }

    // ── 一括操作 ──

    startAll() {
        this.timers.forEach(timer => timer.start())
    }

    pauseAll() {
        this.timers.forEach(timer => timer.pause())
    }

    resumeAll() {
        this.timers.forEach(timer => timer.resume())
    }

    /**
     * 全タイマーをリセット（削除はしない）
     */
    resetAll() {
        this.timers.forEach(timer => timer.reset())
    }

    // ── 情報取得 ──

    /**
     * @returns {number}
     */
    getCount() {
        return this.timers.size
    }

    /**
     * @returns {{id: string, remaining: number, isActive: boolean}[]}
     */
    getAll() {
        /** @type {{id: string, remaining: number, isActive: boolean}[]} */
        const result = []
        this.timers.forEach((timer, id) => {
            result.push({
                id,
                remaining: timer.getRemainingTime(),
                isActive: timer.isActive()
            })
        })
        return result
    }

    logInfo() {
        if (this.timers.size === 0) {
            Logger.info('TimerManager', 'no timers')
            return
        }

        Logger.info('TimerManager', `total: ${this.timers.size}`)
        this.timers.forEach((timer, id) => {
            const remaining = timer.getRemainingTime()
            const status = timer.isRunning ? '▶' : timer.isPaused ? '⏸' : '⏹'
            Logger.info('TimerManager', `${status} ${id}: ${remaining}tick`)
        })
    }
}

const TimerManager = new TimerManagerClass()

export { TimerManager }
