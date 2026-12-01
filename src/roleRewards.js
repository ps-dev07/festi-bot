const { PermissionsBitField } = require("discord.js");

async function ensureRewardRoles({ client, plugin, member, itemCount, totalItems }) {
  const rewards = plugin.games.keywordHunt.rewards;
  if (Date.now() < rewards.unlockAt.getTime()) return;

  const rolesToAdd = [];
  if (itemCount >= rewards.tierOneThreshold && rewards.roleIds.tierOne) rolesToAdd.push(rewards.roleIds.tierOne);
  if (itemCount >= totalItems && rewards.roleIds.completion) rolesToAdd.push(rewards.roleIds.completion);

  if (rolesToAdd.length === 0) return;

  const guild = member.guild;
  const botMember = guild.members.me || (client.user ? await guild.members.fetch(client.user.id).catch(() => null) : null);
  if (!botMember) return;
  if (!botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) return;

  for (const roleId of rolesToAdd) {
    if (!roleId || member.roles.cache.has(roleId)) continue;
    const role = guild.roles.cache.get(roleId) || (await guild.roles.fetch(roleId).catch(() => null));
    if (!role || role.managed) continue;
    if (botMember.roles.highest.position <= role.position) continue;
    if (!member.manageable) continue;
    await member.roles.add(roleId, `Holiday reward (${plugin.id})`).catch(() => {});
  }
}

module.exports = { ensureRewardRoles };
