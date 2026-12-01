const { randomIntInclusive } = require("./utils");

function createCooldownStore() {
  const map = new Map(); // guildId -> itemId -> untilMs

  function tryStart({ guildId, itemId, minMinutes, maxMinutes }) {
    const now = Date.now();
    const until = getUntil(guildId, itemId);
    if (now < until) {
      return { started: false, untilMs: until };
    }

    const minutes = randomIntInclusive(minMinutes, maxMinutes);
    const nextUntil = now + minutes * 60_000;
    setUntil(guildId, itemId, nextUntil);
    return { started: true, untilMs: nextUntil, minutes };
  }

  function clearGuild(guildId) {
    map.delete(String(guildId));
  }

  function listActive(guildId, limit = 25) {
    const groups = map.get(String(guildId));
    if (!groups) return [];
    const now = Date.now();
    const rows = [];
    for (const [itemId, untilMs] of groups.entries()) {
      if (untilMs > now) rows.push({ itemId, untilMs, remainingMs: untilMs - now });
    }
    rows.sort((a, b) => a.untilMs - b.untilMs);
    return rows.slice(0, Math.max(limit, 0));
  }

  function countActive(guildId) {
    return listActive(guildId, Number.MAX_SAFE_INTEGER).length;
  }

  function getUntil(guildId, itemId) {
    const groups = map.get(String(guildId));
    if (!groups) return 0;
    return groups.get(String(itemId)) || 0;
  }

  function setUntil(guildId, itemId, untilMs) {
    const g = String(guildId);
    const i = String(itemId);
    map.set(g, map.get(g) || new Map());
    map.get(g).set(i, untilMs);
  }

  return { tryStart, clearGuild, listActive, countActive };
}

module.exports = { createCooldownStore };
