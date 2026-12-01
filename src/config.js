const fs = require("node:fs");
const path = require("node:path");

const { DEFAULT_BOT_NAME, DEFAULT_COMMAND_ROOT } = require("./constants");
const { isDiscordSnowflake, isSafeHttpUrl, isValidSlashName, normalizeId } = require("./utils");

function loadConfig(configPath) {
  const resolvedPath = path.resolve(configPath || "./config/config.json");
  const parsed = JSON.parse(fs.readFileSync(resolvedPath, "utf8"));
  const config = normalizeConfig(parsed);
  validateConfig(config);
  return { config, path: resolvedPath };
}

function normalizeConfig(input) {
  const bot = {
    name: String(input?.bot?.name || DEFAULT_BOT_NAME),
    guildId: normalizeNullableId(input?.bot?.guildId),
    commandRoot: String(input?.bot?.commandRoot || DEFAULT_COMMAND_ROOT).toLowerCase()
  };

  const runtime = {
    enabled: Boolean(input?.runtime?.enabled ?? true),
    pluginsPath: String(input?.runtime?.pluginsPath || "./plugins"),
    stateFilePath: String(input?.runtime?.stateFilePath || "./data/state.json"),
    pluginStateFilePath: String(input?.runtime?.pluginStateFilePath || "./data/plugin-state.json"),
    pluginCheckIntervalSeconds: Number(input?.runtime?.pluginCheckIntervalSeconds ?? 30)
  };

  const logs = {
    activityChannelId: normalizeNullableId(input?.logs?.activityChannelId),
    errorChannelId: normalizeNullableId(input?.logs?.errorChannelId)
  };

  const branding = {
    allowAdminOverrides: Boolean(input?.branding?.allowAdminOverrides ?? true),
    avatarUrlOverride: normalizeNullableUrl(input?.branding?.avatarUrlOverride),
    bannerUrlOverride: normalizeNullableUrl(input?.branding?.bannerUrlOverride)
  };

  const security = {
    allowDmCommands: Boolean(input?.security?.allowDmCommands ?? false),
    maxCommandResponseLength: Number(input?.security?.maxCommandResponseLength ?? 1900),
    maxKeywordGuessesListed: Number(input?.security?.maxKeywordGuessesListed ?? 100)
  };

  return { bot, runtime, logs, branding, security };
}

function validateConfig(config) {
  if (!isValidSlashName(config.bot.commandRoot)) {
    throw new Error("bot.commandRoot must match Discord slash-command naming rules.");
  }
  if (config.bot.guildId && !isDiscordSnowflake(config.bot.guildId)) {
    throw new Error("bot.guildId must be a numeric Discord ID.");
  }

  if (config.runtime.pluginCheckIntervalSeconds < 5 || config.runtime.pluginCheckIntervalSeconds > 3600) {
    throw new Error("runtime.pluginCheckIntervalSeconds must be between 5 and 3600.");
  }

  if (config.logs.activityChannelId && !isDiscordSnowflake(config.logs.activityChannelId)) {
    throw new Error("logs.activityChannelId must be a numeric Discord ID.");
  }
  if (config.logs.errorChannelId && !isDiscordSnowflake(config.logs.errorChannelId)) {
    throw new Error("logs.errorChannelId must be a numeric Discord ID.");
  }

  if (config.branding.avatarUrlOverride && !isSafeHttpUrl(config.branding.avatarUrlOverride)) {
    throw new Error("branding.avatarUrlOverride must be http(s).");
  }
  if (config.branding.bannerUrlOverride && !isSafeHttpUrl(config.branding.bannerUrlOverride)) {
    throw new Error("branding.bannerUrlOverride must be http(s).");
  }

  if (config.security.maxCommandResponseLength < 200 || config.security.maxCommandResponseLength > 1900) {
    throw new Error("security.maxCommandResponseLength must be between 200 and 1900.");
  }
  if (config.security.maxKeywordGuessesListed < 1 || config.security.maxKeywordGuessesListed > 1000) {
    throw new Error("security.maxKeywordGuessesListed must be between 1 and 1000.");
  }
}

function normalizeNullableId(value) {
  const id = normalizeId(value);
  return id || null;
}

function normalizeNullableUrl(value) {
  const text = String(value || "").trim();
  return text || null;
}

module.exports = { loadConfig };
