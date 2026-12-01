const test = require("node:test");
const assert = require("node:assert/strict");

const { createCooldownStore } = require("../src/cooldown");

test("cooldown tryStart blocks until expiration", () => {
  const cooldown = createCooldownStore();
  const first = cooldown.tryStart({ guildId: "g", itemId: "i", minMinutes: 1, maxMinutes: 1 });
  assert.equal(first.started, true);

  const second = cooldown.tryStart({ guildId: "g", itemId: "i", minMinutes: 1, maxMinutes: 1 });
  assert.equal(second.started, false);
  assert.equal(cooldown.countActive("g"), 1);
});

test("cooldown clearGuild removes active entries", () => {
  const cooldown = createCooldownStore();
  cooldown.tryStart({ guildId: "g", itemId: "i", minMinutes: 1, maxMinutes: 1 });
  cooldown.clearGuild("g");
  assert.equal(cooldown.countActive("g"), 0);
});
