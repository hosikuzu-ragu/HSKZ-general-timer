// src/globalConfig/globalConfig.ts
var globalConfig_default = {
  logPrefix: "[\xA7eHSKZ-general-timer\xA7r]"
};

// src/utils/logger.ts
var LOG_PREFIX = globalConfig_default.logPrefix;
var Logger = {
  info: (...args) => {
    console.log(LOG_PREFIX, ...args);
  },
  warn: (...args) => {
    console.warn(LOG_PREFIX, ...args);
  },
  error: (...args) => {
    console.error(LOG_PREFIX, ...args);
  }
};

// src/core/Timer/customCommand.ts
import {
  CommandPermissionLevel,
  CustomCommandStatus as CustomCommandStatus3,
  Player,
  system as system5,
  world
} from "@minecraft/server";

// node_modules/@hosikuzu/shared/src/core/CustomCommandManager/config.ts
var CustomCommandConfig = {
  // pack 側が setCustomCommandNameSpace() で設定するまで空。
  // 未設定のままコマンドを組み立てると名前が ":コマンド名" になってしまうので、
  // パックのエントリ冒頭で必ず設定すること。
  NAME_SPACE: "",
  defaultSettings: {
    cheatsRequired: true
  }
};
function setCustomCommandNameSpace(nameSpace) {
  CustomCommandConfig.NAME_SPACE = nameSpace;
}

