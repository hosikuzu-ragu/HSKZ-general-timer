import { system } from "@minecraft/server";
import { Logger } from "../../utils/logger.ts";

/** タイマーの状態 */
export const TimerState = {
  IDLE: "idle",
  RUNNING: "running",
  PAUSED: "paused",
} as const;

export type TimerStateValue = (typeof TimerState)[keyof typeof TimerState];

export type TimerEvent =
  | "start"
  | "pause"
  | "resume"
  | "reset"
  | "complete"
  | "addTime";

export interface TimerEventData {
  timer: TimerClass;
  event: TimerEvent;
  remainingTime: number;
  previousState: TimerStateValue;
  /** addTime イベント時のみ */
  addedTicks?: number;
}

export type TimerEventListener = (data: TimerEventData) => void;

export class TimerClass {
  name: string;
  duration: number;
  callback: () => void;
  startTime: number | null;
  /** 一時停止中に経過済みの tick 数 */
  elapsedBeforePause: number;
  timeoutId: number | null;
  state: TimerStateValue;
  /** dispose済みフラグ */
  _disposed: boolean;
  _listeners: Map<TimerEvent, TimerEventListener[]>;

  constructor(name: string, durationTick: number, callback: () => void) {
    this.name = name;
    this.duration = Math.max(0, durationTick);
    this.callback = callback;

    this.startTime = null;
    this.elapsedBeforePause = 0;
    this.timeoutId = null;
    this.state = TimerState.IDLE;
    this._disposed = false;

    this._listeners = new Map();
  }

  // ── getter ──

  get isRunning(): boolean {
    return this.state === TimerState.RUNNING;
  }

  get isPaused(): boolean {
    return this.state === TimerState.PAUSED;
  }

  // ── イベント登録 ──

  /**
   * @returns チェーン呼び出し用
   */
  on(event: TimerEvent, listener: TimerEventListener): this {
    if (!this._listeners.has(event)) {
      this._listeners.set(event, []);
    }
    this._listeners.get(event)?.push(listener);
    return this;
  }

  off(event: TimerEvent, listener: TimerEventListener): this {
    const listeners = this._listeners.get(event);
    if (listeners) {
      const idx = listeners.indexOf(listener);
      if (idx !== -1) listeners.splice(idx, 1);
    }
    return this;
  }

  /**
   * 指定したイベントまたは全イベントのリスナーを解除
   */
  removeAllListeners(event?: TimerEvent): this {
    if (event) {
      this._listeners.delete(event);
    } else {
      this._listeners.clear();
    }
    return this;
  }

  onStart(listener: TimerEventListener): this {
    return this.on("start", listener);
  }
  onPause(listener: TimerEventListener): this {
    return this.on("pause", listener);
  }
  onResume(listener: TimerEventListener): this {
    return this.on("resume", listener);
  }
  onReset(listener: TimerEventListener): this {
    return this.on("reset", listener);
  }
  onComplete(listener: TimerEventListener): this {
    return this.on("complete", listener);
  }
  onAddTime(listener: TimerEventListener): this {
    return this.on("addTime", listener);
  }

  // ── 操作 ──

  start(): void {
    if (this.isRunning) {
      Logger.info(this.name, "the timer is already running");
      return;
    }
    if (this.isPaused) {
      this.resume();
      return;
    }
    const prevState = this.state;
    this.state = TimerState.RUNNING;
    this.startTime = system.currentTick;
    this.elapsedBeforePause = 0;
    this._scheduleTimeout(this.duration);
    this._emit("start", prevState);
  }

  pause(): void {
    if (!this.isRunning) {
      Logger.info(this.name, "the timer is not running");
      return;
    }
    const prevState = this.state;
    this._clearTimeout();
    this.elapsedBeforePause = this._getElapsedTicks();
    this.startTime = null;
    this.state = TimerState.PAUSED;
    this._emit("pause", prevState);
  }

