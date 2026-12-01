const { loadPlugins } = require("./pluginLoader");
const { nowMs, parseIsoDate } = require("./utils");

function createPluginManager({ config, pluginStateStore, onPluginChange }) {
  if (!config) throw new Error("createPluginManager requires config.");
  if (!pluginStateStore) throw new Error("createPluginManager requires pluginStateStore.");

  let pluginSet = loadPlugins(config.runtime.pluginsPath);
  let activeCache = resolveActive(pluginSet, pluginStateStore.getState(), nowMs());
  let timer = null;

  function getPlugin(pluginId) {
    return pluginSet.byId.get(String(pluginId)) || null;
  }

  function listPlugins() {
    return pluginSet.plugins.map((plugin) => ({
      id: plugin.id,
      themeName: plugin.theme.name,
      sourcePath: plugin.sourcePath
    }));
  }

  function getActive() {
    return activeCache;
  }

  function refresh(now = nowMs()) {
    const next = resolveActive(pluginSet, pluginStateStore.getState(), now);
    const changed = !activeCache || !next || activeCache.plugin.id !== next.plugin.id || activeCache.reason !== next.reason;
    activeCache = next;
    if (changed && typeof onPluginChange === "function") {
      void onPluginChange(next);
    }
    return next;
  }

  async function reloadPlugins() {
    pluginSet = loadPlugins(config.runtime.pluginsPath);
    const state = pluginStateStore.getState();
    if (state.permanentPluginId && !pluginSet.byId.has(state.permanentPluginId)) {
      throw new Error(`Configured permanent plugin not found after reload: ${state.permanentPluginId}`);
    }
    for (const entry of state.schedules) {
      if (!pluginSet.byId.has(entry.pluginId)) {
        throw new Error(`Scheduled plugin not found after reload: ${entry.pluginId}`);
      }
    }
    return refresh();
  }

  async function activatePermanent(pluginId) {
    assertPluginExists(pluginSet, pluginId);
    await pluginStateStore.setPermanentPluginId(pluginId);
    return refresh();
  }

  async function activateUntil(pluginId, untilIso) {
    assertPluginExists(pluginSet, pluginId);
    parseIsoDate(untilIso, "until");
    await pluginStateStore.setTemporaryActivation(pluginId, untilIso);
    return refresh();
  }

  async function addSchedule({ pluginId, startIso, endIso }) {
    assertPluginExists(pluginSet, pluginId);
    const schedule = await pluginStateStore.addSchedule({ pluginId, startIso, endIso });
    refresh();
    return schedule;
  }

  async function removeSchedule(scheduleId) {
    const removed = await pluginStateStore.removeSchedule(scheduleId);
    if (removed) refresh();
    return removed;
  }

  async function clearSchedules() {
    await pluginStateStore.clearSchedules();
    return refresh();
  }

  async function setBrandingOverride({ avatarUrl, bannerUrl }) {
    await pluginStateStore.setBrandingOverride({ avatarUrl, bannerUrl });
    return refresh();
  }

  async function clearBrandingOverride() {
    await pluginStateStore.clearBrandingOverride();
    return refresh();
  }

  function getStateSnapshot() {
    return pluginStateStore.getState();
  }

  function startAutoRefresh() {
    stopAutoRefresh();
    timer = setInterval(() => {
      try {
        refresh();
      } catch {
        // ignored; command/system logs will catch on next explicit action
      }
    }, config.runtime.pluginCheckIntervalSeconds * 1000);
  }

  function stopAutoRefresh() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
  }

  return {
    activatePermanent,
    activateUntil,
    addSchedule,
    clearBrandingOverride,
    clearSchedules,
    getActive,
    getPlugin,
    getStateSnapshot,
    listPlugins,
    refresh,
    reloadPlugins,
    removeSchedule,
    setBrandingOverride,
    startAutoRefresh,
    stopAutoRefresh
  };
}

function assertPluginExists(pluginSet, pluginId) {
  if (!pluginSet.byId.has(String(pluginId))) {
    throw new Error(`Plugin not found: ${pluginId}`);
  }
}

function resolveActive(pluginSet, pluginState, now) {
  const schedules = resolveMatchingSchedules(pluginState.schedules, now);
  if (schedules.length > 0) {
    const winner = schedules[0];
    const plugin = pluginSet.byId.get(winner.pluginId);
    if (plugin) {
      return {
        plugin,
        reason: "schedule",
        schedule: winner,
        brandingOverride: pluginState.brandingOverride
      };
    }
  }

  if (pluginState.manualUntil) {
    const until = parseIsoDate(String(pluginState.manualUntil), "manualUntil");
    if (now <= until.getTime()) {
      const temporaryPluginId = pluginState.temporaryPluginId || pluginState.permanentPluginId;
      const plugin = pluginSet.byId.get(temporaryPluginId);
      if (plugin) {
        return {
          plugin,
          reason: "manual_until",
          until: until.toISOString(),
          brandingOverride: pluginState.brandingOverride
        };
      }
    }
  }

  const permanentId =
    pluginState.permanentPluginId ||
    (pluginSet.byId.has("christmas-default") ? "christmas-default" : pluginSet.plugins[0]?.id);
  const permanentPlugin = pluginSet.byId.get(permanentId);
  if (!permanentPlugin) {
    throw new Error("No active plugin could be resolved.");
  }

  return {
    plugin: permanentPlugin,
    reason: "permanent",
    brandingOverride: pluginState.brandingOverride
  };
}

function resolveMatchingSchedules(schedules, nowMsValue) {
  const active = [];
  for (const entry of schedules || []) {
    if (!entry.enabled) continue;
    const start = parseIsoDate(String(entry.startIso), "schedule.start").getTime();
    const end = parseIsoDate(String(entry.endIso), "schedule.end").getTime();
    if (nowMsValue >= start && nowMsValue <= end) {
      active.push({ ...entry, startMs: start, endMs: end });
    }
  }
  active.sort((a, b) => b.startMs - a.startMs);
  return active;
}

module.exports = { createPluginManager, resolveMatchingSchedules, resolveActive };
