/* Shared by the content script and the local smoke test. */
const zetaSceneTemplates = [
  { label: "행동 지문", draft: "*주머니에서 열쇠를 꺼낸다.*" },
  { label: "장면 전환", draft: "*다음 날 저녁, 두 사람은 역 앞에서 다시 만났다.*" }
];

function createSceneDraft(value, draft) {
  const separator = value && !value.endsWith("\n") ? "\n" : "";
  return {
    text: value + separator + draft,
    start: value.length + separator.length + 1,
    end: value.length + separator.length + draft.length - 1
  };
}

function isZetaChatFrame(origin, path, parentOrigin) {
  const zetaOrigins = ["https://zeta-ai.io", "https://www.zeta-ai.io"];
  return origin === "https://frame.pingpong.ai"
    && path === "/v1/index.html"
    && zetaOrigins.includes(parentOrigin);
}