  resume(): void {
    if (this.isRunning) {
      Logger.info(this.name, "the timer is already running");
      return;
    }
    if (this.state === TimerState.IDLE) {
      Logger.info(this.name, "the timer has not been started");
      return;
    }
    const remainingTicks = Math.max(0, this.duration - this.elapsedBeforePause);
    if (remainingTicks <= 0) {
      this._complete();
      return;
    }
    const prevState = this.state;
    this.state = TimerState.RUNNING;
    this.startTime = system.currentTick;
    this._scheduleTimeout(remainingTicks);
    this._emit("resume", prevState);
  }

  reset(): void {
    const prevState = this.state;
    this._clearTimeout();
    this.state = TimerState.IDLE;
    this.startTime = null;
    this.elapsedBeforePause = 0;
    this._emit("reset", prevState);
  }

  /**
   * タイマーに時間を追加・短縮する
   * 正の値で延長、負の値で短縮
   * @param ticks 追加する tick 数
   */
  addTime(ticks: number): void {
    const oldDuration = this.duration;
    const prevState = this.state;
    this.duration = Math.max(0, this.duration + ticks);

    if (this.isRunning) {
      this._clearTimeout();
      const remaining = this.getRemainingTime();
      if (remaining <= 0) {
        this._emit("addTime", prevState, ticks);
        this._complete();
        return;
      } else {
        this._scheduleTimeout(remaining);
      }
    } else if (this.isPaused) {
      if (this.getRemainingTime() <= 0) {
        this._emit("addTime", prevState, ticks);
        this._complete();
        return;
      }
    }
    // IDLE 状態の場合は duration の変更のみ

    this._emit("addTime", prevState, ticks);
    Logger.info(
      this.name,
      `duration changed: ${oldDuration} => ${this.duration} (${ticks >= 0 ? "+" : ""}${ticks})`,
    );
  }

  // ── 参照 ──

  getRemainingTime(): number {
    if (this.isRunning) {
      return Math.max(0, this.duration - this._getElapsedTicks());
    }
    return Math.max(0, this.duration - this.elapsedBeforePause);
  }

  isActive(): boolean {
    return this.state !== TimerState.IDLE;
  }

  /**
   * タイマーを停止し、リスナーを解放する
   */
  dispose(): void {
    this._disposed = true;
    this._clearTimeout();
    this.state = TimerState.IDLE;
    this.startTime = null;
    this.elapsedBeforePause = 0;
    this._listeners.clear();
  }

  // ── private helpers ──

  _emit(event: TimerEvent, previousState: TimerStateValue, addedTicks?: number): void {
    const listeners = this._listeners.get(event);
    if (!listeners || listeners.length === 0) return;

    const data: TimerEventData = {
      timer: this,
      event,
      remainingTime: this.getRemainingTime(),
      previousState,
    };
    if (addedTicks !== undefined) {
      data.addedTicks = addedTicks;
    }

    for (const listener of [...listeners]) {
      try {
        listener(data);
      } catch (e) {
        Logger.error(this.name, `error in '${event}' listener:`, e);
      }
    }
  }

  _complete(): void {
    if (this._disposed) return;
    const prevState = this.state;
    this._clearTimeout();
    this.state = TimerState.IDLE;
    this.startTime = null;
    this.elapsedBeforePause = 0;

    try {
      this.callback();
    } catch (e) {
      Logger.error(this.name, "error in callback:", e);
    }

    this._emit("complete", prevState);
  }

  _getElapsedTicks(): number {
    return (
      this.elapsedBeforePause +
      (system.currentTick - (this.startTime ?? system.currentTick))
    );
  }

  _scheduleTimeout(delayTicks: number): void {
    this.timeoutId = system.runTimeout(() => {
      if (this._disposed) return;
      this._complete();
    }, Math.max(0, delayTicks));
  }

  _clearTimeout(): void {
    if (this.timeoutId !== null) {
      system.clearRun(this.timeoutId);
      this.timeoutId = null;
    }
  }
}
