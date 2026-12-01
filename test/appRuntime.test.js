const test = require("node:test");
const assert = require("node:assert/strict");

const { createReloadableApp } = require("../src/appRuntime");

function createConfig({ commandRoot, guildId, stateFilePath, pluginStateFilePath, pluginsPath, pluginCheckIntervalSeconds = 30 }) {
  return {
    bot: { commandRoot, guildId },
    runtime: {
      enabled: true,
      stateFilePath,
      pluginStateFilePath,
      pluginsPath,
      pluginCheckIntervalSeconds
    },
    branding: { allowAdminOverrides: true },
    logs: { activityChannelId: "000000000000000001", errorChannelId: "000000000000000002" },
    security: {
      allowDmCommands: false,
      maxCommandResponseLength: 1900,
      maxKeywordGuessesListed: 100
    }
  };
}

function createClient() {
  const applicationSetCalls = [];
  const guildSetCalls = [];

  return {
    user: { id: "bot-user", tag: "bot#0001" },
    application: {
      commands: {
        async set(payload) {
          applicationSetCalls.push(payload);
        }
      }
    },
    guilds: {
      async fetch(guildId) {
        return {
          id: guildId,
          commands: {
            async set(payload) {
              guildSetCalls.push({ guildId, payload });
            }
          }
        };
      }
    },
    applicationSetCalls,
    guildSetCalls
  };
}

test("reloadAll re-reads config, rebuilds services, and resyncs commands/branding", async () => {
  const client = createClient();
  const configs = [
    createConfig({
      commandRoot: "festi",
      guildId: null,
      stateFilePath: "state-a.json",
      pluginStateFilePath: "plugin-state-a.json",
      pluginsPath: "plugins-a"
    }),
    createConfig({
      commandRoot: "holiday",
      guildId: "000000000000000003",
      stateFilePath: "state-b.json",
      pluginStateFilePath: "plugin-state-b.json",
      pluginsPath: "plugins-b",
      pluginCheckIntervalSeconds: 45
    })
  ];

  const stateStorePaths = [];
  const pluginStatePaths = [];
  const gameEngines = [];
  const pluginManagers = [];
  const syncCalls = [];
  const brandingCalls = [];

  const deps = {
    loadConfig() {
      const config = configs.shift();
      if (!config) throw new Error("No config available");
      return { config };
    },
    async createStateStore(filePath) {
      stateStorePaths.push(filePath);
      return { path: filePath };
    },
    async createPluginStateStore(filePath) {
      pluginStatePaths.push(filePath);
      return { path: filePath };
    },
    createPluginManager({ config }) {
      const manager = {
        config,
        startCount: 0,
        stopCount: 0,
        getActive() {
          return {
            plugin: {
              id: `${config.bot.commandRoot}-plugin`,
              theme: { name: config.bot.commandRoot, emoji: "🎉" }
            }
          };
        },
        listPlugins() {
          return [{ id: `${config.bot.commandRoot}-plugin` }];
        },
        startAutoRefresh() {
          manager.startCount += 1;
        },
        stopAutoRefresh() {
          manager.stopCount += 1;
        }
      };
      pluginManagers.push(manager);
      return manager;
    },
    createGameEngine({ config }) {
      const engine = {
        config,
        started: 0,
        stopped: 0,
        rewards: 0,
        async handleMessage() {},
        onPluginChange() {},
        startSchedulers() {
          engine.started += 1;
        },
        stopSchedulers() {
          engine.stopped += 1;
        },
        runRewardSweep() {
          engine.rewards += 1;
          return Promise.resolve();
        }
      };
      gameEngines.push(engine);
      return engine;
    },
    createCommandHandler({ config }) {
      return {
        async handleInteraction() {
          return config.bot.commandRoot;
        }
      };
    },
    async syncCommands({ config, pluginManager }) {
      syncCalls.push({ commandRoot: config.bot.commandRoot, pluginId: pluginManager.getActive().plugin.id });
    },
    async applyBranding({ config, pluginStateStore }) {
      brandingCalls.push({ commandRoot: config.bot.commandRoot, pluginStatePath: pluginStateStore.path });
    }
  };

  const app = await createReloadableApp({ client, configPath: "./config/config.json", deps });

  assert.equal(app.getContext().config.bot.commandRoot, "festi");
  await app.onReady();
  assert.deepEqual(stateStorePaths, ["state-a.json"]);
  assert.deepEqual(pluginStatePaths, ["plugin-state-a.json"]);
  assert.equal(gameEngines[0].started, 1);
  assert.equal(pluginManagers[0].startCount, 1);
  assert.deepEqual(syncCalls, [{ commandRoot: "festi", pluginId: "festi-plugin" }]);
  assert.deepEqual(brandingCalls, [{ commandRoot: "festi", pluginStatePath: "plugin-state-a.json" }]);

  await app.reloadAll();

  assert.equal(app.getContext().config.bot.commandRoot, "holiday");
  assert.deepEqual(stateStorePaths, ["state-a.json", "state-b.json"]);
  assert.deepEqual(pluginStatePaths, ["plugin-state-a.json", "plugin-state-b.json"]);
  assert.equal(gameEngines[0].stopped, 1);
  assert.equal(pluginManagers[0].stopCount, 1);
  assert.equal(gameEngines[1].started, 1);
  assert.equal(pluginManagers[1].startCount, 1);
  assert.deepEqual(syncCalls, [
    { commandRoot: "festi", pluginId: "festi-plugin" },
    { commandRoot: "holiday", pluginId: "holiday-plugin" }
  ]);
  assert.deepEqual(brandingCalls, [
    { commandRoot: "festi", pluginStatePath: "plugin-state-a.json" },
    { commandRoot: "holiday", pluginStatePath: "plugin-state-b.json" }
  ]);
});

