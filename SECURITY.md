# Security

ChatGPT Image Manager is a local Manifest V3 extension.

- No remote code is loaded.
- Extension pages use a self-only content security policy.
- Session tokens are not read or stored.
- Export manifests exclude cookies, authorization headers, and session identifiers.
- Host permissions are limited to ChatGPT pages and known image hosts used by those pages.

Report security issues privately to the project maintainer. Do not include private prompts or downloaded images in public reports.
