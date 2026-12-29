# ChatGPT Image Manager — Product & Development Plan

**Document status:** Draft v1.1  
**Date:** 29 December 2026  
**Product type:** Chrome Extension (Manifest V3)  
**Business model:** Freemium + one-time lifetime license  
**Working product name:** ChatGPT Image Manager  
**Primary promise:** Export ChatGPT-generated images in bulk and organize them by their originating conversation.

---

## 1. Executive summary

Build our commercial Chrome extension by forking and adapting the MIT-licensed `WOOHIEE/gpt-image-bulk-downloader` repository as the primary technical codebase, subject to source-code, dependency, security and platform-policy audits. Improve it into a polished product that exports ChatGPT-generated images in bulk, preserves prompt metadata where possible, and organizes files by originating conversation. Add one-ZIP export and paid/free entitlements. Conversation-aware organization must be verified before it is marketed as guaranteed.

The extension should:
- Work locally in the user's browser wherever technically possible.
- Let users export all images or a selected subset.
- Support direct folder downloads and a single ZIP archive with predictable folders and a metadata manifest.
- Preserve the original image format by default. If prompt metadata embedding requires PNG conversion, make that an explicit optional setting and explain the conversion.
- Show progress, skipped items, failures and a retry option.
- Be transparent about what it can and cannot retrieve.

**Important feasibility gate:** Do not promise conversation-based folders until a technical prototype proves that each gallery image can be reliably mapped to its source conversation. If the gallery does not expose that relationship, investigate supported page navigation or a user-authorized conversation scan. Do not bypass authentication, access controls, rate limits or private APIs in ways that violate platform terms. Provide a clear fallback: export by gallery/date or let the user select conversations to scan.

## 2. Product goals and non-goals

### Goals
1. Reduce the time required to save many ChatGPT-generated images.
2. Keep exported images organized and traceable to their source conversation.
3. Make bulk export understandable to non-technical users.
4. Keep user content on-device by default.
5. Build a maintainable extension that can adapt to changes in the ChatGPT web interface.
6. Sell a clearly described paid upgrade with a simple license model.

### Non-goals for the first release
- Uploading, hosting, editing or generating images.
- Exporting every type of ChatGPT attachment or every file in a user's account.
- Accessing ChatGPT data outside the user's authenticated browser session.
- A cloud account system or cross-device image storage.
- Guaranteeing access to deleted, unavailable, expired or otherwise inaccessible images.
- Supporting every browser in v1; start with Chrome.

## 3. Target users and core use cases

### Target users
- Designers and creators who generate many images in ChatGPT.
- Ecommerce sellers creating product images and marketing creatives.
- Agencies and teams who need to archive creative work.
- Power users who want a local backup of generated images.

### Primary user stories
- As a user, I can see how many images are discoverable before starting an export.
- As a user, I can export all discoverable images or select specific images.
- As a user, I can organize files into folders by conversation title when the source relationship is available.
- As a user, I can choose a ZIP destination and download one archive.
- As a user, I can pause/cancel an export and retry failed items.
- As a user, I can inspect a CSV/JSON manifest showing filename, source conversation, date if available, and export status.
- As a user, I can use the extension without creating an account.
- As a user, I can understand exactly what the free and paid plans include.

## 4. Product scope and feature roadmap

### MVP — adapt the upstream exporter and prove the core workflow
- Fork `WOOHIEE/gpt-image-bulk-downloader` and pin the upstream commit used as the starting point.
- Audit and adapt its existing conversation scans, current-loaded/full-library scans, prompt recovery, bulk queue, CSV manifest, optional JSON sidecars, filename/folder templates, delay/retry settings and stop/cancel behavior.
- Detect that the user is on a supported ChatGPT page.
- Discover images visible/available through the supported page workflow.
- Preview image count and a small thumbnail list.
- Select all / deselect all / select individual images.
- Download the best available image file.
- Add one ZIP archive export (new feature; not documented as an existing upstream feature).
- Show progress, completion summary and failed-item list.
- Create `manifest.json` inside the ZIP.
- Handle duplicate filenames safely.
- Provide clear errors for inaccessible images or expired links.

