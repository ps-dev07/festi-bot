const { DEFAULT_COMMAND_DEFINITIONS, DEFAULT_GAME_MESSAGES, DEFAULT_MESSAGES } = require("./constants");
const {
  ensureArray,
  isDiscordSnowflake,
  isSafeHttpUrl,
  isValidSlashName,
  normalizeId,
  parseIsoDate
} = require("./utils");

function normalizePlugin(input, sourcePath) {
  const plugin = {
    id: String(input?.id || "").trim(),
    version: Number(input?.version ?? 1),
    sourcePath,
    theme: {
      name: String(input?.theme?.name || "").trim(),
      emoji: String(input?.theme?.emoji || "🎉"),
      description: String(input?.theme?.description || "").trim()
    },
    branding: {
      displayName: String(input?.branding?.displayName || "FestiBot").trim(),
      avatarUrl: normalizeNullableUrl(input?.branding?.avatarUrl),
      bannerUrl: normalizeNullableUrl(input?.branding?.bannerUrl)
    },
    commands: normalizeCommands(input?.commands),
    messages: {
      ...DEFAULT_MESSAGES,
      ...(isObject(input?.messages) ? input.messages : {})
    },
    logs: normalizeLogs(input?.logs),
    games: normalizeGames(input?.games)
  };

  validatePlugin(plugin);
  return plugin;
}

function validatePlugin(plugin) {
  if (!plugin.id || !/^[a-z0-9][a-z0-9-_]{1,63}$/.test(plugin.id)) {
    throw new Error("plugin.id must be 2-64 chars of lowercase letters, numbers, dash, underscore.");
  }
  if (!plugin.theme.name) throw new Error("theme.name is required.");

  if (plugin.branding.avatarUrl && !isSafeHttpUrl(plugin.branding.avatarUrl)) {
    throw new Error("branding.avatarUrl must be http(s).");
  }
  if (plugin.branding.bannerUrl && !isSafeHttpUrl(plugin.branding.bannerUrl)) {
    throw new Error("branding.bannerUrl must be http(s).");
  }

  validateCommandNames(plugin.commands);
  validateKeywordHunt(plugin.games.keywordHunt);
  validateCounting(plugin.games.countingGame);
  validateRuckus(plugin.games.ruckus);
}

function normalizeCommands(input) {
  const value = isObject(input) ? input : {};
  return {
    rootDescription: String(value.rootDescription || DEFAULT_COMMAND_DEFINITIONS.rootDescription),
    player: {
      progress: normalizeCommandDescriptor(value?.player?.progress, DEFAULT_COMMAND_DEFINITIONS.player.progress),
      guesses: normalizeCommandDescriptor(value?.player?.guesses, DEFAULT_COMMAND_DEFINITIONS.player.guesses),
      leaderboard: normalizeCommandDescriptor(value?.player?.leaderboard, DEFAULT_COMMAND_DEFINITIONS.player.leaderboard),
      theme: normalizeCommandDescriptor(value?.player?.theme, DEFAULT_COMMAND_DEFINITIONS.player.theme)
    },
    admin: {
      activate: normalizeCommandDescriptor(value?.admin?.activate, DEFAULT_COMMAND_DEFINITIONS.admin.activate),
      scheduleAdd: normalizeCommandDescriptor(value?.admin?.scheduleAdd, DEFAULT_COMMAND_DEFINITIONS.admin.scheduleAdd),
      scheduleList: normalizeCommandDescriptor(value?.admin?.scheduleList, DEFAULT_COMMAND_DEFINITIONS.admin.scheduleList),
      scheduleRemove: normalizeCommandDescriptor(value?.admin?.scheduleRemove, DEFAULT_COMMAND_DEFINITIONS.admin.scheduleRemove),
      scheduleClear: normalizeCommandDescriptor(value?.admin?.scheduleClear, DEFAULT_COMMAND_DEFINITIONS.admin.scheduleClear),
      reload: normalizeCommandDescriptor(value?.admin?.reload, DEFAULT_COMMAND_DEFINITIONS.admin.reload),
      branding: normalizeCommandDescriptor(value?.admin?.branding, DEFAULT_COMMAND_DEFINITIONS.admin.branding),
      resetUser: normalizeCommandDescriptor(value?.admin?.resetUser, DEFAULT_COMMAND_DEFINITIONS.admin.resetUser),
      resetPlugin: normalizeCommandDescriptor(value?.admin?.resetPlugin, DEFAULT_COMMAND_DEFINITIONS.admin.resetPlugin),
      status: normalizeCommandDescriptor(value?.admin?.status, DEFAULT_COMMAND_DEFINITIONS.admin.status)
    }
  };
}

