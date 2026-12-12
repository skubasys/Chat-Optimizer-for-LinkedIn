<div align="center">

  <img src="extension/icons/icon128.png" alt="The extension logo" width="128">

  # Chat Optimizer for LinkedIn
<p align="center">
  <a href="https://github.com/skubasys/Chat-Optimizer-for-LinkedIn/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/skubasys/Chat-Optimizer-for-LinkedIn?style=flat-square&color=3D5AC4"></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/skubasys/Chat-Optimizer-for-LinkedIn?style=flat-square&color=3D5AC4"></a>
  <a href="https://github.com/skubasys/Chat-Optimizer-for-LinkedIn/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/skubasys/Chat-Optimizer-for-LinkedIn/total?style=flat-square&color=3D5AC4"></a>
  <a href="https://github.com/skubasys/Chat-Optimizer-for-LinkedIn/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/skubasys/Chat-Optimizer-for-LinkedIn?style=flat-square&color=3D5AC4"></a>
  <img alt="Manifest V3" src="https://img.shields.io/badge/manifest-v3-3D5AC4?style=flat-square">
  <img alt="Chromium browsers" src="https://img.shields.io/badge/browser-Chrome%20%2F%20Chromium-3D5AC4?style=flat-square">
  <img alt="No data collected" src="https://img.shields.io/badge/data%20collected-none-3D5AC4?style=flat-square">
</p>


> **Ever noticed how narrow LinkedIn's messages are, with half the screen wasted?**
> I did. All the time.

So here's the fix. Try this extension once and I bet you won't go back.

**It also solves the drafts problem.** Switch to another chat or tab, or even close your browser. When you come back, your unsent messages are waiting in their conversations.

A free browser extension for Chrome, Edge, Opera, Opera GX and other Chromium browsers that makes LinkedIn's messaging page easier to use. It only changes how the page looks and works on your own screen, and nothing is sent anywhere.

<img src="docs/popup.png" alt="The extension popup with its switches" width="300">
</div>

## ✨ Features

Each feature is a switch in the popup. All are optional.

### Wider messaging

Removes the right-hand column so the conversation list and chat get the space. The sidebar's ad stays visible as a small card you can drag anywhere (double-click its top bar to reset the position).

<p align="center">
<img src="docs/wider.png" alt="Wider messaging with the ad card" width="700">
</p>

### Fill width, extra wide

Stretches the messaging area across the whole window.

<p align="center">
<img src="docs/ultrawide.png" alt="Messaging stretched across an ultrawide window" width="700">
</p>

### Hide floating messages

Hides the chat overlay at the bottom right, either on the messaging page only or everywhere.

<p align="center">
<img src="docs/no-floating-messages.png" alt="Messaging page with the floating chat overlay hidden" width="700">
</p>

### Don't open latest chat

The top-bar Messaging button opens the empty "New message" screen instead of the most recent conversation, so you don't open (and mark as read) a chat by accident.

<p align="center">
<img src="docs/new-message.png" alt="The New message screen opened from the Messaging button" width="700">
</p>

### Save message drafts

Keeps unsent text for each conversation, puts it back when you return, and shows a "Draft:" line under that conversation in the list.

<p align="center">
<img src="docs/message-drafts.png" alt="Draft preview under a conversation in the list" width="700">
</p>
An advanced switch to hide the side panel (ad card included) is also available. Look through the popup code if you want to find out how to unlock it.

Drafts are matched to conversations by the name shown in the list, so two contacts with the same name can share a draft preview.

## ⬇️ Install

**From the Chrome Web Store:** link to be added.

**From this repository (no store needed):**

1. Download the latest zip from the [Releases](../../releases/latest) page and unzip it, or clone this repository and use its `extension` folder.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder (or `extension`).

There is no build step. The extension is plain JavaScript, HTML and CSS.

## 🔒 Privacy and permissions

- The only permission is `storage` (your settings, the ad card position and, if you turn drafts on, your unsent text). It all stays in your browser and is never synced.
- The extension makes no network requests and has no analytics. The "Buy me a coffee" button is an ordinary link that opens only when you click it.
- It runs only on `linkedin.com` pages and does not read or send your messages anywhere. It only changes layout with CSS and keeps your own drafts locally.

Full text: [PRIVACY.md](PRIVACY.md).

## 📝 Notes

- LinkedIn changes its page markup from time to time, which can break a switch. If something stops working, please open an issue and say which switch it is. For drafts, the popup has a "Copy draft report" button (page structure only, no names or message text).
- This project is not affiliated with, endorsed by or sponsored by LinkedIn. LinkedIn is a trademark of its owner.
- LinkedIn's terms of use restrict changing how its service looks. This extension only restyles the page in your own browser, but you use it at your own discretion.

## 👨🏻‍💻 Build it yourself

The release zip is built unchanged from the `extension` folder. To rebuild it, run `scripts/package.sh` (needs `zip`). It writes the zip to `dist/`.

Pull requests are welcome. Please keep the extension free of network requests and extra permissions.

## ❤️ Support

If it saves you time, you can support me. It is optional and nothing is locked behind it. You can also use the Sponsor button below.
<div align="center">
<a href='https://ko-fi.com/Y0D72CALTL' target='_blank'><img height='36' style='border:0px;height:44px;' src='https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_blue.png?v=6' border='0' alt='Buy Me a Coffee at ko-fi.com' /></a> 
  <a href="https://www.buymeacoffee.com/skubasys"><img alt="Buy me a coffee" height="44" src="https://img.buymeacoffee.com/button-api/?text=Buy%20me%20a%20coffee&emoji=&slug=skubasys&button_colour=FFDD00&font_colour=000000&font_family=Arial&outline_colour=000000&coffee_colour=ffffff"></a>
</div>

## 📘 License

[MIT](LICENSE)
