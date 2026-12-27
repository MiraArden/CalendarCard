# CalendarCard development instructions

- Read README.md, ROADMAP.md, BACKLOG.md, docs/CHANGELOG.md and latest QA before editing. Compare the remote PR head with the local content tree; do not overwrite concurrent changes.
- Preserve the lightweight static editor, original visual identity and local-first privacy. Keep backwards compatibility with existing IndexedDB and JSON. Avoid new runtime dependencies unless justified.
- Implement one coherent, testable increment at a time. Exercise real browser workflows and inspect generated files; do not claim a test passed unless run. Add regression cases and document limitations.
- Update README, BACKLOG, CHANGELOG and version-specific QA; use focused commits on the existing development branch, update PR, and verify Vercel status. A successful build is not a UI verification.
- Do not merge or directly change production main, force-push, perform destructive migrations, introduce paid services or make major architectural changes without owner confirmation. Normal feature development, fixes and documents need no incremental approval.

- When changing the static app shell, bump SHELL_VERSION in sw.js and verify offline reload, cache scope and safe update handling. Keep user data outside Cache Storage.