test("reloadAll keeps the current runtime active when rebuilding fails", async () => {
  const client = createClient();
  const configs = [
    createConfig({
      commandRoot: "festi",
      guildId: null,
      stateFilePath: "state-a.json",
      pluginStateFilePath: "plugin-state-a.json",
      pluginsPath: "plugins-a"
    })
  ];

  const gameEngines = [];
  const pluginManagers = [];

  const deps = {
    loadConfig() {
      if (configs.length === 0) throw new Error("config reload failed");
      return { config: configs.shift() };
    },
    async createStateStore(filePath) {
      return { path: filePath };
    },
    async createPluginStateStore(filePath) {
      return { path: filePath };
    },
    createPluginManager({ config }) {
      const manager = {
        config,
        startCount: 0,
        stopCount: 0,
        getActive() {
          return {
            plugin: {
              id: `${config.bot.commandRoot}-plugin`,
              theme: { name: config.bot.commandRoot, emoji: "🎉" }
            }
          };
        },
        listPlugins() {
          return [{ id: `${config.bot.commandRoot}-plugin` }];
        },
        startAutoRefresh() {
          manager.startCount += 1;
        },
        stopAutoRefresh() {
          manager.stopCount += 1;
        }
      };
      pluginManagers.push(manager);
      return manager;
    },
    createGameEngine({ config }) {
      const engine = {
        config,
        started: 0,
        stopped: 0,
        async handleMessage() {},
        onPluginChange() {},
        startSchedulers() {
          engine.started += 1;
        },
        stopSchedulers() {
          engine.stopped += 1;
        },
        runRewardSweep() {
          return Promise.resolve();
        }
      };
      gameEngines.push(engine);
      return engine;
    },
    createCommandHandler() {
      return {
        async handleInteraction() {}
      };
    },
    async syncCommands() {},
    async applyBranding() {}
  };

  const app = await createReloadableApp({ client, configPath: "./config/config.json", deps });
  await app.onReady();

  await assert.rejects(() => app.reloadAll(), /config reload failed/);
  assert.equal(app.getContext().config.bot.commandRoot, "festi");
  assert.equal(gameEngines[0].stopped, 0);
  assert.equal(pluginManagers[0].stopCount, 0);
  assert.equal(gameEngines[0].started, 1);
  assert.equal(pluginManagers[0].startCount, 1);
});