### V1 — conversation-aware export
- Retain and improve upstream conversation scanning and `{conversation}` filename/folder template support after validating mapping accuracy.
- Map images to their originating conversation where reliable source identifiers exist.
- Create sanitized conversation folders.
- Add ZIP packaging that preserves the conversation folder structure (new implementation on top of upstream).
- Support selected conversation export, if technically feasible.
- Include conversation title and source URL in the manifest.
- Offer folder organization modes:
  - By conversation
  - By date
  - All images in one folder
- Resume/retry failed downloads.
- Duplicate detection using stable source IDs and/or file hashes.
- Export settings and a pre-flight summary.

### V1.5 — quality and usability
- Filters by date, conversation and export status where data is available.
- Filename templates.
- Optional metadata CSV.
- Better diagnostics and a support bundle that excludes image contents by default.
- Keyboard accessibility and localization.
- Browser compatibility assessment for Edge and other Chromium browsers.

### Later — only after validating demand
- Firefox support, subject to technical and policy review.
- Team/business licenses.
- Additional export formats only if requested by customers.
- Optional integrations, only with clear consent and privacy review.

## 5. User experience and workflow

1. User installs the extension from the Chrome Web Store.
2. User opens ChatGPT and signs in normally.
3. User opens the extension and sees a short explanation of permissions and local processing.
4. User selects an export scope: all discoverable images, selected images, or selected conversations (if supported).
5. Extension performs a read-only discovery pass and displays the number of items it can access.
6. User chooses organization mode and confirms the export.
7. Extension downloads available image files and builds the ZIP.
8. User sees a summary: downloaded, skipped, failed and duplicate counts.
9. User can retry failed items and inspect the manifest.

### Example ZIP structure

```text
ChatGPT-Image-Export-2026-12-28.zip
├── Conversation - Product Label Design/
│   ├── image-001.png
│   └── image-002.webp
├── Conversation - Social Media Ideas/
│   └── image-001.png
└── manifest.json
```

If conversation mapping cannot be proven, use a truthful fallback structure, for example:

```text
ChatGPT-Image-Export-2026-12-28.zip
├── Images/
├── By-Date/
└── manifest.json
```

Never assign an image to a conversation based on guesswork.

## 6. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Detect supported ChatGPT page and show extension state | Must |
| FR-02 | Discover accessible generated images | Must |
| FR-03 | Show count and preview before export | Must |
| FR-04 | Select all, none or individual images | Must |
| FR-05 | Download best available original file without recompression | Must |
| FR-06 | Package selected files into one ZIP | Must |
| FR-07 | Show progress and completion summary | Must |
| FR-08 | Record failures and allow retry | Must |
| FR-09 | Generate a manifest with source and export metadata | Must |
| FR-10 | Map image to source conversation reliably | Must for core differentiator; feasibility gate |
| FR-11 | Sanitize folder and filenames | Must |
| FR-12 | Detect duplicates without silently deleting distinct files | Should |
| FR-13 | Support pause/cancel | Should |
| FR-14 | Allow export by date/conversation | Should, subject to data availability |
| FR-15 | Save user preferences locally | Should |

## 7. Technical architecture

### Recommended stack
- Primary base code: `WOOHIEE/gpt-image-bulk-downloader` (MIT), forked at a pinned commit after review.
- Chrome Extension: Manifest V3, JavaScript ES modules. The upstream README specifies Chrome 116+ and Node.js 20+ for development.
- UI: retain/adapt upstream HTML/CSS/JavaScript initially; refactor selectively.
- ZIP: add JSZip or another actively maintained ZIP library after bundle-size, memory-use and security review. The upstream README documents folder downloads and manifests, but not a single-ZIP export feature.
- Optional licensing API: Node.js + Express.
- Database for licenses: MongoDB or PostgreSQL; choose based on the simplest reliable operational setup.
- Payments: a payment provider that supports the seller's country, international customers, taxes and digital goods. Validate provider availability and merchant-of-record requirements before committing.
- Hosting: small HTTPS API deployment; do not host user images.

