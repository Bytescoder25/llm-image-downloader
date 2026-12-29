# Privacy Policy

ChatGPT Image Manager processes exports locally in the user's browser.

## What the extension reads

After the user clicks scan or export, the extension reads the open ChatGPT page to find generated images that are already loaded in the page. It may read nearby visible prompt text and, when the open page is a conversation, the conversation title and URL.

## What stays on the device

- Image files
- Prompt text used for filenames or the export manifest
- Conversation titles used for folder names when mapping is reliable
- Local settings and export history

The extension saves a ZIP through Chrome downloads. It does not upload images, prompts, or conversation text to a developer server.

## What the extension does not do

- It does not ask for passwords, cookies, or API keys
- It does not read ChatGPT session tokens
- It does not call ChatGPT account or image-library APIs
- It does not collect analytics, ads, or browsing history
- It does not include image contents in logs

## Permissions

- `activeTab` and host access to ChatGPT pages: detect the current page and read visible images after the user acts
- Image host access: download image files the open page already referenced
- `downloads`: save the ZIP
- `storage`: keep local settings and job history
- `offscreen`: create the ZIP download URL

## Contact

Publish a support contact before Chrome Web Store submission.
