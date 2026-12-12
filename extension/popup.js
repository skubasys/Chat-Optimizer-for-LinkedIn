const DEFAULTS = {
  enabled: true,
  hideAd: false,
  eggFound: false,
  fillWidth: false,
  hideChat: false,
  hideChatScope: "messaging",
  skipLatest: false,
  saveDrafts: false,
};

const switches = document.querySelectorAll('input[type="checkbox"]');
const radios = document.querySelectorAll('input[name="hideChatScope"]');
const scope = document.getElementById("scope");
const hideChat = document.getElementById("hideChat");
const enabled = document.getElementById("enabled");
const hideAd = document.getElementById("hideAd");
const eggRow = document.getElementById("eggRow");

// Choices that only matter while another switch is on are dimmed otherwise.
function dim() {
  scope.disabled = !hideChat.checked;
  hideAd.disabled = !enabled.checked;
}

chrome.storage.local.get(DEFAULTS, (settings) => {
  switches.forEach((input) => (input.checked = settings[input.id]));
  radios.forEach((input) => (input.checked = input.value === settings.hideChatScope));
  eggRow.hidden = !settings.eggFound;
  dim();
});

switches.forEach((input) => {
  input.addEventListener("change", () => {
    chrome.storage.local.set({ [input.id]: input.checked });
    dim();
  });
});

radios.forEach((input) => {
  input.addEventListener("change", () => {
    chrome.storage.local.set({ hideChatScope: input.value });
  });
});

const reportStatus = document.getElementById("reportStatus");
document.getElementById("report").addEventListener("click", async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const report = await chrome.tabs.sendMessage(tab.id, "draft-report");
    if (!report) throw new Error("no reply box");
    await navigator.clipboard.writeText(report);
    reportStatus.textContent = "Copied. Paste it into the chat.";
  } catch {
    reportStatus.textContent = "Open a LinkedIn conversation, refresh the tab, and try again.";
  }
});

// A small surprise: the Konami code (up up down down left right left right B A) unlocks
// the advanced "Hide side panel completely" switch. The first time, a short firework
// show plays on the LinkedIn page (see egg.js).
const CODE = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
let typed = [];
document.addEventListener("keydown", (event) => {
  typed.push(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  typed = typed.slice(-CODE.length);
  const onTrack = CODE.slice(0, typed.length).join() === typed.join();
  // Don't let the arrow keys change a focused radio button while the code is typed.
  if (onTrack && event.key.startsWith("Arrow") && event.target.type === "radio") event.preventDefault();
  if (typed.join() !== CODE.join()) return;
  typed = [];
  chrome.storage.local.get({ eggFound: false }, ({ eggFound }) => {
    eggRow.hidden = false;
    if (!eggFound) chrome.storage.local.set({ eggFound: true, eggPending: true });
  });
});
