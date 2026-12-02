# R-36 · Settings → About: Privacy Policy and Support open in the app

Priority: P1 · Spec: 08 · Where: Simulator

Precondition: any; the simulator is online.

## Steps

1. Open the Settings tab and scroll to the About section at the bottom.
2. Tap "Privacy Policy".
3. Close the sheet with its ✓ (top left).
4. Tap "Support".
5. Close the sheet with its ✓.

## Expect

- Step 1: About holds two rows, "Privacy Policy" and "Support", each with a chevron.
- Step 2: an in-app browser sheet slides up over Settings — the app is not left for Safari. Its
  address bar shows hyperbro.app, and the page is the privacy policy.
- Step 3: the sheet closes and Settings is back where it was, still scrolled to About.
- Step 4: the same sheet, on the support page of hyperbro.app.
- Step 5: back on Settings, as in step 3.

## Manual only

- Offline, the sheet shows the browser's own can't-connect page and its ✓ still closes it.
