const { createCooldownStore } = require("./cooldown");
const { createKeywordMatcher } = require("./keywordMatcher");
const { reactWithFallback } = require("./reactionUtils");
const { ensureRewardRoles } = require("./roleRewards");
const { logActivity, logError } = require("./logging");
const { isWithinWindow, nowMs, pickRandom } = require("./utils");
const { normalizeItemId } = require("./stateStore");

function createGameEngine({ client, config, pluginManager, stateStore }) {
  const cooldown = createCooldownStore();
  const matcherCache = new Map();

  let countingTimer = null;
  let ruckusTimer = null;

  function getActivePlugin() {
    return pluginManager.getActive().plugin;
  }

  function getMatcher(plugin) {
    if (matcherCache.has(plugin.id)) return matcherCache.get(plugin.id);
    const matcher = createKeywordMatcher(plugin.games.keywordHunt.keywordGroups);
    matcherCache.set(plugin.id, matcher);
    return matcher;
  }

  async function handleMessage(message) {
    if (!config.runtime.enabled) return;
    if (!message?.guildId) return;
    if (config.bot.guildId && message.guildId !== config.bot.guildId) return;
    if (message.author?.bot) return;

    const plugin = getActivePlugin();
    await handleKeywordHunt({ plugin, message });
  }

  async function handleKeywordHunt({ plugin, message }) {
    const game = plugin.games.keywordHunt;
    if (!game.enabled) return;
    if (!game.watchedChannelIds.includes(message.channelId)) return;
    if (!message.content) return;

    const ts = nowMs();
    if (!isWithinWindow(ts, game.eventWindow.start, game.eventWindow.end)) return;

    const matcher = getMatcher(plugin);
    const match = matcher.match(message.content);
    if (!match) return;

    const userId = message.author.id;
    const guildId = message.guildId;

    void stateStore.recordGuess({ guildId, pluginId: plugin.id, userId, keyword: match.keyword });

    const itemId = normalizeItemId(match.group.itemName);
    const cooldownResult = cooldown.tryStart({
      guildId,
      itemId,
      minMinutes: game.cooldown.minMinutes,
      maxMinutes: game.cooldown.maxMinutes
    });

    if (!cooldownResult.started) {
      if (game.cooldown.emojiDuringCooldown.enabled) {
        await reactWithFallback(message, game.cooldown.emojiDuringCooldown.emojis);
      }
      if (shouldTauntDuringCooldown(game.cooldown, message.channelId)) {
        await message.channel.send(renderTemplate(game.messages.cooldown, {
          USER: `<@${userId}>`,
          ITEM: match.group.itemName
        })).catch(() => {});
      }
      return;
    }

    const award = await stateStore.awardItem({ guildId, pluginId: plugin.id, userId, itemName: match.group.itemName });
    const totalItems = game.keywordGroups.length;
    const responseTemplates = match.group.responsesByKeyword?.[match.keyword] || match.group.responses;

    if (award.awarded) {
      const content = renderTemplate(
        pickRandom(responseTemplates) || game.messages.found,
        {
          USER: `<@${userId}>`,
          ITEM: match.group.itemName,
          COUNT: String(award.newCount),
          TOTAL: String(totalItems),
          THEME: plugin.theme.name
        }
      );
      await message.channel.send(content).catch(() => {});
      if (match.obfuscated && game.messages.obfuscation) {
        await message.channel.send(renderTemplate(game.messages.obfuscation, { USER: `<@${userId}>` })).catch(() => {});
      }

      if (award.newCount >= totalItems) {
        const dmMessage = renderTemplate(game.messages.completionDm, {
          USER: `<@${userId}>`,
          TOTAL: String(totalItems),
          THEME: plugin.theme.name
        });
        await message.author.send(dmMessage).catch(() => {});
      }

      try {
        const member = await message.guild.members.fetch(userId);
        await ensureRewardRoles({ client, plugin, member, itemCount: award.newCount, totalItems });
      } catch (err) {
        await logError({
          client,
          config,
          plugin,
          err,
          context: { event: "reward_roles", guildId, userId }
        });
      }

      await logActivity({
        client,
        config,
        plugin,
        content: renderTemplate(plugin.logs.awardTemplate, {
          THEME: plugin.theme.name,
          USER: `<@${userId}>`,
          ITEM: match.group.itemName,
          COUNT: String(award.newCount),
          TOTAL: String(totalItems)
        })
      });
    } else {
      await reactWithFallback(message, ["✅"]);
      const content = renderTemplate(game.messages.duplicate, {
        USER: `<@${userId}>`,
        ITEM: match.group.itemName,
        COUNT: String(award.newCount),
        TOTAL: String(totalItems)
      });
      await message.channel.send(content).catch(() => {});
    }
  }

  async function runCountingTick() {
    const plugin = getActivePlugin();
    const game = plugin.games.countingGame;
    if (!game.enabled) return;
    const channel = await client.channels.fetch(game.channelId).catch(() => null);
    if (!channel || !channel.isTextBased?.() || channel.isDMBased?.()) return;
    const messages = await channel.messages.fetch({ limit: 2 }).catch(() => null);
    if (!messages || messages.size === 0) return;

    const latest = messages.first();
    if (!latest || latest.author?.id === client.user?.id) return;
    const latestValue = parseCount(latest.content);
    const previous = messages.at(1);

    const valid = isValidCountStep(latest, latestValue, previous);
    if (!valid) {
      const emojis = game.mistakeEmojis.length > 0 ? game.mistakeEmojis : ["🤔"];
      await reactWithFallback(latest, emojis);
      return;
    }

    await channel.send(String(latestValue + 1)).catch(() => {});
  }

  function scheduleCounting() {
    clearCounting();
    const plugin = getActivePlugin();
    if (!plugin.games.countingGame.enabled) return;
    const intervalMs = plugin.games.countingGame.intervalMinutes * 60_000;
    countingTimer = setInterval(() => {
      runCountingTick().catch(() => {});
    }, intervalMs);
  }

  function clearCounting() {
    if (!countingTimer) return;
    clearInterval(countingTimer);
    countingTimer = null;
  }

  async function runRuckusTick() {
    const plugin = getActivePlugin();
    const game = plugin.games.ruckus;
    const hunt = plugin.games.keywordHunt;
    if (!game.enabled || !hunt.enabled) {
      rescheduleRuckus();
      return;
    }

    const ts = nowMs();
    if (!isWithinWindow(ts, hunt.eventWindow.start, hunt.eventWindow.end)) {
      rescheduleRuckus();
      return;
    }

    const channelId = pickRandom(hunt.watchedChannelIds);
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (channel && channel.isTextBased?.() && !channel.isDMBased?.()) {
      const content = pickRandom(game.messages);
      if (content) await channel.send(content).catch(() => {});
    }
    rescheduleRuckus();
  }

  function rescheduleRuckus() {
    clearRuckus();
    const plugin = getActivePlugin();
    const game = plugin.games.ruckus;
    if (!game.enabled) return;
    const minMs = game.minHours * 60 * 60 * 1000;
    const maxMs = game.maxHours * 60 * 60 * 1000;
    const delay = Math.floor(Math.random() * (maxMs - minMs + 1) + minMs);
    ruckusTimer = setTimeout(() => {
      runRuckusTick().catch(() => {});
    }, delay);
  }

  function clearRuckus() {
    if (!ruckusTimer) return;
    clearTimeout(ruckusTimer);
    ruckusTimer = null;
  }

  async function runRewardSweep() {
    const plugin = getActivePlugin();
    const hunt = plugin.games.keywordHunt;
    if (!hunt.enabled) return;
    if (Date.now() < hunt.rewards.unlockAt.getTime()) return;

    const guildIds = config.bot.guildId ? [config.bot.guildId] : [...client.guilds.cache.keys()];
    for (const guildId of guildIds) {
      const users = stateStore.getAllUsersForPluginGuild({ guildId, pluginId: plugin.id });
      for (const [userId, userData] of Object.entries(users)) {
        const count = userData?.itemIds?.length || 0;
        if (count < hunt.rewards.tierOneThreshold && count < hunt.keywordGroups.length) continue;
        const guild = await client.guilds.fetch(guildId).catch(() => null);
        if (!guild) continue;
        const member = await guild.members.fetch(userId).catch(() => null);
        if (!member) continue;
        await ensureRewardRoles({ client, plugin, member, itemCount: count, totalItems: hunt.keywordGroups.length });
      }
    }
  }

  function onPluginChange() {
    scheduleCounting();
    rescheduleRuckus();
    void runRewardSweep();
  }

  function startSchedulers() {
    scheduleCounting();
    rescheduleRuckus();
  }

  function stopSchedulers() {
    clearCounting();
    clearRuckus();
  }

  return {
    handleMessage,
    onPluginChange,
    runCountingTick,
    runRewardSweep,
    runRuckusTick,
    startSchedulers,
    stopSchedulers,
    cooldown
  };
}