function normalizeCommandDescriptor(input, fallback) {
  if (!isObject(input)) return { ...fallback };
  return {
    name: String(input.name || fallback.name).toLowerCase(),
    description: String(input.description || fallback.description)
  };
}

function validateCommandNames(commands) {
  const names = [];
  names.push(commands.player.progress.name);
  names.push(commands.player.guesses.name);
  names.push(commands.player.leaderboard.name);
  names.push(commands.player.theme.name);
  names.push(commands.admin.activate.name);
  names.push(commands.admin.scheduleAdd.name);
  names.push(commands.admin.scheduleList.name);
  names.push(commands.admin.scheduleRemove.name);
  names.push(commands.admin.scheduleClear.name);
  names.push(commands.admin.reload.name);
  names.push(commands.admin.branding.name);
  names.push(commands.admin.resetUser.name);
  names.push(commands.admin.resetPlugin.name);
  names.push(commands.admin.status.name);

  const unique = new Set();
  for (const name of names) {
    if (!isValidSlashName(name)) throw new Error(`Invalid slash subcommand name: ${name}`);
    if (unique.has(name)) throw new Error(`Duplicate slash subcommand name in plugin.commands: ${name}`);
    unique.add(name);
  }
}

function normalizeLogs(input) {
  const value = isObject(input) ? input : {};
  return {
    awardTemplate: String(value.awardTemplate || "[{THEME}] {USER} found {ITEM} ({COUNT}/{TOTAL})"),
    adminTemplate: String(value.adminTemplate || "[{THEME}] Admin action: {ACTION} by {USER}"),
    scheduleTemplate: String(value.scheduleTemplate || "[{THEME}] Schedule changed: {DETAILS}")
  };
}

function normalizeGames(input) {
  const value = isObject(input) ? input : {};
  return {
    keywordHunt: normalizeKeywordHunt(value.keywordHunt),
    countingGame: normalizeCountingGame(value.countingGame),
    ruckus: normalizeRuckus(value.ruckus)
  };
}

function normalizeKeywordHunt(input) {
  const value = isObject(input) ? input : {};
  const groups = ensureArray(value.keywordGroups).map((group) => ({
    itemName: String(group?.itemName || group?.trinket || "").trim(),
    keywords: ensureArray(group?.keywords).map((kw) => String(kw).trim()).filter(Boolean),
    responses: ensureArray(group?.responses).map((line) => String(line)).filter(Boolean),
    responsesByKeyword: normalizeKeywordResponseMap(group?.responsesByKeyword)
  }));

  return {
    enabled: Boolean(value.enabled ?? true),
    eventWindow: {
      start: parseIsoDate(String(value?.eventWindow?.start), "games.keywordHunt.eventWindow.start"),
      end: parseIsoDate(String(value?.eventWindow?.end), "games.keywordHunt.eventWindow.end")
    },
    watchedChannelIds: ensureArray(value.watchedChannelIds).map((id) => normalizeId(id)).filter(Boolean),
    cooldown: {
      minMinutes: Number(value?.cooldown?.minMinutes ?? 2),
      maxMinutes: Number(value?.cooldown?.maxMinutes ?? 8),
      tauntDuringCooldown: Boolean(value?.cooldown?.tauntDuringCooldown ?? true),
      tauntMode: String(value?.cooldown?.tauntMode || "time"),
      tauntMinSeconds: Number(value?.cooldown?.tauntMinSeconds ?? 120),
      tauntEveryAttempts: Number(value?.cooldown?.tauntEveryAttempts ?? 5),
      emojiDuringCooldown: {
        enabled: Boolean(value?.cooldown?.emojiDuringCooldown?.enabled ?? true),
        emojis: ensureArray(value?.cooldown?.emojiDuringCooldown?.emojis)
          .map((emoji) => String(emoji).trim())
          .filter(Boolean)
      }
    },
    rewards: {
      unlockAt: parseIsoDate(
        String(value?.rewards?.unlockAt || value?.eventWindow?.end),
        "games.keywordHunt.rewards.unlockAt"
      ),
      tierOneThreshold: Number(value?.rewards?.tierOneThreshold ?? 10),
      roleIds: {
        tierOne: normalizeId(value?.rewards?.roleIds?.tierOne),
        completion: normalizeId(value?.rewards?.roleIds?.completion)
      }
    },
    messages: {
      ...DEFAULT_GAME_MESSAGES,
      ...(isObject(value.messages) ? value.messages : {})
    },
    keywordGroups: groups
  };
}

