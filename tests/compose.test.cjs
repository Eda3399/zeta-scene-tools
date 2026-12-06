const { test } = require("node:test");
const { strict: assert } = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(join(__dirname, "../extension/compose.js"), "utf8");
const { createSceneDraft, isZetaChatFrame, zetaSceneTemplates } = runInNewContext(
  source + "\n({ createSceneDraft, isZetaChatFrame, zetaSceneTemplates });"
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

test("제타가 포함한 채팅 프레임에서만 프레임 연동을 활성화한다", () => {
  const frameOrigin = "https://frame.pingpong.ai";
  const framePath = "/v1/index.html";
  assert.equal(isZetaChatFrame(frameOrigin, framePath, "https://zeta-ai.io"), true);
  assert.equal(isZetaChatFrame(frameOrigin, framePath, "https://www.zeta-ai.io"), true);
  assert.equal(isZetaChatFrame(frameOrigin, framePath, undefined), false);
  assert.equal(isZetaChatFrame(frameOrigin, framePath, "https://example.org"), false);
  assert.equal(isZetaChatFrame(frameOrigin, "/v2/index.html", "https://zeta-ai.io"), false);
});

test("Manifest는 확인한 채팅 프레임까지 콘텐츠 스크립트를 로드한다", () => {
  const manifest = JSON.parse(readFileSync(join(__dirname, "../extension/manifest.json"), "utf8"));
  const frameConfig = manifest.content_scripts.find(({ matches }) =>
    matches.includes("https://frame.pingpong.ai/v1/index.html*"));
  assert.equal(frameConfig.all_frames, true);
  assert.deepEqual(frameConfig.js, ["compose.js", "content.js"]);
});
