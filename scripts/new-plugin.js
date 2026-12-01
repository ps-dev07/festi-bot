#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");

const { normalizePlugin } = require("../src/pluginSchema");
const { createPluginScaffold, defaultWindowForYear } = require("../src/pluginScaffold");

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const id = String(args.id || "").trim();
  if (!id) {
    throw new Error("Missing required --id argument. Example: npm run plugin:new -- --id easter-2027");
  }

  const outputPath = path.resolve(String(args.output || `./plugins/${id}.json`));
  const year = args.year ? Number(args.year) : new Date().getUTCFullYear();
  const defaults = defaultWindowForYear(year);

  const startIso = String(args.start || defaults.startIso);
  const endIso = String(args.end || defaults.endIso);
  const unlockIso = String(args.unlock || defaults.unlockIso);
  const schemaRef = getSchemaRefFor(outputPath);

  const plugin = createPluginScaffold({
    id,
    themeName: args.theme,
    themeEmoji: args.emoji,
    startIso,
    endIso,
    unlockIso,
    schemaRef
  });

  // Validate generated scaffold against runtime schema constraints.
  normalizePlugin(plugin, outputPath);

  if (fs.existsSync(outputPath) && !args.force) {
    throw new Error(`File already exists: ${outputPath}. Re-run with --force to overwrite.`);
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(plugin, null, 2)}\n`, "utf8");

  // eslint-disable-next-line no-console
  console.log(`Created plugin scaffold: ${outputPath}`);
}

function parseArgs(argv) {
  const out = {
    help: false,
    force: false
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--help" || token === "-h") {
      out.help = true;
      continue;
    }
    if (token === "--force") {
      out.force = true;
      continue;
    }

    if (!token.startsWith("--")) {
      throw new Error(`Unknown argument: ${token}`);
    }

    const key = token.slice(2);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for argument --${key}`);
    }
    i += 1;
    out[key] = value;
  }

  return out;
}

function getSchemaRefFor(outputPath) {
  const schemaPath = path.resolve("./docs/plugin.schema.json");
  let relative = path.relative(path.dirname(outputPath), schemaPath);
  relative = relative.split(path.sep).join("/");
  if (!relative.startsWith(".")) relative = `./${relative}`;
  return relative;
}

function printHelp() {
  // eslint-disable-next-line no-console
  console.log([
    "FestiBot plugin scaffold generator",
    "",
    "Usage:",
    "  npm run plugin:new -- --id <plugin-id> [options]",
    "",
    "Options:",
    "  --id <id>            Required plugin id (e.g. easter-2027)",
    "  --theme <name>       Optional theme display name",
    "  --emoji <emoji>      Optional theme emoji",
    "  --year <yyyy>        Event defaults year (default: current UTC year)",
    "  --start <iso>        Override event start ISO timestamp",
    "  --end <iso>          Override event end ISO timestamp",
    "  --unlock <iso>       Override rewards unlock ISO timestamp",
    "  --output <path>      Output file path (default: plugins/<id>.json)",
    "  --force              Overwrite existing file",
    "  --help               Show help",
    "",
    "Examples:",
    "  npm run plugin:new -- --id halloween-2026 --theme Halloween --emoji 🎃 --year 2026",
    "  npm run plugin:new -- --id lunar-new-year --start 2027-02-10T00:00:00.000Z --end 2027-02-20T23:59:59.999Z"
  ].join("\n"));
}

main();
