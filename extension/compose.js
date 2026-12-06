const zetaFormatGroups = [
  { label: "문장", formats: [
    { id: "action", symbol: "*", label: "행동·생각 지문", wrap: "*" },
    { id: "bold", symbol: "**", label: "굵게", wrap: "**" },
    { id: "strong-action", symbol: "***", label: "지문 강조", wrap: "***" }
  ] },
  { label: "장소", formats: [
    { id: "place", symbol: ">", label: "장소 표기", prefix: "> " },
    { id: "place-action", symbol: "> *", label: "장소 지문", prefix: "> ", wrap: "*" },
    { id: "strong-place", symbol: "> ***", label: "장소 강조", prefix: "> ", wrap: "***" }
  ] },
  { label: "문단", formats: [
    { id: "heading-1", symbol: "#", label: "큰 제목", prefix: "# " },
    { id: "heading-2", symbol: "##", label: "중간 제목", prefix: "## " },
    { id: "heading-3", symbol: "###", label: "작은 제목", prefix: "### " },
    { id: "list", symbol: "-", label: "목록", prefix: "- " },
    { id: "divider", symbol: "—", label: "구분선" }
  ] }
];

function applyZetaFormat(value, start, end, format) {
  if (format.id === "divider") return insertDivider(value, end);

  const selected = value.slice(start, end);
  if (!selected.trim()) return null;

  if (format.prefix) {
    const firstLineStart = value.slice(0, start).lastIndexOf("\n") + 1;
    const nextLineBreak = value.indexOf("\n", end - 1);
    const lastLineEnd = nextLineBreak === -1 ? value.length : nextLineBreak;
    const lines = value.slice(firstLineStart, lastLineEnd);
    const formatted = lines.split("\n").map((line) => prefixLine(line, format)).join("\n");
    return replaceSelection(value, firstLineStart, lastLineEnd, formatted);
  }

  const formatted = selected.split("\n").map((line) => wrapLine(line, format.wrap)).join("\n");
  return replaceSelection(value, start, end, formatted);
}

function prefixLine(line, { prefix, wrap }) {
  if (!line.trim()) return line;
  const content = line.startsWith(prefix) ? line.slice(prefix.length) : line;
  return prefix + (wrap ? wrapLine(content, wrap) : content);
}

function wrapLine(line, marker) {
  const text = line.trim();
  if (!text) return line;
  if (text.length >= 2 * marker.length
      && text.startsWith(marker) && text.endsWith(marker)
      && text[marker.length] !== "*" && text[text.length - marker.length - 1] !== "*") return line;
  const leading = line.length - line.trimStart().length;
  const trailing = line.trimEnd().length;
  return line.slice(0, leading) + marker + text + marker + line.slice(trailing);
}

function insertDivider(value, caret) {
  const before = value.slice(0, caret);
  const after = value.slice(caret);
  const lineStart = before && !before.endsWith("\n") ? "\n" : "";
  const lineEnd = after.startsWith("\n") ? "" : "\n";
  const separator = lineStart + "***" + lineEnd;
  const nextCaret = caret + separator.length + (lineEnd ? 0 : 1);
  return { value: before + separator + after, start: nextCaret, end: nextCaret };
}

function replaceSelection(value, start, end, replacement) {
  return { value: value.slice(0, start) + replacement + value.slice(end), start, end: start + replacement.length };
}

function isZetaChatFrame(origin, path, parentOrigin) {
  const zetaOrigins = ["https://zeta-ai.io", "https://www.zeta-ai.io"];
  return origin === "https://frame.pingpong.ai"
    && path === "/v1/index.html"
    && zetaOrigins.includes(parentOrigin);
}
