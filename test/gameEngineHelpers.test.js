const test = require("node:test");
const assert = require("node:assert/strict");

const { renderTemplate, parseCount, isValidCountStep } = require("../src/gameEngine");

test("renderTemplate replaces token placeholders", () => {
  const text = renderTemplate("{USER} found {ITEM} ({COUNT}/{TOTAL})", {
    USER: "@u",
    ITEM: "Gift",
    COUNT: "1",
    TOTAL: "10"
  });
  assert.equal(text, "@u found Gift (1/10)");
});

test("parseCount handles integers safely", () => {
  assert.equal(parseCount("42"), 42);
  assert.equal(parseCount("foo"), null);
  assert.equal(parseCount("9007199254740992"), null);
});

test("isValidCountStep checks sequence and user alternation", () => {
  const latest = { content: "5", author: { id: "a" } };
  const previous = { content: "4", author: { id: "b" } };
  assert.equal(isValidCountStep(latest, 5, previous), true);

  const sameAuthor = { content: "4", author: { id: "a" } };
  assert.equal(isValidCountStep(latest, 5, sameAuthor), false);
});
