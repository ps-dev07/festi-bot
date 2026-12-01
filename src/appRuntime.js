const { loadConfig } = require("./config");
const { createStateStore } = require("./stateStore");
const { createPluginStateStore } = require("./pluginStateStore");
const { createPluginManager } = require("./pluginManager");
const { createGameEngine } = require("./gameEngine");
const { buildCommandData, createCommandHandler } = require("./commands");
const { applyBranding } = require("./branding");

async function createReloadableApp({ client, configPath, deps = {} }) {
  if (!client) throw new Error("createReloadableApp requires client.");

  const runtimeDeps = {
    loadConfig,
    createStateStore,
    createPluginStateStore,
    createPluginManager,
    createGameEngine,
    createCommandHandler,
    syncCommands,
    applyBranding,
    ...deps
  };

  let current = null;
  let isReady = false;
  let reloadChain = Promise.resolve();

  async function buildContext() {
    const loaded = runtimeDeps.loadConfig(configPath);
    const config = loaded.config;
    const stateStore = await runtimeDeps.createStateStore(config.runtime.stateFilePath);
    const pluginStateStore = await runtimeDeps.createPluginStateStore(config.runtime.pluginStateFilePath);

    let contextRef = null;
    const pluginManager = runtimeDeps.createPluginManager({
      config,
      pluginStateStore,
      onPluginChange: async () => {
        if (!client.user || !contextRef || current !== contextRef) return;
        contextRef.gameEngine.onPluginChange();
        await runtimeDeps.syncCommands({ client, config: contextRef.config, pluginManager: contextRef.pluginManager });
        await runtimeDeps.applyBranding({
          client,
          pluginManager: contextRef.pluginManager,
          pluginStateStore: contextRef.pluginStateStore,
          config: contextRef.config
        });
      }
    });

    const gameEngine = runtimeDeps.createGameEngine({ client, config, pluginManager, stateStore });

    const context = {
      config,
      stateStore,
      pluginStateStore,
      pluginManager,
      gameEngine,
      commandHandler: null
    };

    context.commandHandler = runtimeDeps.createCommandHandler({
      client,
      config,
      pluginManager,
      stateStore,
      gameEngine,
      reloadAll
    });
    contextRef = context;
    return context;
  }

  async function startCurrentContext() {
    const context = getContext();
    if (!client.user || !isReady) return context;

    await runtimeDeps.syncCommands({ client, config: context.config, pluginManager: context.pluginManager });
    await runtimeDeps.applyBranding({
      client,
      pluginManager: context.pluginManager,
      pluginStateStore: context.pluginStateStore,
      config: context.config
    });
    context.gameEngine.startSchedulers();
    context.gameEngine.runRewardSweep().catch(() => {});
    context.pluginManager.startAutoRefresh();
    return context;
  }

  async function activateContext(nextContext) {
    const previous = current;
    current = nextContext;

    if (previous && previous !== nextContext) {
      previous.gameEngine.stopSchedulers();
      previous.pluginManager.stopAutoRefresh();
    }

    if (!isReady) return current;
    return startCurrentContext();
  }

  async function performReload() {
    const nextContext = await buildContext();
    return activateContext(nextContext);
  }

  function reloadAll() {
    reloadChain = reloadChain.then(performReload, performReload);
    return reloadChain;
  }

  function getContext() {
    if (!current) throw new Error("App runtime has not been initialized.");
    return current;
  }

  current = await buildContext();

  return {
    getContext,
    async onReady() {
      isReady = true;
      return startCurrentContext();
    },
    async reloadAll() {
      return reloadAll();
    },
    async handleMessage(message) {
      return getContext().gameEngine.handleMessage(message);
    },
    async handleInteraction(interaction) {
      return getContext().commandHandler.handleInteraction(interaction);
    }
  };
}

async function syncCommands({ client, config, pluginManager }) {
  const active = pluginManager.getActive();
  const payload = buildCommandData({
    config,
    plugin: active.plugin,
    plugins: pluginManager.listPlugins()
  });

  if (config.bot.guildId) {
    const guild = await client.guilds.fetch(config.bot.guildId);
    await guild.commands.set([payload.data]);
    return;
  }

  await client.application.commands.set([payload.data]);
}

module.exports = { createReloadableApp, syncCommands };
