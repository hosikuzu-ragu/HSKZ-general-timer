// @ts-check

import { CommandPermissionLevel, CustomCommandStatus, Player, system, world } from "@minecraft/server";
import { CustomCommandBuilder } from "../CustomCommandManager/main.js";
import { TimerManager } from "./timerManager.js";
import { mainAdminPanel } from "./forms/main.js";
import { Logger } from "../../utils/logger.js";

// ── ヘルパー ──

/**
 * @param {boolean} success
 * @param {string} id
 * @param {string} action
 * @returns {{ message: string, status: CustomCommandStatus }}
 */
function idCommandResult(success, id, action) {
    if (!success) {
        return { message: `id:${id} not found`, status: CustomCommandStatus.Failure }
    }
    return { message: `id:${id} ${action}`, status: CustomCommandStatus.Success }
}

// ── コマンド登録 ──

new CustomCommandBuilder()
    .details({
        name: 'adminpanel',
        description: 'open adminpanel',
        permissionLevel: CommandPermissionLevel.Admin
    })
    .handler((origin) => {
        if (origin.sourceEntity instanceof Player) {
            const player = origin.sourceEntity
            system.run(() => {
                mainAdminPanel(player)
            })
        } else {
            return { message: 'unauthorized execution', status: CustomCommandStatus.Failure }
        }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'createtimer',
        description: 'create timer',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .string('id')
    .integer('duration')
    .string('callbackcommand - please note that syntax checking is not supported - please use \"\"', true)
    .boolean('start', true)
    .handler((origin, id, duration, callbackcommand, start = false) => {
        const dimension = (origin.sourceBlock?.dimension ?? origin.sourceEntity?.dimension) ?? world.getDimension('overworld')
        const timer = TimerManager.create(id, duration, () => {
            if (callbackcommand) {
                try {
                    dimension.runCommand(callbackcommand)
                } catch (e) {
                    Logger.error('CustomCommand', `failed to run callback command '${callbackcommand}':`, e)
                }
            }
        })
        if (start) {
            timer.start()
        }
        return { message: `new timer created id:${id}, duration:${duration}, callbackcommand:${callbackcommand ?? 'none'}`, status: CustomCommandStatus.Success }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'start',
        description: 'start timer by id',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .string('id')
    .handler((origin, id) => idCommandResult(TimerManager.start(id), id, 'started'))
    .register()

new CustomCommandBuilder()
    .details({
        name: 'pause',
        description: 'pause timer by id',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .string('id')
    .handler((origin, id) => idCommandResult(TimerManager.pause(id), id, 'paused'))
    .register()

new CustomCommandBuilder()
    .details({
        name: 'resume',
        description: 'resume timer by id',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .string('id')
    .handler((origin, id) => idCommandResult(TimerManager.resume(id), id, 'resumed'))
    .register()

new CustomCommandBuilder()
    .details({
        name: 'reset',
        description: 'reset timer by id',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .string('id')
    .handler((origin, id) => idCommandResult(TimerManager.reset(id), id, 'reset'))
    .register()

new CustomCommandBuilder()
    .details({
        name: 'deletetimer',
        description: 'delete timer by id',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .string('id')
    .handler((origin, id) => idCommandResult(TimerManager.delete(id), id, 'deleted'))
    .register()

new CustomCommandBuilder()
    .details({
        name: 'addtime',
        description: 'add or subtract time from a timer (positive to extend, negative to shorten)',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .string('id')
    .integer('ticks')
    .handler((origin, id, ticks) => {
        const success = TimerManager.addTime(id, ticks)
        if (!success) {
            return { message: `id:${id} not found`, status: CustomCommandStatus.Failure }
        }
        const remaining = TimerManager.getRemainingTime(id)
        return { message: `id:${id} time adjusted by ${ticks >= 0 ? '+' : ''}${ticks} ticks (remaining: ${remaining})`, status: CustomCommandStatus.Success }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'getremainingtime',
        description: 'get remaining time by id',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .string('id')
    .handler((origin, id) => {
        const result = TimerManager.getRemainingTime(id)
        if (result === null) {
            return { message: `id:${id} not found`, status: CustomCommandStatus.Failure }
        }
        return { message: `${result}`, status: CustomCommandStatus.Success }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'isactive',
        description: 'check if timer is active by id',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .string('id')
    .handler((origin, id) => {
        const result = TimerManager.isActive(id)
        return { message: `${result}`, status: CustomCommandStatus.Success }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'startall',
        description: 'start all timers',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .handler(() => {
        TimerManager.startAll()
        return { status: CustomCommandStatus.Success }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'pauseall',
        description: 'pause all timers',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .handler(() => {
        TimerManager.pauseAll()
        return { status: CustomCommandStatus.Success }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'resumeall',
        description: 'resume all timers',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .handler(() => {
        TimerManager.resumeAll()
        return { status: CustomCommandStatus.Success }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'resetall',
        description: 'reset all timers',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .handler(() => {
        TimerManager.resetAll()
        return { status: CustomCommandStatus.Success }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'deleteall',
        description: 'delete all timers',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .handler(() => {
        TimerManager.deleteAll()
        return { status: CustomCommandStatus.Success }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'getcount',
        description: 'get number of timers',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .handler(() => {
        const result = TimerManager.getCount()
        return { message: `${result}`, status: CustomCommandStatus.Success }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'getall',
        description: 'get all timer info',
        permissionLevel: CommandPermissionLevel.GameDirectors
    })
    .handler(() => {
        const result = TimerManager.getAll()
        return { message: JSON.stringify(result, null, 2), status: CustomCommandStatus.Success }
    })
    .register()

new CustomCommandBuilder()
    .details({
        name: 'loginfo',
        description: 'log timers info',
        permissionLevel: CommandPermissionLevel.Admin
    })
    .handler(() => {
        TimerManager.logInfo()
        return { status: CustomCommandStatus.Success }
    })
    .register()