const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { loadConfig } = require("../src/config");

test("loadConfig parses valid configuration", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "festi-config-"));
  const file = path.join(dir, "config.json");
  fs.writeFileSync(
    file,
    JSON.stringify({
      bot: { name: "FestiBot", guildId: "000000000000000004", commandRoot: "festi" },
      runtime: {
        enabled: true,
        pluginsPath: "./plugins",
        stateFilePath: "./data/state.json",
        pluginStateFilePath: "./data/plugin-state.json",
        pluginCheckIntervalSeconds: 30
      },
      logs: { activityChannelId: "000000000000000001", errorChannelId: "000000000000000002" },
      branding: { allowAdminOverrides: true },
      security: { allowDmCommands: false, maxCommandResponseLength: 1900, maxKeywordGuessesListed: 100 }
    })
  );

  const { config } = loadConfig(file);
  assert.equal(config.bot.commandRoot, "festi");
  assert.equal(config.logs.activityChannelId, "000000000000000001");
});

test("loadConfig rejects invalid command root", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "festi-config-bad-"));
  const file = path.join(dir, "config.json");
  fs.writeFileSync(
    file,
    JSON.stringify({
      bot: { name: "FestiBot", guildId: "000000000000000004", commandRoot: "Holiday!" },
      runtime: {
        enabled: true,
        pluginsPath: "./plugins",
        stateFilePath: "./data/state.json",
        pluginStateFilePath: "./data/plugin-state.json",
        pluginCheckIntervalSeconds: 30
      },
      logs: { activityChannelId: "000000000000000001", errorChannelId: "000000000000000002" },
      branding: { allowAdminOverrides: true },
      security: { allowDmCommands: false, maxCommandResponseLength: 1900, maxKeywordGuessesListed: 100 }
    })
  );

  assert.throws(() => loadConfig(file), /commandRoot/);
});
