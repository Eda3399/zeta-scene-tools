(() => {
  const { origin, pathname, ancestorOrigins } = location;
  const embeddedChat = isZetaChatFrame(origin, pathname, ancestorOrigins?.[0]);
  if (origin === "https://frame.pingpong.ai" && !embeddedChat) return;

  const editorSelector = "textarea, [contenteditable='true'], [contenteditable='plaintext-only']";
  const chatPath = /\/(?:chats?|talks?|conversations?|play)(?:\/|$)/i;
  const excludedPath = /\/(?:comments?|create|edit|settings|search|feed)(?:\/|$)/i;
  const chatLabel = /내용 입력하기|메시지|하고 싶은 말|message|reply|답변을 입력/i;
  let editor;
  let composing = false;
  let pending = false;

  const toolbar = document.createElement("div");
  toolbar.className = "zeta-scene-tools";
  toolbar.setAttribute("role", "group");
  toolbar.setAttribute("aria-label", "장면 연출");
  toolbar.hidden = true;

  for (const { label, draft } of zetaSceneTemplates) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("click", () => insertDraft(draft));
    toolbar.append(button);
  }

  function isEligible(field) {
    if (!field || !field.getClientRects().length || field.matches(":disabled, [readonly], [aria-disabled='true']")) {
      return false;
    }

    if (field.closest("[role='dialog'], dialog") || excludedPath.test(location.pathname)) {
      return false;
    }

    const label = ["placeholder", "aria-label", "data-placeholder"]
      .map((attribute) => field.getAttribute(attribute) ?? "")
      .join(" ");
    return chatLabel.test(label) || chatPath.test(location.pathname) || (embeddedChat && field instanceof HTMLTextAreaElement);
  }

  function syncToolbar() {
    pending = false;
    const focused = document.activeElement?.closest(editorSelector);
    const next = isEligible(focused) ? focused : Array.from(document.querySelectorAll(editorSelector)).find(isEligible);
    if (next !== editor) composing = false;
    editor = next;
    toolbar.hidden = !editor;
    if (!editor) return;

    // Position the toolbar visually above the editor without changing the site's form layout.
    const bounds = editor.getBoundingClientRect();
    const toolbarWidth = toolbar.offsetWidth;
    const left = Math.min(bounds.right - toolbarWidth, window.innerWidth - toolbarWidth - 8);
    toolbar.style.left = Math.max(8, left) + "px";
    toolbar.style.top = Math.max(8, bounds.top - toolbar.offsetHeight - 9) + "px";
    toolbar.hidden = bounds.bottom < 0 || bounds.top > window.innerHeight;
  }

  function scheduleSync() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(syncToolbar);
  }

  function insertDraft(draft) {
    if (composing || !isEligible(editor)) return;
    const field = editor;
    if (field instanceof HTMLTextAreaElement) {
      const updated = createSceneDraft(field.value, draft);
      if (field.maxLength >= 0 && updated.text.length > field.maxLength) {
        field.focus();
        return;
      }
      // Use the native setter so a controlled input sees the following input event.
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(field, updated.text);
      field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: draft }));
      if (field.isConnected) {
        field.focus();
        field.setSelectionRange(updated.start, updated.end);
      }
      return;
    }

    const added = createSceneDraft(field.innerText, draft).text.slice(field.innerText.length);
    field.focus();
    const range = document.createRange();
    range.selectNodeContents(field);
    range.collapse(false);
    const selection = document.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
    // Chromium's editing command preserves the existing editable nodes and emits an input event.
    document.execCommand("insertText", false, added);
  }

  document.body.append(toolbar);
  new MutationObserver((records) => {
    if (records.some(({ target }) => !toolbar.contains(target))) scheduleSync();
  }).observe(document.body, { childList: true, subtree: true, attributes: true,
    attributeFilter: ["class", "hidden", "style", "disabled", "readonly", "aria-disabled", "aria-label", "placeholder", "contenteditable"]
  });
  document.addEventListener("focusin", scheduleSync);
  document.addEventListener("input", scheduleSync);
  document.addEventListener("compositionstart", (event) => { if (event.target === editor) composing = true; });
  document.addEventListener("compositionend", (event) => { if (event.target === editor) composing = false; });
  window.addEventListener("resize", scheduleSync);
  window.addEventListener("scroll", scheduleSync, { capture: true, passive: true });
  window.addEventListener("popstate", scheduleSync);
  syncToolbar();
})();