// node_modules/@hosikuzu/shared/src/core/CustomCommandManager/main.ts
import {
  CustomCommandParamType,
  CustomCommandStatus,
  system
} from "@minecraft/server";
var config = CustomCommandConfig;
var CustomCommandLoaders = [];
system.beforeEvents.startup.subscribe((ev) => {
  for (const loader of CustomCommandLoaders) {
    loader(ev);
  }
});
var CustomCommandBuilder = class {
  static success(message) {
    return { message, status: CustomCommandStatus.Success };
  }
  static failure(message) {
    return { message, status: CustomCommandStatus.Failure };
  }
  name;
  description;
  permissionLevel;
  cheatsRequired;
  #mandatoryParameters;
  #optionalParameters;
  #CCenums;
  #handler;
  constructor() {
    this.name = void 0;
    this.description = void 0;
    this.permissionLevel = void 0;
    this.cheatsRequired = config.defaultSettings.cheatsRequired;
    this.#mandatoryParameters = [];
    this.#optionalParameters = [];
    this.#CCenums = [];
    this.#handler = null;
  }
  /**
   * Prepends the namespace to a given name and converts it to lower case.
   */
  #getNamespacedName(name) {
    return `${config.NAME_SPACE}:${name.toLowerCase()}`;
  }
  /**
   * Adds a command parameter, ensuring that mandatory parameters are not added after optional ones.
   */
  #addParameter(customCommandParameter, isOptional) {
    if (isOptional) {
      this.#optionalParameters.push(customCommandParameter);
      return;
    }
    if (this.#optionalParameters.length > 0) {
      throw new Error(
        "You cannot add a mandatory parameter after adding an optional parameter."
      );
    }
    this.#mandatoryParameters.push(customCommandParameter);
  }
  /**
   * Creates a parameter object and adds it to the command.
   */
  #createAndAddParameter(name, type, isOptional) {
    this.#addParameter(
      {
        name: this.#getNamespacedName(name),
        type
      },
      isOptional
    );
  }
  /** @deprecated */
  details(customCommandDetails) {
    this.name = this.#getNamespacedName(customCommandDetails.name);
    this.description = customCommandDetails.description;
    this.permissionLevel = customCommandDetails.permissionLevel;
    if (customCommandDetails.cheatsRequired !== void 0)
      this.cheatsRequired = customCommandDetails.cheatsRequired;
    return this;
  }
  setName(name) {
    this.name = this.#getNamespacedName(name);
    return this;
  }
  setDescription(contents) {
    this.description = contents;
    return this;
  }
  setPermissionLevel(permissionLevel) {
    this.permissionLevel = permissionLevel;
    return this;
  }
  setCheatsRequired(cheatsRequired) {
    this.cheatsRequired = cheatsRequired;
  }
  // ------parameters------
  blockType(name, isOptional = false) {
    this.#createAndAddParameter(
      name,
      CustomCommandParamType.BlockType,
      isOptional
    );
    return this;
  }
  boolean(name, isOptional = false) {
    this.#createAndAddParameter(
      name,
      CustomCommandParamType.Boolean,
      isOptional
    );
    return this;
  }
  entitySelector(name, isOptional = false) {
    this.#createAndAddParameter(
      name,
      CustomCommandParamType.EntitySelector,
      isOptional
    );
    return this;
  }
  entityType(name, isOptional = false) {
    this.#createAndAddParameter(
      name,
      CustomCommandParamType.EntityType,
      isOptional
    );
    return this;
  }
  enum(name, values, isOptional = false) {
    const namespacedName = this.#getNamespacedName(name);
    this.#addParameter(
      {
        name: namespacedName,
        type: CustomCommandParamType.Enum
      },
      isOptional
    );
    this.#CCenums.push({
      name: namespacedName,
      values
    });
    return this;
  }
  float(name, isOptional = false) {
    this.#createAndAddParameter(name, CustomCommandParamType.Float, isOptional);
    return this;
  }
  integer(name, isOptional = false) {
    this.#createAndAddParameter(
      name,
      CustomCommandParamType.Integer,
      isOptional
    );
    return this;
  }
  itemtype(name, isOptional = false) {
    this.#createAndAddParameter(
      name,
      CustomCommandParamType.ItemType,
      isOptional
    );
    return this;
  }
  location(name, isOptional = false) {
    this.#createAndAddParameter(
      name,
      CustomCommandParamType.Location,
      isOptional
    );
    return this;
  }
  playerSelector(name, isOptional = false) {
    this.#createAndAddParameter(
      name,
      CustomCommandParamType.PlayerSelector,
      isOptional
    );
    return this;
  }
  string(name, isOptional = false) {
    this.#createAndAddParameter(
      name,
      CustomCommandParamType.String,
      isOptional
    );
    return this;
  }
  // ------handler------
  handler(handler) {
    this.#handler = handler;
    return this;
  }
  register() {
    const loader = (ev) => {
      const customCommandRegistry = ev.customCommandRegistry;
      for (const CCenum of this.#CCenums) {
        customCommandRegistry.registerEnum(CCenum.name, CCenum.values);
      }
      if (this.name !== void 0 && this.description !== void 0 && this.permissionLevel !== void 0) {
        const customCommand = {
          name: this.name,
          description: this.description,
          permissionLevel: this.permissionLevel,
          cheatsRequired: this.cheatsRequired,
          mandatoryParameters: this.#mandatoryParameters,
          optionalParameters: this.#optionalParameters
        };
        if (this.#handler) {
          customCommandRegistry.registerCommand(customCommand, this.#handler);
        } else {
          throw new Error("The handler is undefined.");
        }
      } else {
        throw new Error(
          `The parameters name, description, or permissionLevel is missing.
name:${this.name}, description:${this.description}, permissionLevel:${this.permissionLevel}`
        );
      }
    };
    CustomCommandLoaders.push(loader);
  }
};

// node_modules/@hosikuzu/shared/src/core/CustomCommandManager/manager.ts
import {
  CustomCommandParamType as CustomCommandParamType2,
  CustomCommandStatus as CustomCommandStatus2,
  system as system2
} from "@minecraft/server";
var CustomCommandLoaders2 = [];
system2.beforeEvents.startup.subscribe((ev) => {
  for (const loader of CustomCommandLoaders2) {
    loader(ev);
  }
});