function normalizeKeywordResponseMap(input) {
  if (!isObject(input)) return {};
  const output = {};
  for (const [key, value] of Object.entries(input)) {
    const keyword = String(key).trim();
    if (!keyword) continue;
    const templates = ensureArray(value).map((line) => String(line)).filter(Boolean);
    if (templates.length > 0) output[keyword] = templates;
  }
  return output;
}

function validateKeywordHunt(game) {
  if (!game.enabled) return;
  if (game.eventWindow.start > game.eventWindow.end) {
    throw new Error("games.keywordHunt.eventWindow.start must be <= end.");
  }
  if (!Array.isArray(game.watchedChannelIds) || game.watchedChannelIds.length === 0) {
    throw new Error("games.keywordHunt.watchedChannelIds must be non-empty.");
  }
  for (const id of game.watchedChannelIds) {
    if (!isDiscordSnowflake(id)) throw new Error(`Invalid watched channel id: ${id}`);
  }

  if (!Number.isFinite(game.cooldown.minMinutes) || !Number.isFinite(game.cooldown.maxMinutes)) {
    throw new Error("games.keywordHunt.cooldown min/max must be numeric.");
  }
  if (game.cooldown.minMinutes <= 0 || game.cooldown.maxMinutes <= 0 || game.cooldown.minMinutes > game.cooldown.maxMinutes) {
    throw new Error("games.keywordHunt.cooldown min/max are invalid.");
  }
  if (!["time", "attempts"].includes(game.cooldown.tauntMode)) {
    throw new Error("games.keywordHunt.cooldown.tauntMode must be time or attempts.");
  }

  const groups = ensureArray(game.keywordGroups);
  if (groups.length === 0) throw new Error("games.keywordHunt.keywordGroups must be non-empty.");
  const seenItems = new Set();
  for (const group of groups) {
    if (!group.itemName) throw new Error("Each keyword group must include itemName.");
    if (seenItems.has(group.itemName)) throw new Error(`Duplicate keyword itemName: ${group.itemName}`);
    seenItems.add(group.itemName);
    if (!Array.isArray(group.keywords) || group.keywords.length === 0) {
      throw new Error(`keyword group ${group.itemName} needs keywords.`);
    }
    for (const keyword of group.keywords) {
      if (!keyword) throw new Error(`keyword group ${group.itemName} has empty keyword.`);
    }
  }

  if (game.rewards.roleIds.tierOne && !isDiscordSnowflake(game.rewards.roleIds.tierOne)) {
    throw new Error("games.keywordHunt.rewards.roleIds.tierOne must be a numeric Discord ID.");
  }
  if (game.rewards.roleIds.completion && !isDiscordSnowflake(game.rewards.roleIds.completion)) {
    throw new Error("games.keywordHunt.rewards.roleIds.completion must be a numeric Discord ID.");
  }
}

function normalizeCountingGame(input) {
  const value = isObject(input) ? input : {};
  return {
    enabled: Boolean(value.enabled ?? false),
    channelId: normalizeId(value.channelId),
    intervalMinutes: Number(value.intervalMinutes ?? 60),
    mistakeEmojis: ensureArray(value.mistakeEmojis).map((emoji) => String(emoji).trim()).filter(Boolean)
  };
}

function validateCounting(game) {
  if (!game.enabled) return;
  if (!isDiscordSnowflake(game.channelId)) {
    throw new Error("games.countingGame.channelId must be a numeric Discord ID when enabled.");
  }
  if (!Number.isFinite(game.intervalMinutes) || game.intervalMinutes < 1 || game.intervalMinutes > 1440) {
    throw new Error("games.countingGame.intervalMinutes must be between 1 and 1440.");
  }
}

function normalizeRuckus(input) {
  const value = isObject(input) ? input : {};
  return {
    enabled: Boolean(value.enabled ?? false),
    minHours: Number(value.minHours ?? 2),
    maxHours: Number(value.maxHours ?? 4),
    messages: ensureArray(value.messages).map((line) => String(line).trim()).filter(Boolean)
  };
}

function validateRuckus(game) {
  if (!game.enabled) return;
  if (!Number.isFinite(game.minHours) || !Number.isFinite(game.maxHours) || game.minHours <= 0 || game.maxHours <= 0) {
    throw new Error("games.ruckus min/max hours must be positive.");
  }
  if (game.minHours > game.maxHours) {
    throw new Error("games.ruckus.minHours must be <= maxHours.");
  }
  if (!Array.isArray(game.messages) || game.messages.length === 0) {
    throw new Error("games.ruckus.messages must be non-empty when enabled.");
  }
}

function normalizeNullableUrl(value) {
  const text = String(value || "").trim();
  return text || null;
}

function isObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

module.exports = { normalizePlugin };
