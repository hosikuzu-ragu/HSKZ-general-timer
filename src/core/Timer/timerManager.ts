import { Logger } from "../../utils/logger.ts";
import { TimerClass } from "./timerClass.ts";

class TimerManagerClass {
  timers: Map<string, TimerClass>;

  constructor() {
    this.timers = new Map();
  }

  /**
   * タイマーを取得（未登録の場合は null）
   */
  get(id: string): TimerClass | null {
    return this.timers.get(id) ?? null;
  }

  /**
   * タイマーが存在するかどうか
   */
  has(id: string): boolean {
    return this.timers.has(id);
  }

  /**
   * 内部取得用（見つからない場合にログ出力）
   */
  _getTimer(id: string): TimerClass | null {
    const timer = this.get(id);
    if (!timer) {
      Logger.warn("TimerManager", `timer '${id}' not found`);
      return null;
    }
    return timer;
  }

  /**
   * タイマーを生成して登録
   */
  create(id: string, durationTick: number, callback: () => void): TimerClass {
    const existing = this.timers.get(id);
    if (existing) {
      Logger.warn("TimerManager", `timer '${id}' already exists`);
      return existing;
    }

    const timer = new TimerClass(id, durationTick, () => {
      try {
        callback();
      } finally {
        this.timers.delete(id);
      }
    });

    this.timers.set(id, timer);
    return timer;
  }

  /**
   * タイマーを破棄・削除
   * @returns 削除できたかどうか
   */
  delete(id: string): boolean {
    const timer = this.timers.get(id);
    if (timer) {
      timer.dispose();
      this.timers.delete(id);
      return true;
    }
    return false;
  }

  /**
   * 条件に合致するタイマーを削除
   */
  deleteWhere(predicate: (id: string, timer: TimerClass) => boolean): void {
    const toDelete: string[] = [];
    this.timers.forEach((timer, id) => {
      if (predicate(id, timer)) {
        toDelete.push(id);
      }
    });
    toDelete.forEach((id) => this.delete(id));
  }

  /**
   * 全てのタイマーを破棄・削除
   */
  deleteAll(): void {
    this.timers.forEach((timer) => timer.dispose());
    this.timers.clear();
  }

  // ── 個別操作 ──

  /**
   * タイマーを開始
   * @returns 成功したかどうか
   */
  start(id: string): boolean {
    const timer = this._getTimer(id);
    if (!timer) return false;
    timer.start();
    return true;
  }

  /**
   * タイマーを一時停止
   * @returns 成功したかどうか
   */
  pause(id: string): boolean {
    const timer = this._getTimer(id);
    if (!timer) return false;
    timer.pause();
    return true;
  }

  /**
   * タイマーを再開
   * @returns 成功したかどうか
   */
  resume(id: string): boolean {
    const timer = this._getTimer(id);
    if (!timer) return false;
    timer.resume();
    return true;
  }

  /**
   * タイマーをリセット（インスタンスは保持）
   * @returns 成功したかどうか
   */
  reset(id: string): boolean {
    const timer = this._getTimer(id);
    if (!timer) return false;
    timer.reset();
    return true;
  }

  /**
   * タイマーの時間を調整
   * @returns 成功したかどうか
   */
  addTime(id: string, ticks: number): boolean {
    const timer = this._getTimer(id);
    if (!timer) return false;
    timer.addTime(ticks);
    return true;
  }

  // ── 参照系 ──

  /**
   * 残り tick 数を取得（存在しない場合は null）
   */
  getRemainingTime(id: string): number | null {
    const timer = this._getTimer(id);
    if (!timer) return null;
    return timer.getRemainingTime();
  }

  /**
   * タイマーがアクティブ（IDLE以外）かどうか
   */
  isActive(id: string): boolean {
    const timer = this.timers.get(id);
    return timer ? timer.isActive() : false;
  }

  // ── 一括操作 ──

  startAll(): void {
    this.timers.forEach((timer) => timer.start());
  }

  pauseAll(): void {
    this.timers.forEach((timer) => timer.pause());
  }

  resumeAll(): void {
    this.timers.forEach((timer) => timer.resume());
  }

  /**
   * 全タイマーをリセット（削除はしない）
   */
  resetAll(): void {
    this.timers.forEach((timer) => timer.reset());
  }

  // ── 情報取得 ──

  getCount(): number {
    return this.timers.size;
  }

  getAll(): { id: string; remaining: number; isActive: boolean }[] {
    const result: { id: string; remaining: number; isActive: boolean }[] = [];
    this.timers.forEach((timer, id) => {
      result.push({
        id,
        remaining: timer.getRemainingTime(),
        isActive: timer.isActive(),
      });
    });
    return result;
  }

  logInfo(): void {
    if (this.timers.size === 0) {
      Logger.info("TimerManager", "no timers");
      return;
    }

    Logger.info("TimerManager", `total: ${this.timers.size}`);
    this.timers.forEach((timer, id) => {
      const remaining = timer.getRemainingTime();
      const status = timer.isRunning ? "▶" : timer.isPaused ? "⏸" : "⏹";
      Logger.info("TimerManager", `${status} ${id}: ${remaining}tick`);
    });
  }
}

const TimerManager = new TimerManagerClass();

export { TimerManager };
