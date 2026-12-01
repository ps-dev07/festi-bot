const test = require("node:test");
const assert = require("node:assert/strict");

const { resolveCommandDefinitions, buildSubcommandMap, buildCommandData, createCommandHandler } = require("../src/commands");

function pluginWithCustomNames() {
  return {
    id: "custom",
    theme: { name: "Custom", emoji: "🎉" },
    messages: {
      activationDone: "Plugin activation updated.",
      deniedModOnly: "denied",
      noGuild: "no guild",
      notConfiguredGuild: "wrong guild",
      errorGeneric: "error"
    },
    logs: {
      adminTemplate: "[{THEME}] {ACTION} by {USER}"
    },
    commands: {
      rootDescription: "Custom commands",
      player: {
        progress: { name: "tracker", description: "tracker" },
        guesses: { name: "memory", description: "memory" },
        leaderboard: { name: "board", description: "board" },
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
        eventWindow: {
          start: new Date("2026-01-01T00:00:00.000Z"),
          end: new Date("2026-01-31T00:00:00.000Z")
        },
        keywordGroups: [
          { itemName: "Golden Clover" },
          { itemName: "Silver Bell" }
        ]
      }
    }
  };
}

function createInteraction({ subcommand, userId = "actor", options = {}, isMod = true }) {
  const replies = [];
  const defers = [];
  const edits = [];
  const interaction = {
    commandName: "festi",
    guildId: "guild-1",
    user: { id: userId, tag: `${userId}#0001` },
    memberPermissions: {
      has() {
        return isMod;
      }
    },
    options: {
      getSubcommand() {
        return subcommand;
      },
      getString(name) {
        return options.strings?.[name] ?? null;
      },
      getBoolean(name) {
        return options.booleans?.[name] ?? null;
      },
      getUser(name) {
        return options.users?.[name] ?? null;
      }
    },
    isChatInputCommand() {
      return true;
    },
    async reply(payload) {
      replies.push(payload);
      interaction.replied = true;
    },
    async deferReply(payload) {
      defers.push(payload);
      interaction.deferred = true;
    },
    async editReply(payload) {
      edits.push(payload);
      interaction.replied = true;
    }
  };

  return { interaction, replies, defers, edits };
}

function createHandler(overrides = {}) {
  const plugin = overrides.plugin || pluginWithCustomNames();
  const stateStore = {
    getTopUsers() {
      return [];
    },
    getGuildPluginStats() {
      return { userCount: 0, totalAwards: 0 };
    },
    getUserState() {
      return null;
    },
    getUserCount() {
      return 0;
    },
    getUserGuesses() {
      return [];
    },
    async resetUser() {
      return false;
    },
    async resetPluginForGuild() {}
  };

  Object.assign(stateStore, overrides.stateStore);

  const pluginManager = {
    getActive() {
      return overrides.active || { plugin, reason: "permanent" };
    },
    getStateSnapshot() {
      return (
        overrides.stateSnapshot || {
          permanentPluginId: plugin.id,
          temporaryPluginId: "",
          schedules: [],
          brandingOverride: { avatarUrl: null, bannerUrl: null }
        }
      );
    },
    async activatePermanent() {},
    async activateUntil() {},
    async addSchedule() {
      return { id: "sch_1", startIso: "2026-01-01T00:00:00.000Z", endIso: "2026-01-02T00:00:00.000Z" };
    },
    async removeSchedule() {
      return true;
    },
    async clearSchedules() {},
    async clearBrandingOverride() {},
    async setBrandingOverride() {}
  };

  Object.assign(pluginManager, overrides.pluginManager);

  const gameEngine = {
    cooldown: {
      countActive() {
        return 0;
      },
      listActive() {
        return [];
      }
    }
  };

  if (overrides.gameEngine) {
    gameEngine.cooldown = { ...gameEngine.cooldown, ...overrides.gameEngine.cooldown };
  }

  const handler = createCommandHandler({
    client: {
      channels: {
        async fetch() {
          return null;
        }
      }
    },
    config: {
      bot: { commandRoot: "festi", guildId: null },
      security: {
        allowDmCommands: false,
        maxCommandResponseLength: 1900,
        maxKeywordGuessesListed: 100
      },
      branding: { allowAdminOverrides: true },
      logs: { activityChannelId: null, errorChannelId: null }
    },
    pluginManager,
    stateStore,
    gameEngine,
    async reloadAll() {
      if (typeof overrides.reloadAll === "function") {
        await overrides.reloadAll();
      }
    }
  });

  return { handler, plugin };
}

test("resolveCommandDefinitions accepts custom slash names", () => {
  const defs = resolveCommandDefinitions(pluginWithCustomNames());
  assert.equal(defs.player.progress.name, "tracker");
  assert.equal(defs.player.leaderboard.name, "board");
  assert.equal(defs.admin.resetUser.name, "reset-user");
});

test("buildSubcommandMap maps plugin subcommands to actions", () => {
  const defs = resolveCommandDefinitions(pluginWithCustomNames());
  const map = buildSubcommandMap(defs);
  assert.equal(map.tracker, "progress");
  assert.equal(map.memory, "guesses");
  assert.equal(map.board, "leaderboard");
  assert.equal(map["reset-user"], "resetUser");
  assert.equal(map["reset-plugin"], "resetPlugin");
});

