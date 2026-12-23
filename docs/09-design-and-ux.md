# Design system, navigation and user experience

## 1. Product experience

Trustworthy, accessible, mobile-first, calm and direct. The approved Fisher Clinical Care emblem is traced from the supplied teal-and-navy logo, with the corrected brand name rendered as accessible live text. The shared navigation, receipt, browser/field icons and route-loading component use the same emblem. The loading motion is applied only to real pending routes and respects reduced-motion preferences. UI is developed directly in code.

## 2. Patient public navigation

Home; Tests & Pricing; How It Works; Service Areas; About & Trust; Help/Contact; Sign In; Book a Collection. The mobile header must prioritize test discovery and booking without crowding.

## 3. Authenticated patient navigation

Dashboard; Bookings; Results; Family Members; Addresses; Payments & Receipts; Support; Account & Privacy. Show upcoming visit, recent status and available results without exposing unauthorized relatives' information.

## 4. Operations navigation

Overview; Orders; Dispatch; Specimens; Laboratories; Exceptions; Customers/Support; Finance; Reports; Staff & Permissions; Settings/Audit. Display module items according to role.

## 5. Field navigation

Today's Tasks; Assignment Detail; Collection Checklist; Specimens; Handoffs; Incidents; Sync Status; Profile. Large tap targets, legible typography, explicit confirmations and safe offline indicators.

## 6. Booking UX

Step 1 tests/lab; step 2 tier and actual available slot; step 3 patient and location; step 4 review and payment; step 5 confirmation and tracking. Allow quote exploration without mandatory signup. Present exact prices, preparation instructions and collection windows before payment. Explain conditional turnaround.

## 7. Component standards

Shared design tokens for colors, typography, spacing, radii, focus and status. Support responsive layouts, keyboard interaction, screen reader labels, accessible form errors, loading/empty/error states, consistent date/time/currency formatting and WCAG 2.2 AA target. Avoid color-only status communication.

## 8. Results UX

Released results appear in the patient dashboard with test name, lab, sample date, release date and secure view/download action. Email delivery is a parallel approved channel; failed email does not remove dashboard access. Caregiver result views require explicit scope.

## 9. Visual acceptance

Review mobile and desktop screens, real-world low-bandwidth behavior, elderly-friendly readability, form recovery, validation, accessible contrast and realistic clinical copy. Never use fictitious testimonials, lab credentials or availability as production claims.

## 10. Motion and material

Use restrained, origin-aware motion: when an ordinary internal page link or CTA is activated, reveal the arriving main content from the control's measured viewport rectangle over 380 ms. Preserve native routing, browser history, keyboard navigation and network/loading/error behavior; do not use snapshots of private clinical content. Direct navigation, same-page anchors, filters, auth redirects, reloads and expired transitions do not require this effect. The branded loading component remains reserved for genuine pending content, not a timed introduction.

Use one-time first-intersection reveals on non-clinical landing content, staggered editorial headings, subtle press/hover feedback, and a frosted header with current-page emphasis. Keep specimen, result, finance, and consent surfaces opaque with stable geometry. Honor reduced motion and forced colors, and cancel an entering animation for user interaction; unsupported animation APIs must not stop navigation. No route names, patient identifiers, form values or screenshots are persisted by the motion enhancement; only short-lived normalized geometry may pass between same-origin documents.