function renderTemplate(template, tokens) {
  let text = String(template || "");
  for (const [key, value] of Object.entries(tokens || {})) {
    text = text.replaceAll(`{${key}}`, String(value));
  }
  return text;
}

function parseCount(content) {
  const text = String(content || "").trim();
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
}

function isValidCountStep(latest, latestValue, previous) {
  if (latestValue === null) return false;
  if (!previous) return true;
  const previousValue = parseCount(previous.content);
  if (previousValue === null) return false;
  const latestAuthor = latest.author?.id;
  const previousAuthor = previous.author?.id;
  if (latestAuthor && previousAuthor && latestAuthor === previousAuthor) return false;
  return latestValue === previousValue + 1;
}

function shouldTauntDuringCooldown(cooldownConfig, channelId) {
  if (!cooldownConfig.tauntDuringCooldown) return false;
  const state = shouldTauntDuringCooldown.state || (shouldTauntDuringCooldown.state = new Map());
  const key = String(channelId);
  const now = nowMs();
  const entry = state.get(key) || { lastTauntMs: 0, attempts: 0 };
  entry.attempts += 1;

  if (cooldownConfig.tauntMode === "attempts") {
    const every = Math.max(1, Math.floor(cooldownConfig.tauntEveryAttempts || 5));
    if (entry.attempts % every !== 0) {
      state.set(key, entry);
      return false;
    }
  }

  const minMs = Math.max(0, Number(cooldownConfig.tauntMinSeconds || 0) * 1000);
  if (now - entry.lastTauntMs < minMs) {
    state.set(key, entry);
    return false;
  }

  entry.lastTauntMs = now;
  state.set(key, entry);
  return true;
}

module.exports = { createGameEngine, renderTemplate, parseCount, isValidCountStep };
