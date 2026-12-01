const { clampString } = require("./utils");

async function logActivity({ client, config, plugin, content }) {
  await sendToChannel(client, config.logs.activityChannelId, clampString(content, 1900));
}

async function logError({ client, config, plugin, err, context }) {
  const message = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : "(no stack)";
  const payload = [
    `🧨 **${plugin?.theme?.name || "Holiday"} Error**`,
    `- Message: \`${clampString(message, 350)}\``,
    `- Context:\n\`\`\`json\n${clampString(JSON.stringify(context || {}, null, 2), 700)}\n\`\`\``,
    `- Stack:\n\`\`\`\n${clampString(String(stack || ""), 700)}\n\`\`\``
  ].join("\n");

  if (!config.logs.errorChannelId) {
    console.error(payload);
    return;
  }

  await sendToChannel(client, config.logs.errorChannelId, payload).catch(() => {
    // eslint-disable-next-line no-console
    console.error(payload);
  });
}

async function sendToChannel(client, channelId, content) {
  if (!channelId) return;
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || typeof channel.send !== "function") return;
  await channel.send(content);
}

module.exports = { logActivity, logError };
