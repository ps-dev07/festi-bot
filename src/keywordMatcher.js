const { escapeRegExp } = require("./utils");

const INVISIBLE_RE = /[\u00AD\u034F\u061C\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

function createKeywordMatcher(keywordGroups) {
  const groups = (Array.isArray(keywordGroups) ? keywordGroups : []).map((group) => ({
    itemName: group.itemName,
    keywords: group.keywords,
    responses: group.responses || [],
    responsesByKeyword: group.responsesByKeyword || {},
    matchers: group.keywords.map((keyword) => compileKeyword(keyword))
  }));

  function match(content) {
    const raw = String(content || "");
    const stripped = raw.replace(INVISIBLE_RE, "");
    const normalized = stripped.toLowerCase();

    for (const group of groups) {
      for (let i = 0; i < group.matchers.length; i += 1) {
        if (group.matchers[i](normalized)) {
          return {
            group,
            keyword: group.keywords[i],
            obfuscated: stripped.length !== raw.length
          };
        }
      }
    }
    return null;
  }

  return { match };
}

function compileKeyword(keyword) {
  const normalized = String(keyword || "").trim().toLowerCase();
  if (!normalized) return () => false;

  const letters = normalized.match(/[a-z0-9_]/g);
  if (!letters) {
    return (content) => content.includes(normalized);
  }

  const body = letters.map((char) => escapeRegExp(char)).join("[^a-z0-9_]*");
  const re = new RegExp(`(^|[^a-z0-9_])${body}([^a-z0-9_]|$)`, "i");
  return (content) => re.test(content);
}

module.exports = { createKeywordMatcher };
