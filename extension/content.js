// Runs in every LinkedIn frame. When you browse within LinkedIn, some pages are
// drawn inside a same-origin iframe (/preload/) and the floating chat can live in
// a shadow root (#interop-outlet), so looking only at the main page isn't enough.
(() => {
  // "enabled" is the "Wider messaging" switch (name kept so v1.0 settings carry over).
  const DEFAULTS = {
    enabled: true,
    hideAd: false, // advanced, unlocked in the popup: remove the sidebar's ad card too
    adPos: null, // { x, y } of the ad card after the user dragged it
    fillWidth: false,
    hideChat: false,
    hideChatScope: "messaging", // or "everywhere"
    skipLatest: false, // Messaging button doesn't open the newest conversation
  };

  const SIDEBAR = "#messaging aside.scaffold-layout__aside";
  const AD_CONTENT = ".ad-banner-container, iframe[data-ad-banner]";
  const FLOATING_CHAT = "#msg-overlay, aside.msg-overlay-container";
  const STYLE_ID = MSR.style;
  const DRAGGING = MSR.attr("dragging");
  const HANDLE = 20; // height in px of the bar used to drag the ad card
  const AD_WIDTH = 300;
  const AD_TOP = 56; // the card stays below LinkedIn's top bar
  const AD_EDGE = 16;
  const EMPTY_PAGE = "/messaging/thread/new/"; // the "New message" screen: no conversation is opened
  const NAV_REGION = "header, nav, [role='banner'], [role='navigation'], #global-nav, .global-nav";

  // Class renames. #messaging only exists on the messaging page.
  const SWAPS = [
    {
      setting: "enabled",
      selector: "#messaging .scaffold-layout__content",
      from: "scaffold-layout__content--list-detail-aside",
      to: "scaffold-layout__content--list-detail",
      mark: MSR.attr("columns"),
    },
    {
      setting: "fillWidth",
      selector: "#messaging .scaffold-layout__inner.scaffold-layout-container",
      from: "scaffold-layout-container--reflow",
      to: "scaffold-layout-container--reflow-1",
      mark: MSR.attr("width"),
    },
  ];

  let settings = null; // nothing changes until the saved settings are read
  let timer = null;
  let drag = null; // { box, id, dx, dy } while the ad card is being moved
  let adHeight = 280; // measured from the real card
  const roots = new Set(); // this frame's document plus any shadow roots in it

  const observer = new MutationObserver(scheduleUpdate);

  function watch(root) {
    if (roots.has(root)) return;
    roots.add(root);
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "id"],
    });
  }

  function findShadowRoots(root) {
    for (const element of root.querySelectorAll("*")) {
      if (!element.shadowRoot) continue;
      watch(element.shadowRoot);
      findShadowRoots(element.shadowRoot);
    }
  }

  // The address bar belongs to the top window, even when we run inside an iframe.
  function topPath() {
    try {
      return window.top.location.pathname;
    } catch {
      return location.pathname; // embedded in another site
    }
  }

  const isMessagingPage = () => /^\/messaging(\/|$)/.test(topPath());
  const isEmptyPage = () => /^\/messaging\/thread\/new\/?$/.test(topPath());

  // Where the ad card sits: the saved spot, or the top right corner. Always
  // completely inside the window and below the top bar, so it can't be pushed out of view.
  function adPlace() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const pos = settings.adPos ?? { x: width - AD_WIDTH - AD_EDGE, y: 68 };
    return {
      x: Math.max(0, Math.min(pos.x, width - AD_WIDTH)),
      y: Math.max(AD_TOP, Math.min(pos.y, height - adHeight)),
    };
  }

  // The sidebar's ad, kept visible as a small card the user can drag around.
  // Only the card's frame is styled; the ad itself is left alone.
  function adCardRules() {
    const { x, y } = adPlace();
    return `
      ${SIDEBAR}:not(:has(${AD_CONTENT})) { display: none !important; }
      ${SIDEBAR} {
        position: fixed !important; z-index: 200 !important; left: ${x}px; top: ${y}px; right: auto;
        width: ${AD_WIDTH}px !important; min-width: 0 !important; margin: 0 !important; padding: 0 !important;
        background: transparent !important; border-radius: 8px;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3); }
      ${SIDEBAR}::before {
        content: "Drag to move \\00B7  double-click to reset";
        display: block; box-sizing: border-box; height: ${HANDLE}px; padding: 0 10px;
        font: 11px/${HANDLE}px system-ui, sans-serif; color: #fff;
        background: rgba(40, 44, 48, 0.88); border-radius: 8px 8px 0 0;
        cursor: grab; user-select: none; touch-action: none; }
      ${SIDEBAR}[${DRAGGING}]::before { cursor: grabbing; }
      ${SIDEBAR}[${DRAGGING}] iframe { pointer-events: none !important; }
      ${SIDEBAR} footer { display: none !important; }`;
  }

  // A one-line note above the "New message" screen when "Don't open latest chat"
  // sent the user there. Nothing on the page is hidden.
  function hintRules() {
    const pane = ["#messaging .scaffold-layout__detail", "#messaging .msg__detail"];
    return `
      ${pane.map((p) => `${p}::before`).join(", ")} {
        content: "No conversation was opened because \\201C Don\\2019 t open latest chat\\201D  is switched on. Pick one from the list, or start a new message below.";
        display: block; padding: 8px 16px; font: 13px/1.4 system-ui, sans-serif; opacity: 0.75;
        border-bottom: 1px solid rgba(128, 128, 128, 0.25); }`;
  }

  function hidingRules() {
    const hidden = [];
    let extra = "";
    if (settings.enabled) {
      if (settings.hideAd) hidden.push(SIDEBAR);
      else extra += adCardRules();
    }
    const chatInScope =
      settings.hideChatScope === "everywhere" || isMessagingPage();
    if (settings.hideChat && chatInScope) hidden.push(FLOATING_CHAT);
    if (settings.skipLatest && isEmptyPage()) extra += hintRules();
    const hiding = hidden.length
      ? `${hidden.join(", ")} { display: none !important; }`
      : "";
    return hiding + extra;
  }

  // Hiding uses a style rule, so it takes effect the moment LinkedIn draws
  // (or redraws) a matching element.
  function applyStyle(root, css) {
    const parent = root === document ? document.documentElement : root;
    if (!parent) return;
    let style = root.querySelector(`#${STYLE_ID}`);
    if (!style) {
      if (!css) return;
      style = document.createElement("style");
      style.id = STYLE_ID;
      parent.appendChild(style);
    }
    if (style.textContent !== css) style.textContent = css;
  }

  function applySwap(root, { setting, selector, from, to, mark }) {
    const on = settings[setting];
    // Restore the original class if switched off, or if LinkedIn reused the element.
    root.querySelectorAll(`[${mark}]`).forEach((element) => {
      if (on && element.matches(selector)) return;
      element.classList.replace(to, from);
      element.removeAttribute(mark);
    });
    if (!on) return;
    root.querySelectorAll(`${selector}.${from}`).forEach((element) => {
      element.classList.replace(from, to);
      element.setAttribute(mark, "");
    });
  }

  function refreshStyle() {
    const css = hidingRules();
    for (const root of roots) applyStyle(root, css);
  }

  function update() {
    clearTimeout(timer);
    timer = null;
    if (!settings) return;

    // If the extension was reloaded or removed, undo everything and stop.
    if (!chrome.runtime?.id) {
      settings = {};
      observer.disconnect();
      clearInterval(heartbeat);
    }

    const interop = document.getElementById("interop-outlet")?.shadowRoot;
    if (interop) watch(interop);

    // The card's real height (ads come in different sizes) keeps it fully on screen.
    const card = document.querySelector(SIDEBAR);
    if (card?.checkVisibility?.() && getComputedStyle(card).position === "fixed") {
      const height = Math.round(card.getBoundingClientRect().height);
      if (height > HANDLE * 2) adHeight = height;
    }

    const css = hidingRules();
    for (const root of roots) {
      if (root !== document && !root.host.isConnected) {
        roots.delete(root);
        continue;
      }
      applyStyle(root, css);
      SWAPS.forEach((swap) => applySwap(root, swap));
    }
  }

  // A short delay groups LinkedIn's bursts of changes. A timer (unlike an
  // animation frame) also runs inside hidden iframes.
  function scheduleUpdate() {
    if (timer === null) timer = setTimeout(update, 30);
  }

  window.addEventListener("resize", scheduleUpdate);

  // --- Moving the ad card: grab the bar at its top. ---
  const alive = () => Boolean(chrome.runtime?.id);

  function handleAt(event) {
    if (!alive() || !settings?.enabled || settings.hideAd) return null;
    const box = event.target;
    if (event.button !== 0 || !(box instanceof Element) || !box.matches(SIDEBAR)) return null;
    return event.clientY - box.getBoundingClientRect().top <= HANDLE ? box : null;
  }

  document.addEventListener("pointerdown", (event) => {
    const box = handleAt(event);
    if (!box) return;
    const rect = box.getBoundingClientRect();
    drag = { box, id: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    box.setAttribute(DRAGGING, "");
    try {
      box.setPointerCapture(event.pointerId);
    } catch {
      // The drag still works while the pointer stays over the page.
    }
    event.preventDefault();
  }, true);

  document.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id || !alive()) return;
    settings.adPos = {
      x: Math.round(event.clientX - drag.dx),
      y: Math.round(event.clientY - drag.dy),
    };
    refreshStyle(); // draws it clamped to the window
  }, true);

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const rect = drag.box.getBoundingClientRect();
    drag.box.removeAttribute(DRAGGING);
    drag = null;
    if (!alive()) return;
    settings.adPos = { x: Math.round(rect.left), y: Math.round(rect.top) }; // where it ended up
    chrome.storage.local.set({ adPos: settings.adPos });
  }
  document.addEventListener("pointerup", endDrag, true);
  document.addEventListener("pointercancel", endDrag, true);

  document.addEventListener("dblclick", (event) => {
    if (!handleAt(event)) return;
    settings.adPos = null;
    refreshStyle();
    chrome.storage.local.set({ adPos: null });
  }, true);

  // --- "Don't open latest chat": the Messaging button in the top bar. ---
  function goTo(path) {
    try {
      window.top.location.assign(path);
    } catch {
      location.assign(path);
    }
  }

  // The button is a link on some pages and a plain button on others.
  function isMessagingButton(target) {
    const control = target.closest?.("a[href], button");
    if (!control) return false;
    if (control.tagName === "A") {
      let url;
      try {
        url = new URL(control.href, location.href);
      } catch {
        return false;
      }
      return (
        /(^|\.)linkedin\.com$/.test(url.hostname) &&
        /^\/messaging\/?$/.test(url.pathname) &&
        Boolean(control.closest(NAV_REGION))
      );
    }
    const label = control.getAttribute("aria-label") ?? "";
    const icon = control.querySelector("svg[id^='message-'][id$='-medium'], svg[data-test-icon^='messages-']");
    if (!/^Messaging\b/i.test(label) && !icon) return false;
    // In the top bar. The floating chat's own "Messaging" header sits at the bottom.
    return Boolean(control.closest(NAV_REGION)) || control.getBoundingClientRect().bottom <= 90;
  }

  window.addEventListener("click", (event) => {
    if (!alive() || !settings?.skipLatest || !event.isTrusted) return;
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element) || !isMessagingButton(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!isEmptyPage()) goTo(EMPTY_PAGE);
  }, true);

  // Opening linkedin.com/messaging/ directly (or in a new tab) also lands on the
  // "New message" screen. Only the top window, and only once per page load.
  function skipLatestOnLoad() {
    if (window !== window.top || !settings.skipLatest) return;
    if (/^\/messaging\/?$/.test(location.pathname)) {
      location.replace(EMPTY_PAGE + location.search);
    }
  }

  watch(document);

  // Safety net for changes that don't announce themselves, such as a newly
  // created shadow root or an address change in the top window.
  const heartbeat = setInterval(() => {
    findShadowRoots(document);
    update();
  }, 1000);

  chrome.storage.local.get(DEFAULTS, (saved) => {
    settings = saved;
    skipLatestOnLoad();
    findShadowRoots(document);
    update();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !settings) return;
    const changed = Object.keys(changes).filter((key) => key in DEFAULTS);
    if (!changed.length) return; // e.g. a draft being saved
    for (const key of changed) settings[key] = changes[key].newValue;
    update();
  });
})();
