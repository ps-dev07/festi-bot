const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { createStateStore, normalizeItemId } = require("../src/stateStore");

test("normalizeItemId generates stable slug", () => {
  assert.equal(normalizeItemId(" Frosty Friend! "), "frosty-friend");
});

test("stateStore awards item once and tracks guesses", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "festi-state-"));
  const store = await createStateStore(path.join(dir, "state.json"));

  const first = await store.awardItem({
    guildId: "guild",
    pluginId: "christmas-default",
    userId: "user",
    itemName: "Frosty Friend"
  });
  assert.equal(first.awarded, true);
  assert.equal(first.newCount, 1);

  const second = await store.awardItem({
    guildId: "guild",
    pluginId: "christmas-default",
    userId: "user",
    itemName: "Frosty Friend"
  });
  assert.equal(second.awarded, false);
  assert.equal(second.newCount, 1);

  const guess1 = await store.recordGuess({ guildId: "guild", pluginId: "christmas-default", userId: "user", keyword: "snowman" });
  const guess2 = await store.recordGuess({ guildId: "guild", pluginId: "christmas-default", userId: "user", keyword: "Snowman" });
  assert.equal(guess1.recorded, true);
  assert.equal(guess2.already, true);

  const guesses = store.getUserGuesses({ guildId: "guild", pluginId: "christmas-default", userId: "user" });
  assert.equal(guesses.length, 1);

  const stats = store.getGuildPluginStats({ guildId: "guild", pluginId: "christmas-default" });
  assert.equal(stats.userCount, 1);
  assert.equal(stats.totalAwards, 1);
});

test("stateStore can reset one user or a whole plugin for a guild", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "festi-state-reset-"));
  const store = await createStateStore(path.join(dir, "state.json"));

  await store.awardItem({
    guildId: "guild",
    pluginId: "christmas-default",
    userId: "user-a",
    itemName: "Frosty Friend"
  });
  await store.awardItem({
    guildId: "guild",
    pluginId: "christmas-default",
    userId: "user-b",
    itemName: "Gift Seal"
  });

  const resetUser = await store.resetUser({
    guildId: "guild",
    pluginId: "christmas-default",
    userId: "user-a"
  });
  assert.equal(resetUser, true);
  assert.equal(store.getUserCount({ guildId: "guild", pluginId: "christmas-default", userId: "user-a" }), 0);
  assert.equal(store.getUserCount({ guildId: "guild", pluginId: "christmas-default", userId: "user-b" }), 1);

  await store.resetPluginForGuild({ guildId: "guild", pluginId: "christmas-default" });
  const stats = store.getGuildPluginStats({ guildId: "guild", pluginId: "christmas-default" });
  assert.equal(stats.userCount, 0);
  assert.equal(stats.totalAwards, 0);
});
