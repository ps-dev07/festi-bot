#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const TARGET_DIRS = ["src", "test", "scripts"];
const errors = [];

for (const dir of TARGET_DIRS) {
  walk(dir);
}

if (errors.length > 0) {
  // eslint-disable-next-line no-console
  console.error("Lint failed:\n" + errors.map((entry) => `- ${entry}`).join("\n"));
  process.exitCode = 1;
} else {
  // eslint-disable-next-line no-console
  console.log("Lint passed.");
}

function walk(relativeDir) {
  const absDir = path.resolve(relativeDir);
  if (!fs.existsSync(absDir)) return;
  const entries = fs.readdirSync(absDir, { withFileTypes: true });
  for (const entry of entries) {
    const absolute = path.join(absDir, entry.name);
    if (entry.isDirectory()) {
      walk(path.relative(process.cwd(), absolute));
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
    lintFile(absolute);
  }
}

function lintFile(filePath) {
  const source = fs.readFileSync(filePath, "utf8");

  // Syntax validation.
  const syntax = spawnSync(process.execPath, ["--check", filePath], { encoding: "utf8" });
  if (syntax.status !== 0) {
    errors.push(`${filePath}: syntax check failed: ${firstLine(syntax.stderr || syntax.stdout)}`);
  }

  // Basic security and hygiene checks.
  if (!filePath.endsWith(path.join("scripts", "lint.js"))) {
    if (/\beval\s*\(/.test(source)) {
      errors.push(`${filePath}: disallowed eval() usage.`);
    }
    if (/new Function\s*\(/.test(source)) {
      errors.push(`${filePath}: disallowed Function constructor usage.`);
    }
  }
  if (/\t/.test(source)) {
    errors.push(`${filePath}: tab character detected; use spaces.`);
  }
}

function firstLine(text) {
  return String(text || "").split("\n").find(Boolean) || "unknown error";
}
