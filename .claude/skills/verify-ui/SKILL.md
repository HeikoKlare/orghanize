---
name: verify-ui
description: Check a visible change of this project in a real browser and produce screenshots for the owner. Use before opening or updating a PR that changes the UI.
---

1. Start the app with the test snapshot, never with private data.
2. In Playwright, open the changed view at 360x800 and 1440x900, in light and dark.
3. Use the change as a person would, including by keyboard. Also try the special
   states listed in the spec.
4. Check: no console errors, no sideways page scrolling, readable text, no axe
   violations, no state shown by colour alone.
5. Look at every screenshot yourself and fix what is wrong before showing it.
6. Send the owner one phone and one desktop screenshot with a one-line summary.
