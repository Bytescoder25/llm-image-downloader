# ChatGPT Image Manager

Local Chrome extension for exporting ChatGPT-generated images into one ZIP archive, with conversation folders only when the source conversation can be identified reliably.

This repository implements the product plan in `llm-image-export.md`. The first working release focuses on a user-visible page workflow: scan the open ChatGPT tab, select images, download the original files, and save a ZIP with a manifest.

## What this build does

- Detects whether the current tab is a supported ChatGPT page
- Scans images already loaded in a conversation or on the Images page
- Optionally scrolls the current page to load more visible images
- Lets you select all, none, or individual images
- Downloads the original file and keeps the original format
- Builds one ZIP with `manifest.json` and optional `manifest.csv`
- Organizes files by conversation, date, or a single folder
- Falls back honestly when conversation mapping is unavailable
- Shows progress, pause, cancel, failure details, and retry
- Keeps processing on-device

## What this build does not do

- It does not read ChatGPT session tokens
- It does not call undocumented ChatGPT account or image-library APIs
- It does not guess a conversation for an unmapped gallery image
- It does not include a production payment or license server yet

OpenAI terms restrict automatic or programmatic extraction of Output. Review current platform terms and Chrome Web Store policy before any public release.

## Load the extension

Requirements: Chrome 116+ and Node.js 20+.

```bash
npm test
npm run verify
npm run build
```

Then open `chrome://extensions`, enable Developer mode, and load the `dist` folder. The build bundles the content script as a classic file because Chrome content scripts cannot use ES module imports.

## Use it

1. Sign in to ChatGPT and open a conversation or `https://chatgpt.com/images/`.
2. Open the extension popup.
3. Scan loaded images, or click Load images to scroll the page and collect more.
4. Click Stop when enough images are loaded, then export a ZIP.

On the Images page, ChatGPT first shows a small batch and loads more as the gallery scrolls. Load images keeps scrolling and updates the count until you stop it or the page has no more images. Gallery images stay unmapped unless the page itself exposes a conversation link.

## Free and Pro in this build

- Development builds have no export image limit
- Local development Pro key: `CIM-PRO-DEV`

Production checkout, webhooks, and license activation are a later milestone.

## Project layout

```text
extension/          Unpacked Chrome extension
  manifest.json
  popup.html
  options.html
  offscreen.html
  src/
    background.js   Job coordinator
    content.js      Page bridge
    adapters/       ChatGPT discovery
    shared/         ZIP, manifest, sanitizing, entitlements
scripts/            Icons, build, verify, package
tests/              Unit tests
```

## Development notes

See `UPSTREAM.md` for the upstream audit and why this codebase is original. See `PRIVACY.md` for the current data flows.
