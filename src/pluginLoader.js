const fs = require("node:fs");
const path = require("node:path");

const { normalizePlugin } = require("./pluginSchema");

function loadPlugins(pluginsPath) {
  const resolvedDir = path.resolve(pluginsPath);
  if (!fs.existsSync(resolvedDir)) {
    throw new Error(`Plugins directory does not exist: ${resolvedDir}`);
  }

  const entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
  const plugins = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (!entry.name.endsWith(".json")) continue;

    const fullPath = path.join(resolvedDir, entry.name);
    const raw = fs.readFileSync(fullPath, "utf8");
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      throw new Error(`Invalid JSON in plugin file ${fullPath}: ${err.message}`);
    }
    const plugin = normalizePlugin(parsed, fullPath);
    plugins.push(plugin);
  }

  if (plugins.length === 0) {
    throw new Error(`No plugin JSON files found in ${resolvedDir}.`);
  }

  const byId = new Map();
  for (const plugin of plugins) {
    if (byId.has(plugin.id)) {
      throw new Error(`Duplicate plugin id detected: ${plugin.id}`);
    }
    byId.set(plugin.id, plugin);
  }

  return {
    directory: resolvedDir,
    plugins,
    byId
  };
}

module.exports = { loadPlugins };
