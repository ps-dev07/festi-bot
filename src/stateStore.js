const fs = require("node:fs/promises");
const path = require("node:path");

function normalizeItemId(name) {
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function createStateStore(filePath) {
  const resolvedPath = path.resolve(filePath);
  await fs.mkdir(path.dirname(resolvedPath), { recursive: true });

  let state = await readOrCreate(resolvedPath);
  let writeInFlight = Promise.resolve();

  function getUserState({ guildId, pluginId, userId }) {
    return deepClone(getOrCreateUser({ guildId, pluginId, userId, create: false }));
  }

  async function recordGuess({ guildId, pluginId, userId, keyword }) {
    const user = getOrCreateUser({ guildId, pluginId, userId, create: true });
    const normalized = normalizeKeyword(keyword);
    if (!normalized) return { recorded: false, already: false };
    const existing = new Set((user.guessedKeywords || []).map((value) => normalizeKeyword(value)));
    if (existing.has(normalized)) return { recorded: false, already: true };
    user.guessedKeywords.push(String(keyword).trim());
    user.updatedAt = new Date().toISOString();
    await scheduleWrite();
    return { recorded: true, already: false };
  }

  async function awardItem({ guildId, pluginId, userId, itemName }) {
    const itemId = normalizeItemId(itemName);
    const user = getOrCreateUser({ guildId, pluginId, userId, create: true });
    const already = user.itemIds.includes(itemId);
    if (!already) user.itemIds.push(itemId);
    user.updatedAt = new Date().toISOString();
    await scheduleWrite();
    return { awarded: !already, itemId, newCount: user.itemIds.length };
  }

  async function resetUser({ guildId, pluginId, userId }) {
    const guild = state.guilds[String(guildId)];
    const plugin = guild?.plugins?.[String(pluginId)];
    if (!plugin) return false;
    const exists = Boolean(plugin.users?.[String(userId)]);
    delete plugin.users[String(userId)];
    if (exists) await scheduleWrite();
    return exists;
  }

  async function resetPluginForGuild({ guildId, pluginId }) {
    const guild = state.guilds[String(guildId)] || { plugins: {} };
    guild.plugins[String(pluginId)] = { users: {} };
    state.guilds[String(guildId)] = guild;
    await scheduleWrite();
  }

  function getGuildPluginStats({ guildId, pluginId }) {
    const users = state.guilds?.[String(guildId)]?.plugins?.[String(pluginId)]?.users || {};
    const entries = Object.entries(users);
    const userCount = entries.length;
    let totalAwards = 0;
    for (const [, user] of entries) totalAwards += user.itemIds?.length || 0;
    return { userCount, totalAwards };
  }

  function getTopUsers({ guildId, pluginId, limit = 5 }) {
    const users = state.guilds?.[String(guildId)]?.plugins?.[String(pluginId)]?.users || {};
    const rows = Object.entries(users).map(([userId, user]) => ({
      userId,
      count: user.itemIds?.length || 0,
      itemIds: Array.isArray(user.itemIds) ? [...user.itemIds] : []
    }));
    rows.sort((a, b) => b.count - a.count);
    return rows.slice(0, Math.max(0, limit));
  }

  function getAllUsersForPluginGuild({ guildId, pluginId }) {
    const users = state.guilds?.[String(guildId)]?.plugins?.[String(pluginId)]?.users || {};
    return deepClone(users);
  }

  function getUserCount({ guildId, pluginId, userId }) {
    const user = getOrCreateUser({ guildId, pluginId, userId, create: false });
    return user?.itemIds?.length || 0;
  }

  function getUserGuesses({ guildId, pluginId, userId }) {
    const user = getOrCreateUser({ guildId, pluginId, userId, create: false });
    return Array.isArray(user?.guessedKeywords) ? [...user.guessedKeywords] : [];
  }

  function scheduleWrite() {
    writeInFlight = writeInFlight
      .catch(() => {})
      .then(() => writeAtomic(resolvedPath, state));
    return writeInFlight;
  }

  function getOrCreateUser({ guildId, pluginId, userId, create }) {
    const gId = String(guildId);
    const pId = String(pluginId);
    const uId = String(userId);

    if (!create) {
      return state.guilds?.[gId]?.plugins?.[pId]?.users?.[uId] || null;
    }

    state.guilds[gId] ||= { plugins: {} };
    state.guilds[gId].plugins[pId] ||= { users: {} };
    const users = state.guilds[gId].plugins[pId].users;
    const now = new Date().toISOString();
    users[uId] ||= { itemIds: [], guessedKeywords: [], createdAt: now, updatedAt: now };
    const user = users[uId];
    if (!Array.isArray(user.itemIds)) user.itemIds = [];
    if (!Array.isArray(user.guessedKeywords)) user.guessedKeywords = [];
    if (!user.createdAt) user.createdAt = now;
    if (!user.updatedAt) user.updatedAt = now;
    return user;
  }

  return {
    awardItem,
    getAllUsersForPluginGuild,
    getGuildPluginStats,
    getTopUsers,
    getUserCount,
    getUserGuesses,
    getUserState,
    recordGuess,
    resetPluginForGuild,
    resetUser
  };
}

function normalizeKeyword(keyword) {
  return String(keyword || "").trim().toLowerCase();
}

async function readOrCreate(filePath) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && parsed.guilds && typeof parsed.guilds === "object") {
      return parsed;
    }
  } catch {
    // ignored
  }
  const initial = { version: 2, guilds: {} };
  await writeAtomic(filePath, initial);
  return initial;
}

async function writeAtomic(filePath, state) {
  const tmpPath = `${filePath}.tmp`;
  const payload = JSON.stringify(state, null, 2);
  await fs.writeFile(tmpPath, payload, "utf8");
  await fs.rename(tmpPath, filePath);
}

function deepClone(value) {
  return value ? JSON.parse(JSON.stringify(value)) : value;
}

module.exports = { createStateStore, normalizeItemId };