### Extension components
1. **Popup UI** — status, export scope, settings and progress.
2. **Content script** — reads the supported ChatGPT page DOM and user-visible metadata; no hidden credential extraction.
3. **Background service worker** — coordinates jobs, downloads, retries and messaging.
4. **Discovery adapter** — isolates ChatGPT page-specific selectors and parsing logic so changes can be updated in one place.
5. **Image downloader** — fetches only resources the user's authenticated session is permitted to access.
6. **ZIP builder** — packages files and manifest.
7. **Local job state** — stores temporary job progress and preferences using extension storage/IndexedDB as appropriate.
8. **License client** — checks entitlement for paid features; no image or conversation content is sent to the licensing server.

### High-level flow

```text
ChatGPT page
    |
    v
Content script / Discovery adapter
    |
    v
Normalized image records
    |
    v
User preview + selection
    |
    v
Background job coordinator
    |
    +----> Image downloader
    |
    +----> Retry / error handling
    |
    v
ZIP builder + manifest
    |
    v
Chrome download
```

### Data model (local)

`ImageRecord`
- `id`: stable source identifier when available
- `sourceUrl`: resource URL, held only as long as needed
- `filename`: sanitized export filename
- `mimeType`: if known
- `conversationId`: if reliably available
- `conversationTitle`: if reliably available
- `conversationUrl`: if available
- `createdAt`: if available
- `status`: discovered / queued / downloading / downloaded / failed / skipped
- `errorCode`: optional safe error category

`ExportJob`
- `jobId`
- `createdAt`
- `scope`
- `organizationMode`
- `total`
- `completed`
- `failed`
- `cancelled`
- `status`

The ZIP manifest should contain only useful export metadata. Avoid putting authentication tokens, cookies, session identifiers or private request headers into the archive.

## 8. Privacy and security requirements

Privacy is a product feature and a trust differentiator.

- Process image files locally in the browser wherever possible.
- Do not transmit conversation text, image contents, image URLs or ChatGPT session credentials to our server.
- Never ask users to paste cookies, session tokens, API keys or passwords.
- Request the narrowest Chrome permissions possible.
- Explain why each permission is required before the user enables it.
- Do not collect browsing history or unrelated page content.
- Do not inject ads or sell user data.
- Do not include image contents in crash reports or analytics.
- Make analytics opt-in and aggregate-only if introduced.
- Provide a privacy policy, support contact and data-retention statement.
- Protect the licensing API against enumeration, abuse and replay.
- Store payment/license records securely; never store card data ourselves.
- Conduct dependency and extension-package security reviews before every release.

## 9. ChatGPT compatibility and platform-risk strategy

The extension depends on what ChatGPT makes available to the authenticated user in its web interface. Page markup and behavior can change.

Mitigations:
- Keep all site-specific parsing in a versioned discovery adapter.
- Add automated tests using sanitized fixtures, not real customer sessions.
- Run a manual compatibility checklist before each release.
- Display a clear unsupported/changed-page message instead of silently exporting incomplete data.
- Keep a known-good extension release available for rollback.
- Avoid undocumented endpoints where possible.
- Do not circumvent access controls, rate limits or technical restrictions.
- Review OpenAI/ChatGPT terms and Chrome Web Store policies before release and whenever the product's access method changes.

**Release blocker:** If reliable image discovery or conversation mapping requires a method that violates platform terms or Chrome policies, redesign the workflow. Do not ship that method.

## 10. Licensing and open-source compliance

### Primary upstream project
- Repository: `https://github.com/WOOHIEE/gpt-image-bulk-downloader`
- Its current `LICENSE` file is MIT and states `Copyright (c) 2026 GPT Image Bulk Downloader contributors`.
- MIT permits commercial use, copying, modification, distribution, sublicensing and sale, subject to including the original copyright and permission notice in copies or substantial portions of the software.
- We may build a paid product, including the proposed $19.99 lifetime Pro offer, if we comply with the MIT notice conditions and all other applicable rights and policies.

