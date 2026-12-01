const fs = require("node:fs/promises");
const path = require("node:path");

const { parseIsoDate } = require("./utils");

async function createPluginStateStore(filePath) {
  const resolvedPath = path.resolve(filePath);
  await fs.mkdir(path.dirname(resolvedPath), { recursive: true });

  let state = await readOrCreate(resolvedPath);
  let writeInFlight = Promise.resolve();

  function getState() {
    return JSON.parse(JSON.stringify(state));
  }

  async function setPermanentPluginId(pluginId) {
    state.permanentPluginId = String(pluginId);
    state.temporaryPluginId = "";
    state.manualUntil = null;
    await scheduleWrite();
    return getState();
  }

  async function setTemporaryActivation(pluginId, untilIso) {
    parseIsoDate(String(untilIso), "manualUntil");
    state.temporaryPluginId = String(pluginId);
    state.manualUntil = String(untilIso);
    await scheduleWrite();
    return getState();
  }

  async function addSchedule({ pluginId, startIso, endIso, id }) {
    const start = parseIsoDate(String(startIso), "schedule.start");
    const end = parseIsoDate(String(endIso), "schedule.end");
    if (start > end) throw new Error("schedule.start must be <= schedule.end.");

    const schedule = {
      id: String(id || `sch_${Math.random().toString(36).slice(2, 10)}`),
      pluginId: String(pluginId),
      startIso: start.toISOString(),
      endIso: end.toISOString(),
      enabled: true
    };

    state.schedules.push(schedule);
    await scheduleWrite();
    return schedule;
  }

  async function removeSchedule(scheduleId) {
    const before = state.schedules.length;
    state.schedules = state.schedules.filter((entry) => entry.id !== String(scheduleId));
    const removed = before !== state.schedules.length;
    if (removed) await scheduleWrite();
    return removed;
  }

  async function clearSchedules() {
    state.schedules = [];
    await scheduleWrite();
    return getState();
  }

  async function setBrandingOverride({ avatarUrl, bannerUrl }) {
    state.brandingOverride = {
      avatarUrl: avatarUrl ? String(avatarUrl) : null,
      bannerUrl: bannerUrl ? String(bannerUrl) : null
    };
    await scheduleWrite();
    return getState();
  }

  async function clearBrandingOverride() {
    state.brandingOverride = { avatarUrl: null, bannerUrl: null };
    await scheduleWrite();
    return getState();
  }

  async function setLastAppliedBranding(key) {
    state.lastAppliedBrandingKey = String(key || "");
    await scheduleWrite();
  }

  function scheduleWrite() {
    writeInFlight = writeInFlight
      .catch(() => {})
      .then(() => writeAtomic(resolvedPath, state));
    return writeInFlight;
  }

  return {
    getState,
    setPermanentPluginId,
    setTemporaryActivation,
    addSchedule,
    removeSchedule,
    clearSchedules,
    setBrandingOverride,
    clearBrandingOverride,
    setLastAppliedBranding,
    path: resolvedPath
  };
}

async function readOrCreate(filePath) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return normalizeState(parsed);
    }
  } catch {
    // ignored
  }

  const initial = normalizeState({});
  await writeAtomic(filePath, initial);
  return initial;
}

function normalizeState(input) {
  const schedules = Array.isArray(input.schedules)
    ? input.schedules
        .map((entry) => ({
          id: String(entry?.id || "").trim(),
          pluginId: String(entry?.pluginId || "").trim(),
          startIso: String(entry?.startIso || "").trim(),
          endIso: String(entry?.endIso || "").trim(),
          enabled: Boolean(entry?.enabled ?? true)
        }))
        .filter((entry) => entry.id && entry.pluginId && entry.startIso && entry.endIso)
    : [];

  return {
    version: 1,
    permanentPluginId: String(input.permanentPluginId || "").trim(),
    temporaryPluginId: String(input.temporaryPluginId || input.manualPluginId || "").trim(),
    manualUntil: input.manualUntil ? String(input.manualUntil) : null,
    schedules,
    brandingOverride: {
      avatarUrl: input?.brandingOverride?.avatarUrl ? String(input.brandingOverride.avatarUrl) : null,
      bannerUrl: input?.brandingOverride?.bannerUrl ? String(input.brandingOverride.bannerUrl) : null
    },
    lastAppliedBrandingKey: String(input?.lastAppliedBrandingKey || "")
  };
}

async function writeAtomic(filePath, state) {
  const tmpPath = `${filePath}.tmp`;
  const payload = JSON.stringify(state, null, 2);
  await fs.writeFile(tmpPath, payload, "utf8");
  await fs.rename(tmpPath, filePath);
}

module.exports = { createPluginStateStore };