// src/core/Timer/timerClass.ts
import { system as system3 } from "@minecraft/server";
var TimerState = {
  IDLE: "idle",
  RUNNING: "running",
  PAUSED: "paused"
};
var TimerClass = class {
  name;
  duration;
  callback;
  startTime;
  /** 一時停止中に経過済みの tick 数 */
  elapsedBeforePause;
  timeoutId;
  state;
  /** dispose済みフラグ */
  _disposed;
  _listeners;
  constructor(name, durationTick, callback) {
    this.name = name;
    this.duration = Math.max(0, durationTick);
    this.callback = callback;
    this.startTime = null;
    this.elapsedBeforePause = 0;
    this.timeoutId = null;
    this.state = TimerState.IDLE;
    this._disposed = false;
    this._listeners = /* @__PURE__ */ new Map();
  }
  // ── getter ──
  get isRunning() {
    return this.state === TimerState.RUNNING;
  }
  get isPaused() {
    return this.state === TimerState.PAUSED;
  }
  // ── イベント登録 ──
  /**
   * @returns チェーン呼び出し用
   */
  on(event, listener) {
    if (!this._listeners.has(event)) {
      this._listeners.set(event, []);
    }
    this._listeners.get(event)?.push(listener);
    return this;
  }
  off(event, listener) {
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
  removeAllListeners(event) {
    if (event) {
      this._listeners.delete(event);
    } else {
      this._listeners.clear();
    }
    return this;
  }
  onStart(listener) {
    return this.on("start", listener);
  }
  onPause(listener) {
    return this.on("pause", listener);
  }
  onResume(listener) {
    return this.on("resume", listener);
  }
  onReset(listener) {
    return this.on("reset", listener);
  }
  onComplete(listener) {
    return this.on("complete", listener);
  }
  onAddTime(listener) {
    return this.on("addTime", listener);
  }
  // ── 操作 ──
  start() {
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
    this.startTime = system3.currentTick;
    this.elapsedBeforePause = 0;
    this._scheduleTimeout(this.duration);
    this._emit("start", prevState);
  }
  pause() {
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
  resume() {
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
    this.startTime = system3.currentTick;
    this._scheduleTimeout(remainingTicks);
    this._emit("resume", prevState);
  }
  reset() {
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
  addTime(ticks) {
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
    this._emit("addTime", prevState, ticks);
    Logger.info(
      this.name,
      `duration changed: ${oldDuration} => ${this.duration} (${ticks >= 0 ? "+" : ""}${ticks})`
    );
  }
  // ── 参照 ──
  getRemainingTime() {
    if (this.isRunning) {
      return Math.max(0, this.duration - this._getElapsedTicks());
    }
    return Math.max(0, this.duration - this.elapsedBeforePause);
  }
  isActive() {
    return this.state !== TimerState.IDLE;
  }
  /**
   * タイマーを停止し、リスナーを解放する
   */
  dispose() {
    this._disposed = true;
    this._clearTimeout();
    this.state = TimerState.IDLE;
    this.startTime = null;
    this.elapsedBeforePause = 0;
    this._listeners.clear();
  }
  // ── private helpers ──
  _emit(event, previousState, addedTicks) {
    const listeners = this._listeners.get(event);
    if (!listeners || listeners.length === 0) return;
    const data = {
      timer: this,
      event,
      remainingTime: this.getRemainingTime(),
      previousState
    };
    if (addedTicks !== void 0) {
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
  _complete() {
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
  _getElapsedTicks() {
    return this.elapsedBeforePause + (system3.currentTick - (this.startTime ?? system3.currentTick));
  }
  _scheduleTimeout(delayTicks) {
    this.timeoutId = system3.runTimeout(() => {
      if (this._disposed) return;
      this._complete();
    }, Math.max(0, delayTicks));
  }
  _clearTimeout() {
    if (this.timeoutId !== null) {
      system3.clearRun(this.timeoutId);
      this.timeoutId = null;
    }
  }
};

// src/core/Timer/timerManager.ts
var TimerManagerClass = class {
  timers;
  constructor() {
    this.timers = /* @__PURE__ */ new Map();
  }
  /**
   * タイマーを取得（未登録の場合は null）
   */
  get(id) {
    return this.timers.get(id) ?? null;
  }
  /**
   * タイマーが存在するかどうか
   */
  has(id) {
    return this.timers.has(id);
  }
  /**
   * 内部取得用（見つからない場合にログ出力）
   */
  _getTimer(id) {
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
  create(id, durationTick, callback) {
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
  delete(id) {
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
  deleteWhere(predicate) {
    const toDelete = [];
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
  deleteAll() {
    this.timers.forEach((timer) => timer.dispose());
    this.timers.clear();
  }
  // ── 個別操作 ──
  /**
   * タイマーを開始
   * @returns 成功したかどうか
   */
  start(id) {
    const timer = this._getTimer(id);
    if (!timer) return false;
    timer.start();
    return true;
  }
  /**
   * タイマーを一時停止
   * @returns 成功したかどうか
   */
  pause(id) {
    const timer = this._getTimer(id);
    if (!timer) return false;
    timer.pause();
    return true;
  }
  /**
   * タイマーを再開
   * @returns 成功したかどうか
   */
  resume(id) {
    const timer = this._getTimer(id);
    if (!timer) return false;
    timer.resume();
    return true;
  }
  /**
   * タイマーをリセット（インスタンスは保持）
   * @returns 成功したかどうか
   */
  reset(id) {
    const timer = this._getTimer(id);
    if (!timer) return false;
    timer.reset();
    return true;
  }
  /**
   * タイマーの時間を調整
   * @returns 成功したかどうか
   */
  addTime(id, ticks) {
    const timer = this._getTimer(id);
    if (!timer) return false;
    timer.addTime(ticks);
    return true;
  }
  // ── 参照系 ──
  /**
   * 残り tick 数を取得（存在しない場合は null）
   */
  getRemainingTime(id) {
    const timer = this._getTimer(id);
    if (!timer) return null;
    return timer.getRemainingTime();
  }
  /**
   * タイマーがアクティブ（IDLE以外）かどうか
   */
  isActive(id) {
    const timer = this.timers.get(id);
    return timer ? timer.isActive() : false;
  }
  // ── 一括操作 ──
  startAll() {
    this.timers.forEach((timer) => timer.start());
  }
  pauseAll() {
    this.timers.forEach((timer) => timer.pause());
  }
  resumeAll() {
    this.timers.forEach((timer) => timer.resume());
  }
  /**
   * 全タイマーをリセット（削除はしない）
   */
  resetAll() {
    this.timers.forEach((timer) => timer.reset());
  }
  // ── 情報取得 ──
  getCount() {
    return this.timers.size;
  }
  getAll() {
    const result = [];
    this.timers.forEach((timer, id) => {
      result.push({
        id,
        remaining: timer.getRemainingTime(),
        isActive: timer.isActive()
      });
    });
    return result;
  }
  logInfo() {
    if (this.timers.size === 0) {
      Logger.info("TimerManager", "no timers");
      return;
    }
    Logger.info("TimerManager", `total: ${this.timers.size}`);
    this.timers.forEach((timer, id) => {
      const remaining = timer.getRemainingTime();
      const status = timer.isRunning ? "\u25B6" : timer.isPaused ? "\u23F8" : "\u23F9";
      Logger.info("TimerManager", `${status} ${id}: ${remaining}tick`);
    });
  }
};
var TimerManager = new TimerManagerClass();

// src/core/Timer/forms/main.ts
import { system as system4 } from "@minecraft/server";
import {
  CustomForm,
  DataDrivenScreenClosedReason,
  ObservableString
} from "@minecraft/server-ui";
var confirm = async (player, message, confirmCallback, cancelCallback) => {
  const form = new CustomForm(player, "Confirm").label(message).spacer().button("Confirm", () => {
    form.close();
    confirmCallback();
  }).spacer().button("Cancel", () => {
    form.close();
    cancelCallback?.();
  });
  const closedReason = await form.show();
  if (closedReason === DataDrivenScreenClosedReason.UserBusy) {
    system4.run(() => {
      confirm(player, message, confirmCallback, cancelCallback);
    });
  }
};
var mainAdminPanel = async (player) => {
  const form = new CustomForm(player, "Timer Admin Panel").button("Timer List", () => {
    form.close();
    timerListPanel(player);
  }).spacer().button("Close", () => {
    form.close();
  });
  const closedReason = await form.show();
  if (closedReason === DataDrivenScreenClosedReason.UserBusy) {
    system4.run(() => mainAdminPanel(player));
  }
};
var timerListPanel = async (player) => {
  const form = new CustomForm(player, "Timer List");
  const timersInfo = TimerManager.getAll();
  const updateCallbacks = [];
  if (timersInfo.length === 0) {
    form.spacer();
    form.label("There are no timers.");
  } else {
    for (const info of timersInfo) {
      const timerInstance = TimerManager.get(info.id);
      if (timerInstance) {
        const state = new ObservableString(`State: ${timerInstance.state}`);
        const remaining = new ObservableString(
          `Remaining: ${timerInstance.getRemainingTime()} ticks`
        );
        form.spacer();
        form.button(info.id, () => {
          form.close();
          timerModifyPanel(player, timerInstance);
        });
        form.spacer();
        form.label(state);
        form.spacer();
        form.label(remaining);
        form.divider();
        updateCallbacks.push(() => {
          state.setData(`State: ${timerInstance.state}`);
          remaining.setData(
            `Remaining: ${timerInstance.getRemainingTime()} ticks`
          );
        });
      }
    }
  }
  form.spacer();
  form.button("Back", () => {
    form.close();
    mainAdminPanel(player);
  });
  const runIntervalId = system4.runInterval(() => {
    for (const update of updateCallbacks) {
      update();
    }
  });
  try {
    const closedReason = await form.show();
    if (closedReason === DataDrivenScreenClosedReason.UserBusy) {
      system4.run(() => timerListPanel(player));
    }
  } finally {
    system4.clearRun(runIntervalId);
  }
};
var timerModifyPanel = async (player, timerInstance) => {
  const form = new CustomForm(player, `Timer: ${timerInstance.name}`);
  const state = new ObservableString(`State: ${timerInstance.state}`);
  const remaining = new ObservableString(
    `Remaining: ${timerInstance.getRemainingTime()} ticks`
  );
  const getPlayButtonLabel = () => {
    if (timerInstance.isRunning) return "\u23F8 Pause";
    if (timerInstance.isPaused) return "\u25B6 Resume";
    return "\u25B6 Start";
  };
  const playButtonLabel = new ObservableString(getPlayButtonLabel());
  const textFieldLabel = new ObservableString("Add / subtract time (ticks):");
  const textFieldInput = new ObservableString("", { clientWritable: true });
  const updateIntervalId = system4.runInterval(() => {
    state.setData(`State: ${timerInstance.state}`);
    remaining.setData(`Remaining: ${timerInstance.getRemainingTime()} ticks`);
    playButtonLabel.setData(getPlayButtonLabel());
  });
  form.label(state);
  form.spacer();
  form.label(remaining);
  form.divider();
  form.button(playButtonLabel, () => {
    if (timerInstance.isRunning) {
      timerInstance.pause();
    } else if (timerInstance.isPaused) {
      timerInstance.resume();
    } else {
      timerInstance.start();
    }
    playButtonLabel.setData(getPlayButtonLabel());
  });
  form.spacer();
  form.button("Reset", () => {
    timerInstance.reset();
    playButtonLabel.setData(getPlayButtonLabel());
  });
  form.spacer();
  form.textField(textFieldLabel, textFieldInput, {});
  form.button("Apply Time Adjustment", () => {
    const inputStr = textFieldInput.getData().trim();
    const input = Number(inputStr);
    if (inputStr === "" || isNaN(input)) {
      textFieldLabel.setData(
        "Add / subtract time | Invalid input. Only numbers are allowed."
      );
    } else {
      textFieldLabel.setData(
        `Add / subtract time | Applied ${input >= 0 ? "+" : ""}${input} ticks`
      );
      textFieldInput.setData("");
      timerInstance.addTime(input);
    }
  });
  form.divider();
  form.button("Delete Timer", () => {
    form.close();
    confirm(
      player,
      `Are you sure you want to delete timer '${timerInstance.name}'?`,
      () => {
        TimerManager.delete(timerInstance.name);
        timerListPanel(player);
      },
      () => {
        timerModifyPanel(player, timerInstance);
      }
    );
  });
  form.spacer();
  form.button("Back to List", () => {
    form.close();
    timerListPanel(player);
  });
  try {
    const closedReason = await form.show();
    if (closedReason === DataDrivenScreenClosedReason.UserBusy) {
      system4.run(() => timerModifyPanel(player, timerInstance));
    }
  } finally {
    system4.clearRun(updateIntervalId);
  }
};

// src/core/Timer/customCommand.ts
setCustomCommandNameSpace("hkgeneraltimer");
function idCommandResult(success, id, action) {
  if (!success) {
    return { message: `id:${id} not found`, status: CustomCommandStatus3.Failure };
  }
  return { message: `id:${id} ${action}`, status: CustomCommandStatus3.Success };
}
new CustomCommandBuilder().details({
  name: "adminpanel",
  description: "open adminpanel",
  permissionLevel: CommandPermissionLevel.Admin
}).handler((origin) => {
  if (origin.sourceEntity instanceof Player) {
    const player = origin.sourceEntity;
    system5.run(() => {
      mainAdminPanel(player);
    });
  } else {
    return {
      message: "unauthorized execution",
      status: CustomCommandStatus3.Failure
    };
  }
}).register();
new CustomCommandBuilder().details({
  name: "createtimer",
  description: "create timer",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).string("id").integer("duration").string(
  'callbackcommand - please note that syntax checking is not supported - please use \\"\\"',
  true
).boolean("start", true).handler((origin, id, duration, callbackcommand, start = false) => {
  const dimension = origin.sourceBlock?.dimension ?? origin.sourceEntity?.dimension ?? world.getDimension("overworld");
  const timer = TimerManager.create(id, duration, () => {
    if (callbackcommand) {
      try {
        dimension.runCommand(callbackcommand);
      } catch (e) {
        Logger.error(
          "CustomCommand",
          `failed to run callback command '${callbackcommand}':`,
          e
        );
      }
    }
  });
  if (start) {
    timer.start();
  }
  return {
    message: `new timer created id:${id}, duration:${duration}, callbackcommand:${callbackcommand ?? "none"}`,
    status: CustomCommandStatus3.Success
  };
}).register();
new CustomCommandBuilder().details({
  name: "start",
  description: "start timer by id",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).string("id").handler((origin, id) => idCommandResult(TimerManager.start(id), id, "started")).register();
new CustomCommandBuilder().details({
  name: "pause",
  description: "pause timer by id",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).string("id").handler((origin, id) => idCommandResult(TimerManager.pause(id), id, "paused")).register();
new CustomCommandBuilder().details({
  name: "resume",
  description: "resume timer by id",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).string("id").handler((origin, id) => idCommandResult(TimerManager.resume(id), id, "resumed")).register();
new CustomCommandBuilder().details({
  name: "reset",
  description: "reset timer by id",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).string("id").handler((origin, id) => idCommandResult(TimerManager.reset(id), id, "reset")).register();
new CustomCommandBuilder().details({
  name: "deletetimer",
  description: "delete timer by id",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).string("id").handler((origin, id) => idCommandResult(TimerManager.delete(id), id, "deleted")).register();
new CustomCommandBuilder().details({
  name: "addtime",
  description: "add or subtract time from a timer (positive to extend, negative to shorten)",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).string("id").integer("ticks").handler((origin, id, ticks) => {
  const success = TimerManager.addTime(id, ticks);
  if (!success) {
    return { message: `id:${id} not found`, status: CustomCommandStatus3.Failure };
  }
  const remaining = TimerManager.getRemainingTime(id);
  return {
    message: `id:${id} time adjusted by ${ticks >= 0 ? "+" : ""}${ticks} ticks (remaining: ${remaining})`,
    status: CustomCommandStatus3.Success
  };
}).register();
new CustomCommandBuilder().details({
  name: "getremainingtime",
  description: "get remaining time by id",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).string("id").handler((origin, id) => {
  const result = TimerManager.getRemainingTime(id);
  if (result === null) {
    return { message: `id:${id} not found`, status: CustomCommandStatus3.Failure };
  }
  return { message: `${result}`, status: CustomCommandStatus3.Success };
}).register();
new CustomCommandBuilder().details({
  name: "isactive",
  description: "check if timer is active by id",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).string("id").handler((origin, id) => {
  const result = TimerManager.isActive(id);
  return { message: `${result}`, status: CustomCommandStatus3.Success };
}).register();
new CustomCommandBuilder().details({
  name: "startall",
  description: "start all timers",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).handler(() => {
  TimerManager.startAll();
  return { status: CustomCommandStatus3.Success };
}).register();
new CustomCommandBuilder().details({
  name: "pauseall",
  description: "pause all timers",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).handler(() => {
  TimerManager.pauseAll();
  return { status: CustomCommandStatus3.Success };
}).register();
new CustomCommandBuilder().details({
  name: "resumeall",
  description: "resume all timers",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).handler(() => {
  TimerManager.resumeAll();
  return { status: CustomCommandStatus3.Success };
}).register();
new CustomCommandBuilder().details({
  name: "resetall",
  description: "reset all timers",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).handler(() => {
  TimerManager.resetAll();
  return { status: CustomCommandStatus3.Success };
}).register();
new CustomCommandBuilder().details({
  name: "deleteall",
  description: "delete all timers",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).handler(() => {
  TimerManager.deleteAll();
  return { status: CustomCommandStatus3.Success };
}).register();
new CustomCommandBuilder().details({
  name: "getcount",
  description: "get number of timers",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).handler(() => {
  const result = TimerManager.getCount();
  return { message: `${result}`, status: CustomCommandStatus3.Success };
}).register();
new CustomCommandBuilder().details({
  name: "getall",
  description: "get all timer info",
  permissionLevel: CommandPermissionLevel.GameDirectors
}).handler(() => {
  const result = TimerManager.getAll();
  return {
    message: JSON.stringify(result, null, 2),
    status: CustomCommandStatus3.Success
  };
}).register();
new CustomCommandBuilder().details({
  name: "loginfo",
  description: "log timers info",
  permissionLevel: CommandPermissionLevel.Admin
}).handler(() => {
  TimerManager.logInfo();
  return { status: CustomCommandStatus3.Success };
}).register();

// src/core/Timer/scriptEventHandler.ts
import { system as system6 } from "@minecraft/server";
var timerCallerMap = /* @__PURE__ */ new Map();
function sendResponse(requestId, caller, success, data, error) {
  const payload = { requestId, caller, success, data, error };
  try {
    system6.sendScriptEvent("HSKZTIMER:response", JSON.stringify(payload));
  } catch (e) {
    Logger.error(
      "ScriptEventHandler",
      `failed to send response for '${requestId}':`,
      e
    );
  }
}
function sendEvent(caller, eventData) {
  const payload = {
    caller,
    timerId: eventData.timer.name,
    event: eventData.event,
    remainingTime: eventData.remainingTime,
    previousState: eventData.previousState,
    addedTicks: eventData.addedTicks
  };
  try {
    system6.sendScriptEvent("HSKZTIMER:event", JSON.stringify(payload));
  } catch (e) {
    Logger.error(
      "ScriptEventHandler",
      `failed to send event '${eventData.event}' for '${eventData.timer.name}':`,
      e
    );
  }
}
function attachEventListeners(timer, caller) {
  const events = [
    "start",
    "pause",
    "resume",
    "reset",
    "complete",
    "addTime"
  ];
  for (const event of events) {
    timer.on(event, (data) => {
      sendEvent(caller, data);
      if (event === "complete") {
        timerCallerMap.delete(timer.name);
      }
    });
  }
}
var actionHandlers = {
  create(req) {
    const { id, params = {} } = req;
    if (!id)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        "missing timer id"
      );
    const duration = params.duration;
    if (typeof duration !== "number" || duration < 0) {
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        "missing or invalid params.duration"
      );
    }
    const isAlreadyExisting = TimerManager.has(id);
    const timer = TimerManager.create(id, duration, () => {
    });
    if (!isAlreadyExisting) {
      timerCallerMap.set(id, req.caller);
      attachEventListeners(timer, req.caller);
    }
    if (params.autoStart) {
      timer.start();
    }
    sendResponse(req.requestId, req.caller, true, { id, duration });
  },
  start(req) {
    if (!req.id)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        "missing timer id"
      );
    const success = TimerManager.start(req.id);
    if (!success)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        `timer '${req.id}' not found`
      );
    sendResponse(req.requestId, req.caller, true);
  },
  pause(req) {
    if (!req.id)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        "missing timer id"
      );
    const success = TimerManager.pause(req.id);
    if (!success)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        `timer '${req.id}' not found`
      );
    sendResponse(req.requestId, req.caller, true);
  },
  resume(req) {
    if (!req.id)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        "missing timer id"
      );
    const success = TimerManager.resume(req.id);
    if (!success)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        `timer '${req.id}' not found`
      );
    sendResponse(req.requestId, req.caller, true);
  },
  reset(req) {
    if (!req.id)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        "missing timer id"
      );
    const success = TimerManager.reset(req.id);
    if (!success)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        `timer '${req.id}' not found`
      );
    sendResponse(req.requestId, req.caller, true);
  },
  addTime(req) {
    if (!req.id)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        "missing timer id"
      );
    const ticks = req.params?.ticks;
    if (typeof ticks !== "number") {
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        "missing or invalid params.ticks"
      );
    }
    const success = TimerManager.addTime(req.id, ticks);
    if (!success)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        `timer '${req.id}' not found`
      );
    const remaining = TimerManager.getRemainingTime(req.id);
    sendResponse(req.requestId, req.caller, true, { remaining });
  },
  getRemainingTime(req) {
    if (!req.id)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        "missing timer id"
      );
    const remaining = TimerManager.getRemainingTime(req.id);
    if (remaining === null)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        `timer '${req.id}' not found`
      );
    sendResponse(req.requestId, req.caller, true, { remaining });
  },
  isActive(req) {
    if (!req.id)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        "missing timer id"
      );
    const active = TimerManager.isActive(req.id);
    sendResponse(req.requestId, req.caller, true, { active });
  },
  getAll(req) {
    const all = TimerManager.getAll();
    sendResponse(req.requestId, req.caller, true, { timers: all });
  },
  getCount(req) {
    const count = TimerManager.getCount();
    sendResponse(req.requestId, req.caller, true, { count });
  },
  delete(req) {
    if (!req.id)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        "missing timer id"
      );
    const success = TimerManager.delete(req.id);
    timerCallerMap.delete(req.id);
    if (!success)
      return sendResponse(
        req.requestId,
        req.caller,
        false,
        void 0,
        `timer '${req.id}' not found`
      );
    sendResponse(req.requestId, req.caller, true);
  }
};
system6.afterEvents.scriptEventReceive.subscribe((ev) => {
  if (ev.id !== "HSKZTIMER:request") return;
  let req;
  try {
    req = JSON.parse(ev.message);
  } catch (e) {
    Logger.error("ScriptEventHandler", "failed to parse request:", e);
    return;
  }
  if (!req.requestId || !req.caller || !req.action) {
    Logger.error(
      "ScriptEventHandler",
      "invalid request: missing requestId, caller, or action"
    );
    return;
  }
  const handler = actionHandlers[req.action];
  if (!handler) {
    sendResponse(
      req.requestId,
      req.caller,
      false,
      void 0,
      `unknown action '${req.action}'`
    );
    return;
  }
  try {
    handler(req);
  } catch (e) {
    Logger.error(
      "ScriptEventHandler",
      `error handling action '${req.action}':`,
      e
    );
    sendResponse(
      req.requestId,
      req.caller,
      false,
      void 0,
      `internal error: ${e}`
    );
  }
});

// src/main.ts
Logger.info("loaded");
