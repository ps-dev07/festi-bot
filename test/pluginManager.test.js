const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { createPluginStateStore } = require("../src/pluginStateStore");
const { createPluginManager, resolveMatchingSchedules } = require("../src/pluginManager");

function createPluginJson(id) {
  return {
    id,
    version: 1,
    theme: { name: id, emoji: "🎉" },
    commands: {
      rootDescription: "x",
      player: {
        progress: { name: "progress", description: "x" },
        guesses: { name: "guesses", description: "x" },
        leaderboard: { name: "leaderboard", description: "x" },
        theme: { name: "theme", description: "x" }
      },
      admin: {
        activate: { name: "activate", description: "x" },
        scheduleAdd: { name: "schedule-add", description: "x" },
        scheduleList: { name: "schedule-list", description: "x" },
        scheduleRemove: { name: "schedule-remove", description: "x" },
        scheduleClear: { name: "schedule-clear", description: "x" },
        reload: { name: "reload", description: "x" },
        branding: { name: "branding", description: "x" },
        resetUser: { name: "reset-user", description: "x" },
        resetPlugin: { name: "reset-plugin", description: "x" },
        status: { name: "status", description: "x" }
      }
    },
    games: {
      keywordHunt: {
        enabled: true,
        eventWindow: { start: "2026-01-01T00:00:00.000Z", end: "2026-01-31T00:00:00.000Z" },
        watchedChannelIds: ["000000000000000004"],
        cooldown: {
          minMinutes: 1,
          maxMinutes: 2,
          tauntDuringCooldown: true,
          tauntMode: "time",
          tauntMinSeconds: 10,
          tauntEveryAttempts: 2,
          emojiDuringCooldown: { enabled: true, emojis: ["🚫"] }
        },
        rewards: { unlockAt: "2026-01-05T00:00:00.000Z", tierOneThreshold: 1, roleIds: {} },
        keywordGroups: [{ itemName: "A", keywords: ["a"] }]
      },
      countingGame: { enabled: false, channelId: "", intervalMinutes: 60, mistakeEmojis: [] },
      ruckus: { enabled: false, minHours: 1, maxHours: 2, messages: ["x"] }
    }
  };
}

async function buildManager() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "festi-manager-"));
  const pluginsDir = path.join(dir, "plugins");
  fs.mkdirSync(pluginsDir);
  fs.writeFileSync(path.join(pluginsDir, "a.json"), JSON.stringify(createPluginJson("plugin-a")));
  fs.writeFileSync(path.join(pluginsDir, "b.json"), JSON.stringify(createPluginJson("plugin-b")));

  const stateStore = await createPluginStateStore(path.join(dir, "plugin-state.json"));
  await stateStore.setPermanentPluginId("plugin-a");

  const manager = createPluginManager({
    config: {
      runtime: { pluginsPath: pluginsDir, pluginCheckIntervalSeconds: 30 }
    },
    pluginStateStore: stateStore
  });
  return { manager, stateStore };
}

test("resolveMatchingSchedules prefers latest start time", () => {
  const now = Date.parse("2026-01-10T12:00:00.000Z");
  const schedules = [
    {
      id: "old",
      pluginId: "a",
      startIso: "2026-01-01T00:00:00.000Z",
      endIso: "2026-01-20T00:00:00.000Z",
      enabled: true
    },
    {
      id: "new",
      pluginId: "b",
      startIso: "2026-01-08T00:00:00.000Z",
      endIso: "2026-01-11T00:00:00.000Z",
      enabled: true
    }
  ];

  const active = resolveMatchingSchedules(schedules, now);
  assert.equal(active[0].id, "new");
});

test("plugin manager activates permanent and scheduled plugin", async () => {
  const { manager } = await buildManager();
  assert.equal(manager.getActive().plugin.id, "plugin-a");

  await manager.addSchedule({
    pluginId: "plugin-b",
    startIso: "2000-01-01T00:00:00.000Z",
    endIso: "2100-01-01T00:00:00.000Z"
  });
  manager.refresh();
  assert.equal(manager.getActive().plugin.id, "plugin-b");

  await manager.activatePermanent("plugin-a");
  const active = manager.getActive();
  assert.equal(active.plugin.id, "plugin-b");
  assert.equal(active.reason, "schedule");
});

test("temporary activation restores the permanent plugin after expiry", async () => {
  const { manager } = await buildManager();
  await manager.activateUntil("plugin-b", "2100-01-15T00:00:00.000Z");

  let active = manager.refresh(Date.parse("2100-01-10T00:00:00.000Z"));
  assert.equal(active.plugin.id, "plugin-b");
  assert.equal(active.reason, "manual_until");

  active = manager.refresh(Date.parse("2100-01-20T00:00:00.000Z"));
  assert.equal(active.plugin.id, "plugin-a");
  assert.equal(active.reason, "permanent");
});
