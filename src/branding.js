const { isSafeHttpUrl } = require("./utils");

async function applyBranding({ client, pluginManager, pluginStateStore, config }) {
  const active = pluginManager.getActive();
  if (!active?.plugin || !client?.user) return;

  const plugin = active.plugin;
  const state = pluginManager.getStateSnapshot();
  const override = config.branding.allowAdminOverrides ? state.brandingOverride : { avatarUrl: null, bannerUrl: null };
  const avatarUrl = override?.avatarUrl || config.branding.avatarUrlOverride || plugin.branding.avatarUrl;
  const bannerUrl = override?.bannerUrl || config.branding.bannerUrlOverride || plugin.branding.bannerUrl;

  const key = `${plugin.id}|${avatarUrl || "-"}|${bannerUrl || "-"}`;
  if (state.lastAppliedBrandingKey === key) return;

  if (avatarUrl && isSafeHttpUrl(avatarUrl)) {
    await client.user.setAvatar(avatarUrl).catch(() => {});
  }
  if (bannerUrl && isSafeHttpUrl(bannerUrl) && typeof client.user.setBanner === "function") {
    await client.user.setBanner(bannerUrl).catch(() => {});
  }

  await pluginStateStore.setLastAppliedBranding(key);
}

module.exports = { applyBranding };
