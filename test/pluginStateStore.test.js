const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { createPluginStateStore } = require("../src/pluginStateStore");

test("pluginStateStore persists permanent plugin and schedules", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "festi-plugin-state-"));
  const file = path.join(dir, "plugin-state.json");
  const store = await createPluginStateStore(file);

  await store.setPermanentPluginId("christmas-default");
  await store.setTemporaryActivation("valentines-example", "2027-02-14T00:00:00.000Z");
  const schedule = await store.addSchedule({
    pluginId: "valentines-example",
    startIso: "2027-02-01T00:00:00.000Z",
    endIso: "2027-02-20T23:59:59.999Z"
  });

  assert.ok(schedule.id);
  const snapshot = store.getState();
  assert.equal(snapshot.permanentPluginId, "christmas-default");
  assert.equal(snapshot.temporaryPluginId, "valentines-example");
  assert.equal(snapshot.manualUntil, "2027-02-14T00:00:00.000Z");
  assert.equal(snapshot.schedules.length, 1);

  const removed = await store.removeSchedule(schedule.id);
  assert.equal(removed, true);
  assert.equal(store.getState().schedules.length, 0);
});
