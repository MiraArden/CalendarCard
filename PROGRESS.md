# Current development state

- Repository: MiraArden/CalendarCard; PR #2; branch feat/calendar-studio-v1.1.
- V2.1 verified baseline: remote 1507e54, tree 24ca563a6e2efa07351c7f773fbcef84ce221b13.
- V2.2 implemented physical-size A4/A3 print imposition; 24 unit tests and full Chromium suite including 6-sheet 300 DPI imposition passed. See docs/QA-V2.2.md. Next: V2.3 portable style templates.
- Main remains unchanged. Continue from BACKLOG.md; never assume previous tool session or local files survive.

- V2.2 pushed: remote 5968e06, Vercel success. V2.3 portable template library implemented, focused and full Chromium regressions and 26 unit tests passed; see QA-V2.3. Next: V2.4 offline shell/accessibility.

- V2.3 pushed: remote fcb5f4f, Vercel success. V2.4 offline shell, update wait, and accessible annual dialogs implemented. See QA-V2.4 for tests. Next: V3.0 time creation.

- V2.4 pushed: remote cc5ec87, Vercel success. V3.0 Alpha.1 100-day challenge implemented; 27 unit tests, full main regression and targeted offline/challenge tests passed; full V3.0 remains planned. Next: wallpaper/memory and multi-habit templates.

- V3.0 Alpha.1 pushed: remote 9d0b114, Vercel success. Alpha.2 phone wallpaper implemented; 29 unit tests, full main suite, wallpaper, offline and challenge browser tests passed; next: annual memory cards. See QA-V3.0-alpha.2.

- V3.0 Alpha.2 pushed: remote 8be3406, Vercel success. Alpha.3 annual memory posters: 31 unit tests; full main, memory, offline, wallpaper and challenge Chromium regressions passed. See QA-V3.0-alpha.3. Next: portable memory backup, multiple habits and time capsule.

- V3.0 Alpha.3 pushed: remote 50d9aa7, Vercel success. Alpha.4 memory JSON backup/import implemented; strict field and JPEG-header checks, safe per-year replacement, 33 unit tests and targeted real browser checks including twelve-photo backup. Next: multi-habit tracker.

- V3.0 Alpha.4 pushed: remote 64d6a8e, Vercel success. Alpha.5 monthly multi-habit tracker implemented: 35 unit tests, browser PNG/JSON, leap month, quota failure, narrow and offline checks; see QA-V3.0-alpha.5. Next: time capsule, unified creative navigation and release QA.

- V3.0 Alpha.5 pushed: remote 9e5a944, Vercel success. Alpha.6 local encrypted time capsule implemented; 37 unit tests, browser encrypted backup/restore, tamper/wrong password rejection, new browser recovery, offline and mobile. Next: unified creative workspace, Beta and release QA.

- V3.0 Alpha.6 pushed: remote ee9f2bf, Vercel success. Beta.1 unified creative workspace implemented: 38 unit tests, all six offline round trips, keyboard/current-route/recent editor, 320/390/768/1365 widths and full existing browser suites. Next: workflow polish and release QA.

- V3.0 Beta.1 pushed: remote 57d2e5c, Vercel success. Beta.2 adds safe next-month carry and navigation, 39 unit tests, Chromium and targeted Firefox 146 browser tests (origin unavailable simulation). Next: RC release validation and remaining compatibility.

- V3.0 Beta.2 pushed: remote 100a2ed, Vercel success. RC.1 implements test-only multi-engine full regression and offline shell integrity check; 40 unit tests, full Chromium and Firefox suites passed. WebKit startup blocked by missing host libraries. See QA-V3.0-rc.1 and RELEASE-CHECKLIST; production main unchanged.

- V3.0 RC.1 pushed: remote bff7f28, Vercel success. RC.2 improves annual memory photo handling and write queue; 41 unit tests and Chromium/Firefox full 11/11 each passed, including both stress tests. Cache shell updated; database and portable formats unchanged. See QA-V3.0-rc.2.

- V3.0 RC.2 pushed: remote 02274f2, Vercel success. RC.3 adds a full-size single-day check-in alternative, mobile form sizing and four-width layout regression for every editor and hub. 41 unit tests and full Chromium/Firefox 11/11 each passed; targeted challenge and four-width layout verified. WebKit still missing system libraries. See QA-V3.0-rc.3.

- V3.0 RC.3 remote 3774a8a; RC.4 corrects all 3,652 lunar dates (HKO), adds capsule quota fault injection and 24MP 14.86 MiB high-texture synthetic photo tests. 42/42 units, both release matrices 11/11 and extra photo test passed. Owner conditionally authorized release on 2026-12-28; no merge/tag until all gates pass. Main baseline aeb17955335485b5614d4b0d931faf17ed6ec366. See QA-V3.0-rc.4 and RELEASE-CHECKLIST.

- 2026-12-28: Owner explicitly instructed immediate V3.0.0 release after disclosure of remaining verification gaps. Promote the tested RC.4 runtime unchanged (including static-shell cache ID), retain original main baseline and development branch, keep device and independent security checks open. Track actual merge, tag/release and deployment separately.

- V3.0.0 merged and deployed on main f8fe181d49453b4497bc8cb7be0c7fc90db04c26. GitHub Release/Tag pending interactive login; see PR #2. V3.1 RC.1 on feat/v3.1-focused-creation: owner requested removal of 100-day challenge and monthly habits; four active creators, old URLs backup-only, no writes/deletes to stored records; versioned shell v3.1.0-rc.1. Preserve main, see QA-V3.1-rc.1.
