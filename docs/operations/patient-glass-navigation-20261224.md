# Patient web navigation acceptance — 2026-12-24

Scope: Patient Web only. The existing page destinations and account/booking authorization remain unchanged. Operations Web and Field PWA are not enabled for the new variant. The homepage navigation label describes exploring a collection, without implying clinical bookings are enabled.

- Floating sticky white/teal glass surface with opaque fallback; compact native disclosure on phones and tablets. Links remain direct native anchors; actions remain reachable.
- Keyboard Escape returns focus, outside pointer dismisses, selecting an anchor moves focus into the target section, and resizing to desktop closes the disclosure. Reduced motion and forced colors are supported.
- Shared UI and Patient Web suites: 10 + 10 tests passed; both lint checks, Patient production build and typecheck passed on frozen lockfile.
- Production Chromium isolated candidate: no document overflow, sticky position and actual blur at widths 320, 390, 768, 1024, 1100, 1101 and 1440. Full-width menu rows, close/keyboard/outside, anchor offsets and breakpoint reset passed. At 320 × 568, keyboard Our services activation focused the section, cleared sticky header, and Tab continued to its content. Tests & pricing transitioned to the interior page. Native disclosure tested on rendered header without scripts; Next streaming itself required JavaScript in both baseline and candidate, so whole-site no-JS support is not claimed. No patient submissions, providers or booking activation.
