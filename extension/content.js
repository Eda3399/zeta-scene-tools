(() => {
  const { origin, pathname, ancestorOrigins } = location;
  const embeddedChat = isZetaChatFrame(origin, pathname, ancestorOrigins?.[0]);
  if (!embeddedChat && !/\/(?:rooms?|chats?|talks?|conversations?|play)(?:\/|$)/i.test(pathname)) return;
  if (origin === "https://frame.pingpong.ai" && !embeddedChat) return;

  const editorSelector = "textarea[name='message'], textarea[aria-label='내용 입력하기'], textarea[placeholder='내용 입력하기']";
  let editor;
  let composing = false;
  let pending = false;

  const toolbar = document.createElement("div");
  toolbar.className = "zeta-scene-tools";
  toolbar.hidden = true;

  const panel = document.createElement("div");
  panel.id = "zeta-format-panel";
  panel.className = "zeta-format-panel";
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "채팅 서식");
  panel.hidden = true;

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "zeta-format-toggle";
  toggle.textContent = "서식";
  toggle.setAttribute("aria-controls", panel.id);
  toggle.setAttribute("aria-expanded", "false");

  const status = document.createElement("p");
  status.className = "zeta-format-status";
  status.setAttribute("aria-live", "polite");
  status.textContent = "선택한 문장에 서식을 적용합니다.";
  panel.append(status);

  for (const { label, formats } of zetaFormatGroups) {
    const group = document.createElement("div");
    group.className = "zeta-format-group";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);

    const heading = document.createElement("p");
    heading.textContent = label;
    group.append(heading);

    for (const format of formats) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "zeta-format-option";
      const symbol = document.createElement("code");
      symbol.textContent = format.symbol;
      symbol.setAttribute("aria-hidden", "true");
      const name = document.createElement("span");
      name.textContent = format.label;
      button.append(symbol, name);
      button.addEventListener("click", () => formatSelection(format));
      group.append(button);
    }
    panel.append(group);
  }
  toolbar.append(toggle, panel);
  document.body.append(toolbar);

  function isEligible(field) {
    return field instanceof HTMLTextAreaElement && field.getClientRects().length > 0
      && !field.closest("dialog, [role='dialog']") && !field.matches(":disabled, [readonly], [aria-disabled='true']");
  }

  function setPanelOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) {
      status.textContent = "선택한 문장에 서식을 적용합니다.";
      panel.scrollTop = 0;
      positionToolbar();
    }
  }

  function positionToolbar() {
    if (!editor) return;
    const bounds = editor.getBoundingClientRect();
    const left = Math.min(bounds.right - toolbar.offsetWidth, innerWidth - toolbar.offsetWidth - 8);
    const top = Math.max(8, bounds.top - toggle.offsetHeight - 8);
    const anchorLeft = Math.max(8, left);
    toolbar.style.left = anchorLeft + "px";
    toolbar.style.top = top + "px";
    panel.style.maxHeight = Math.max(0, top - 14) + "px";
    if (!panel.hidden) {
      const right = anchorLeft + toolbar.offsetWidth;
      panel.style.right = Math.min(0, right - panel.offsetWidth - 8) + "px";
    }
  }

  function syncToolbar() {
    pending = false;
    const next = Array.from(document.querySelectorAll(editorSelector)).find(isEligible);
    if (next !== editor) {
      editor = next;
      composing = false;
      setPanelOpen(false);
    }
    toolbar.hidden = !editor;
    if (!editor) return;
    const bounds = editor.getBoundingClientRect();
    toolbar.hidden = bounds.bottom <= 0 || bounds.top >= innerHeight;
    if (toolbar.hidden) setPanelOpen(false);
    else positionToolbar();
  }

  function scheduleSync() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(syncToolbar);
  }

  function formatSelection(format) {
    if (!isEligible(editor)) return;
    if (composing) {
      status.textContent = "한글 입력을 마친 뒤 서식을 적용해 주세요.";
      return;
    }

    const field = editor;
    const formatted = applyZetaFormat(field.value, field.selectionStart, field.selectionEnd, format);
    if (!formatted) {
      status.textContent = "꾸밀 문장을 입력창에서 먼저 선택해 주세요.";
      return;
    }
    if (field.maxLength >= 0 && formatted.value.length > field.maxLength) {
      status.textContent = "입력 길이 제한을 넘었습니다.";
      return;
    }

    if (formatted.value !== field.value) {
      // The native setter and input event also update React-controlled textareas.
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(field, formatted.value);
      field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText" }));
    }
    setPanelOpen(false);
    if (field.isConnected) {
      field.focus({ preventScroll: true });
      field.setSelectionRange(formatted.start, formatted.end);
    }
  }

  // Clicking either button keeps the textarea selection available for formatting.
  toolbar.addEventListener("mousedown", (event) => {
    if (event.button === 0 && event.target.closest("button")) event.preventDefault();
  });
  toggle.addEventListener("click", (event) => {
    const open = panel.hidden;
    setPanelOpen(open);
    if (open && document.activeElement !== editor) {
      // Keep pointer and accessibility activation inside the chat iframe so Escape works.
      const focusTarget = event.detail === 0 ? panel.querySelector("button") : toggle;
      focusTarget?.focus({ preventScroll: true });
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (!toolbar.contains(event.target) && !panel.hidden) setPanelOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || panel.hidden) return;
    if (toolbar.contains(document.activeElement)) toggle.focus();
    setPanelOpen(false);
  });
  document.addEventListener("compositionstart", (event) => { if (event.target === editor) composing = true; });
  document.addEventListener("compositionend", (event) => { if (event.target === editor) composing = false; });

  new MutationObserver((records) => {
    if (records.some(({ target }) => !toolbar.contains(target))) scheduleSync();
  }).observe(document.body, { childList: true, subtree: true, attributes: true,
    attributeFilter: ["class", "hidden", "style", "disabled", "readonly", "aria-disabled", "aria-label", "name", "placeholder"]
  });
  document.addEventListener("focusin", scheduleSync);
  document.addEventListener("input", scheduleSync);
  window.addEventListener("resize", scheduleSync);
  window.addEventListener("scroll", scheduleSync, { capture: true, passive: true });
  window.addEventListener("popstate", scheduleSync);
  syncToolbar();
})();
