const { test } = require("node:test");
const { strict: assert } = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(join(__dirname, "../extension/compose.js"), "utf8");
const { applyZetaFormat, isZetaChatFrame, zetaFormatGroups } = runInNewContext(
  source + "\n({ applyZetaFormat, isZetaChatFrame, zetaFormatGroups });"
);
const formats = new Map(zetaFormatGroups.flatMap(({ formats }) => formats.map((format) => [format.id, format])));
const apply = (value, start, end, id) => applyZetaFormat(value, start, end, formats.get(id));

test("약속한 서식 메뉴 11개를 제공한다", () => {
  assert.equal(formats.size, 11);
});

test("행동 지문은 선택한 한글 문장에만 적용한다", () => {
  const before = "잠깐. ";
  const selected = "나는 물러섰다.";
  const after = " 누구세요?";
  const formatted = apply(before + selected + after, before.length, before.length + selected.length, "action");
  assert.equal(formatted.value, before + "*나는 물러섰다.*" + after);
  assert.equal(formatted.value.slice(formatted.start, formatted.end), "*나는 물러섰다.*");
});

test("굵게·지문 강조는 기존 공백을 기호 바깥에 둔다", () => {
  const text = " 눈을 감았다. ";
  assert.equal(apply(text, 0, text.length, "bold").value, " **눈을 감았다.** ");
  assert.equal(apply(text, 0, text.length, "strong-action").value, " ***눈을 감았다.*** ");
});

test("줄을 여러 개 드래그해도 공백 줄과 선택한 영역 밖의 글을 보존한다", () => {
  const selected = "첫 장면\n\n두 번째 장면";
  assert.equal(apply(selected + "\n다음 대사", 0, selected.length, "bold").value, "**첫 장면**\n\n**두 번째 장면**\n다음 대사");
});

test("장소 서식은 선택을 포함한 줄의 앞에 붙고 선택 밖의 줄을 보존한다", () => {
  const text = "이전 대사\n새벽 골목\n다음 대사";
  const start = text.indexOf("골목");
  const end = start + "골목".length + 1;
  assert.equal(apply(text, start, end, "place").value, "이전 대사\n> 새벽 골목\n다음 대사");
  assert.equal(apply(text, start, end, "place-action").value, "이전 대사\n> *새벽 골목*\n다음 대사");
  assert.equal(apply(text, start, end, "strong-place").value, "이전 대사\n> ***새벽 골목***\n다음 대사");
});

test("제목 단계와 목록을 줄별로 적용하고 선택 끝의 줄바꿈을 존중한다", () => {
  const text = "첫 줄\n둘째 줄\n셋째 줄";
  const end = text.indexOf("셋째");
  for (const [id, marker] of [["heading-1", "#"], ["heading-2", "##"], ["heading-3", "###"], ["list", "-"]]) {
    assert.equal(apply(text, 0, end, id).value, `${marker} 첫 줄\n${marker} 둘째 줄\n셋째 줄`);
  }
});

test("같은 서식을 연속으로 눌러도 동일한 기호를 한 번만 적용한다", () => {
  assert.equal(apply("**대사**", 0, 6, "bold").value, "**대사**");
  assert.equal(apply("> 골목", 0, 4, "place").value, "> 골목");
});

test("선택이 없거나 공백뿐이면 내용이 바뀌지 않는다", () => {
  assert.equal(apply("잠깐.", 0, 0, "bold"), null);
  assert.equal(apply("잠깐.  ", 3, 5, "heading-1"), null);
});

test("구분선은 기존 대사를 지우지 않고 독립된 줄로 들어간다", () => {
  assert.equal(apply("이전\n다음", 0, 2, "divider").value, "이전\n***\n다음");
  assert.equal(apply("잠깐.", 3, 3, "divider").value, "잠깐.\n***\n");
  assert.equal(apply("", 0, 0, "divider").start, 4);
});

test("제타가 포함한 정확한 채팅 프레임에서만 프레임 연동을 활성화한다", () => {
  const frame = "https://frame.pingpong.ai";
  const path = "/v1/index.html";
  assert.equal(isZetaChatFrame(frame, path, "https://zeta-ai.io"), true);
  assert.equal(isZetaChatFrame(frame, path, "https://www.zeta-ai.io"), true);
  assert.equal(isZetaChatFrame(frame, path, undefined), false);
  assert.equal(isZetaChatFrame(frame, path, "https://example.org"), false);
  assert.equal(isZetaChatFrame(frame, "/v2/index.html", "https://zeta-ai.io"), false);
});

test("Manifest는 확인한 채팅 프레임까지 콘텐츠 스크립트를 로드한다", () => {
  const manifest = JSON.parse(readFileSync(join(__dirname, "../extension/manifest.json"), "utf8"));
  const frameConfig = manifest.content_scripts.find(({ matches }) =>
    matches.includes("https://frame.pingpong.ai/v1/index.html*"));
  assert.equal(frameConfig.all_frames, true);
  assert.deepEqual(frameConfig.js, ["compose.js", "content.js"]);
});
