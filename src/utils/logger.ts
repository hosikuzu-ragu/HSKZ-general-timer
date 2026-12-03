import globalConfig from "../globalConfig/globalConfig.ts";

const LOG_PREFIX = globalConfig.logPrefix;

export const Logger = {
  info: (...args: unknown[]) => {
    console.log(LOG_PREFIX, ...args);
  },
  warn: (...args: unknown[]) => {
    console.warn(LOG_PREFIX, ...args);
  },
  error: (...args: unknown[]) => {
    console.error(LOG_PREFIX, ...args);
  },
};

export const messageBuilder = (content: string, sender = "SYSTEM"): string => {
  return `§e${sender} §f| §r${content}`;
};
