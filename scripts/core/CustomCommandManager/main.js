// @ts-check

/**
 * this is CustomCommandBuilder For minecraft bedrock scriptAPI
 * v 1.1.0
 * last modified 20260131
 */

import { CustomCommandOrigin, CustomCommandParamType, StartupEvent, system } from '@minecraft/server'
import { CustomCommandConfig } from './config'

const config = CustomCommandConfig

const CustomCommandNameSpace = config.NameSpace

/**
 * @type {((arg0 : StartupEvent)=>void)[]}
 */
const CustomCommandLoaders = []

system.beforeEvents.startup.subscribe(ev => {
  for (const loader of CustomCommandLoaders) {
    loader(ev)
  }
})

class CustomCommandBuilder {

  /** @type {string | undefined} */
  name
  /** @type {string | undefined} */
  description
  /** @type {import('@minecraft/server').CommandPermissionLevel | undefined} */
  permissionLevel
  /** @type {boolean} */
  cheatsRequired

  /** @type {Array<import('@minecraft/server').CustomCommandParameter>} */
  #mandatoryParameters
  /** @type {Array<import('@minecraft/server').CustomCommandParameter>} */
  #optionalParameters
  /** @type {Array<import('./types').CustomCommandEnum>} */
  #CCenums
  /** @type {null | ((arg0: CustomCommandOrigin, ...args: any[])=>(import('@minecraft/server').CustomCommandResult | undefined))} */
  #handler

  constructor() {
    this.name = undefined
    this.description = undefined
    this.permissionLevel = undefined
    this.cheatsRequired = config.defaultSettings.cheatsRequired
    this.#mandatoryParameters = []
    this.#optionalParameters = []
    this.#CCenums = []
    this.#handler = null
  }

  /**
   * Prepends the namespace to a given name and converts it to lower case.
   * @param {string} name
   * @returns {string}
   */
  #getNamespacedName(name) {
    return `${config.NameSpace}:${name.toLowerCase()}`
  }

  /**
   * Adds a command parameter, ensuring that mandatory parameters are not added after optional ones.
   * @param {import('@minecraft/server').CustomCommandParameter} customCommandParameter
   * @param {boolean} isOptional
   */
  #addParameter(customCommandParameter, isOptional) {
    if (isOptional) {
      this.#optionalParameters.push(customCommandParameter)
      return
    }
    if (this.#optionalParameters.length > 0) {
      throw new Error('You cannot add a mandatory parameter after adding an optional parameter.')
    }
    this.#mandatoryParameters.push(customCommandParameter)
  }

  /**
   * Creates a parameter object and adds it to the command.
   * @param {string} name
   * @param {import('@minecraft/server').CustomCommandParamType} type
   * @param {boolean} isOptional
   */
  #createAndAddParameter(name, type, isOptional) {
    this.#addParameter({
      name: this.#getNamespacedName(name),
      type: type
    }, isOptional)
  }

  /**
   * @param {import('./types').CustomCommandDetails} customCommandDetails
   */
  details(customCommandDetails) {
    this.name = this.#getNamespacedName(customCommandDetails.name)
    this.description = customCommandDetails.description
    this.permissionLevel = customCommandDetails.permissionLevel

    return this
  }

  // ------parameters------

  /**
   * @param {string} name
   * @param {boolean} [isOptional=false] default false
   */
  blockType(name, isOptional = false) {
    this.#createAndAddParameter(name, CustomCommandParamType.BlockType, isOptional)
    return this
  }

  /**
   * @param {string} name
   * @param {boolean} [isOptional=false] default false
   */
  boolean(name, isOptional = false) {
    this.#createAndAddParameter(name, CustomCommandParamType.Boolean, isOptional)
    return this
  }

  /**
   * @param {string} name
   * @param {boolean} [isOptional=false] default false
   */
  entitySelector(name, isOptional = false) {
    this.#createAndAddParameter(name, CustomCommandParamType.EntitySelector, isOptional)
    return this
  }

  /**
   * @param {string} name
   * @param {boolean} [isOptional=false] default false
   */
  entityType(name, isOptional = false) {
    this.#createAndAddParameter(name, CustomCommandParamType.EntityType, isOptional)
    return this
  }

  /**
   * @param {string} name
   * @param {Array<String>} values
   * @param {boolean} [isOptional=false] default false
   */
  enum(name, values, isOptional = false) {
    const namespacedName = this.#getNamespacedName(name)
    this.#addParameter({
      name: namespacedName,
      type: CustomCommandParamType.Enum
    }, isOptional)

    this.#CCenums.push({
      name: namespacedName,
      values: values
    })

    return this
  }

  /**
   * @param {string} name
   * @param {boolean} [isOptional=false] default false
   */
  float(name, isOptional = false) {
    this.#createAndAddParameter(name, CustomCommandParamType.Float, isOptional)
    return this
  }

  /**
   * @param {string} name
   * @param {boolean} [isOptional=false] default false
   */
  integer(name, isOptional = false) {
    this.#createAndAddParameter(name, CustomCommandParamType.Integer, isOptional)
    return this
  }

  /**
   * @param {string} name
   * @param {boolean} [isOptional=false] default false
   */
  itemtype(name, isOptional = false) {
    this.#createAndAddParameter(name, CustomCommandParamType.ItemType, isOptional)
    return this
  }

  /**
   * @param {string} name
   * @param {boolean} [isOptional=false] default false
   */
  location(name, isOptional = false) {
    this.#createAndAddParameter(name, CustomCommandParamType.Location, isOptional)
    return this
  }

  /**
   * @param {string} name
   * @param {boolean} [isOptional=false] default false
   */
  playerSelector(name, isOptional = false) {
    this.#createAndAddParameter(name, CustomCommandParamType.PlayerSelector, isOptional)
    return this
  }

  /**
   * @param {string} name
   * @param {boolean} [isOptional=false] default false
   */
  string(name, isOptional = false) {
    this.#createAndAddParameter(name, CustomCommandParamType.String, isOptional)
    return this
  }

  // ------handler------

  /**
   * @param {(arg0: CustomCommandOrigin, ...args: any[])=>import('@minecraft/server').CustomCommandResult | undefined} handler
   */
  handler(handler) {
    this.#handler = handler
    return this
  }

  register() {
    /**
     * @param {StartupEvent} ev
     */
    const loader = (ev) => {
      const customCommandRegistry = ev.customCommandRegistry
      for (const CCenum of this.#CCenums) {
        customCommandRegistry.registerEnum(CCenum.name, CCenum.values)
      }
      if (
        this.name !== undefined
        && this.description !== undefined
        && this.permissionLevel !== undefined
      ) {
        const customCommand = {
          name: this.name,
          description: this.description,
          permissionLevel: this.permissionLevel,
          cheatsRequired: this.cheatsRequired,
          mandatoryParameters: this.#mandatoryParameters,
          optionalParameters: this.#optionalParameters,
        }
        if (this.#handler) {
          customCommandRegistry.registerCommand(customCommand, this.#handler)
        } else {
          throw new Error('The handler is undefined.')
        }
      } else {
        throw new Error('The parameters name, description, or permissionLevel is missing.\n' + `name:${this.name}, description:${this.description}, permissionLevel:${this.permissionLevel}`)
      }
    }
    CustomCommandLoaders.push(loader)
  }
}

export {
  CustomCommandBuilder,
  CustomCommandNameSpace
}
