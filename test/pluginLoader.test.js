const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { loadPlugins } = require("../src/pluginLoader");

function writePlugin(dir, id) {
  const payload = {
    id,
    version: 1,
    theme: { name: id, emoji: "🎉" },
    commands: {
      rootDescription: "x",
      player: {
        progress: { name: "progress", description: "x" },
        guesses: { name: "guesses", description: "x" },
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
        rewards: {
          unlockAt: "2026-01-02T00:00:00.000Z",
          tierOneThreshold: 1,
          roleIds: {}
        },
        keywordGroups: [{ itemName: "A", keywords: ["a"] }]
      },
      countingGame: { enabled: false, channelId: "", intervalMinutes: 60, mistakeEmojis: [] },
      ruckus: { enabled: false, minHours: 1, maxHours: 2, messages: ["x"] }
    }
  };

  fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify(payload));
}

test("loadPlugins loads plugin JSON files", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "festi-plugin-loader-"));
  writePlugin(dir, "alpha-plugin");
  writePlugin(dir, "beta-plugin");

  const loaded = loadPlugins(dir);
  assert.equal(loaded.plugins.length, 2);
  assert.equal(loaded.byId.get("alpha-plugin").id, "alpha-plugin");
});

test("loadPlugins rejects duplicate plugin IDs", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "festi-plugin-loader-dup-"));
  writePlugin(dir, "dup-plugin");
  fs.writeFileSync(path.join(dir, "copy.json"), fs.readFileSync(path.join(dir, "dup-plugin.json"), "utf8"));

  assert.throws(() => loadPlugins(dir), /Duplicate plugin id/);
});