### Required compliance before copying
1. Re-check the exact upstream `LICENSE` file and pin the exact commit SHA we fork.
2. Preserve the complete upstream MIT copyright and permission notice in our distribution, such as `THIRD_PARTY_NOTICES.md` and/or an appropriate About/Licenses screen.
3. Record the upstream URL, commit SHA, source files reused, modifications and fork date.
4. Keep our own copyright notice for original modifications separate; do not remove upstream attribution.
5. Audit every dependency and bundled asset licence independently.
6. Replace upstream branding only where rights allow; retain required legal notices.
7. Do not imply endorsement, affiliation with or ownership by OpenAI or the upstream author.
8. Get legal review if the product becomes commercially significant or if the access method raises terms-of-service questions.

### Previous candidate
`ichscheine/chatgpt-image-exporter` is now a secondary reference only. Do not merge its code automatically. If any code is reused from it, separately verify its current licence, copyright notice and dependency licences.

MIT licensing does not grant trademark rights, guarantee platform-policy compliance, or remove privacy, consumer-protection or Chrome Web Store obligations.

## 11. Pricing and monetization

### Proposed model
- **Free:** limited number of images per export or a reasonable monthly export allowance; basic ZIP export.
- **Lifetime Pro:** proposed launch price **US$19.99 one-time**.
- Pro features may include larger/unlimited exports, conversation-based folders (once proven), batch selection, retry/resume, advanced filters and metadata export.

Do not market “unlimited” until technical limits and fair-use rules are defined.

### Pricing tests
Test willingness to pay at:
- $9.99 introductory offer
- $19.99 standard lifetime offer
- $29.99 later price if conversion and support costs justify it

These are hypotheses, not validated market prices.

### Lifetime definition
Clearly state what “lifetime” means:
- Lifetime access to the purchased product version/service, subject to the published terms.
- Whether future major versions are included.
- Whether support is included and for how long.
- What happens if ChatGPT changes in a way that makes a feature unavailable.
- Refund policy and applicable consumer-law requirements.

Avoid promising that the extension will work forever regardless of third-party platform changes.

### Revenue illustration (gross, before fees, taxes, refunds and costs)

| Sales | Gross revenue at $19.99 |
|---:|---:|
| 100 | $1,999 |
| 500 | $9,995 |
| 1,000 | $19,990 |
| 5,000 | $99,950 |

These are simple gross-revenue calculations, not a forecast.

## 12. Payments and license activation

Suggested flow:
1. User clicks Upgrade in the extension.
2. Extension opens our secure checkout page.
3. Payment provider confirms payment to our backend through a verified webhook.
4. Backend creates a license record and issues a random license key or account entitlement.
5. User activates the license in the extension.
6. Extension verifies entitlement over HTTPS.
7. Backend supports device limits, key recovery, refund/revocation and basic abuse prevention.

Security rules:
- Never trust a success redirect alone; verify the payment webhook.
- Do not embed a secret signing key in the extension.
- Use rate limits and hashed license-key storage.
- Do not make export functionality depend on our server being continuously available if the user already has a valid offline entitlement.
- Define a reasonable offline grace period and revalidation schedule.

## 13. Chrome Web Store launch requirements

Before submission:
- Manifest V3 implementation.
- Minimum necessary permissions and clear permission justifications.
- Accurate single-purpose description.
- Privacy policy matching actual data flows.
- Accurate Data Use disclosures in the developer dashboard.
- Store listing images, icon, screenshots and support URL.
- No misleading claims or fake reviews.
- Test install, update, uninstall and permission-revocation behavior.
- Verify payment and license flows against applicable Chrome Web Store policies.
- Review current store policies at submission time; requirements can change.

## 14. Testing strategy

### Unit tests
- Filename and folder sanitization.
- Duplicate-name handling.
- MIME type and extension mapping.
- Manifest generation.
- ZIP entry creation.
- Retry state transitions.
- License response validation.

### Integration tests
- Discovery adapter against sanitized page fixtures.
- Image download success, expired link and access denied.
- Large export and memory pressure.
- Interrupted download and retry.
- ZIP integrity and Unicode conversation titles.
- Conversation mapping correctness.

