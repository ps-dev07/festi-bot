const { PermissionsBitField, SlashCommandBuilder } = require("discord.js");

const { clampString, isSafeHttpUrl, isValidSlashName } = require("./utils");
const { logActivity, logError } = require("./logging");
const { normalizeItemId } = require("./stateStore");
const { renderTemplate } = require("./gameEngine");

function buildCommandData({ config, plugin, plugins }) {
  const defs = resolveCommandDefinitions(plugin);

  const builder = new SlashCommandBuilder()
    .setName(config.bot.commandRoot)
    .setDescription(clampDescription(defs.rootDescription))
    .addSubcommand((sub) =>
      sub
        .setName(defs.player.progress.name)
        .setDescription(clampDescription(defs.player.progress.description))
    )
    .addSubcommand((sub) =>
      sub
        .setName(defs.player.guesses.name)
        .setDescription(clampDescription(defs.player.guesses.description))
    )
    .addSubcommand((sub) =>
      sub
        .setName(defs.player.leaderboard.name)
        .setDescription(clampDescription(defs.player.leaderboard.description))
    )
    .addSubcommand((sub) => sub.setName(defs.player.theme.name).setDescription(clampDescription(defs.player.theme.description)))
    .addSubcommand((sub) =>
      sub
        .setName(defs.admin.activate.name)
        .setDescription(clampDescription(defs.admin.activate.description))
        .addStringOption((opt) => {
          opt.setName("plugin").setDescription("Plugin id to activate.").setRequired(true);
          const choices = plugins.slice(0, 25).map((entry) => ({ name: entry.id, value: entry.id }));
          for (const choice of choices) opt.addChoices(choice);
          return opt;
        })
        .addStringOption((opt) =>
          opt
            .setName("mode")
            .setDescription("Activation mode.")
            .setRequired(true)
            .addChoices({ name: "permanent", value: "permanent" }, { name: "until", value: "until" })
        )
        .addStringOption((opt) =>
          opt
            .setName("until")
            .setDescription("ISO timestamp required when mode=until.")
            .setRequired(false)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName(defs.admin.scheduleAdd.name)
        .setDescription(clampDescription(defs.admin.scheduleAdd.description))
        .addStringOption((opt) => {
          opt.setName("plugin").setDescription("Plugin id.").setRequired(true);
          const choices = plugins.slice(0, 25).map((entry) => ({ name: entry.id, value: entry.id }));
          for (const choice of choices) opt.addChoices(choice);
          return opt;
        })
        .addStringOption((opt) => opt.setName("start").setDescription("Start ISO timestamp.").setRequired(true))
        .addStringOption((opt) => opt.setName("end").setDescription("End ISO timestamp.").setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName(defs.admin.scheduleList.name)
        .setDescription(clampDescription(defs.admin.scheduleList.description))
    )
    .addSubcommand((sub) =>
      sub
        .setName(defs.admin.scheduleRemove.name)
        .setDescription(clampDescription(defs.admin.scheduleRemove.description))
        .addStringOption((opt) => opt.setName("id").setDescription("Schedule id.").setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName(defs.admin.scheduleClear.name)
        .setDescription(clampDescription(defs.admin.scheduleClear.description))
        .addBooleanOption((opt) => opt.setName("confirm").setDescription("Required to clear all schedules."))
    )
    .addSubcommand((sub) => sub.setName(defs.admin.reload.name).setDescription(clampDescription(defs.admin.reload.description)))
    .addSubcommand((sub) =>
      sub
        .setName(defs.admin.branding.name)
        .setDescription(clampDescription(defs.admin.branding.description))
        .addStringOption((opt) =>
          opt
            .setName("action")
            .setDescription("set or clear")
            .setRequired(true)
            .addChoices({ name: "set", value: "set" }, { name: "clear", value: "clear" })
        )
        .addStringOption((opt) => opt.setName("avatar-url").setDescription("Avatar URL (https recommended)."))
        .addStringOption((opt) => opt.setName("banner-url").setDescription("Banner URL (https recommended)."))
    )
    .addSubcommand((sub) =>
      sub
        .setName(defs.admin.resetUser.name)
        .setDescription(clampDescription(defs.admin.resetUser.description))
        .addUserOption((opt) => opt.setName("user").setDescription("User to reset.").setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName(defs.admin.resetPlugin.name)
        .setDescription(clampDescription(defs.admin.resetPlugin.description))
        .addBooleanOption((opt) => opt.setName("confirm").setDescription("Required to reset all plugin progress."))
    )
    .addSubcommand((sub) =>
      sub
        .setName(defs.admin.status.name)
        .setDescription(clampDescription(defs.admin.status.description))
        .addUserOption((opt) => opt.setName("user").setDescription("Optional user to inspect."))
        .addBooleanOption((opt) => opt.setName("public").setDescription("Post publicly in channel."))
    );

  return { data: builder.toJSON(), map: buildSubcommandMap(defs) };
}

function createCommandHandler({ client, config, pluginManager, stateStore, gameEngine, reloadAll }) {
  async function handleInteraction(interaction) {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== config.bot.commandRoot) return;

    if (!interaction.guildId && !config.security.allowDmCommands) {
      await interaction.reply({ content: pluginManager.getActive().plugin.messages.noGuild, ephemeral: true });
      return;
    }
    if (config.bot.guildId && interaction.guildId !== config.bot.guildId) {
      await interaction.reply({ content: pluginManager.getActive().plugin.messages.notConfiguredGuild, ephemeral: true });
      return;
    }

    const active = pluginManager.getActive();
    const plugin = active.plugin;
    const defs = resolveCommandDefinitions(plugin);
    const map = buildSubcommandMap(defs);
    const action = map[interaction.options.getSubcommand()];

    try {
      if (["progress", "guesses", "leaderboard", "theme"].includes(action)) {
        return await handlePlayerAction({ interaction, action, plugin });
      }

      if (!isMod(interaction)) {
        await interaction.reply({ content: plugin.messages.deniedModOnly, ephemeral: true });
        return;
      }

      if (action === "activate") return await handleActivate({ interaction, plugin });
      if (action === "scheduleAdd") return await handleScheduleAdd({ interaction, plugin });
      if (action === "scheduleList") return await handleScheduleList({ interaction, plugin });
      if (action === "scheduleRemove") return await handleScheduleRemove({ interaction, plugin });
      if (action === "scheduleClear") return await handleScheduleClear({ interaction, plugin });
      if (action === "reload") return await handleReload({ interaction, plugin });
      if (action === "branding") return await handleBranding({ interaction, plugin });
      if (action === "resetUser") return await handleResetUser({ interaction, plugin });
      if (action === "resetPlugin") return await handleResetPlugin({ interaction, plugin });
      if (action === "status") return await handleStatus({ interaction, plugin });

      await interaction.reply({ content: "Unknown subcommand.", ephemeral: true });
    } catch (err) {
      await logError({
        client,
        config,
        plugin,
        err,
        context: {
          event: "command",
          guildId: interaction.guildId || null,
          userId: interaction.user?.id || null,
          action
        }
      });
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: plugin.messages.errorGeneric, ephemeral: true });
      } else if (interaction.deferred && typeof interaction.editReply === "function") {
        await interaction.editReply({ content: plugin.messages.errorGeneric });
      }
    }
  }

  async function handlePlayerAction({ interaction, action, plugin }) {
    const guildId = interaction.guildId;
    const userId = interaction.user.id;

    if (action === "theme") {
      const active = pluginManager.getActive();
      const lines = [
        `**Active Theme**: ${active.plugin.theme.emoji} ${active.plugin.theme.name}`,
        `- Plugin ID: \`${active.plugin.id}\``,
        `- Activation mode: \`${active.reason}\``
      ];
      await interaction.reply({ content: lines.join("\n"), ephemeral: true });
      return;
    }

    const game = plugin.games.keywordHunt;
    const totalItems = game.keywordGroups.length;

    if (action === "progress") {
      const count = stateStore.getUserCount({ guildId, pluginId: plugin.id, userId });
      const lines = [
        `**${plugin.theme.name} Progress**`,
        `- Items found: \`${count}\` / \`${totalItems}\``,
        `- Event window: \`${game.eventWindow.start.toISOString()}\` → \`${game.eventWindow.end.toISOString()}\``
      ];
      await interaction.reply({ content: clampReply(lines.join("\n"), config), ephemeral: true });
      return;
    }

    if (action === "guesses") {
      const guesses = stateStore.getUserGuesses({ guildId, pluginId: plugin.id, userId });
      const max = config.security.maxKeywordGuessesListed;
      const shown = guesses.slice(0, max);
      const lines = [`**${plugin.theme.name} Guesses**`, `- Total guesses: \`${guesses.length}\``];
      if (shown.length === 0) {
        lines.push("- No guesses yet.");
      } else {
        lines.push(`- ${shown.map((guess) => `\`${guess}\``).join(", ")}`);
        if (guesses.length > shown.length) lines.push(`- …and \`${guesses.length - shown.length}\` more`);
      }
      await interaction.reply({ content: clampReply(lines.join("\n"), config), ephemeral: true });
      return;
    }

    if (action === "leaderboard") {
      const rows = stateStore.getTopUsers({ guildId, pluginId: plugin.id, limit: 10 });
      const lines = [`**${plugin.theme.name} Leaderboard**`];
      if (rows.length === 0) {
        lines.push("- No progress recorded yet.");
      } else {
        rows.forEach((row, index) => {
          lines.push(`${index + 1}. <@${row.userId}> - \`${row.count}\``);
        });
      }
      await interaction.reply({ content: clampReply(lines.join("\n"), config), ephemeral: true });
    }
  }

  async function handleActivate({ interaction, plugin }) {
    const pluginId = interaction.options.getString("plugin", true);
    const mode = interaction.options.getString("mode", true);
    const until = interaction.options.getString("until");
    await deferEphemeral(interaction);

    if (mode === "until") {
      if (!until) {
        await sendReply(interaction, { content: "`until` is required when mode=until." });
        return;
      }
      await pluginManager.activateUntil(pluginId, until);
    } else {
      await pluginManager.activatePermanent(pluginId);
    }

    await reloadAll();
    const active = pluginManager.getActive();
    await sendReply(interaction, {
      content: `${plugin.messages.activationDone}\n- Active plugin: \`${active.plugin.id}\` (${active.plugin.theme.name})`
    });
    await logActivity({
      client,
      config,
      plugin,
      content: renderTemplate(plugin.logs.adminTemplate, {
        THEME: plugin.theme.name,
        ACTION: `activate:${mode}:${pluginId}`,
        USER: `<@${interaction.user.id}>`
      })
    });
  }

  async function handleScheduleAdd({ interaction, plugin }) {
    const pluginId = interaction.options.getString("plugin", true);
    const start = interaction.options.getString("start", true);
    const end = interaction.options.getString("end", true);
    await deferEphemeral(interaction);

    const schedule = await pluginManager.addSchedule({ pluginId, startIso: start, endIso: end });
    await reloadAll();
    await sendReply(interaction, {
      content: `${plugin.messages.scheduleAdded}\n- id: \`${schedule.id}\`\n- plugin: \`${pluginId}\`\n- start: \`${schedule.startIso}\`\n- end: \`${schedule.endIso}\``
    });
  }

  async function handleScheduleList({ interaction, plugin }) {
    const state = pluginManager.getStateSnapshot();
    if (!state.schedules.length) {
      await interaction.reply({ content: "No schedules configured.", ephemeral: true });
      return;
    }
    const lines = ["**Schedules**"];
    for (const entry of state.schedules) {
      lines.push(`- \`${entry.id}\` -> \`${entry.pluginId}\` from \`${entry.startIso}\` to \`${entry.endIso}\``);
    }
    await interaction.reply({ content: clampReply(lines.join("\n"), config), ephemeral: true });
  }

  async function handleScheduleRemove({ interaction, plugin }) {
    const id = interaction.options.getString("id", true);
    await deferEphemeral(interaction);
    const removed = await pluginManager.removeSchedule(id);
    if (!removed) {
      await sendReply(interaction, { content: `Schedule not found: \`${id}\`` });
      return;
    }
    await reloadAll();
    await sendReply(interaction, { content: `${plugin.messages.scheduleRemoved}\n- id: \`${id}\`` });
  }

  async function handleScheduleClear({ interaction, plugin }) {
    const confirm = interaction.options.getBoolean("confirm") || false;
    if (!confirm) {
      await interaction.reply({ content: "Run again with `confirm: true`.", ephemeral: true });
      return;
    }
    await deferEphemeral(interaction);
    await pluginManager.clearSchedules();
    await reloadAll();
    await sendReply(interaction, { content: plugin.messages.scheduleCleared });
  }

  async function handleReload({ interaction, plugin }) {
    await deferEphemeral(interaction);
    await reloadAll();
    await sendReply(interaction, { content: plugin.messages.reloadDone });
  }

  async function handleBranding({ interaction, plugin }) {
    const action = interaction.options.getString("action", true);
    if (!config.branding.allowAdminOverrides) {
      await interaction.reply({ content: "Branding overrides are disabled in config.", ephemeral: true });
      return;
    }

    if (action === "clear") {
      await deferEphemeral(interaction);
      await pluginManager.clearBrandingOverride();
      await reloadAll();
      await sendReply(interaction, { content: plugin.messages.brandingCleared });
      return;
    }

    const avatarUrl = interaction.options.getString("avatar-url");
    const bannerUrl = interaction.options.getString("banner-url");
    if (avatarUrl && !isSafeHttpUrl(avatarUrl)) {
      await interaction.reply({ content: "avatar-url must be a valid http(s) URL.", ephemeral: true });
      return;
    }
    if (bannerUrl && !isSafeHttpUrl(bannerUrl)) {
      await interaction.reply({ content: "banner-url must be a valid http(s) URL.", ephemeral: true });
      return;
    }

    await deferEphemeral(interaction);
    await pluginManager.setBrandingOverride({ avatarUrl, bannerUrl });
    await reloadAll();
    await sendReply(interaction, { content: plugin.messages.brandingUpdated });
  }

  async function handleResetUser({ interaction, plugin }) {
    const target = interaction.options.getUser("user", true);
    const reset = await stateStore.resetUser({
      guildId: interaction.guildId,
      pluginId: plugin.id,
      userId: target.id
    });

    if (!reset) {
      await interaction.reply({ content: `No progress found for <@${target.id}>.`, ephemeral: true });
      return;
    }

    await interaction.reply({
      content: `Reset ${plugin.theme.name} progress for <@${target.id}>.`,
      ephemeral: true
    });
    await logActivity({
      client,
      config,
      plugin,
      content: renderTemplate(plugin.logs.adminTemplate, {
        THEME: plugin.theme.name,
        ACTION: `reset-user:${target.id}`,
        USER: `<@${interaction.user.id}>`
      })
    });
  }

  async function handleResetPlugin({ interaction, plugin }) {
    const confirm = interaction.options.getBoolean("confirm") || false;
    if (!confirm) {
      await interaction.reply({ content: "Run again with `confirm: true`.", ephemeral: true });
      return;
    }

    const stats = stateStore.getGuildPluginStats({ guildId: interaction.guildId, pluginId: plugin.id });
    await stateStore.resetPluginForGuild({ guildId: interaction.guildId, pluginId: plugin.id });
    await interaction.reply({
      content: `Reset ${plugin.theme.name} progress for \`${stats.userCount}\` player(s).`,
      ephemeral: true
    });
    await logActivity({
      client,
      config,
      plugin,
      content: renderTemplate(plugin.logs.adminTemplate, {
        THEME: plugin.theme.name,
        ACTION: `reset-plugin:${interaction.guildId}`,
        USER: `<@${interaction.user.id}>`
      })
    });
  }

  async function handleStatus({ interaction, plugin }) {
    const user = interaction.options.getUser("user");
    const isPublic = interaction.options.getBoolean("public") || false;
    const guildId = interaction.guildId;
    const game = plugin.games.keywordHunt;
    const active = pluginManager.getActive();
    const state = pluginManager.getStateSnapshot();

    const stats = stateStore.getGuildPluginStats({ guildId, pluginId: plugin.id });
    const top = stateStore.getTopUsers({ guildId, pluginId: plugin.id, limit: 5 });
    const cooldowns = gameEngine.cooldown.listActive(guildId, 5);
    const itemNameById = new Map();
    for (const group of game.keywordGroups) {
      itemNameById.set(normalizeItemId(group.itemName), group.itemName);
    }

    const lines = [
      `**${plugin.theme.name} Status**`,
      `- Active plugin: \`${plugin.id}\``,
      `- Activation mode: \`${active.reason}\``,
      `- Event window: \`${game.eventWindow.start.toISOString()}\` → \`${game.eventWindow.end.toISOString()}\``,
      `- Permanent plugin: \`${state.permanentPluginId || "none"}\``,
      `- Temporary plugin: \`${state.temporaryPluginId || "none"}\``,
      `- Schedules configured: \`${state.schedules.length}\``,
      `- Players: \`${stats.userCount}\``,
      `- Total awards: \`${stats.totalAwards}\``,
      `- Cooldowns active: \`${gameEngine.cooldown.countActive(guildId)}\``
    ];

    if (active.reason === "manual_until" && active.until) {
      lines.push(`- Temporary activation until: \`${active.until}\``);
    }
    if (active.reason === "schedule" && active.schedule) {
      lines.push(`- Winning schedule: \`${active.schedule.id}\` (${active.schedule.startIso} → ${active.schedule.endIso})`);
    }
    if (state.brandingOverride?.avatarUrl || state.brandingOverride?.bannerUrl) {
      lines.push("- Branding override: `set`");
    }

    if (top.length > 0) {
      lines.push("", "**Top Players**");
      for (const row of top) lines.push(`- <@${row.userId}>: \`${row.count}\``);
    }

    if (cooldowns.length > 0) {
      lines.push("", "**Active Cooldowns**");
      for (const row of cooldowns) {
        const itemName = itemNameById.get(row.itemId) || row.itemId;
        lines.push(`- \`${itemName}\`: \`${formatRemaining(row.remainingMs)}\` remaining`);
      }
    }

    if (user) {
      const userState = stateStore.getUserState({ guildId, pluginId: plugin.id, userId: user.id });
      const ids = userState?.itemIds || [];
      lines.push("", `**User ${user.tag}**`);
      lines.push(`- Items: \`${ids.length}\` / \`${game.keywordGroups.length}\``);
      if (ids.length) lines.push(`- ${ids.map((id) => `\`${itemNameById.get(id) || id}\``).join(", ")}`);
    }

    await interaction.reply({ content: clampReply(lines.join("\n"), config), ephemeral: !isPublic });
  }

  return { handleInteraction };
}

function resolveCommandDefinitions(plugin) {
  const commands = plugin.commands;
  ensureValidName(commands.player.progress.name, "commands.player.progress.name");
  ensureValidName(commands.player.guesses.name, "commands.player.guesses.name");
  ensureValidName(commands.player.leaderboard.name, "commands.player.leaderboard.name");
  ensureValidName(commands.player.theme.name, "commands.player.theme.name");
  ensureValidName(commands.admin.activate.name, "commands.admin.activate.name");
  ensureValidName(commands.admin.scheduleAdd.name, "commands.admin.scheduleAdd.name");
  ensureValidName(commands.admin.scheduleList.name, "commands.admin.scheduleList.name");
  ensureValidName(commands.admin.scheduleRemove.name, "commands.admin.scheduleRemove.name");
  ensureValidName(commands.admin.scheduleClear.name, "commands.admin.scheduleClear.name");
  ensureValidName(commands.admin.reload.name, "commands.admin.reload.name");
  ensureValidName(commands.admin.branding.name, "commands.admin.branding.name");
  ensureValidName(commands.admin.resetUser.name, "commands.admin.resetUser.name");
  ensureValidName(commands.admin.resetPlugin.name, "commands.admin.resetPlugin.name");
  ensureValidName(commands.admin.status.name, "commands.admin.status.name");
  return commands;
}

function buildSubcommandMap(defs) {
  return {
    [defs.player.progress.name]: "progress",
    [defs.player.guesses.name]: "guesses",
    [defs.player.leaderboard.name]: "leaderboard",
    [defs.player.theme.name]: "theme",
    [defs.admin.activate.name]: "activate",
    [defs.admin.scheduleAdd.name]: "scheduleAdd",
    [defs.admin.scheduleList.name]: "scheduleList",
    [defs.admin.scheduleRemove.name]: "scheduleRemove",
    [defs.admin.scheduleClear.name]: "scheduleClear",
    [defs.admin.reload.name]: "reload",
    [defs.admin.branding.name]: "branding",
    [defs.admin.resetUser.name]: "resetUser",
    [defs.admin.resetPlugin.name]: "resetPlugin",
    [defs.admin.status.name]: "status"
  };
}

function ensureValidName(value, field) {
  if (!isValidSlashName(value)) {
    throw new Error(`${field} has invalid slash-command name: ${value}`);
  }
}

function clampDescription(text) {
  return clampString(String(text || ""), 100);
}

function clampReply(text, config) {
  return clampString(String(text || ""), config.security.maxCommandResponseLength);
}

function isMod(interaction) {
  const perms = interaction.memberPermissions;
  if (!perms) return false;
  return (
    perms.has(PermissionsBitField.Flags.Administrator) ||
    perms.has(PermissionsBitField.Flags.ManageGuild) ||
    perms.has(PermissionsBitField.Flags.ManageMessages)
  );
}

function formatRemaining(remainingMs) {
  const minutes = Math.ceil(Number(remainingMs || 0) / 60_000);
  if (minutes > 1) return `${minutes}m`;
  const seconds = Math.max(1, Math.ceil(Number(remainingMs || 0) / 1000));
  return `${seconds}s`;
}

async function deferEphemeral(interaction) {
  if (interaction.deferred || interaction.replied) return;
  if (typeof interaction.deferReply === "function") {
    await interaction.deferReply({ ephemeral: true });
  }
}

async function sendReply(interaction, payload) {
  if (interaction.deferred && typeof interaction.editReply === "function") {
    await interaction.editReply(payload);
    return;
  }
  await interaction.reply({ ...payload, ephemeral: payload.ephemeral ?? true });
}

module.exports = { buildCommandData, createCommandHandler, resolveCommandDefinitions, buildSubcommandMap };
