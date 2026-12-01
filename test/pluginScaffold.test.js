const test = require("node:test");
const assert = require("node:assert/strict");

const { normalizePlugin } = require("../src/pluginSchema");
const { createPluginScaffold, defaultWindowForYear, deriveThemeNameFromId } = require("../src/pluginScaffold");

test("deriveThemeNameFromId converts slug to title case", () => {
  assert.equal(deriveThemeNameFromId("halloween-2026"), "Halloween 2026");
  assert.equal(deriveThemeNameFromId("lunar_new_year"), "Lunar New Year");
});

test("defaultWindowForYear returns December event defaults", () => {
  const window = defaultWindowForYear(2028);
  assert.equal(window.startIso, "2028-12-01T00:00:00.000Z");
  assert.equal(window.endIso, "2028-12-31T23:59:59.999Z");
  assert.equal(window.unlockIso, "2028-12-24T00:00:00.000Z");
});

test("createPluginScaffold produces plugin valid against runtime validator", () => {
  const window = defaultWindowForYear(2027);
  const plugin = createPluginScaffold({
    id: "autogen-theme",
    themeName: "Autogen Theme",
    themeEmoji: "🎉",
    startIso: window.startIso,
    endIso: window.endIso,
    unlockIso: window.unlockIso,
    schemaRef: "../docs/plugin.schema.json"
  });

  const normalized = normalizePlugin(plugin, "/tmp/autogen-theme.json");
  assert.equal(normalized.id, "autogen-theme");
  assert.equal(normalized.theme.name, "Autogen Theme");
  assert.equal(normalized.games.keywordHunt.keywordGroups.length, 2);
});
