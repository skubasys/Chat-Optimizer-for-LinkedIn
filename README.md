# Chat Optimizer for LinkedIn

A small, free browser extension (Chrome and other Chromium browsers) that makes LinkedIn's messaging page easier to use. It changes how the page is laid out on your screen and nothing else.

<img src="docs/popup.png" alt="The extension popup with its switches" width="300">

## Features

Each feature is a switch in the popup. All are optional.

| Switch | What it does |
| --- | --- |
| **Wider messaging** | Removes the right-hand column so the conversation list and chat get the space. The sidebar's ad stays visible as a small card you can drag anywhere (double-click its top bar to reset the position). |
| **Fill width, extra wide** | Stretches the messaging area across the whole window. |
| **Hide floating messages** | Hides the chat overlay at the bottom right, either on the messaging page only or everywhere. |
| **Don't open latest chat** | The top-bar Messaging button opens the empty "New message" screen instead of the most recent conversation, so you don't open (and mark as read) a chat by accident. |
| **Save message drafts** | Keeps unsent text for each conversation, puts it back when you return, and shows a "Draft:" line under that conversation in the list. |

An advanced switch is also available. Look through the code if you want to find out how to unlock it.

Drafts are matched to conversations by the name shown in the list, so two contacts with the same name can share a draft preview.

## Install

**From the Chrome Web Store:** link will be added soon, once approved.

**From this repository (no store needed):**

1. Download the latest zip from the [Releases](../../releases) page and unzip it, or clone this repository and use its `extension` folder.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder (or `extension`).

There is no build step. The extension is plain JavaScript, HTML and CSS.

## Privacy and permissions

- The only permission is `storage` (your settings, the ad card position and, if you turn drafts on, your unsent text). It all stays in your browser and is never synced.
- The extension makes no network requests and has no analytics. The "Buy me a coffee" button is an ordinary link that opens only when you click it.
- It runs only on `linkedin.com` pages and does not read or send your messages anywhere. It only changes layout with CSS and keeps your own drafts locally.

Full text: [PRIVACY.md](PRIVACY.md).

## Notes

- LinkedIn changes its page markup from time to time, which can break a switch. If something stops working, please open an issue and say which switch it is. For drafts, the popup has a "Copy draft report" button (page structure only, no names or message text).
- This project is not affiliated with, endorsed by or sponsored by LinkedIn. LinkedIn is a trademark of its owner.
- LinkedIn's terms of use restrict changing how its service looks. This extension only restyles the page in your own browser, but you use it at your own discretion.

## Development

```
extension/        the extension (load this folder as "unpacked")
scripts/package.sh  builds dist/chat-optimizer-for-linkedin-<version>.zip
docs/             README images
```

Run `scripts/package.sh` to build the zip for a release or the store (needs `zip`). Bump `version` and `version_name` in `extension/manifest.json` first.

Pull requests are welcome. Please keep the extension free of network requests and extra permissions.

## Support

If it saves you time, you can [buy me a coffee](https://www.buymeacoffee.com/skubasys). It is to support me and nothing is locked behind it.

## License

[MIT](LICENSE)
