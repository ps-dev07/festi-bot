const { Client, Events, GatewayIntentBits, Partials } = require("discord.js");
const dotenv = require("dotenv");

const { createReloadableApp } = require("./appRuntime");
const { logError } = require("./logging");

dotenv.config();

async function main() {
  const token = process.env.DISCORD_TOKEN;
  if (!token) throw new Error("Missing DISCORD_TOKEN.");

  const configPath = process.env.FESTIBOT_CONFIG_PATH;

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildMessageReactions,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildMembers
    ],
    partials: [Partials.Channel, Partials.Message, Partials.Reaction]
  });

  const app = await createReloadableApp({ client, configPath });

  client.on(Events.MessageCreate, async (message) => {
    try {
      await app.handleMessage(message);
    } catch (err) {
      const context = app.getContext();
      await logError({
        client,
        config: context.config,
        plugin: context.pluginManager.getActive().plugin,
        err,
        context: {
          event: "messageCreate",
          guildId: message.guildId || null,
          channelId: message.channelId || null,
          userId: message.author?.id || null
        }
      });
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      await app.handleInteraction(interaction);
    } catch (err) {
      const context = app.getContext();
      await logError({
        client,
        config: context.config,
        plugin: context.pluginManager.getActive().plugin,
        err,
        context: {
          event: "interactionCreate",
          guildId: interaction.guildId || null,
          channelId: interaction.channelId || null,
          userId: interaction.user?.id || null
        }
      });
    }
  });

  client.on(Events.Error, (err) => {
    const context = app.getContext();
    logError({
      client,
      config: context.config,
      plugin: context.pluginManager.getActive().plugin,
      err,
      context: { event: "client.error" }
    }).catch(() => {});
  });

  process.on("unhandledRejection", (reason) => {
    const err = reason instanceof Error ? reason : new Error(String(reason));
    const context = app.getContext();
    logError({
      client,
      config: context.config,
      plugin: context.pluginManager.getActive().plugin,
      err,
      context: { event: "process.unhandledRejection" }
    }).catch(() => {});
  });

  process.on("uncaughtException", (err) => {
    const context = app.getContext();
    logError({
      client,
      config: context.config,
      plugin: context.pluginManager.getActive().plugin,
      err,
      context: { event: "process.uncaughtException" }
    }).catch(() => {});
  });

  client.once(Events.ClientReady, async () => {
    // eslint-disable-next-line no-console
    console.log("FestiBot is ready.");

    await app.onReady();
  });

  await client.login(token);
}

if (require.main === module) {
  main().catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exitCode = 1;
  });
}

module.exports = { main };