test("buildCommandData creates root command payload with new admin and player actions", () => {
  const payload = buildCommandData({
    config: { bot: { commandRoot: "festi" } },
    plugin: pluginWithCustomNames(),
    plugins: [{ id: "custom" }]
  });

  const subcommands = payload.data.options.map((option) => option.name);
  assert.equal(payload.data.name, "festi");
  assert.equal(payload.map.board, "leaderboard");
  assert.equal(subcommands.includes("board"), true);
  assert.equal(subcommands.includes("reset-user"), true);
  assert.equal(subcommands.includes("reset-plugin"), true);
});

test("leaderboard command shows ranked players", async () => {
  const { handler, plugin } = createHandler({
    stateStore: {
      getTopUsers() {
        return [
          { userId: "user-a", count: 5 },
          { userId: "user-b", count: 3 }
        ];
      }
    }
  });
  const { interaction, replies } = createInteraction({ subcommand: plugin.commands.player.leaderboard.name });

  await handler.handleInteraction(interaction);

  assert.equal(replies.length, 1);
  assert.match(replies[0].content, /Custom Leaderboard/);
  assert.match(replies[0].content, /1\. <@user-a> - `5`/);
  assert.match(replies[0].content, /2\. <@user-b> - `3`/);
});

test("reset-user command clears one user in the active plugin", async () => {
  let resetArgs = null;
  const { handler, plugin } = createHandler({
    stateStore: {
      async resetUser(args) {
        resetArgs = args;
        return true;
      }
    }
  });
  const { interaction, replies } = createInteraction({
    subcommand: plugin.commands.admin.resetUser.name,
    options: {
      users: {
        user: { id: "target-user", tag: "target-user#0001" }
      }
    }
  });

  await handler.handleInteraction(interaction);

  assert.deepEqual(resetArgs, {
    guildId: "guild-1",
    pluginId: plugin.id,
    userId: "target-user"
  });
  assert.match(replies[0].content, /Reset Custom progress for <@target-user>/);
});

test("reset-plugin command requires confirmation and resets active plugin state", async () => {
  let resetCalled = false;
  const { handler, plugin } = createHandler({
    stateStore: {
      getGuildPluginStats() {
        return { userCount: 2, totalAwards: 6 };
      },
      async resetPluginForGuild() {
        resetCalled = true;
      }
    }
  });

  const first = createInteraction({ subcommand: plugin.commands.admin.resetPlugin.name });
  await handler.handleInteraction(first.interaction);
  assert.equal(resetCalled, false);
  assert.match(first.replies[0].content, /confirm: true/);

  const second = createInteraction({
    subcommand: plugin.commands.admin.resetPlugin.name,
    options: { booleans: { confirm: true } }
  });
  await handler.handleInteraction(second.interaction);
  assert.equal(resetCalled, true);
  assert.match(second.replies[0].content, /`2` player\(s\)/);
});

test("status command includes activation and cooldown visibility for admins", async () => {
  const { handler, plugin } = createHandler({
    active: {
      plugin: pluginWithCustomNames(),
      reason: "manual_until",
      until: "2026-01-20T00:00:00.000Z"
    },
    stateSnapshot: {
      permanentPluginId: "christmas-default",
      temporaryPluginId: "custom",
      schedules: [{ id: "sch_1" }],
      brandingOverride: { avatarUrl: "https://example.com/avatar.png", bannerUrl: null }
    },
    stateStore: {
      getGuildPluginStats() {
        return { userCount: 3, totalAwards: 7 };
      },
      getTopUsers() {
        return [{ userId: "user-a", count: 4 }];
      }
    },
    gameEngine: {
      cooldown: {
        countActive() {
          return 1;
        },
        listActive() {
          return [{ itemId: "golden-clover", remainingMs: 120000 }];
        }
      }
    }
  });
  const { interaction, replies } = createInteraction({
    subcommand: plugin.commands.admin.status.name,
    options: {
      booleans: { public: false }
    }
  });

  await handler.handleInteraction(interaction);

  assert.match(replies[0].content, /Activation mode: `manual_until`/);
  assert.match(replies[0].content, /Permanent plugin: `christmas-default`/);
  assert.match(replies[0].content, /Temporary plugin: `custom`/);
  assert.match(replies[0].content, /Active Cooldowns/);
  assert.match(replies[0].content, /`Golden Clover`: `2m` remaining/);
});

test("activate command defers and completes with editReply for long-running sync work", async () => {
  let activatedPluginId = null;
  let reloadCount = 0;
  const { handler, plugin } = createHandler({
    active: {
      plugin: {
        ...pluginWithCustomNames(),
        theme: { name: "Reloaded Theme", emoji: "🍀" }
      },
      reason: "permanent"
    },
    pluginManager: {
      async activatePermanent(pluginId) {
        activatedPluginId = pluginId;
      }
    },
    async reloadAll() {
      reloadCount += 1;
    }
  });

  const { interaction, replies, defers, edits } = createInteraction({
    subcommand: plugin.commands.admin.activate.name,
    options: {
      strings: {
        plugin: "st-patricks-2026",
        mode: "permanent"
      }
    }
  });

  await handler.handleInteraction(interaction);

  assert.equal(activatedPluginId, "st-patricks-2026");
  assert.equal(reloadCount, 1);
  assert.deepEqual(defers, [{ ephemeral: true }]);
  assert.equal(replies.length, 0);
  assert.equal(edits.length, 1);
  assert.match(edits[0].content, /Plugin activation updated\./);
});
