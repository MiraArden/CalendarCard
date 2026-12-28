# CalendarCard roadmap

| Milestone | Deliverable | Status |
|---|---|---|
| V2.1 | Annual project library and rendered overview | Done |
| V2.2 | Physical-size A4/A3 imposition with crop marks, 300 DPI export validation | Done; 300 DPI 4×6 verified |
| V2.3 | Portable original style templates, management, safe import/export | Done |
| V2.4 | Mobile interaction, PWA/offline shell, accessibility | Implemented; Safari/Firefox and device install pending |
| V3.0 Alpha.1 | 100-day challenge and single daily action | Implemented |
| V3.0 Alpha.2 | Phone calendar wallpaper, photo crop, three sizes, offline PNG | Implemented |
| V3.0 Alpha.3 | Annual memory posters, per-year local photo storage and PNG | Implemented |
| V3.0 Alpha.4 | Portable per-year memory JSON backup with validated transactional import | Implemented |
| V3.0 Alpha.5 | Multi-habit tracker with monthly isolation, stats and PNG/JSON | Implemented |
| V3.0 Alpha.6 | Password-encrypted local time capsule, verified ciphertext import | Implemented |
| V3.0 Beta.1 | Unified creation workspace, stable routes, recent editor and offline navigation | Implemented |
| V3.0 Beta.2 | Carry monthly habits, safe month navigation, targeted Firefox compatibility | Implemented |
| V3.0 RC.1 | One-command full regression, offline shell integrity, release checklist | Implemented; Chromium/Firefox verified; WebKit and real-device QA pending |
| V3.0 RC.2 | Annual memory photo pressure, bounded writes and recovery | Implemented; Chromium/Firefox full 11/11 each |
| V3.0 RC.3 | Accessible single-day check-in and responsive form/layout regression | Implemented; Chromium/Firefox full 11/11 each; WebKit runtime and real devices pending |
| V3.0 RC.4 | Correct verified lunar conversion for 2026–2035; capsule storage failure checks | 42 unit tests; Chromium/Firefox 11/11 each; near-limit synthetic photo tests passed; remaining gates in release checklist |
| V3.0 | Personal time creation: release QA and compatibility | Released on main f8fe181; remaining device/security QA tracked after launch |
| V3.1 RC.1 | Focus on calendar, wallpaper, memory, capsule; retire challenge/habits with legacy read-only export | PR #3; 40 unit tests and nine Chromium suites passed individually; production main unchanged |

Keep the product local-first and useful without accounts. Avoid feature scope expansion for its own sake. Release-ready means actual tests, clear limitations, updated docs, verified PR and deployment; owner explicitly authorized immediate V3.0.0 release on 2026-12-28 after disclosure of remaining verification gaps; outstanding checks remain open.
