// Keeps unsent message text for each conversation on the messaging page and
// highlights conversations that have a draft. Stored only in this browser.
(() => {
  const EDITOR = "#messaging .msg-form__contenteditable";
  const SEND = ".msg-form__send-button, .msg-form__send-btn, button[type='submit']";
  // Several spellings, because LinkedIn's class names differ between layouts.
  const HEADER_NAME = [
    ".msg-entity-lockup__entity-title",
    ".msg-thread__link-to-profile",
    ".msg-title-bar h2",
  ];
  const HEADER_LINK = "a.msg-thread__link-to-profile[href], .msg-title-bar a[href*='/in/']";
  const LIST_ITEM = "#messaging li.msg-conversation-listitem, #messaging .msg-conversations-container__conversations-list > li";
  const LIST_NAME = ".msg-conversation-listitem__participant-names, .msg-conversation-card__participant-names";
  const SNIPPET = "[class*='message-snippet']";
  const SNIPPET_TEXT = ".msg-conversation-card__message-snippet, .msg-conversation-listitem__message-snippet";

  const DRAFT = MSR.attr("draft"); // names made up on each page load, see shared.js
  const PREVIEW = MSR.attr("preview");
  const SETTLE_MS = 500; // wait for a newly opened conversation to finish loading
  const WATCH_MS = 10000; // LinkedIn may blank the box again while still loading

  let enabled = false;
  let current = null; // { editor, id, name, since, typed, touched, loading }
  let restored = null; // { editor, id, text } last draft we put back
  let sending = null; // { id, at } set when the user presses Send
  let writing = false; // true while we are the ones changing the box
  let draftTexts = new Map(); // name in the list -> saved drafts, newest first

  const alive = () => Boolean(chrome.runtime?.id);
  const clean = (text) => (text ?? "").replace(/\s+/g, " ").trim();

  function paths() {
    const list = [location.pathname];
    try {
      list.push(window.top.location.pathname);
    } catch {
      // Embedded in another site: only this frame's address is available.
    }
    return list;
  }

  // Looks in the chat pane around the reply box, never in the conversation list.
  function inPane(editor, selector) {
    for (let node = editor.parentElement; node; node = node.parentElement) {
      const found = [...node.querySelectorAll(selector)].find(
        (element) => !element.closest("li.msg-conversation-listitem")
      );
      if (found) return found;
      if (node.id === "messaging") break;
    }
    return null;
  }

  function headerName(editor) {
    for (const selector of HEADER_NAME) {
      const element = inPane(editor, selector);
      // Use the first line only: status text such as "Active now" can follow it.
      const name = clean(element?.innerText?.trim().split("\n")[0]);
      if (name) return name;
    }
    return "";
  }

  // The thread in the address bar, or failing that the profile linked above the chat.
  function conversationId(editor) {
    for (const path of paths()) {
      const match = path.match(/^\/messaging\/thread\/([^/]+)/);
      // "new" is shared by every unsent new conversation, and "null" is the empty
      // page from "Don't open latest chat", so never save under either.
      if (match) return match[1] === "new" || match[1] === "null" ? null : match[1];
    }
    const link = inPane(editor, HEADER_LINK);
    return link ? `profile:${new URL(link.href).pathname}` : null;
  }

  function readText(editor) {
    const read = (node) => {
      if (node.nodeType === Node.TEXT_NODE) return node.data;
      if (node.nodeName === "BR") return node.nextSibling ? "\n" : "";
      return [...node.childNodes].map(read).join("");
    };
    const lines = [];
    let loose = null; // text that isn't wrapped in a paragraph
    for (const node of editor.childNodes) {
      if (node.nodeName === "P" || node.nodeName === "DIV") {
        if (loose !== null) lines.push(loose);
        loose = null;
        lines.push(read(node));
      } else {
        loose = (loose ?? "") + read(node);
      }
    }
    if (loose !== null) lines.push(loose);
    const text = lines.join("\n").replace(/ /g, " ");
    return text.trim() ? text : "";
  }

  function replaceContent(editor, text) {
    const paragraphs = text.split("\n").map((line) => {
      const paragraph = document.createElement("p");
      paragraph.append(line || document.createElement("br"));
      return paragraph;
    });
    editor.replaceChildren(...paragraphs);
    editor.dispatchEvent(
      new InputEvent("input", { bubbles: true, inputType: "insertText" })
    );
  }

  // Types the draft in the way a keyboard would, so LinkedIn registers it too.
  function typeInto(editor, text) {
    const active = document.activeElement;
    const busyElsewhere =
      active && active !== editor &&
      (active.isContentEditable || /^(INPUT|TEXTAREA)$/.test(active.tagName));
    writing = true;
    try {
      if (!busyElsewhere) {
        editor.focus({ preventScroll: true });
        if (document.activeElement === editor) {
          getSelection().selectAllChildren(editor);
          text.split("\n").forEach((line, index) => {
            if (index) document.execCommand("insertParagraph");
            if (line) document.execCommand("insertText", false, line);
          });
        }
      }
      if (readText(editor) !== text) replaceContent(editor, text);
    } finally {
      writing = false;
    }
  }

  const save = (id, text, name) =>
    alive() && chrome.storage.local.set({ [`draft:${id}`]: { text, name, at: Date.now() } });
  const forget = (id) => alive() && chrome.storage.local.remove(`draft:${id}`);

  function restore(state) {
    if (state.loading) return;
    state.loading = true;
    chrome.storage.local.get(`draft:${state.id}`, (saved) => {
      state.loading = false;
      const draft = saved[`draft:${state.id}`];
      const { editor, id } = state;
      if (!draft?.text || !enabled || current !== state || state.touched) return;
      if (conversationId(editor) !== id || readText(editor)) return; // never overwrite
      // A different name above the chat means the page hasn't caught up yet.
      const name = headerName(editor);
      if (draft.name && name && draft.name !== name) return;
      typeInto(editor, draft.text);
      restored = { editor, id, text: readText(editor) };
    });
  }

  // The draft is shown with CSS from an attribute, so no elements are added to
  // LinkedIn's list.
  function showPreview(snippetBox, text) {
    if (!snippetBox) return;
    if (text) {
      if (snippetBox.getAttribute(PREVIEW) !== text) {
        snippetBox.setAttribute(PREVIEW, text);
      }
    } else {
      snippetBox.removeAttribute(PREVIEW);
    }
  }

  function highlight() {
    const items = [...document.querySelectorAll(LIST_ITEM)];
    const names = items.map((item) => clean(item.querySelector(LIST_NAME)?.textContent));
    items.forEach((item, index) => {
      const snippet = item.querySelector(SNIPPET_TEXT) ?? item.querySelector(SNIPPET);
      // LinkedIn itself shows the preview in italics when it knows of a draft.
      const italic =
        snippet &&
        (snippet.querySelector("em, i") || getComputedStyle(snippet).fontStyle === "italic");
      const name = names[index];
      const texts = (enabled && draftTexts.get(name)) || [];
      item.toggleAttribute(DRAFT, Boolean(enabled && (italic || texts.length)));
      // The list has no thread ids, so with two same-named chats we can't tell which is which.
      const unique = texts.length === 1 && names.indexOf(name) === names.lastIndexOf(name);
      showPreview(snippet?.parentElement, unique ? texts[0] : "");
    });
    if (!document.getElementById(MSR.draftStyle) && document.documentElement) {
      const style = document.createElement("style");
      style.id = MSR.draftStyle;
      style.textContent = `
        li[${DRAFT}] { background-color: rgba(232, 150, 60, 0.06) !important;
          box-shadow: inset 3px 0 0 rgba(232, 150, 60, 0.45) !important; }
        li[${DRAFT}] [${PREVIEW}] { min-width: 0; }
        li[${DRAFT}] [${PREVIEW}]::after {
          content: "Draft: " attr(${PREVIEW});
          display: block; max-width: 100%; margin-top: 2px;
          overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
          font-size: 1.4rem; line-height: 1.4; font-weight: 400; font-style: italic;
          color: #9a6a2f; }
        /* The extra line needs room: let the boxes around it grow instead of
           clipping it or letting the next conversation cover it. */
        li[${DRAFT}]:has([${PREVIEW}]), li[${DRAFT}] :has([${PREVIEW}]) {
          height: auto !important; max-height: none !important; }`;
      document.documentElement.appendChild(style);
    }
  }

  function check() {
    if (!alive()) {
      clearInterval(timer);
      enabled = false;
      highlight();
      return;
    }
    highlight();
    if (!enabled) return;
    const editor = document.querySelector(EDITOR);
    if (!editor) {
      current = null;
      return;
    }
    const id = conversationId(editor);
    const name = headerName(editor);

    // Handle "message sent" first, before a redrawn box can be refilled.
    if (sending) {
      if (sending.id === id && !readText(editor)) {
        forget(id);
        sending = null;
      } else if (Date.now() - sending.at > 5000) {
        sending = null;
      }
    }

    if (!current || current.editor !== editor || current.id !== id || current.name !== name) {
      const sameChat = current?.id === id;
      current = { editor, id, name, since: Date.now(), typed: false, touched: false, loading: false };
      // If LinkedIn carried a restored draft over to another chat, take it back out.
      if (restored && !sameChat) {
        if (restored.editor === editor && restored.id !== id && readText(editor) === restored.text) {
          writing = true;
          replaceContent(editor, "");
          writing = false;
        }
        restored = null;
      }
      return;
    }

    const age = Date.now() - current.since;
    if (id && !current.touched && age >= SETTLE_MS && age <= WATCH_MS && !readText(editor)) {
      restore(current);
    }
  }

  const editorAt = (target) => target.closest?.(EDITOR) ?? null;

  function noteSend(editor) {
    if (!enabled || !editor) return;
    const id = conversationId(editor);
    if (!id) return;
    sending = { id, at: Date.now() };
    if (current) current.touched = true;
  }

  // Save once more as the user is about to leave the box.
  function saveBeforeLeaving() {
    if (!enabled || writing || !current?.typed || !current.editor.isConnected) return;
    const { editor, id, name } = current;
    const text = readText(editor);
    if (text && id && conversationId(editor) === id && headerName(editor) === name) {
      save(id, text, name);
    }
  }

  document.addEventListener("input", (event) => {
    const editor = editorAt(event.target);
    if (!enabled || writing || !editor || !event.isTrusted) return;
    check();
    sending = null;
    const id = conversationId(editor);
    if (!id || !current) return;
    const text = readText(editor);
    current.touched = true;
    if (text) {
      current.typed = true;
      save(id, text, headerName(editor));
    } else if (document.activeElement === editor) {
      forget(id); // the user erased it
    }
  }, true);

  // If the box is blank when the user clicks into it, put the draft back.
  document.addEventListener("focusin", (event) => {
    const editor = editorAt(event.target);
    if (!enabled || writing || !editor) return;
    setTimeout(() => {
      if (current?.editor === editor && current.id && !current.touched && !readText(editor)) {
        restore(current);
      }
    }, 150);
  }, true);

  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest?.(".msg-form")) sending = null;
    saveBeforeLeaving();
  }, true);

  document.addEventListener("focusout", saveBeforeLeaving, true);
  window.addEventListener("pagehide", saveBeforeLeaving);

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.(SEND);
    noteSend(button?.closest(".msg-form, form")?.querySelector(".msg-form__contenteditable"));
  }, true);

  document.addEventListener("submit", (event) => {
    noteSend(event.target.querySelector?.(".msg-form__contenteditable"));
  }, true);

  document.addEventListener("keydown", (event) => {
    // Covers "press Enter to send". If Enter only adds a line, the input event cancels this.
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      noteSend(editorAt(event.target));
    }
  }, true);

  // "Copy draft report" in the popup: page structure only, no names or message text.
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message !== "draft-report") return;
    const editor = document.querySelector(".msg-form__contenteditable");
    if (!editor) return; // another frame has the reply box
    const classes = (root, selector) =>
      [...new Set([...root.querySelectorAll(selector)].flatMap((e) => [...e.classList]))]
        .filter((name) => name.startsWith("msg-"))
        .join(" ");
    const items = document.querySelectorAll(LIST_ITEM);
    chrome.storage.local.get(null, (all) => {
      sendResponse([
        `version: ${chrome.runtime.getManifest().version_name}`,
        `frame: ${window === window.top ? "main page" : "iframe"}`,
        `address: ${paths().map((p) => p.replace(/(thread\/)[^/]+/, "$1<id>").replace(/(\/in\/)[^/]+/, "$1<id>")).join(" | ")}`,
        `drafts switch: ${enabled}`,
        `reply box inside #messaging: ${Boolean(document.querySelector(EDITOR))}`,
        `conversation id found: ${Boolean(conversationId(editor))}`,
        `name above chat found: ${Boolean(headerName(editor))}`,
        `send button found: ${Boolean(editor.closest(".msg-form, form")?.querySelector(SEND))}`,
        `conversations listed: ${items.length}, with names: ${[...items].filter((i) => i.querySelector(LIST_NAME)).length}`,
        `saved drafts: ${Object.keys(all).filter((k) => k.startsWith("draft:")).length}`,
        `chat classes: ${classes(editor.closest("#messaging") ?? document, "h1, h2, h3, header, header *, form, form [contenteditable], button[type=submit]")}`,
        `list classes: ${items[0] ? classes(items[0], "*") : ""}`,
      ].join("\n"));
    });
    return true; // the answer is sent asynchronously
  });

  function loadNames() {
    chrome.storage.local.get(null, (all) => {
      const drafts = Object.entries(all)
        .filter(([key, draft]) => key.startsWith("draft:") && draft?.name && draft.text)
        .map(([, draft]) => draft)
        .sort((a, b) => b.at - a.at);
      draftTexts = new Map();
      for (const draft of drafts) {
        const list = draftTexts.get(draft.name) ?? [];
        list.push(clean(draft.text).slice(0, 200));
        draftTexts.set(draft.name, list);
      }
    });
  }

  const timer = setInterval(check, 250);

  chrome.storage.local.get({ saveDrafts: false }, (saved) => {
    enabled = saved.saveDrafts;
    loadNames();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.saveDrafts) {
      enabled = changes.saveDrafts.newValue;
      current = restored = sending = null;
    }
    if (Object.keys(changes).some((key) => key.startsWith("draft:"))) loadNames();
  });
})();
