# Development backlog

## V2.2
- [x] A4/A3 paper orientation and physical-size, order-preserving sheet packing.
- [x] Optional vector crop marks; reject cards that would need scaling.
- [x] Unit tests for fit, overlap, PDF xrefs and vector crop marks.
- [x] Test actual 300 DPI imposition and independently parse generated PDF (see QA).
- [ ] Stress-test 12 large A4 300 DPI pages and storage failure; not required for normal imposition.
- [ ] Later: user-configurable margins with minimum crop mark clearance, bleed/CMYK only after explicit product decision.

## V2.3
- [x] Portable style-only template JSON (no original photo or personal events).
- [x] Validate import, prevent overwrite by default, allow existing templates to be applied.
- [x] Test import/export, old presets, invalid payloads and mobile layout.

## V2.4
- [x] Offline shell/versioned cache, clear update UX.
- [x] Annual-dialog keyboard focus, coarse-pointer controls and narrow-screen testing.
- [x] Firefox full automated browser regression (RC.1).
- [ ] Actual Safari and authenticated remote preview validation when available.

## V3.0
- [ ] Define reusable time-based card types without breaking old calendar projects.
- [x] 100-day challenge card with one daily action (Alpha.1).
- [x] Phone calendar wallpaper (Alpha.2).
- [x] Annual memory posters with independent per-year storage (Alpha.3).
- [x] Portable annual memory backup/import (Alpha.4).
- [x] Monthly multi-habit tracker (Alpha.5).
- [x] Carry habit names into next month without copying completion history (Beta.2).
- [ ] Cross-month trends — closed by V3.1 retirement; no further development.
- [x] Twelve 24MP synthetic JPEG uploads, actual 2400×3200 PNG/backup, coalesced writes, simulated quota/failed import/reload recovery on Chromium and Firefox (RC.2).
- [x] 24MP 14.86 MiB seeded high-entropy synthetic JPEG; oversized rejection, backup recovery and export (RC.4).
- [ ] Real camera near-limit images, physical mobile devices and actual storage quota behavior.
- [x] Local encrypted text capsule and authenticated ciphertext backup/import (Alpha.6); simulated storage failure retains old ciphertext and unsealed draft (RC.4).
- [x] Unified creative workspace and navigation with six offline routes (Beta.1).
- [x] Firefox 146 workbench, habits and time capsule targeted regression (origin unreachable, not full device-offline).
- [x] Full Chromium and Firefox release matrix and offline shell integrity guard (RC.1).
- [x] Explicit browser preflight, failure exit status, release checklist.
- [x] Large direct single-day check-in controls, 320px touch and keyboard synchronization (RC.3).
- [x] Chromium and Firefox all seven pages at 320/390/768/1365px, navigation and cached reload (RC.3).
- [ ] WebKit Linux runtime dependencies; physical Safari/iOS/Android, PWA install and offline, authenticated remote preview, real fonts.
- [ ] Independent security review before sensitive use.
- [x] Correct calendar lunar conversion against HKO source, all 3,652 supported dates, festival and leap month boundaries (RC.4).
- [x] Owner explicitly authorized immediate production release on 2026-12-28 after verification gaps were disclosed; remaining tests stay open as post-release QA.

## V3.1
- [x] Remove 100-day challenge & monthly habits active editors, navigation, visual styles and service-worker script entries.
- [x] Retain read-only backup on legacy URLs; never remove or overwrite original localStorage values.
- [x] Four-tool responsive workbench and stale recent IDs ignored.
- [x] Chromium targeted browser verification of updated shell, legacy downloads and retained tool routes, including offline.
- [x] Chromium 40 unit tests and all nine browser suites passed individually.
- [ ] Firefox/WebKit, physical devices and authenticated preview.
- [ ] Release after candidate review; preserve V3.0.0 production baseline.