### Manual acceptance tests
- Small export (1–5 images).
- Medium export (50–100 images).
- Large export (500+ images, if the account and browser can access them).
- Same image appearing in more than one context.
- Duplicate filenames from different conversations.
- Conversation title with emojis, Gujarati, Hindi and special characters.
- User cancels midway.
- Browser closes or service worker is suspended.
- ChatGPT page layout changes.
- User has no discoverable images.
- User is signed out or session expires.

### Release acceptance criteria
- No image is silently assigned to the wrong conversation.
- Failed files are reported accurately.
- ZIP opens successfully and includes a valid manifest.
- No credentials or session tokens appear in logs or ZIP metadata.
- Permissions match the published privacy explanation.
- Export limits and Pro restrictions behave consistently.

## 15. Development milestones

Estimates assume one experienced developer working part-time/full-time as available. These are planning estimates, not commitments.

| Milestone | Deliverables | Estimate |
|---|---|---:|
| M0 — Discovery | Inspect current extension, licence, ChatGPT image page behavior and policy constraints | 2–3 days |
| M1 — Feasibility prototype | Prove image discovery, original-file download and image-to-conversation mapping | 3–5 days |
| M2 — Extension foundation | Manifest V3, popup, content script, background worker, messaging | 3–4 days |
| M3 — Export engine | Selection, download queue, progress, retries, ZIP and manifest | 4–6 days |
| M4 — Conversation organization | Reliable mapping, folder naming, metadata and fallback mode | 3–5 days |
| M5 — QA and privacy | Automated tests, permission audit, privacy policy and compatibility checks | 3–5 days |
| M6 — Monetization | Checkout, verified webhook, license activation and Pro gating | 4–6 days |
| M7 — Store launch | Listing assets, policy review, submission and launch checklist | 2–4 days |

**Indicative total:** approximately 24–38 developer days, depending heavily on the feasibility of reliable conversation mapping and the payment provider.

## 16. Key risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| ChatGPT UI or data structure changes | High | Adapter layer, regression tests, clear compatibility status |
| Cannot map gallery images to conversations | Critical | Prove in M1; provide truthful fallback or stop the feature |
| Platform terms or store policy conflict | Critical | Policy review; use permitted user-visible workflows |
| Large exports exhaust browser memory | High | Bounded queues, streaming/chunked ZIP strategy, export limits |
| Expired or inaccessible image resources | Medium | Preflight checks, retry and clear failure report |
| Lifetime revenue cannot fund ongoing support | Medium | Price testing, support boundaries, possible paid major upgrades |
| Payment fraud/license sharing | Medium | Verified webhooks, hashed keys, rate limits and device policy |
| Privacy/security incident | Critical | Local-first architecture, least privilege, no content telemetry |

## 17. Analytics and success metrics

Collect only privacy-respecting, opt-in aggregate metrics if needed.

Product metrics:
- Install-to-first-export conversion.
- Successful export completion rate.
- Average images per export.
- Failed-download rate.
- Conversation mapping accuracy.
- Extension crash/error rate.
- Free-to-Pro conversion.
- Refund rate.
- Support requests per 100 customers.

Do not collect image contents, conversation titles or conversation text for analytics.

## 18. Launch checklist

- [ ] Confirm MIT licence and record upstream commit.
- [ ] Complete feasibility prototype.
- [ ] Verify image-to-conversation mapping with real test cases.
- [ ] Confirm permitted technical approach under current platform terms.
- [ ] Build MVP export flow.
- [ ] Add truthful fallback when conversation mapping is unavailable.
- [ ] Complete privacy and security review.
- [ ] Complete automated and manual tests.
- [ ] Finalize free/Pro feature limits and lifetime terms.
- [ ] Select payment provider and verify India-based merchant eligibility.
- [ ] Publish privacy policy, terms, refund policy and support contact.
- [ ] Prepare Chrome Web Store listing.
- [ ] Submit for review and fix policy feedback.
- [ ] Launch to a small beta group before wider promotion.

## 19. Decisions to finalize before implementation

