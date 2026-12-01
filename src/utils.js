function parseIsoDate(value, fieldName) {
  if (!value || typeof value !== "string") {
    throw new Error(`${fieldName} must be an ISO-8601 string.`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`${fieldName} is invalid: ${value}`);
  }
  return date;
}

function nowMs() {
  return Date.now();
}

function nowDate() {
  return new Date(nowMs());
}

function isWithinWindow(tsMs, start, end) {
  return tsMs >= start.getTime() && tsMs <= end.getTime();
}

function randomIntInclusive(min, max) {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

function clampString(value, maxLength) {
  const text = String(value ?? "");
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}

function pickRandom(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const index = Math.floor(Math.random() * list.length);
  return list[index];
}

function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeId(input) {
  return String(input ?? "").trim();
}

function isDiscordSnowflake(value) {
  return /^\d{6,25}$/.test(String(value ?? ""));
}

function isSafeHttpUrl(value) {
  if (!value) return false;
  try {
    const url = new URL(String(value));
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function ensureArray(value) {
  return Array.isArray(value) ? value : [];
}

function isValidSlashName(value) {
  return /^[a-z0-9_-]{1,32}$/.test(String(value ?? ""));
}

module.exports = {
  clampString,
  ensureArray,
  escapeRegExp,
  isDiscordSnowflake,
  isSafeHttpUrl,
  isValidSlashName,
  isWithinWindow,
  normalizeId,
  nowDate,
  nowMs,
  parseIsoDate,
  pickRandom,
  randomIntInclusive
};
