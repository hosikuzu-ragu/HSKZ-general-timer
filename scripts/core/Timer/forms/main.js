// @ts-check
import { Player, system } from "@minecraft/server"
import { CustomForm, DataDrivenScreenClosedReason, ObservableString } from "@minecraft/server-ui"
import { TimerManager } from "../timerManager.js"
import { TimerClass } from "../timerClass.js"

/**
 * 確認ダイアログ
 * @param {Player} player 
 * @param {string} message
 * @param {() => void} confirmCallback
 * @param {() => void} [cancelCallback]
 */
const confirm = async (player, message, confirmCallback, cancelCallback) => {
    const form = new CustomForm(player, 'Confirm')
        .label(message)
        .spacer()
        .button('Confirm', () => {
            form.close()
            confirmCallback()
        })
        .spacer()
        .button('Cancel', () => {
            form.close()
            cancelCallback?.()
        })

    const closedReason = await form.show()
    if (closedReason === DataDrivenScreenClosedReason.UserBusy) {
        system.run(() => {
            confirm(player, message, confirmCallback, cancelCallback)
        })
    }
}

/**
 * 管理パネルのメイン画面
 * @param {Player} player 
 */
const mainAdminPanel = async (player) => {
    const form = new CustomForm(player, 'Timer Admin Panel')
        .button('Timer List', () => {
            form.close()
            timerListPanel(player)
        })
        .spacer()
        .button('Close', () => {
            form.close()
        })

    const closedReason = await form.show()
    if (closedReason === DataDrivenScreenClosedReason.UserBusy) {
        system.run(() => mainAdminPanel(player))
    }
}

/**
 * タイマー一覧画面
 * @param {Player} player 
 */
const timerListPanel = async (player) => {
    const form = new CustomForm(player, 'Timer List')
    const timersInfo = TimerManager.getAll()
    /** @type {Array<() => void>} */
    const updateCallbacks = []

    if (timersInfo.length === 0) {
        form.spacer()
        form.label('There are no timers.')
    } else {
        for (const info of timersInfo) {
            const timerInstance = TimerManager.get(info.id)
            if (timerInstance) {
                const state = new ObservableString(`State: ${timerInstance.state}`)
                const remaining = new ObservableString(`Remaining: ${timerInstance.getRemainingTime()} ticks`)

                form.spacer()
                form.button(info.id, () => {
                    form.close()
                    timerModifyPanel(player, timerInstance)
                })
                form.spacer()
                form.label(state)
                form.spacer()
                form.label(remaining)
                form.divider()

                updateCallbacks.push(() => {
                    state.setData(`State: ${timerInstance.state}`)
                    remaining.setData(`Remaining: ${timerInstance.getRemainingTime()} ticks`)
                })
            }
        }
    }

    form.spacer()
    form.button('Back', () => {
        form.close()
        mainAdminPanel(player)
    })

    const runIntervalId = system.runInterval(() => {
        for (const update of updateCallbacks) {
            update()
        }
    })

    try {
        const closedReason = await form.show()
        if (closedReason === DataDrivenScreenClosedReason.UserBusy) {
            system.run(() => timerListPanel(player))
        }
    } finally {
        system.clearRun(runIntervalId)
    }
}

/**
 * タイマー詳細・操作画面
 * @param {Player} player
 * @param {TimerClass} timerInstance
 */
const timerModifyPanel = async (player, timerInstance) => {
    const form = new CustomForm(player, `Timer: ${timerInstance.name}`)
    const state = new ObservableString(`State: ${timerInstance.state}`)
    const remaining = new ObservableString(`Remaining: ${timerInstance.getRemainingTime()} ticks`)

    const getPlayButtonLabel = () => {
        if (timerInstance.isRunning) return '⏸ Pause'
        if (timerInstance.isPaused) return '▶ Resume'
        return '▶ Start'
    }

    const playButtonLabel = new ObservableString(getPlayButtonLabel())
    const textFieldLabel = new ObservableString('Add / subtract time (ticks):')
    const textFieldInput = new ObservableString('', { clientWritable: true })

    const updateIntervalId = system.runInterval(() => {
        state.setData(`State: ${timerInstance.state}`)
        remaining.setData(`Remaining: ${timerInstance.getRemainingTime()} ticks`)
        playButtonLabel.setData(getPlayButtonLabel())
    })

    form.label(state)
    form.spacer()
    form.label(remaining)
    form.divider()

    form.button(playButtonLabel, () => {
        if (timerInstance.isRunning) {
            timerInstance.pause()
        } else if (timerInstance.isPaused) {
            timerInstance.resume()
        } else {
            timerInstance.start()
        }
        playButtonLabel.setData(getPlayButtonLabel())
    })

    form.spacer()
    form.button('Reset', () => {
        timerInstance.reset()
        playButtonLabel.setData(getPlayButtonLabel())
    })

    form.spacer()
    form.textField(textFieldLabel, textFieldInput, {})
    form.button('Apply Time Adjustment', () => {
        const inputStr = textFieldInput.getData().trim()
        const input = Number(inputStr)
        if (inputStr === '' || isNaN(input)) {
            textFieldLabel.setData('Add / subtract time | Invalid input. Only numbers are allowed.')
        } else {
            textFieldLabel.setData(`Add / subtract time | Applied ${input >= 0 ? '+' : ''}${input} ticks`)
            textFieldInput.setData('')
            timerInstance.addTime(input)
        }
    })

    form.divider()
    form.button('Delete Timer', () => {
        form.close()
        confirm(
            player,
            `Are you sure you want to delete timer '${timerInstance.name}'?`,
            () => {
                TimerManager.delete(timerInstance.name)
                timerListPanel(player)
            },
            () => {
                timerModifyPanel(player, timerInstance)
            }
        )
    })

    form.spacer()
    form.button('Back to List', () => {
        form.close()
        timerListPanel(player)
    })

    try {
        const closedReason = await form.show()
        if (closedReason === DataDrivenScreenClosedReason.UserBusy) {
            system.run(() => timerModifyPanel(player, timerInstance))
        }
    } finally {
        system.clearRun(updateIntervalId)
    }
}

export {
    mainAdminPanel,
    timerListPanel,
    timerModifyPanel,
}