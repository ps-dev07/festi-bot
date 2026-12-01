const test = require("node:test");
const assert = require("node:assert/strict");

const { normalizePlugin } = require("../src/pluginSchema");

function basePlugin() {
  return {
    id: "demo-plugin",
    version: 1,
    theme: { name: "Demo", emoji: "🎉" },
    branding: { displayName: "FestiBot", avatarUrl: "https://example.com/avatar.png" },
    commands: {
      rootDescription: "Demo commands",
      player: {
        progress: { name: "progress", description: "progress" },
        guesses: { name: "guesses", description: "guesses" },
        leaderboard: { name: "leaderboard", description: "leaderboard" },
        theme: { name: "theme", description: "theme" }
      },
      admin: {
        activate: { name: "activate", description: "activate" },
        scheduleAdd: { name: "schedule-add", description: "schedule-add" },
        scheduleList: { name: "schedule-list", description: "schedule-list" },
        scheduleRemove: { name: "schedule-remove", description: "schedule-remove" },
        scheduleClear: { name: "schedule-clear", description: "schedule-clear" },
        reload: { name: "reload", description: "reload" },
        branding: { name: "branding", description: "branding" },
        resetUser: { name: "reset-user", description: "reset-user" },
        resetPlugin: { name: "reset-plugin", description: "reset-plugin" },
        status: { name: "status", description: "status" }
      }
    },
    games: {
      keywordHunt: {
        enabled: true,
        eventWindow: {
          start: "2026-12-01T00:00:00.000Z",
          end: "2026-12-31T23:59:59.999Z"
        },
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
          unlockAt: "2026-12-20T00:00:00.000Z",
          tierOneThreshold: 2,
          roleIds: { tierOne: "000000000000000001", completion: "000000000000000002" }
        },
        keywordGroups: [{ itemName: "Item", keywords: ["item"] }]
      },
      countingGame: {
        enabled: false,
        channelId: "",
        intervalMinutes: 60,
        mistakeEmojis: []
      },
      ruckus: {
        enabled: false,
        minHours: 2,
        maxHours: 4,
        messages: ["hello"]
      }
    }
  };
}

test("normalizePlugin accepts valid plugin", () => {
  const normalized = normalizePlugin(basePlugin(), "/tmp/demo.json");
  assert.equal(normalized.id, "demo-plugin");
  assert.equal(normalized.games.keywordHunt.keywordGroups.length, 1);
});

test("normalizePlugin rejects duplicate subcommand names", () => {
  const plugin = basePlugin();
  plugin.commands.player.progress.name = "same";
  plugin.commands.player.guesses.name = "same";
  assert.throws(() => normalizePlugin(plugin, "/tmp/demo.json"), /Duplicate slash subcommand name/);
});

test("normalizePlugin rejects invalid channel IDs", () => {
  const plugin = basePlugin();
  plugin.games.keywordHunt.watchedChannelIds = ["abc"];
  assert.throws(() => normalizePlugin(plugin, "/tmp/demo.json"), /watched channel id/);
});
