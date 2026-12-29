# Upstream audit record

This product plan originally proposed adapting `WOOHIEE/gpt-image-bulk-downloader` as the starting codebase.

## Audit result

- Repository: https://github.com/WOOHIEE/gpt-image-bulk-downloader
- Inspected commit: `106b3a6fa172f9dc7c3d5fa38a5e70e0499ec867`
- Inspected version: `0.2.1`
- License observed: MIT, `Copyright (c) 2026 GPT Image Bulk Downloader contributors`
- Audit date: 29 December 2026

## Decision

This repository does **not** vendor or copy the upstream source.

The audit found that upstream full-library scanning:

- reads a ChatGPT session access token from `/api/auth/session`
- calls undocumented image-library and conversation endpoints
- uses the user session to recover prompts from conversation payloads

The product plan itself treats undocumented endpoints, token handling, and platform-term conflicts as release blockers. OpenAI terms also restrict automatic or programmatic extraction of Output. Because of that, this implementation uses an original Manifest V3 codebase and a user-visible page workflow:

- detect the open ChatGPT page
- scan images already loaded in the DOM
- optionally scroll the current page to load more visible images
- download those image URLs with the user's existing browser session
- package the files locally

No upstream files were copied into `extension/`.

## What was reused

Ideas only, not code:

- Manifest V3 extension shape
- local-only processing
- scan, select, retry, and cancel workflow
- filename sanitization as a product requirement

If any upstream code is introduced later, preserve the MIT notice, pin the commit, and update `THIRD_PARTY_NOTICES.md` before release.