1. **Product name:** ChatGPT Image Manager is a working name; check trademarks and store availability.
2. **Free tier:** Decide whether to limit images per export, exports per month or selected features.
3. **Lifetime Pro:** Confirm whether $19.99 is the launch price and what future major versions include.
4. **Conversation folders:** Must pass M1 feasibility testing before being promised in marketing.
5. **Payment provider:** Compare providers that support an India-based seller, international card payments, digital products and tax handling.
6. **Browser scope:** Chrome first; decide on Edge after v1.
7. **Support:** Publish a realistic support window and compatibility policy.

---

## 20. Immediate next step: upstream-code audit and feasibility spike

Do not start with the payment backend or polished UI. First:
- Fork `WOOHIEE/gpt-image-bulk-downloader` into our own development repository, preserving Git history and the MIT notice.
- Pin and record the exact upstream commit SHA.
- Review `README.md`, `LICENSE`, `PRIVACY.md`, `manifest.json`, `package.json`, `src/`, build scripts and release checklist.
- Run upstream audit, verification and build commands in an isolated development environment.
- Inspect normal-conversation scans and full image-library scans.
- Verify that prompt text and conversation titles are associated with the correct images, not merely nearby page text.
- Check whether full-library scanning relies on internal/undocumented ChatGPT endpoints and assess current platform terms and Chrome Web Store policies before adopting that flow.
- Test small and large batches, stop/cancel, retry, expired resources and Unicode conversation names.
- Verify when PNG conversion occurs and whether original format is retained when metadata embedding is disabled.
- Build a separate proof of concept for ZIP packaging and folder hierarchy.

**Go/no-go decision:** Proceed only if inherited discovery/download behavior is reliable, secure and policy-compliant. Conversation folders must pass mapping-accuracy tests. If the endpoint approach is not acceptable, redesign discovery using a permitted user-visible workflow.


## 21. Research and policy references checked for this draft

These are starting points for engineering and policy review. Re-check them immediately before development and Chrome Web Store submission because policies and third-party implementations can change.

- Primary upstream README and technical behavior: https://github.com/WOOHIEE/gpt-image-bulk-downloader
  - The README describes conversation scans, current-loaded/full-library scans, prompt recovery, PNG metadata, CSV/JSON manifests, configurable templates, and stop/cancel behavior.
  - Its privacy document says processing is local and describes use of ChatGPT image-library and conversation endpoints in the user browser session. Audit the actual code and review policy compliance before adopting that approach.
- Primary upstream MIT licence: https://github.com/WOOHIEE/gpt-image-bulk-downloader/blob/main/LICENSE
- Secondary reference only: https://github.com/ichscheine/chatgpt-image-exporter
- Chrome Web Store Program Policies: https://developer.chrome.com/docs/webstore/program-policies
- Chrome Web Store Limited Use policy: https://developer.chrome.com/docs/webstore/program-policies/limited-use
- GitHub guidance on repository licensing: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository
- Payment-provider availability and tax handling must be verified directly with providers for an India-based seller. A payment gateway and a Merchant of Record are different models; compare fees, payouts, tax responsibilities, refunds and chargebacks before selecting one.

**Policy note:** Chrome Web Store policies require accurate privacy disclosures, limited use of user data, informed consent where applicable, and the narrowest permissions necessary. Store approval is not guaranteed merely because the extension uses Manifest V3 or follows this plan.


## 22. Primary codebase strategy — WOOHIEE/gpt-image-bulk-downloader

**Product-owner decision:** Use this repository as the primary starting codebase and adapt it into our own commercial extension.

Repository: https://github.com/WOOHIEE/gpt-image-bulk-downloader

### Existing upstream capabilities (per its current README)
- Manifest V3 Chrome extension; README version 0.2.1.
- Scan images from normal ChatGPT conversations.
- Scan the ChatGPT Images page in Current Loaded Scan and Full Image Scan modes.
- Exclude default template cards.
- Select and sequentially download hundreds or thousands of images.
- Resolve the best available prompt for each image.
- Embed prompt metadata into PNG `iTXt`, `tEXt` and XMP fields.
- Export a CSV manifest and optional JSON sidecars.
- Configure output folder, filename template, delay, retry count and metadata behavior.
- Stop/cancel an active job.
- Use filename template tokens including date, time, index, prompt preview, conversation title and image ID.
- Local-only processing claim, with no analytics, trackers, remote code or developer-owned server.

