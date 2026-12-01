const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const { normalizePlugin } = require("../src/pluginSchema");

test("new-plugin script generates a valid plugin file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "festi-new-plugin-"));
  const output = path.join(dir, "plugins", "spring-festival.json");

  const result = spawnSync(
    process.execPath,
    [
      path.resolve("scripts/new-plugin.js"),
      "--id",
      "spring-festival",
      "--theme",
      "Spring Festival",
      "--emoji",
      "🌸",
      "--year",
      "2029",
      "--output",
      output
    ],
    { encoding: "utf8" }
  );

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.equal(fs.existsSync(output), true);

  const parsed = JSON.parse(fs.readFileSync(output, "utf8"));
  assert.equal(parsed.id, "spring-festival");
  assert.equal(parsed.theme.name, "Spring Festival");
  normalizePlugin(parsed, output);
});
