const { test } = require("node:test");
const { strict: assert } = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(join(__dirname, "../extension/compose.js"), "utf8");
const { createSceneDraft, zetaSceneTemplates } = runInNewContext(
  source + "\n({ createSceneDraft, zetaSceneTemplates });"
);

test("버튼마다 별표로 감싼 초안을 만들고 수정할 문장만 선택한다", () => {
  for (const { draft } of zetaSceneTemplates) {
    const actual = createSceneDraft("", draft);
    assert.equal(actual.text, draft);
    assert.match(draft, /^\*[^*]+\*$/);
    assert.equal(actual.text.slice(actual.start, actual.end), draft.slice(1, -1));
  }
});

test("이미 작성한 한글 대사를 보존하고 다음 줄에 지문을 붙인다", () => {
  const value = "나, 너한테 할 말이 있어.";
  const draft = zetaSceneTemplates[0].draft;
  const actual = createSceneDraft(value, draft);
  assert.equal(actual.text, value + "\n" + draft);
  assert.equal(actual.text.slice(actual.start, actual.end), draft.slice(1, -1));
});

test("대사 끝이 줄바꿈이면 빈 줄을 추가하지 않는다", () => {
  const value = "잠깐만.\n";
  const draft = zetaSceneTemplates[1].draft;
  assert.equal(createSceneDraft(value, draft).text, value + draft);
});