### Reuse, improve and add
| Area | Upstream starting point | Our planned work |
|---|---|---|
| ChatGPT page scanning | Existing scanner | Audit, test and isolate behind an adapter |
| Conversation scanning | Existing conversation scan | Verify image-to-conversation mapping and edge cases |
| Prompt recovery | Existing prompt resolver | Improve accuracy and add prompt preview |
| Bulk queue | Existing sequential queue | Add polished progress and robust retry behavior |
| Stop/cancel | Existing behavior | Retain and improve feedback |
| Folder/filename templates | Existing tokens | Add safe conversation-folder hierarchy |
| PNG prompt metadata | Existing metadata writer | Make optional; preserve original format by default |
| CSV/JSON manifest | Existing exports | Retain and improve source/status fields |
| Single ZIP archive | Not documented upstream | Build new ZIP packaging workflow |
| Free/Pro licensing | Not documented upstream | Build checkout, entitlement verification and feature gating |
| Branding/UI | Upstream branding | Create our own product identity and UX while retaining legal notices |

### Important technical differences and risks
1. **PNG metadata may change the output format.** The upstream README says that when metadata embedding is enabled, non-PNG images may be converted to PNG. Our default should preserve the original downloaded format; metadata embedding/conversion must be optional and clearly disclosed.
2. **Single ZIP is a new feature.** The upstream README documents folder downloads and manifests, not one ZIP. Test archive size, browser memory, Unicode paths and partial failures.
3. **Full Image Scan uses ChatGPT image-library and conversation endpoints in the user's browser session.** The upstream privacy document describes these requests as being made from the user's session. Local processing does not itself prove that this access method is allowed by current ChatGPT terms or Chrome Web Store policy. Review exact request behavior before shipping.
4. **Verify the local-only claim.** Audit all code and dependencies for network calls, telemetry, remote scripts, logging and data persistence before repeating this claim in our privacy policy.
5. **Conversation mapping requires proof.** Test multiple images per conversation, Projects, renamed conversations, archived/deleted chats, repeated prompts and images shown in multiple contexts. Never guess the source conversation.

### Upstream build and quality gates
The upstream README specifies Node.js 20+ and Chrome 116+ for development. It documents these commands:

```bash
npm run audit
npm run cancel-smoke
npm run verify
npm run build
npm run package
```

Run these in a clean fork, inspect what each command tests, and record results. Passing upstream tests does not validate our ZIP, licensing, privacy or payment features.

### Fork workflow
1. Create our own development repository (private initially if desired).
2. Fork or clone the upstream repository while preserving Git history.
3. Record the upstream commit SHA in `UPSTREAM.md`.
4. Keep the original `LICENSE` and create/update `THIRD_PARTY_NOTICES.md`.
5. Make product changes on feature branches.
6. Do not copy code from other exporters unless separately reviewed and attributed.
7. Maintain a changelog distinguishing upstream-derived code from our original work.

### Primary source references
- Repository and README: https://github.com/WOOHIEE/gpt-image-bulk-downloader
- MIT licence: https://github.com/WOOHIEE/gpt-image-bulk-downloader/blob/main/LICENSE
- Privacy statement: https://github.com/WOOHIEE/gpt-image-bulk-downloader/blob/main/PRIVACY.md
- Manifest: https://github.com/WOOHIEE/gpt-image-bulk-downloader/blob/main/manifest.json
- Release checklist: https://github.com/WOOHIEE/gpt-image-bulk-downloader/blob/main/RELEASE_CHECKLIST.md

**Plan update:** This repository replaces `ichscheine/chatgpt-image-exporter` as the primary codebase candidate. The latter remains only a secondary reference unless a separate code and licence review approves reuse.
